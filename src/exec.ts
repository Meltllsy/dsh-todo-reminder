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
  /** 宿主支持给会话改名时用它把锚点会话标成「待办执行」。 */
  rename?(input: { sessionId: string; title: string }, signal?: AbortSignal): Promise<unknown>
}

/**
 * `ctx.get('agents')` 的最小面：拿到锚点会话的**活体 Agent**。
 *
 * 为什么不能只 create：`SessionCreateRequest` 没有权限 / 模型字段，
 * 而 `sessionController.prompt` 对 `origin:'subagent'` 的会话有守卫
 * （`session "…" is owned by subagent routing`），自己造的 subagent 会话
 * 驱动不了。正确的驱动入口是 `ctx.subagents.startActivation()`，
 * 而它要一个**活着的 parent Agent**——所以这里只保留 `get`。
 */
/** 活体 Agent 的最小形状（`ctx.agents.get()` 的返回值）。 */
export interface AgentLike {
  id: string
}

/** `ctx.agents.resume()` 的返回值里我们用到的那部分。 */
export interface AgentHandleLike {
  agent: AgentLike
  dispose(): Promise<void>
}

export interface AgentsLike {
  get?(id: string): AgentLike | undefined
  /**
   * 把持久化的会话重新加载成活体 Agent。重启之后锚点会话没被打开过就拿不到 Agent，
   * 只能用这个入口把它拉起来；老宿主没有该方法时保持降级。
   */
  resume?(options: { resumeSessionId: string; signal?: AbortSignal }): Promise<AgentHandleLike>
}

/** `wait` 之后的收尾结果。 */
export interface SubagentResultLike {
  output?: readonly unknown[]
  stopReason?: string
  diagnostic?: string
}

/** 一次 subagent 激活（`ctx.subagents.startActivation` 的返回值）。 */
export interface SubagentActivationLike {
  childId: string
  name?: string
  messageId?: string
  result: Promise<SubagentResultLike>
  dispose(): Promise<void>
}

/**
 * `ctx.get('subagents')` 的最小面：把待办当成一次真正的 subagent 任务跑。
 * `result` 在子会话结束后兑现，直接给我们结论，不用再轮询会话。
 */
