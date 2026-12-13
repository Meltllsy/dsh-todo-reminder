/**
 * dsh-todo-reminder host 半 —— 挂载 TodoService、HTTP 路由（含 SSE 推送）、定时调度、
 * agent 工具与 systemPrompt 公告。
 *
 * 本插件是**全局个人待办**：一份清单、与 DSH 会话无关，不监听任何 session 事件。
 * DSH 会话的完成 / 提问 / 审批提醒是另一个独立插件 dsh-session-attention。
 * host 半只依赖 node: 内置模块（自包含）。
 * @module dsh-todo-reminder
 */

import { DEFAULT_TICK_MS, TodoService, type TodoServiceConfig } from './service.js'
import { buildTodoRoutes } from './routes.js'
import { makeGate, type ConnectionFace } from './guard.js'
import { makeTodoTools } from './tools.js'
import {
  ExecRunner,
  type AgentsLike,
  type SessionControllerLike,
  type SubagentsLike,
  type WorkspaceRegistryLike,
} from './exec.js'

/** host 上下文最小接口（webServer / timer / tools / systemPrompt 由 cordis 注入）。 */
export interface TodoHostContext {
  webServer: {
    register(route: { kind: 'exact' | 'prefix'; path: string; handler: unknown }): () => void
  }
  interval(callback: () => void, ms: number): () => void
  effect(fn: () => (() => void) | void, label?: string): () => void
  tools: {
    register(definition: unknown): () => void
  }
  systemPrompt?: {
    section(opts: { name: string; order: number; text: string }): () => void
  }
  /** 惰性取服务（sessionController 只在 0.2.2+ 存在，取不到就走降级）。 */
  get?<T>(name: string): T | undefined
}

/** 稳定的 cordis 插件名（与 cordis.patch.yml insert id 一致）。 */
export const name = 'todo-reminder'

/** host 半需要的注入服务。 */
export const inject = ['webServer', 'timer', 'tools', 'systemPrompt']

/**
 * 面向模型的公告（每轮都会占用上下文，所以只留必要事实：入口、工具、限制、数据位置）。
 */
export const TODO_GUIDANCE = '本机已安装 dsh-todo-reminder（个人待办：一份全局清单，与具体会话无关）。入口：侧边栏「待办」或窗口右侧常驻 Dock；工具：todo_add / todo_list / todo_complete / todo_snooze / todo_delete / todo_run / todo_exec_status / todo_cancel_exec。绑定了执行的待办可用 todo_run 交给 agent 真跑（host 上起会话，浏览器关着也跑完并回写完成 + 摘要）。用户说「待办 / 提醒我 / 任务清单」即指本插件。限制：提醒要 GUI 开着才弹，全关期间的提醒下次打开补弹，超过 30 分钟的只计数不弹；执行需 DSH 0.2.2+，单日上限 20 次并消耗 API 额度。数据在 ~/.dsh/todo-reminder/todos.json。会话的跑完 / 提问 / 审批提醒属于另一插件 dsh-session-attention。'

/** 公告 section 在工具引导带的顺序。 */
const SECTION_ORDER = 201

/**
 * host 装配：创建服务、注册路由、注册工具、启动调度、注入公告。
 * @param ctx - host 上下文（webServer + timer + tools + systemPrompt 已注入）。
 * @param config - 插件配置（缺省用默认值）。
 */
export function apply(ctx: TodoHostContext, config: TodoServiceConfig = {}): void {
  const service = new TodoService()
  const tickMs = config.tickMs ?? DEFAULT_TICK_MS
  // 执行器：host 服务惰性取用，老版本 DSH 上没有就整体降级（不影响其余功能）。
  const runner = new ExecRunner({
    service,
    getController: () => ctx.get?.<SessionControllerLike>('sessionController'),
    getSubagents: () => ctx.get?.<SubagentsLike>('subagents'),
    getAgents: () => ctx.get?.<AgentsLike>('agents'),
    getWorkspaceRegistry: () => ctx.get?.<WorkspaceRegistryLike>('workspaceRegistry'),
  })

  // 路由（含 SSE 事件流）：fiber dispose 自动注销。
  ctx.effect(() => {
    // 宿主 exact 路由不走 /api 闸门，插件自己补一道：优先用宿主的 requestRejection，
    // 没有该服务时退化成同源栅栏。
    const gate = makeGate(() => ctx.get?.<ConnectionFace>('connection'))
    const disposers = buildTodoRoutes(service, runner, gate).map((route) => ctx.webServer.register(route))
    return () => {
      for (const dispose of disposers) dispose()
    }
  }, 'todo-reminder: routes')

  // agent 工具：fiber dispose 自动注销。
  ctx.effect(() => {
    const disposers = makeTodoTools(service, runner).map((tool) => ctx.tools.register(tool))
    return () => {
      for (const dispose of disposers) dispose()
    }
  }, 'todo-reminder: tools')

  // 调度：timer 服务返回的 disposer 随 fiber 自动清理。
  ctx.interval(() => {
    try {
      service.tick(Date.now())
    } catch (error) {
      // 调度异常不得拖垮 host。
      console.error('[dsh-todo-reminder] tick failed:', error)
    }
  }, tickMs)

  // 公告：让 agent 知道插件存在（systemPrompt 可选注入，缺失时静默）。
  ctx.effect(() => {
    if (ctx.systemPrompt === undefined) return
    return ctx.systemPrompt.section({
      name: 'plugin:todo-reminder',
      order: SECTION_ORDER,
      text: TODO_GUIDANCE,
    })
  }, 'todo-reminder: guidance')
}

export { TodoService } from './service.js'
export type { TodoServiceConfig } from './service.js'
export type { ReminderEvent, ReminderStyle, TodoAddInput, TodoItem, TodoPatch, TodoSettings, TodoState } from './types.js'
