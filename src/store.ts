/**
 * 磁盘持久化：todo + 提醒事件 + 设置写一份 JSON 到 $DSH_HOME/todo-reminder/todos.json。
 * 原子写（tmp + rename）、容错读（损坏 → 先把原件改名留底，再以空清单启动）。
 * 结构升级走 `schemaVersion` + 迁移链：读到旧文件先逐级升到当前版本，再原子写回。
 * 只依赖 node: 内置模块。
 * @module dsh-todo-reminder/store
 */

import { closeSync, copyFileSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { homedir } from 'node:os'
import { clampNumber, coerceExecConfig, DEFAULT_TODO_SETTINGS, isReminderStyle, MAX_RUNS_KEPT, REMINDER_STYLES, sanitizeMinutesList, type DockSettings, type ExecRun, type ExecStatus, type ReminderEvent, type ReminderStyle, type SoundSettings, type TodoItem, type TodoSettings } from './types.js'

/** 当前持久化结构版本：加字段或改语义时 +1，并在 MIGRATIONS 里补一级。 */
export const SCHEMA_VERSION = 3

/** 持久化文档形态。 */
export interface PersistedTodoDoc {
  schemaVersion: number
  todos: TodoItem[]
  reminders: ReminderEvent[]
  runs: ExecRun[]
  settings: TodoSettings
}

/** 一级迁移：把 vN 的原始 JSON 变成 vN+1。只做结构搬运，字段容错交给 normalize*。 */
type Migration = (raw: Record<string, unknown>) => Record<string, unknown>

/**
 * 迁移链表：键是「源版本」。
 * v1 = 没有 schemaVersion 字段的时代，数据形态与 v2 相同，只补版本号。
 * v2 → v3 = 引入「绑定执行」（exec 配置 + 执行记录）；旧文件只是没有这些字段。
 */
const MIGRATIONS: Record<number, Migration> = {
  1: (raw) => ({ ...raw, schemaVersion: 2 }),
  2: (raw) => ({ ...raw, schemaVersion: 3 }),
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
  const exec = coerceExecConfig(raw.exec)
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
    ...(exec === undefined ? {} : { exec }),
  }
}

