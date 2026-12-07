/**
 * 磁盘持久化：todo + 提醒事件 + 设置写一份 JSON 到 $DSH_HOME/todo-reminder/todos.json。
 * 原子写（tmp + rename）、容错读（损坏 → 先把原件改名留底，再以空清单启动）。
 * 只依赖 node: 内置模块。
 * @module dsh-todo-reminder/store
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { homedir } from 'node:os'
import { clampNumber, DEFAULT_TODO_SETTINGS, isReminderStyle, REMINDER_STYLES, sanitizeMinutesList, type DockSettings, type ReminderEvent, type ReminderStyle, type SoundSettings, type TodoItem, type TodoSettings } from './types.js'

/** 持久化文档形态。 */
export interface PersistedTodoDoc {
  todos: TodoItem[]
  reminders: ReminderEvent[]
  settings: TodoSettings
}

/** 持久化目录：$DSH_HOME（优先）或 ~/.dsh。 */
export function todoHomeDir(): string {
  return process.env.DSH_HOME ?? join(homedir(), '.dsh')
}

/** 数据文件绝对路径。 */
export function todoDataFile(): string {
  return join(todoHomeDir(), 'todo-reminder', 'todos.json')
}

function finiteNum(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/** 归一化一条待办（容错读取：字段缺省回退）。 */
function normalizeTodo(raw: Record<string, unknown>): TodoItem | undefined {
  if (typeof raw.id !== 'string' || raw.id === '') return undefined
  if (typeof raw.title !== 'string') return undefined
  const style: ReminderStyle = isReminderStyle(raw.reminderStyle) ? raw.reminderStyle : 'info'
  return {
    id: raw.id,
    title: raw.title,
    note: typeof raw.note === 'string' ? raw.note : '',
    done: raw.done === true,
    createdAt: finiteNum(raw.createdAt) ?? Date.now(),
    completedAt: finiteNum(raw.completedAt),
    dueAt: finiteNum(raw.dueAt),
    reminderStyle: style,
    confirmOnComplete: raw.confirmOnComplete === true,
    reminded: raw.reminded === true,
    snoozedUntil: finiteNum(raw.snoozedUntil),
  }
}

/** 归一化一条提醒事件。 */
function normalizeReminder(raw: Record<string, unknown>): ReminderEvent | undefined {
  if (typeof raw.id !== 'string' || raw.id === '') return undefined
  if (typeof raw.todoId !== 'string') return undefined
  if (typeof raw.title !== 'string') return undefined
  const style: ReminderStyle = isReminderStyle(raw.style) ? raw.style : 'info'
  const claimedAt = finiteNum(raw.claimedAt)
  return {
    id: raw.id,
    todoId: raw.todoId,
    title: raw.title,
    style,
    firedAt: finiteNum(raw.firedAt) ?? Date.now(),
    // 这两个字段决定「重启后还弹不弹」：漏读它们 = 每次启动重放全部提醒。
    ...(raw.expired === true ? { expired: true } : {}),
    ...(claimedAt === undefined ? {} : { claimedAt }),
  }
}

/** 归一化设置（缺省回退；兼容旧版单布尔 `sound`）。 */
function normalizeSettings(raw: unknown): TodoSettings {
  const base: TodoSettings = {
    soundByStyle: { ...DEFAULT_TODO_SETTINGS.soundByStyle },
    snoozeMinutes: [...DEFAULT_TODO_SETTINGS.snoozeMinutes],
    sound: { ...DEFAULT_TODO_SETTINGS.sound },
    dock: { ...DEFAULT_TODO_SETTINGS.dock },
  }
  if (typeof raw !== 'object' || raw === null) return base
  const record = raw as Record<string, unknown>

  if (typeof record.soundByStyle === 'object' && record.soundByStyle !== null) {
    const sbs = record.soundByStyle as Record<string, unknown>
    for (const key of REMINDER_STYLES) {
      if (typeof sbs[key] === 'boolean') base.soundByStyle[key] = sbs[key]
    }
  } else if (typeof record.sound === 'boolean') {
    // 旧版单布尔 → 全样式同值。
    for (const key of REMINDER_STYLES) base.soundByStyle[key] = record.sound
  }

  if (Array.isArray(record.snoozeMinutes)) {
    const cleaned = sanitizeMinutesList(record.snoozeMinutes)
    if (cleaned.length > 0) base.snoozeMinutes = cleaned
  }

  if (typeof record.sound === 'object' && record.sound !== null) {
    const snd = record.sound as Partial<Record<keyof SoundSettings, unknown>>
    if (typeof snd.inPage === 'boolean') base.sound.inPage = snd.inPage
    base.sound.volume = clampNumber(snd.volume, 0, 1, base.sound.volume)
    base.sound.dangerRepeat = Math.round(clampNumber(snd.dangerRepeat, 1, 5, base.sound.dangerRepeat))
  }

  if (typeof record.dock === 'object' && record.dock !== null) {
    const dock = record.dock as Partial<Record<keyof DockSettings, unknown>>
    if (typeof dock.enabled === 'boolean') base.dock.enabled = dock.enabled
    if (typeof dock.showNext === 'boolean') base.dock.showNext = dock.showNext
  }

  return base
}

export function emptyDoc(): PersistedTodoDoc {
  // 深拷贝：浅拷贝会让嵌套对象与 DEFAULT_TODO_SETTINGS 共享引用，写设置将污染默认常量。
  return { todos: [], reminders: [], settings: normalizeSettings(undefined) }
}

/**
 * 读取持久化数据；缺失 → 空。
 * 损坏时**先把原件改名留底**（`todos.json.corrupt-<时间戳>`）再返回空清单 +
 * warning —— 否则下一次写入会把用户唯一的原件覆盖成空，等于静默丢数据。
 * @returns 文档 + 可选的非致命告警文案。
 */
export function loadDocWithStatus(file: string = todoDataFile()): { doc: PersistedTodoDoc; warning?: string } {
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch (error) {
    // 首次运行：文件不存在是正常状态，不算告警。
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { doc: emptyDoc() }
    return { doc: emptyDoc(), warning: `读取待办数据失败：${describe(error)}` }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (error) {
    return quarantineAndReset(file, `JSON 解析失败（${describe(error)}）`)
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return quarantineAndReset(file, '顶层不是对象')
  }

  const raw = parsed as { todos?: unknown; reminders?: unknown; settings?: unknown }
  const rawTodos = Array.isArray(raw.todos) ? raw.todos : []
  const rawReminders = Array.isArray(raw.reminders) ? raw.reminders : []
  const todos = rawTodos.map((t) => normalizeTodo(t as Record<string, unknown>)).filter((t): t is TodoItem => t !== undefined)
  const reminders = rawReminders.map((r) => normalizeReminder(r as Record<string, unknown>)).filter((r): r is ReminderEvent => r !== undefined)

  // 结构合法但有条目被丢弃（字段缺失 / 类型不对）：保留能读的部分，并如实报数。
  const dropped = rawTodos.length - todos.length + (rawReminders.length - reminders.length)
  const warning = dropped > 0 ? `有 ${dropped} 条记录格式异常已跳过（其余正常加载）。` : undefined
  return { doc: { todos, reminders, settings: normalizeSettings(raw.settings) }, warning }
}

/** 兼容入口：只要文档（告警由 loadDocWithStatus 提供）。 */
export function loadDoc(file: string = todoDataFile()): PersistedTodoDoc {
  return loadDocWithStatus(file).doc
}

/** 损坏文件改名留底（绝不覆盖、绝不删除），随后以空清单继续。 */
function quarantineAndReset(file: string, reason: string): { doc: PersistedTodoDoc; warning: string } {
  const target = quarantine(file)
  const where = target === undefined ? '留底失败（原文件保持不动）' : `已留底为 ${basename(target)}`
  return { doc: emptyDoc(), warning: `待办数据文件损坏（${reason}），${where}；本次以空清单启动。` }
}

function quarantine(file: string): string | undefined {
  if (!existsSync(file)) return undefined
  const stamp = new Date().toISOString().replace(/[:]/g, '').replace(/\..*$/, '').replace('T', '-')
  let target = `${file}.corrupt-${stamp}`
  for (let i = 1; existsSync(target) && i < 1000; i += 1) target = `${file}.corrupt-${stamp}-${i}`
  try {
    renameSync(file, target)
    return target
  } catch {
    return undefined
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** 原子写持久化数据；失败返回告警文案（内存态照常工作，但界面必须看得见）。 */
export function saveDoc(doc: PersistedTodoDoc, file: string = todoDataFile()): string | undefined {
  try {
    mkdirSync(dirname(file), { recursive: true })
    const tmp = `${file}.tmp`
    writeFileSync(tmp, JSON.stringify(doc, null, 2), 'utf8')
    renameSync(tmp, file)
    return undefined
  } catch (error) {
    // 持久化失败不阻断内存态（提醒照常跑），但必须留痕 + 上报：静默失败等于数据悄悄丢。
    console.error('[dsh-todo-reminder] 写入失败，本次改动只在内存中:', file, error)
    return `写入待办数据失败（${describe(error)}），改动只保留在内存中。`
  }
}
