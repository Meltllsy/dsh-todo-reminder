/**
 * 共享类型：host 与 client 都引用的数据结构（纯类型 + 少量纯函数）。
 * 本包只管**个人待办** —— 一份全局清单，与 DSH 会话、与任何具体任务无关。
 * 会话的完成/审批提醒在另一个独立插件 dsh-session-attention 里。
 * @module dsh-todo-reminder/types
 */

/** 提醒样式：决定提醒通知的配色 / 图标 / 动画。 */
export type ReminderStyle = 'info' | 'success' | 'warning' | 'danger'

export const REMINDER_STYLES: readonly ReminderStyle[] = ['info', 'success', 'warning', 'danger']

export function isReminderStyle(value: unknown): value is ReminderStyle {
  return typeof value === 'string' && (REMINDER_STYLES as readonly string[]).includes(value)
}

/** 夹紧数值到 [min,max]；非有限数回退 fallback。 */
export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

/** 执行目标：交给谁跑。session = 直接在 host 起一个真实 DSH 会话（浏览器关着也跑）。 */
export type ExecTarget = 'session' | 'board'

/** 执行时的权限档位（与 DSH 的 permission preset 同名）。 */
export type ExecPermission = 'read-only' | 'workspace-write' | 'danger-full-access'

export const EXEC_TARGETS: readonly ExecTarget[] = ['session', 'board']
export const EXEC_PERMISSIONS: readonly ExecPermission[] = ['read-only', 'workspace-write', 'danger-full-access']

export function isExecTarget(value: unknown): value is ExecTarget {
  return typeof value === 'string' && (EXEC_TARGETS as readonly string[]).includes(value)
}

export function isExecPermission(value: unknown): value is ExecPermission {
  return typeof value === 'string' && (EXEC_PERMISSIONS as readonly string[]).includes(value)
}

/**
 * 一条待办的执行配置：有它 = 到期后可以「交给 agent」。
 * `prompt` 是附加指令（待办标题会自动作为第一句）。
 */
export interface TodoExecConfig {
  target: ExecTarget
  workspaceId?: string
  presetId?: string
  permission?: ExecPermission
  model?: string
  prompt?: string
}

/** 执行状态。running 之外都是终态。 */
export type ExecStatus = 'running' | 'done' | 'failed' | 'cancelled'

/** 一次执行记录（历史保留最近若干条，供 Dock / 面板展示与排查）。 */
export interface ExecRun {
  id: string
  todoId: string
  title: string
  /** 幂等键：`${todoId}@${到期点}`，同一待办同一到期点只跑一次。 */
  key: string
  startedAt: number
  finishedAt?: number
  sessionId?: string
  taskId?: string
  status: ExecStatus
  /** 成功时的一行摘要（取助手最后一条回复的末段）。 */
  summary?: string
  error?: string
}

/** 一条待办。 */
export interface TodoItem {
  id: string
  title: string
  note: string
  done: boolean
  createdAt: number
  completedAt?: number
  /** 到期提醒时间（epoch ms）。缺省表示不提醒。 */
  dueAt?: number
  reminderStyle: ReminderStyle
  /** 完成前需要确认（弹出确认框）。 */
  confirmOnComplete: boolean
  /** 到期提醒是否已触发（防止每个 tick 重复触发）。 */
  reminded: boolean
  /** 稍后提醒：在此时间之前不再次触发。 */
  snoozedUntil?: number
  /** 绑定执行：有它就能「交给 agent」跑到完成。 */
  exec?: TodoExecConfig
}

/** 超过这个时长才被调度发现的提醒算「过期」：不再弹 toast / 不再响铃，只计数。 */
export const STALE_REMINDER_MS = 30 * 60_000

/** 一条待确认（未处理）的提醒事件，展示给用户。 */
export interface ReminderEvent {
  id: string
  todoId: string
  title: string
  style: ReminderStyle
  firedAt: number
  /**
   * 触发时已错过太久（关机 / 休眠 / host 重启后才轮到它）→ 不弹不响，只计数。
   * 语义放在 host：哪一次 tick 发现的，就由那一次判定新鲜度。
   */
  expired?: boolean
  /** 已被某个窗口认领（多标签页 + 重启后不重放）；缺省表示还没人弹过。 */
  claimedAt?: number
}

/** 提醒音设置：页面内音效引擎（自定义音效文件优先，缺失时 WebAudio 合成）。 */
export interface SoundSettings {
  /** 页面开着时也出声；关闭则退回「只靠系统通知的默认提示音」。 */
  inPage: boolean
  /** 音量 0..1。 */
  volume: number
  /** danger 样式连响次数（1..5），用于强调紧急提醒。 */
  dangerRepeat: number
}

/** 待办 Dock 设置（右侧边缘常驻小窗）。 */
export interface DockSettings {
  /** 是否显示待办 Dock。 */
  enabled: boolean
  /** 收起时显示下一条待办的标题与到期时间。 */
  showNext: boolean
}