export interface SubagentsLike {
  getProvider?(name: string): { name: string } | undefined
  startActivation(spec: {
    provider: string
    label: string
    prompt: Array<{ type: 'text'; text: string }>
    parent: unknown
    signal: AbortSignal
    delivery: 'parent' | 'caller'
    cwd?: string
    agentPreset?: string
  }): Promise<SubagentActivationLike>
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
  /** `ctx.get('subagents')`：有它才能把执行跑成 subagent（0.2.2+ 的官方投递通道）。 */
  getSubagents?(): SubagentsLike | undefined
  /** `ctx.get('agents')`：拿到锚点会话的活体 Agent 给 subagents 当 parent。 */
  getAgents?(): AgentsLike | undefined
  /** `ctx.get('workspaceRegistry')`：把执行会话归到具名工作区（只影响侧边栏归类）。 */
  getWorkspaceRegistry?(): WorkspaceRegistryLike | undefined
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

/** 锚点会话的标题：所有执行会话都挂在它下面。 */
const ANCHOR_TITLE = '待办执行'

/** 子会话标题里保留的待办标题长度上限（外壳的会话列表只有一行）。 */
const EXEC_LABEL_LIMIT = 30

/** 执行工作区的目录名（纯 ASCII，避免跨平台路径麻烦）。 */
const EXEC_WORKSPACE_DIRNAME = 'exec-workspace'

/** 「没指定工作区」那一桶锚点的 key。 */
const ANCHOR_BUCKET_DEFAULT = 'default'

/**
 * 侧边栏里这个分组显示的名字。默认没有工作区时所有执行会话都会掉进「未分组」，
 * 名字等于什么都没说；挂到一个具名工作区之后，用户一眼知道这组是谁产生的。
 */
export const EXEC_WORKSPACE_TITLE = '待办执行'

/** `workspaceRegistry`（可选服务，缺了就退回「未分组」）。 */
export interface WorkspaceRegistryLike {
  create(path: string, title?: string): Promise<WorkspaceLike | undefined>
}

/** `workspaceRegistry.create()` 的返回值里我们用到的那部分。 */
export interface WorkspaceLike {
  id: string
  attachSession?(sessionId: string): Promise<void>
}

/** 执行工作区的绝对路径：数据目录下的 `exec-workspace/`。 */
export function execWorkspaceDir(): string {
  return join(todoHomeDir(), 'todo-reminder', EXEC_WORKSPACE_DIRNAME)
}

/**
 * 执行子会话的标题：带上待办标题，这样会话列表里一串「待办执行」也能一眼分辨。
 * 待办没标题时退回锚点标题。
 */
export function execSessionLabel(todo: TodoItem): string {
  const title = (todo.title ?? '').replace(/\s+/g, ' ').trim()
  if (title === '') return ANCHOR_TITLE
  const clipped = title.length > EXEC_LABEL_LIMIT ? `${title.slice(0, EXEC_LABEL_LIMIT)}…` : title
  return `待办 · ${clipped}`
}

/** 调度执行器。 */
export class ExecRunner {
  /** 同一锚点的 resume 只跑一次：并发执行时共用同一个 Promise。 */
  private readonly reviving = new Map<string, Promise<{ agent: AgentLike; release?: () => Promise<void> } | undefined>>()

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
      // 一个 run 一条取消信号：超时另有定时器守着，这条信号只用于满足宿主
      // "方法必须收到 signal"的契约。
      const signal = AbortSignal.timeout(EXEC_TIMEOUT_MS)
      const subagents = this.deps.getSubagents?.()
      if (subagents !== undefined) {
        // 首选路径：官方 subagent 投递通道。子会话挂在锚点会话下，
        // 侧边栏顶层只多一条；结束结果直接由 activation.result 给出。
        const activation = await this.startActivation(subagents, controller, config, todo, signal)
        if (activation !== undefined) {
          this.deps.service.attachRunSession(run.id, activation.childId)
          void this.awaitActivation(run.id, todo, activation)
          return { ok: true, run: { ...run, sessionId: activation.childId } }
        }
      }
      // 退路：顶层会话（老版本 DSH 没有 subagents，或激活失败）。
      const created = await controller.create(
        {
          ...(config.workspaceId === undefined ? {} : { workspaceId: config.workspaceId }),
          ...(config.presetId === undefined ? {} : { agentPreset: config.presetId }),
        },
        signal,
      )
      const sessionId = created.sessionId
      this.deps.service.attachRunSession(run.id, sessionId)
      await controller.prompt(
        {
          requestId: `todo-exec-${randomUUID()}`,
          sessionId,
          mode: 'queue',
          content: [{ type: 'text', text: buildPrompt(todo) }],
          clientTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        signal,
      )
      void this.awaitCompletion(run.id, sessionId, todo)
      return { ok: true, run: { ...run, sessionId } }
    } catch (error) {
      const message = describe(error)
      this.deps.service.finishRun(run.id, { status: 'failed', error: message })
      return { ok: false, error: 'start-failed', message }
    }
  }

  /**
   * 用官方 subagent 通道起一次执行。返回 undefined = 这条路走不通（没有锚点
   * 活体 Agent / 没有可用 provider / 宿主拒绝），调用方退回顶层会话。
   */
  private async startActivation(
    subagents: SubagentsLike,
    controller: SessionControllerLike,
    config: NonNullable<TodoItem['exec']>,
    todo: TodoItem,
    signal: AbortSignal,
  ): Promise<SubagentActivationLike | undefined> {
    const agents = this.deps.getAgents?.()
    if (agents?.get === undefined) return undefined
    const provider = pickProvider(subagents)
    if (provider === undefined) return undefined
    try {
      let anchor = await this.ensureAnchor(controller, config, signal)
      let revived = await this.resolveAnchorAgent(agents, anchor.id, signal)
      if (revived === undefined) {
        // 锚点会话可能早被删掉/移走了：清掉这一桶，立刻建一条新的再试。
        this.forgetAnchor(anchor.bucket, anchor.id)
        anchor = await this.ensureAnchor(controller, config, signal)
        revived = await this.resolveAnchorAgent(agents, anchor.id, signal)
        if (revived === undefined) {
          traceFailure('subagent-anchor', new Error(`锚点会话 ${anchor.id} 既不在活体表里、也恢复不了`))
          return undefined
        }
      }
      let activation: SubagentActivationLike
      try {
        activation = await subagents.startActivation({
          provider,
          label: execSessionLabel(todo),
          prompt: [{ type: 'text', text: buildPrompt(todo) }],
          parent: revived.agent,
          signal,
          delivery: 'parent',
          ...(config.presetId === undefined ? {} : { agentPreset: config.presetId }),
        })
      } catch (error) {
        await revived.release?.()
        throw error
      }
      // 子任务的 cwd 由锚点会话带：新建锚点时已经按待办配置选过工作区。
      // 锚点是为这次执行临时 resume 起来的，跑完要还回去（会话本身还在磁盘上）。
      if (revived.release === undefined) return activation
      return {
        childId: activation.childId,
        result: activation.result,
        async dispose() {
          try {
            await activation.dispose()
          } finally {
            await revived.release?.()
          }
        },
      }
    } catch (error) {
      traceFailure('subagent-activation', error)
      return undefined
    }
  }

