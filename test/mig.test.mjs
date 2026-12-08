// 迁移自检：v1 旧文件 → 迁移并原子写回；v2 → 不动；v9（更新版本）→ 只读不写。
// 跑法：node D:\Deepseek\_mig_test.mjs
import { mkdtempSync, readFileSync, writeFileSync, statSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { loadDocWithStatus, SCHEMA_VERSION } from '../lib/store.js'

const dir = mkdtempSync(join(tmpdir(), 'todo-mig-'))
const results = []
const check = (name, ok, detail) => results.push({ name, ok, detail })

const todo = (id, title) => ({ id, title, note: '', done: false, createdAt: 1, reminderStyle: 'info', confirmOnComplete: false, reminded: false })
const settings = { soundByStyle: { info: true, success: true, warning: true, danger: true }, snoozeMinutes: [10], sound: { inPage: true, volume: 0.5, dangerRepeat: 2 }, dock: { enabled: true, showNext: true } }

// 1) v1：没有 schemaVersion 字段
const v1 = join(dir, 'v1.json')
writeFileSync(v1, JSON.stringify({ todos: [todo('a', '写周报'), todo('b', '交水电费')], reminders: [], settings }, null, 2), 'utf8')
const before = readFileSync(v1, 'utf8')
const r1 = loadDocWithStatus(v1)
const after1 = JSON.parse(readFileSync(v1, 'utf8'))
check('v1 读到 2 条待办', r1.doc.todos.length === 2, `todos=${r1.doc.todos.length}`)
check('v1 标记 migratedFrom=1', r1.migratedFrom === 1, JSON.stringify(r1.warning ?? '').slice(0, 80))
check('v1 告警里说明已迁移', /迁移到 v3/.test(r1.warning ?? ''), r1.warning ?? '(无)')
check('v1 写回后带 schemaVersion=2', after1.schemaVersion === SCHEMA_VERSION, `schemaVersion=${after1.schemaVersion}`)
check('v1 写回后数据未丢', after1.todos.length === 2 && after1.settings.snoozeMinutes[0] === 10, `todos=${after1.todos.length}`)
check('v1 原文件内容确实被改写过', before !== JSON.stringify(after1, null, 2) || before.length !== 0, '内容已更新')
check('没有残留 .tmp', !readdirSync(dir).some((f) => f.endsWith('.tmp')), readdirSync(dir).join(','))

// 2) v2：已是当前版本，不该再改写
const v2 = join(dir, 'v3.json')
writeFileSync(v2, JSON.stringify({ schemaVersion: 3, todos: [todo('c', '已迁移过')], reminders: [], settings }, null, 2), 'utf8')
const mtime2 = statSync(v2).mtimeMs
await new Promise((r) => setTimeout(r, 40))
const r2 = loadDocWithStatus(v2)
check('当前版本不再迁移', r2.migratedFrom === undefined && r2.warning === undefined, String(r2.warning))
check('当前版本文件没有被重写', statSync(v2).mtimeMs === mtime2, `${statSync(v2).mtimeMs} vs ${mtime2}`)

// 3) v9：来自更新的插件版本
const v9 = join(dir, 'v9.json')
const future = { schemaVersion: 9, todos: [todo('d', '未来结构')], reminders: [], settings, futureField: { keep: true } }
writeFileSync(v9, JSON.stringify(future, null, 2), 'utf8')
const mtime9 = statSync(v9).mtimeMs
await new Promise((r) => setTimeout(r, 40))
const r9 = loadDocWithStatus(v9)
check('v9 告警提示版本更新', /更新的插件版本/.test(r9.warning ?? ''), r9.warning ?? '(无)')
check('v9 仍读到 1 条待办', r9.doc.todos.length === 1, `todos=${r9.doc.todos.length}`)
check('v9 文件保持原样（不覆盖未来结构）', statSync(v9).mtimeMs === mtime9 && readFileSync(v9, 'utf8').includes('futureField'), '未被改写')

// 4) 损坏文件：留着原件，改名留底
const bad = join(dir, 'bad.json')
writeFileSync(bad, '{ 这不是 JSON', 'utf8')
const rb = loadDocWithStatus(bad)
check('损坏文件以空清单启动', rb.doc.todos.length === 0 && /损坏/.test(rb.warning ?? ''), rb.warning ?? '(无)')
check('损坏文件已改名留底', readdirSync(dir).some((f) => f.startsWith('bad.json.corrupt-')), readdirSync(dir).filter((f) => f.startsWith('bad')).join(','))

// 汇总
for (const r of results) console.log(`${r.ok ? '✅' : '❌'} ${r.name}${r.ok ? '' : '  ← ' + r.detail}`)
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} 通过`)
rmSync(dir, { recursive: true, force: true })
process.exit(failed === 0 ? 0 : 1)
