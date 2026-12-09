/**
 * 执行闭环：把一条待办真的交给 agent 跑，跑完回写。
 *
 * 走 DSH 的 **host 服务 `sessionController`**（不是浏览器里的 uiWorkspace）：
 * 建会话 → 投喂指令 → 等静默 → 取助手最后一段回复当摘要。
 * 因为全在 Host 进程里，**浏览器关掉照样跑**；服务不存在（老版本 DSH）时
 * `available()` 返回 false，功能整体降级而不是报错。
 *
 * 只依赖 node: 与本地类型，不 import 任何 @deepseek-ai/*。
 * @module dsh-todo-reminder/exec
 */

import { randomUUID } from 'node:crypto'
import { appendFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { TodoService } from './service.js'
import { todoHomeDir } from './store.js'
import { consumeConfirmToken, issueConfirmToken } from './confirm.js'
import { isExecPermission, MAX_RUNS_PER_DAY, type ExecRun, type TodoItem } from './types.js'

/**
 * `sessionController` 用到的那几个方法（局部类型，避免运行时依赖）。
 * 注意：这几个方法都把**取消信号**放在第二个位置参数上（契约里的
 * `cancellation: { parameter: 'signal' }`），不是放进 request 对象 ——
 * 缺了它，实现内部的 `signal.throwIfAborted()` 会直接抛 TypeError。
 */
export interface SessionControllerLike {
  create(
    input: { workspaceId?: string; cwd?: string; sessionId?: string; agentPreset?: string },
    signal?: AbortSignal,
  ): Promise<{ sessionId: string }>
  prompt(
    input: {
      requestId: string
      sessionId: string
      mode: 'queue' | 'steer'
      content: Array<{ type: 'text'; text: string }>
      clientTimeZone?: string
    },
    signal?: AbortSignal,
  ): Promise<{ accepted: boolean }>
  wait(
    input: { sessionId: string; timeoutMs?: number; afterSeq?: number; maxMessages?: number; signal?: AbortSignal },
    signal?: AbortSignal,
  ): Promise<ExecWaitValue>
  cancel?(input: { sessionId: string }, signal?: AbortSignal): Promise<unknown>
}

/** `wait` 的返回值（只取我们真正用到的字段）。 */
export interface ExecWaitValue {
  reason?: 'idle' | 'input-required' | 'timeout'
  state?: { active?: boolean }
  output?: unknown
}

export interface ExecDeps {
  service: TodoService
  /** 惰性取 host 服务：老版本 DSH 上没有，取到 undefined 就走降级。 */
  getController(): SessionControllerLike | undefined
}

export type ExecError =
  | 'not-found'
  | 'already-done'
  | 'no-exec-config'
  | 'confirm-required'
  | 'already-running'
  | 'already-ran'
  | 'daily-limit'
  | 'exec-unsupported'
  | 'start-failed'

export interface ExecStartResult {
  ok: boolean
  error?: ExecError
  message?: string
  run?: ExecRun
  /** `confirm-required` 时一并给出：界面拿它再发一次才算用户真点过。 */
  confirmToken?: string
}

/** 一次执行的硬超时：超过就判失败并取消会话，不吊死。 */
const EXEC_TIMEOUT_MS = 20 * 60_000

/** 摘要长度上限（Dock 只有一行）。 */
const SUMMARY_LIMIT = 240

/** 调度执行器。 */
export class ExecRunner {
  constructor(private readonly deps: ExecDeps) {}

  /** 当前宿主是否支持真正的后台执行。 */
  available(): boolean {
    return this.deps.getController() !== undefined
  }

  /** 起跑：幂等键 + 单日上限 + 危险权限确认，三关都过才建会话。 */
  async start(todoId: string, opts: { confirmToken?: string; force?: boolean } = {}): Promise<ExecStartResult> {
    const todo = this.deps.service.getTodo(todoId)
    if (todo === undefined) return { ok: false, error: 'not-found' }
    if (todo.done) return { ok: false, error: 'already-done' }
    const config = todo.exec
    if (config === undefined) return { ok: false, error: 'no-exec-config' }
    if (config.target === 'board') {
      // 看板目标留作后续；当前只有 session 路径是真实可用的。
      return { ok: false, error: 'no-exec-config', message: '暂只支持「会话」目标' }
    }
    // 危险权限：宿主签发一次性令牌，界面拿到令牌再回传，才算"用户点过"。
    // 请求体里的布尔值谁都能伪造（包括模型自己调工具），不认。
    if (config.permission === 'danger-full-access' && !consumeConfirmToken(opts.confirmToken, todoId)) {
      return {
        ok: false,
        error: 'confirm-required',
        message: '该待办标记为完全访问权限，需要你在界面上确认一次',
        confirmToken: issueConfirmToken(todoId),
      }
    }
    const controller = this.deps.getController()
    if (controller === undefined) return { ok: false, error: 'exec-unsupported', message: '当前 DSH 版本不支持后台执行' }

    const key = execKey(todo)
    const existing = this.deps.service.findRunByKey(key)
    if (existing !== undefined) {
      // 正在跑：绝不允许并发（force 也不行）。
      if (existing.status === 'running') return { ok: false, error: 'already-running', run: existing }
      // 已经成功过：同一到期点不重复跑。
      if (existing.status === 'done' && opts.force !== true) return { ok: false, error: 'already-ran', run: existing }
      // 失败/取消过：允许再点一次 —— 文档承诺的"重开再点一次即可"。
      // 旧记录保持原样留档，新记录会以同一 key 追加，查询取最新那条。
    }
    if (this.deps.service.runsToday() >= MAX_RUNS_PER_DAY) {
      return { ok: false, error: 'daily-limit', message: `今天已经跑了 ${MAX_RUNS_PER_DAY} 次，明天再来` }
    }

    const run = this.deps.service.beginRun({ todoId: todo.id, title: todo.title, key })
    try {
      // 一个 run 一条取消信号：超时由 wait 的 timeoutMs 管，这条信号只用于
      // 满足宿主"方法必须收到 signal"的契约。
      const signal = AbortSignal.timeout(EXEC_TIMEOUT_MS)
      const created = await controller.create(
        {
          ...(config.workspaceId === undefined ? {} : { workspaceId: config.workspaceId }),
          ...(config.presetId === undefined ? {} : { agentPreset: config.presetId }),
        },
        signal,
      )
      this.deps.service.attachRunSession(run.id, created.sessionId)
      await controller.prompt(
        {
          requestId: `todo-exec-${randomUUID()}`,
          sessionId: created.sessionId,
          mode: 'queue',
          content: [{ type: 'text', text: buildPrompt(todo) }],
          clientTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        signal,
      )
      void this.awaitCompletion(run.id, created.sessionId, todo)
      return { ok: true, run: { ...run, sessionId: created.sessionId } }
    } catch (error) {
      const message = describe(error)
      this.deps.service.finishRun(run.id, { status: 'failed', error: message })
      return { ok: false, error: 'start-failed', message }
    }
  }

  /** 取消一次执行（同时取消 host 上的会话）。 */
  async cancel(runId: string): Promise<{ ok: boolean; error?: string; run?: ExecRun }> {
    const run = this.deps.service.state().runs.find((r) => r.id === runId)
    if (run === undefined) return { ok: false, error: 'not-found' }
    if (run.status !== 'running') return { ok: false, error: 'not-running', run }
    const controller = this.deps.getController()
    if (controller?.cancel !== undefined && run.sessionId !== undefined) {
      try {
        await controller.cancel({ sessionId: run.sessionId }, AbortSignal.timeout(30_000))
      } catch {
        // 会话可能已经自己结束了：取消失败不影响本地记账。
      }
    }
    const finished = this.deps.service.finishRun(run.id, { status: 'cancelled' })
    return finished === null ? { ok: false, error: 'not-found' } : { ok: true, run: finished }
  }

  /**
   * 等会话静默：成功 → 待办置完成 + 写摘要；失败/超时 → 保持未完成。
   * 这个循环活在 Host 里，页面关掉也不影响。
   */
  private async awaitCompletion(runId: string, sessionId: string, todo: TodoItem): Promise<void> {
    const controller = this.deps.getController()
    if (controller === undefined) return
    try {
      // 宿主 `wait` 的取消信号既可能读位置参数，也可能读 request 里的同名字段
      // （SessionWaitRequest 是 additionalProperties:true，多塞一个 signal 不会被拒），
      // 两处都给，省得再猜一次。
      const waitSignal = AbortSignal.timeout(EXEC_TIMEOUT_MS + 60_000)
      const waited = await controller.wait(
        { sessionId, timeoutMs: EXEC_TIMEOUT_MS, maxMessages: 50, signal: waitSignal },
        waitSignal,
      )
      if (waited.reason === 'timeout' && waited.state?.active !== false) {
        // 超时必须真的把会话停掉：否则后台还在烧额度，而这条待办再点一次
        // 又会起第二个会话，两个一起跑。
        await this.stopSession(controller, sessionId)
        this.deps.service.finishRun(runId, { status: 'failed', error: '执行超时（20 分钟），已取消会话' })
        return
      }
      const summary = extractSummary(waited.output)
      if (waited.reason === 'input-required') {
        this.deps.service.finishRun(runId, { status: 'failed', error: '会话在等你回答，待办保持未完成', ...(summary === '' ? {} : { summary }) })
        return
      }
      // 只有「静默了」才算成功：别的 reason 一律按失败处理，避免把用户中途取消
      // 也写成已完成。
      if (waited.reason !== 'idle') {
        this.deps.service.finishRun(runId, { status: 'failed', error: `会话没有正常收尾（${String(waited.reason)}）`, ...(summary === '' ? {} : { summary }) })
        return
      }
      this.deps.service.complete(todo.id)
      this.deps.service.finishRun(runId, { status: 'done', ...(summary === '' ? {} : { summary }) })
    } catch (error) {
      traceFailure(runId, error)
      await this.stopSession(this.deps.getController(), sessionId)
      this.deps.service.finishRun(runId, { status: 'failed', error: describe(error) })
    }
  }

  /** 尽力停掉会话；宿主不支持 cancel 时安静跳过。 */
  private async stopSession(controller: SessionControllerLike | undefined, sessionId: string): Promise<void> {
    if (controller?.cancel === undefined) return
    try {
      await controller.cancel({ sessionId }, AbortSignal.timeout(30_000))
    } catch {
      // 会话可能已经结束：取消失败不影响本地记账。
    }
  }
}

/**
 * 失败现场留档：宿主内部抛错常常只剩一句 message，没有 stack 根本看不出是
 * 哪个调用炸的。写到数据目录的 exec-trace.log（面板里"打开文件夹"能看到）。
 */
function traceFailure(runId: string, error: unknown): void {
  try {
    const dir = join(todoHomeDir(), 'todo-reminder')
    mkdirSync(dir, { recursive: true })
    const stack = error instanceof Error ? (error.stack ?? error.message) : String(error)
    appendFileSync(join(dir, 'exec-trace.log'), `${new Date().toISOString()} ${runId}\n${stack}\n----\n`, 'utf8')
  } catch {
    // 留档失败不影响主流程
  }
}

/** 幂等键：同一待办 + 同一到期点只跑一次；改过提醒时间就是新的一次。 */export function execKey(todo: TodoItem): string {
  return `${todo.id}@${todo.dueAt ?? todo.createdAt}`
}

/** 投喂给 agent 的第一条消息：待办标题 + 附加指令 + 收尾要求。 */
export function buildPrompt(todo: TodoItem): string {
  const lines = [`待办：${todo.title}`]
  if (todo.note !== '') lines.push(`备注：${todo.note}`)
  if (todo.exec?.prompt !== undefined) lines.push(todo.exec.prompt)
  lines.push('完成后用一两句话说明你做了什么、结果在哪；不需要复述我的要求。')
  return lines.join('\n')
}

/**
 * 只沿这些容器字段下钻。真宿主的形状是
 * `{ records: [{ type: 'event', event: { data: { message: { content: [{ type: 'text', text }] } } } }] }`，
 * 中间几层都是容器，绕过它们取不到正文；而 `args` / `input` / `output` 里是工具参数和日志，
 * 一旦下钻就会把 `mode: 'append'` 这种字面量当成"最后一段助手文本"（真机上踩过）。
 */
const CONTAINER_KEYS = new Set([
  'records',
  'output',
  'event',
  'data',
  'message',
  'messages',
  'content',
  'items',
  'payload',
])

/** 从 `wait().output` 里抽最后一段助手正文：结构优先，形状不认识才退回宽递归。 */
export function extractSummary(output: unknown): string {
  const texts: string[] = []
  let sawStructured = false
  const visit = (value: unknown, depth: number): void => {
    if (depth > 10 || value === null || value === undefined) return
    if (Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1)
      return
    }
    if (typeof value !== 'object') return
    const node = value as Record<string, unknown>
    if (typeof node['type'] === 'string') sawStructured = true
    if (node['type'] === 'text' && typeof node['text'] === 'string') {
      const trimmed = node['text'].trim()
      if (trimmed !== '') texts.push(trimmed)
    }
    for (const [key, item] of Object.entries(node)) {
      if (!CONTAINER_KEYS.has(key)) continue
      visit(item, depth + 1)
    }
  }
  visit(output, 0)
  // 认得结构但没有助手正文（整轮只有工具调用 / 会话被拦住）：给空串，别拿工具名或状态说明冒充结论。
  const text = texts.length > 0 ? (texts[texts.length - 1] as string) : sawStructured ? '' : looseText(output)
  return text.replace(/\s+/g, ' ').trim().slice(0, SUMMARY_LIMIT)
}

/** 兜底：结构不认识的宿主实现里，仍然尽量捞出一段人话。 */
function looseText(output: unknown): string {
  const found: string[] = []
  const skip = new Set(['type', 'role', 'id', 'turn', 'kind', 'sessionId', 'requestId', 'cursor'])
  const visit = (value: unknown, depth: number): void => {
    if (depth > 8 || value === null || value === undefined) return
    if (typeof value === 'string') {
      const trimmed = value.trim()
      if (trimmed !== '') found.push(trimmed)
      return
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1)
      return
    }
    if (typeof value === 'object') {
      for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
        if (skip.has(key)) continue
        visit(item, depth + 1)
      }
    }
  }
  visit(output, 0)
  // 兜底路径只认「像人话」的串：纯小写标识符（工具名 append / 字段名）、事件名、JSON 都扔掉。
  const human = found.filter(
    (t) =>
      t.length > 1 &&
      !/^[a-z0-9_.\-/]+$/i.test(t) &&
      !t.startsWith('{') &&
      !t.startsWith('http'),
  )
  // 同一轮里最长的那段通常是给用户的结论，比「最后出现的串」更可靠。
  return human.sort((a, b) => b.length - a.length)[0] ?? ''
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