  /**
   * 拿到锚点会话的活体 Agent。
   *
   * 重启之后持久化的锚点**不在**活体表里（没人打开过它），这时用 `agents.resume()`
   * 把它加载回来——否则每次重启后的第一次执行都会退化成「顶层会话」，
   * 侧边栏里就会又冒出一条新的重名会话。
   */
  private async resolveAnchorAgent(
    agents: AgentsLike,
    anchorId: string,
    signal: AbortSignal,
  ): Promise<{ agent: AgentLike; release?: () => Promise<void> } | undefined> {
    const live = agents.get?.(anchorId)
    if (live !== undefined) return { agent: live }
    if (agents.resume === undefined) return undefined
    const inFlight = this.reviving.get(anchorId)
    if (inFlight !== undefined) return inFlight
    const task = (async () => {
      try {
        const handle = await agents.resume?.({ resumeSessionId: anchorId, signal })
        if (handle?.agent === undefined) return undefined
        return {
          agent: handle.agent,
          release: async () => {
            this.reviving.delete(anchorId)
            try {
              await handle.dispose()
            } catch {
              // 释放失败不影响记账：会话已落盘。
            }
          },
        }
      } catch (error) {
        traceFailure('anchor-resume', error)
        return undefined
      } finally {
        this.reviving.delete(anchorId)
      }
    })()
    this.reviving.set(anchorId, task)
    return task
  }