/** 用户可自定义的设置（全部属于待办模块）。 */
export interface TodoSettings {
  /** 每种样式是否响铃（页面内音效与系统通知的 silent 取值共用）。 */
  soundByStyle: Record<ReminderStyle, boolean>
  /** 稍后提醒的分钟数选项（GUI toast 的「稍后N分钟」按钮）。 */
  snoozeMinutes: number[]
  /** 提醒音设置。 */
  sound: SoundSettings
  /** 右侧常驻 Dock。 */
  dock: DockSettings
  /**
   * 「待办执行」锚点会话 id：每次执行都建成它的 subagent 会话，
   * 侧边栏顶层只会多这一条，而不是每次执行多一条。
   *
   * 旧字段，只用于「没指定工作区」的那一桶；新代码读写 {@link execAnchors}。
   */
  execAnchorSessionId?: string
  /**
   * 按工作区分桶的锚点会话：key 是待办 `exec.workspaceId`（没指定时是 `default`）。
   * 分桶是为了让侧边栏的分组名说人话——没指定工作区的执行归到「待办执行」工作区，
   * 指定了的就落在那个项目自己的分组里，而不是全塞进「未分组」。
   */
  execAnchors?: Record<string, string>
}

export const DEFAULT_TODO_SETTINGS: TodoSettings = {
  soundByStyle: { info: true, success: true, warning: true, danger: true },
  snoozeMinutes: [5, 15, 60],
  sound: { inPage: true, volume: 0.7, dangerRepeat: 3 },
  dock: { enabled: true, showNext: true },
}

/** 清洗分钟数列表：只留 1..1440 的整数、去重、升序、限长 8。空返回空数组。 */
export function sanitizeMinutesList(values: readonly unknown[]): number[] {
  const set = new Set<number>()
  for (const value of values) {
    const n = typeof value === 'number' ? value : Number(value)
    if (Number.isInteger(n) && n >= 1 && n <= 1440) set.add(n)
  }
  return [...set].sort((a, b) => a - b).slice(0, 8)
}

/** host 返回给浏览器的完整状态。 */
export interface TodoState {
  todos: TodoItem[]
  reminders: ReminderEvent[]
  /** 最近若干条执行记录（新的在前），给 Dock / 面板显示「运行中」与摘要。 */
  runs: ExecRun[]
  settings: TodoSettings
  now: number
  /**
   * 非致命存储问题（数据文件损坏已留底 / 部分条目被跳过 / 写入失败）。
   * 有值时会显示在面板顶部 —— 让「悄悄丢数据」变成「看得见的告警」。
   */
  warning?: string
}

/** SSE 推送信封（待办模块只有状态一种消息）。 */
export type PushMessage = { type: 'state'; state: TodoState }

/** 新建待办的输入。 */
export interface TodoAddInput {
  title: string
  note?: string
  dueAt?: number
  reminderStyle?: ReminderStyle
  confirmOnComplete?: boolean
  exec?: TodoExecConfig
}

/** 更新待办的补丁。 */
export interface TodoPatch {
  title?: string
  note?: string
  dueAt?: number
  reminderStyle?: ReminderStyle
  confirmOnComplete?: boolean
  done?: boolean
  /** `null` 表示解除绑定执行。 */
  exec?: TodoExecConfig | null
}

/** 单日执行次数上限：重复待办一到期就跑会烧额度，给个硬闸。 */
export const MAX_RUNS_PER_DAY = 20

/** 历史执行记录保留条数。 */
export const MAX_RUNS_KEPT = 50

/** 清洗执行配置：字段缺失 / 类型不对一律丢弃，不猜。 */
export function coerceExecConfig(raw: unknown): TodoExecConfig | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const record = raw as Record<string, unknown>
  const target: ExecTarget = isExecTarget(record.target) ? record.target : 'session'
  const text = (value: unknown): string | undefined => {
    const s = typeof value === 'string' ? value.trim() : ''
    return s === '' ? undefined : s
  }
  const config: TodoExecConfig = { target }
  const workspaceId = text(record.workspaceId)
  if (workspaceId !== undefined) config.workspaceId = workspaceId
  const presetId = text(record.presetId)
  if (presetId !== undefined) config.presetId = presetId
  const model = text(record.model)
  if (model !== undefined) config.model = model
  const prompt = text(record.prompt)
  if (prompt !== undefined) config.prompt = prompt
  if (isExecPermission(record.permission)) config.permission = record.permission
  return config
}

/** 执行是否「配全了」：会话目标必须至少有 workspace 或附加指令，否则跑起来也是空转。 */
export function isExecConfigured(config: TodoExecConfig | undefined): boolean {
  if (config === undefined) return false
  if (config.target === 'session') return config.workspaceId !== undefined || config.prompt !== undefined
  return true
}
