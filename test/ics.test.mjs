// ICS 自检：只导未完成且有截止时间的条目；VEVENT/VALARM 齐全；转义与折行合规。
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { TodoService } from '../lib/service.js'
import { buildCalendar } from '../lib/ics.js'

const results = []
const check = (name, ok, detail) => results.push({ name, ok, detail })

const dir = mkdtempSync(join(tmpdir(), 'todo-ics-'))
const service = new TodoService(join(dir, 'todos.json'))
const due = Date.UTC(2026, 11, 11, 1, 30, 0) // 2026-12-11 09:30 北京时间

const a = service.add({ title: '带逗号, 分号; 与反斜杠\\ 的标题', note: '第一行\n第二行', dueAt: due, reminderStyle: 'warning', confirmOnComplete: false })
service.add({ title: '没有截止时间', note: '', dueAt: undefined, reminderStyle: 'info', confirmOnComplete: false })
const c = service.add({ title: '已完成但有时间', note: '', dueAt: due, reminderStyle: 'info', confirmOnComplete: false })
service.complete(c.id)
service.add({ title: '很长的标题'.repeat(30), note: '', dueAt: due, reminderStyle: 'danger', confirmOnComplete: false })

const ics = buildCalendar(service.state().todos, { now: Date.UTC(2026, 11, 8, 0, 0, 0) })

check('是 VCALENDAR 且以 CRLF 结尾', ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'), ics.slice(0, 20))
check('含 VERSION/PRODID/CALNAME', ics.includes('VERSION:2.0') && ics.includes('PRODID:-//dsh-todo-reminder') && ics.includes('X-WR-CALNAME:'), 'header')
check('事件数 = 未完成且有截止时间（2 条）', (ics.match(/BEGIN:VEVENT/g) ?? []).length === 2, String((ics.match(/BEGIN:VEVENT/g) ?? []).length))
check('每事件一个 VALARM', (ics.match(/BEGIN:VALARM/g) ?? []).length === 2 && ics.includes('TRIGGER:PT0S') && ics.includes('ACTION:DISPLAY'), 'alarm')
check('跳过无截止时间的待办', !ics.includes('没有截止时间'), 'no-due skipped')
check('跳过已完成待办', !ics.includes('已完成但有时间'), 'done skipped')
check('DTSTART 用 UTC 且时间正确', ics.includes('DTSTART:20261211T013000Z'), 'dtstart')
check('UID 带头待办 id', ics.includes(`UID:${a.id}@dsh-todo-reminder`), 'uid')
check('逗号分号反斜杠已转义', ics.includes('带逗号\\, 分号\\; 与反斜杠\\\\'), 'escape')
check('换行转成 \\n 字面量', /DESCRIPTION:第一行\\n第二行/.test(ics), 'newline')
check('样式进 CATEGORIES', ics.includes('CATEGORIES:warning') && ics.includes('CATEGORIES:danger'), 'categories')
const overlong = ics.split('\r\n').filter((line) => Buffer.byteLength(line, 'utf8') > 75)
check('没有超过 75 字节的行（含中文折行）', overlong.length === 0, overlong.slice(0, 2).join(' / '))
check('折行续行以空格开头', /SUMMARY:很长的标题[^\r\n]*\r\n {1}/.test(ics), 'folded')
check('没有裸 LF（除折行外都用 CRLF）', !/[^\r]\n/.test(ics), 'crlf only')

for (const r of results) console.log(`${r.ok ? '✅' : '❌'} ${r.name}${r.ok ? '' : '  ← ' + r.detail}`)
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} 通过`)
rmSync(dir, { recursive: true, force: true })
process.exit(failed === 0 ? 0 : 1)