  /**
   * 等 subagent 跑完：成功 → 待办置完成 + 写摘要；其它 → 保持未完成。
   * 结果由 activation.result 直接兑现，不用再轮询会话。
   */
  private async awaitActivation(runId: string, todo: TodoItem, activation: SubagentActivationLike): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const timeout = new Promise<'timeout'>((resolve) => {
        timer = setTimeout(() => resolve('timeout'), EXEC_TIMEOUT_MS)
      })
      const settled = await Promise.race([
        activation.result.then((result) => ({ kind: 'result' as const, result })),
        timeout,
      ])
      if (settled === 'timeout') {
        await this.stopSession(this.deps.getController(), activation.childId)
        this.deps.service.finishRun(runId, { status: 'failed', error: '执行超时（20 分钟），已取消会话' })
        return
      }
      const result = settled.result
      const summary = extractSummary(result.output)
      if (result.stopReason !== 'completed') {
        const why = result.diagnostic ?? result.stopReason ?? 'unknown'
        this.deps.service.finishRun(runId, {
          status: 'failed',
          error: `子任务没有正常完成（${why}）`,
          ...(summary === '' ? {} : { summary }),
        })
        return
      }
      this.deps.service.complete(todo.id)
      this.deps.service.finishRun(runId, { status: 'done', ...(summary === '' ? {} : { summary }) })
    } catch (error) {
      traceFailure(runId, error)
      await this.stopSession(this.deps.getController(), activation.childId)
      this.deps.service.finishRun(runId, { status: 'failed', error: describe(error) })
    } finally {
      if (timer !== undefined) clearTimeout(timer)
      try {
        await activation.dispose()
      } catch {
        // 释放失败不影响记账。
      }
    }
  }

  /**
   * 取「待办执行」锚点会话：记在 settings 里，跨重启复用；没有就建一条并改名。
   * 改名失败不影响功能（只是外壳里显示成"新会话"）。
   *
   * 顺手把会话挂进具名的执行工作区：不挂的话侧边栏会把它塞进「未分组」，
   * 那个名字对用户没有任何信息量。工作区相关失败一律忽略，执行不受影响。
   */
  private async ensureAnchor(
    controller: SessionControllerLike,
    config: TodoItem['exec'],
    signal: AbortSignal,
  ): Promise<{ id: string; bucket: string }> {
    const key = config?.workspaceId ?? ANCHOR_BUCKET_DEFAULT
    const settings = this.deps.service.state().settings
    const cached =
      settings.execAnchors?.[key] ??
      (key === ANCHOR_BUCKET_DEFAULT ? settings.execAnchorSessionId : undefined)
    // 指定了工作区的待办：锚点落在那个工作区里，分组名就是项目名，本来就清楚。
    // 没指定的才需要专用工作区，避免掉进「未分组」。
    const dedicated = config?.workspaceId === undefined ? await this.ensureWorkspace() : undefined
    if (cached !== undefined && cached !== '') {
      await this.attachToWorkspace(dedicated, cached)
      return { id: cached, bucket: key }
    }
    const created = await controller.create(
      {
        ...(config?.workspaceId === undefined
          ? dedicated === undefined
            ? {}
            : { workspaceId: dedicated.id }
          : { workspaceId: config.workspaceId }),
        ...(config?.presetId === undefined ? {} : { agentPreset: config.presetId }),
      },
      signal,
    )
    this.deps.service.setSettings({ execAnchors: { [key]: created.sessionId } })
    await this.attachToWorkspace(dedicated, created.sessionId)
    try {
      await controller.rename?.({ sessionId: created.sessionId, title: ANCHOR_TITLE }, signal)
    } catch {
      // 宿主没有 rename 或改名失败：不影响执行。
    }
    return { id: created.sessionId, bucket: key }
  }

  /**
   * 忘记一条失效的锚点：只清这一桶，下次执行会重建。
   * 会话被删掉/移走之后必须清，否则每次都会撞同一具尸体。
   */
  private forgetAnchor(bucket: string, id: string): void {
    const current = this.deps.service.state().settings
    this.deps.service.setSettings({ execAnchors: { [bucket]: '' } })
    if (bucket === ANCHOR_BUCKET_DEFAULT && current.execAnchorSessionId === id) {
      this.deps.service.setSettings({ execAnchorSessionId: '' })
    }
  }

  /** 建/取执行工作区。宿主没有 workspaceRegistry、或目录建不出来 → undefined。 */
  private async ensureWorkspace(): Promise<WorkspaceLike | undefined> {
    const registry = this.deps.getWorkspaceRegistry?.()
    if (registry?.create === undefined) return undefined
    const dir = execWorkspaceDir()
    try {
      mkdirSync(dir, { recursive: true })
      return await registry.create(dir, EXEC_WORKSPACE_TITLE)
    } catch (error) {
      traceFailure('workspace', error)
      return undefined
    }
  }

  /** 把（可能是历史遗留的）锚点会话挂进工作区；幂等，失败只记现场。 */
  private async attachToWorkspace(workspace: WorkspaceLike | undefined, sessionId: string): Promise<void> {
    if (workspace?.attachSession === undefined) return
    try {
      await workspace.attachSession(sessionId)
    } catch (error) {
      traceFailure('workspace-attach', error)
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

/** 幂等键：同一待办 + 同一到期点只跑一次；改过提醒时间就是新的一次。 */
export function execKey(todo: TodoItem): string {
  return `${todo.id}@${todo.dueAt ?? todo.createdAt}`
}

/**
 * 挑一个 subagent provider：优先 `spawn`（干净子会话，不继承父上下文），
 * 没有就退 `fork`。两个都不在 = 这台机器没装 subagent 插件，走退路。
 */
export function pickProvider(subagents: SubagentsLike): string | undefined {
  const get = subagents.getProvider
  if (get === undefined) return 'spawn'
  for (const name of ['spawn', 'fork']) {
    try {
      if (get.call(subagents, name) !== undefined) return name
    } catch {
      // 有些实现会抛：当作没有这个 provider。
    }
  }
  return undefined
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