/** 归一化一条执行记录（历史数据，读不出来就丢，绝不伪造）。 */
function normalizeRun(raw: Record<string, unknown>): ExecRun | undefined {
  if (typeof raw.id !== 'string' || raw.id === '') return undefined
  if (typeof raw.todoId !== 'string') return undefined
  const status = raw.status
  const allowed: ExecStatus[] = ['running', 'done', 'failed', 'cancelled']
  const state: ExecStatus = typeof status === 'string' && (allowed as string[]).includes(status) ? status as ExecStatus : 'failed'
  return {
    id: raw.id,
    todoId: raw.todoId,
    title: typeof raw.title === 'string' ? raw.title : '',
    key: typeof raw.key === 'string' ? raw.key : '',
    startedAt: finiteNum(raw.startedAt) ?? Date.now(),
    finishedAt: finiteNum(raw.finishedAt),
    sessionId: typeof raw.sessionId === 'string' ? raw.sessionId : undefined,
    taskId: typeof raw.taskId === 'string' ? raw.taskId : undefined,
    status: state,
    summary: typeof raw.summary === 'string' ? raw.summary : undefined,
    error: typeof raw.error === 'string' ? raw.error : undefined,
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

  if (typeof record.execAnchorSessionId === 'string' && record.execAnchorSessionId !== '') {
    base.execAnchorSessionId = record.execAnchorSessionId
  }

  if (typeof record.execAnchors === 'object' && record.execAnchors !== null && !Array.isArray(record.execAnchors)) {
    const anchors: Record<string, string> = {}
    for (const [key, value] of Object.entries(record.execAnchors as Record<string, unknown>)) {
      if (typeof value === 'string' && value !== '') anchors[key] = value
    }
    if (Object.keys(anchors).length > 0) base.execAnchors = anchors
  }

  return base
}

/**
 * 把外部 JSON 里的待办数组转成合法条目（导入用）。
 * 与读盘同一条容错路径：字段缺失照常补默认，整条不像待办才计入 invalid。
 */
export function coerceTodos(raw: unknown): { todos: TodoItem[]; invalid: number } {
  const list = Array.isArray(raw) ? raw : []
  const todos: TodoItem[] = []
  let invalid = 0
  for (const entry of list) {
    const item = typeof entry === 'object' && entry !== null ? normalizeTodo(entry as Record<string, unknown>) : undefined
    if (item === undefined) invalid += 1
    else todos.push(item)
  }
  return { todos, invalid }
}

export function emptyDoc(): PersistedTodoDoc {
  // 深拷贝：浅拷贝会让嵌套对象与 DEFAULT_TODO_SETTINGS 共享引用，写设置将污染默认常量。
  return { schemaVersion: SCHEMA_VERSION, todos: [], reminders: [], runs: [], settings: normalizeSettings(undefined) }
}

/**
 * 读取持久化数据；缺失 → 空。
 * 损坏时**先把原件改名留底**（`todos.json.corrupt-<时间戳>`）再返回空清单 +
 * warning —— 否则下一次写入会把用户唯一的原件覆盖成空，等于静默丢数据。
 * @returns 文档 + 可选的非致命告警文案。
 */
export function loadDocWithStatus(file: string = todoDataFile()): { doc: PersistedTodoDoc; warning?: string; migratedFrom?: number } {
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch (error) {
    // 首次运行：文件不存在是正常状态，不算告警。
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { doc: emptyDoc() }
    return { doc: emptyDoc(), warning: `读取待办数据失败：${describe(error)}` }
  }
  // 记事本 / 某些编辑器会写 BOM：留着它 JSON.parse 必炸，整份数据会被误判损坏。
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (error) {
    return quarantineAndReset(file, `JSON 解析失败（${describe(error)}）`)
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return quarantineAndReset(file, '顶层不是对象')
  }

  const raw = parsed as Record<string, unknown>
  const from = schemaVersionOf(raw)

  // 比当前版本新的文件：不认识的字段一旦写回就永久消失，所以整份进入只读。
  if (from > SCHEMA_VERSION) {
    readOnlyReason = `数据文件来自更新的插件版本（v${from}），已只读加载以免覆盖未知字段；请升级插件或先备份 ${basename(file)}。`
    const normalized = normalizeDoc(raw)
    return {
      doc: normalized.doc,
      warning: `${readOnlyReason}${normalized.warning === undefined ? '' : `；${normalized.warning}`}`,
    }
  }
  readOnlyReason = undefined

  const chain = runMigrations(raw, from)
  const normalized = normalizeDoc(chain.raw)
  // 有条目被丢弃时把原件另存一份：否则两代写入之后，被丢的那几条就真的没了。
  if (normalized.dropped > 0) quarantineDropped(file)
  // 已是当前版本，或迁移链缺级（缺级时绝不写回，否则会把没升到位的文件标成新版本）。
  if (from === SCHEMA_VERSION || !chain.complete) {
    return { doc: normalized.doc, ...(normalized.warning === undefined ? {} : { warning: normalized.warning }) }
  }

  // 旧文件：迁移后立刻原子写回，省得每次启动都重算一遍。
  // 迁移前把原件留一份（只留一次）：万一升级有问题，这就是回退点。
  try {
    const snapshot = `${file}.pre-v${from}.bak`
    if (!existsSync(snapshot)) copyFileSync(file, snapshot)
  } catch (error) {
    console.warn('[dsh-todo-reminder] 迁移前留底失败（继续迁移）:', error)
  }
  const writeFailure = saveDoc(normalized.doc, file)
  const notices = [`数据已从 v${from} 迁移到 v${SCHEMA_VERSION}`]
  if (writeFailure !== undefined) notices.push(`写回失败：${writeFailure}`)
  if (normalized.warning !== undefined) notices.push(normalized.warning)
  return { doc: normalized.doc, warning: `${notices.join('；')}。`, migratedFrom: from }
}

/** 读文件里的结构版本；没有该字段 = v1（0.3.x 时代）。 */
function schemaVersionOf(raw: Record<string, unknown>): number {
  const value = raw.schemaVersion
  return typeof value === 'number' && Number.isFinite(value) && value >= 1 ? Math.floor(value) : 1
}

/** 逐级执行迁移；缺级时原样返回并标记 incomplete。 */
function runMigrations(raw: Record<string, unknown>, from: number): { raw: Record<string, unknown>; complete: boolean } {
  let current = raw
  for (let version = from; version < SCHEMA_VERSION; version += 1) {
    const step = MIGRATIONS[version]
    if (step === undefined) return { raw, complete: false }
    current = step(current)
  }
  return { raw: current, complete: true }
}

/** 原始 JSON → 内存文档（字段级容错：能读的留下，读不了的跳过并报数）。 */
function normalizeDoc(raw: Record<string, unknown>): { doc: PersistedTodoDoc; warning?: string; dropped: number } {
  const rawTodos = Array.isArray(raw.todos) ? raw.todos : []
  const rawReminders = Array.isArray(raw.reminders) ? raw.reminders : []
  const rawRuns = Array.isArray(raw.runs) ? raw.runs : []
  const todos = rawTodos.map((t) => normalizeTodo(t as Record<string, unknown>)).filter((t): t is TodoItem => t !== undefined)
  const reminders = rawReminders.map((r) => normalizeReminder(r as Record<string, unknown>)).filter((r): r is ReminderEvent => r !== undefined)
  const runs = rawRuns
    .map((r) => normalizeRun(r as Record<string, unknown>))
    .filter((r): r is ExecRun => r !== undefined)
    .slice(-MAX_RUNS_KEPT)

  // 结构合法但有条目被丢弃（字段缺失 / 类型不对）：保留能读的部分，并如实报数。
  const dropped = rawTodos.length - todos.length + (rawReminders.length - reminders.length)
  const warning = dropped > 0 ? `有 ${dropped} 条记录格式异常已跳过（原件已另存，见数据目录里的 .dropped-* 文件）。` : undefined
  // 内存里永远是当前版本的结构。
  return {
    doc: { schemaVersion: SCHEMA_VERSION, todos, reminders, runs, settings: normalizeSettings(raw.settings) },
    ...(warning === undefined ? {} : { warning }),
    dropped,
  }
}

/** 有条目被跳过时，把整份原件另存成 `.dropped-<时间戳>.json`（只留一次）。 */
function quarantineDropped(file: string): void {
  try {
    if (!existsSync(file)) return
    const dir = dirname(file)
    const prefix = `${basename(file, '.json')}.dropped-`
    const existing = readdirSync(dir).filter((name) => name.startsWith(prefix))
    if (existing.length > 0) return
    const stamp = new Date().toISOString().replace(/[:]/g, '').replace(/\..*$/, '').replace('T', '-')
    copyFileSync(file, join(dir, `${prefix}${stamp}.json`))
  } catch (error) {
    console.warn('[dsh-todo-reminder] 异常条目留底失败（不影响加载）:', error)
  }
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

/** 只读原因：数据文件来自更新的插件版本时为非 undefined，此后一切写入都被拒。 */
let readOnlyReason: string | undefined

/** 当前存储是否处于只读降级（供界面提示用）。 */
export function readOnlyState(): string | undefined {
  return readOnlyReason
}

/** 原子写持久化数据；失败返回告警文案（内存态照常工作，但界面必须看得见）。 */
export function saveDoc(doc: PersistedTodoDoc, file: string = todoDataFile()): string | undefined {
  // 只读闸门：比当前插件更新的文件，写回会把不认识的字段整段抹掉。
  if (readOnlyReason !== undefined) return readOnlyReason
  try {
    mkdirSync(dirname(file), { recursive: true })
    // tmp 名带 pid + 时间戳：两个写入者共用一个 `<file>.tmp` 会互相截断。
    const tmp = `${file}.tmp-${process.pid}-${Date.now()}`
    // 落盘时永远标记当前版本：迁移过或没迁移过，写出来的都是最新结构。
    const text = JSON.stringify({ ...doc, schemaVersion: SCHEMA_VERSION }, null, 2)
    writeFileSync(tmp, text, 'utf8')
    // fsync 再 rename：否则掉电后可能出现「文件名换了、内容还是旧的」。
    const fd = openSync(tmp, 'r+')
    try {
      fsyncSync(fd)
    } finally {
      closeSync(fd)
    }
    // 覆盖之前先留一份上一版：备份失败绝不能拖垮这次写入。
    keepPrevious(file)
    renameSync(tmp, file)
    keepDaily(file)
    return undefined
  } catch (error) {
    // 持久化失败不阻断内存态（提醒照常跑），但必须留痕 + 上报：静默失败等于数据悄悄丢。
    console.error('[dsh-todo-reminder] 写入失败，本次改动只在内存中:', file, error)
    return `写入待办数据失败（${describe(error)}），改动只保留在内存中。`
  }
}

/** 每日备份保留份数。 */
const DAILY_BACKUP_KEEP = 7

/** `todos.json` → `todos.json.bak`（永远是「上一次成功写入」的内容，一键回退一格）。 */
function keepPrevious(file: string): void {
  try {
    if (!existsSync(file)) return
    copyFileSync(file, `${file}.bak`)
  } catch (error) {
    console.warn('[dsh-todo-reminder] 上一版备份失败（不影响本次写入）:', error)
  }
}

/** 每天一份快照：`backups/todos-YYYY-MM-DD.json`，只留最近 7 份。 */
function keepDaily(file: string): void {
  try {
    const dir = join(dirname(file), 'backups')
    mkdirSync(dir, { recursive: true })
    const prefix = `${basename(file, '.json')}-`
    const date = new Date()
    const pad = (value: number): string => String(value).padStart(2, '0')
    const name = `${prefix}${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`
    copyFileSync(file, join(dir, name))

    const snapshots = readdirSync(dir).filter((entry) => entry.startsWith(prefix) && entry.endsWith('.json')).sort()
    // 文件名里是 ISO 日期，字符串排序即时间排序；超出的从最旧删起。
    for (const stale of snapshots.slice(0, Math.max(0, snapshots.length - DAILY_BACKUP_KEEP))) {
      try {
        unlinkSync(join(dir, stale))
      } catch (error) {
        console.warn('[dsh-todo-reminder] 旧备份删除失败:', stale, error)
      }
    }
  } catch (error) {
    console.warn('[dsh-todo-reminder] 每日备份失败（不影响本次写入）:', error)
  }
}
