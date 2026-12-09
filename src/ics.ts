/**
 * ICS（RFC 5545）日历导出：未完成待办 → VEVENT + VALARM，供系统日历订阅。
 * 纯字符串拼装，只依赖 node: 内置模块；不引第三方日历库。
 * @module dsh-todo-reminder/ics
 */

import type { TodoItem } from './types.js'

/** 生成 ICS 的选项。 */
export interface CalendarOptions {
  /** 生成时间（默认 now），写进 DTSTAMP 与 X-WR-CALNAME 无关。 */
  now?: number
  /** 日历显示名。 */
  name?: string
}

/** 一行最长 75 个八位组，超出按 RFC 5545 折行（续行以一个空格开头）。 */
function fold(line: string): string {
  const bytes = Buffer.from(line, 'utf8')
  if (bytes.byteLength <= 75) return line
  const parts: string[] = []
  let start = 0
  let limit = 75
  while (start < bytes.byteLength) {
    let end = Math.min(start + limit, bytes.byteLength)
    // 不要把 UTF-8 多字节字符劈开：退到字符边界（首字节 11xxxxxx 之后的位置）。
    while (end < bytes.byteLength && end > start && (bytes[end] & 0xc0) === 0x80) end -= 1
    parts.push(bytes.subarray(start, end).toString('utf8'))
    start = end
    limit = 74 // 续行多一个前导空格，内容只有 74
  }
  return parts.join('\r\n ')
}

/** 转义 TEXT 值：反斜杠、分号、逗号、换行（裸 CR 也要转，否则能注入属性）。 */
function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

/** 可接受的时间范围：1970..2100 年，超出视为脏数据。 */
const TIME_MIN = 0
const TIME_MAX = 4102444800000 // 2100-01-01T00:00:00Z

function validTime(at: number | undefined): at is number {
  return typeof at === 'number' && Number.isFinite(at) && at >= TIME_MIN && at <= TIME_MAX
}

/** 毫秒 → UTC 时间戳 `YYYYMMDDTHHMMSSZ`；非法时间返回 undefined（宁可少一条，也不要生成 NaN）。 */
function stamp(at: number): string | undefined {
  if (!validTime(at)) return undefined
  const date = new Date(at)
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
}

/**
 * 把待办渲染成一份完整日历。
 * 只导出「未完成 + 有截止时间」的条目：没有截止时间的待办无法成为日历事件。
 */
export function buildCalendar(todos: readonly TodoItem[], options: CalendarOptions = {}): string {
  const now = options.now ?? Date.now()
  const name = options.name ?? '待办'
  const events: string[] = []

  for (const todo of todos) {
    if (todo.done || todo.dueAt === undefined) continue
    const start = stamp(todo.dueAt)
    // 时间戳必须两头都合法；DTEND 比 DTSTART 晚 1 分钟 —— 零长度事件在
    // 严格实现（部分 Exchange / Google 客户端）会被丢弃。
    const end = start === undefined ? undefined : stamp(todo.dueAt + 60_000)
    const nowStamp = stamp(now)
    if (start === undefined || end === undefined || nowStamp === undefined) continue
    events.push(
      'BEGIN:VEVENT',
      `UID:${escapeText(todo.id)}@dsh-todo-reminder`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${escapeText(todo.title)}`,
      ...(todo.note === '' ? [] : [`DESCRIPTION:${escapeText(todo.note)}`]),
      `CATEGORIES:${escapeText(todo.reminderStyle)}`,
      'TRANSP:TRANSPARENT',
      'STATUS:CONFIRMED',
      'BEGIN:VALARM',
      // 到点即提醒：订阅方（系统日历）负责弹通知，浏览器关着也有效。
      'TRIGGER:PT0S',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(todo.title)}`,
      'END:VALARM',
      'END:VEVENT',
    )
  }

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//dsh-todo-reminder//Todo Calendar//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(name)}`,
    'X-WR-TIMEZONE:UTC',
    'REFRESH-INTERVAL;VALUE=DURATION:PT5M',
    'X-PUBLISHED-TTL:PT5M',
    ...events,
    'END:VCALENDAR',
  ]
  // RFC 5545 要求 CRLF 行尾，末尾也要有一个。
  return `${lines.map(fold).join('\r\n')}\r\n`
}
