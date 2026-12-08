// 备份自检：.bak = 上一版、每日一份、超过 7 份按时间淘汰。
import { mkdtempSync, readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { saveDoc, emptyDoc } from '../lib/store.js'

const dir = mkdtempSync(join(tmpdir(), 'todo-bak-'))
const file = join(dir, 'todos.json')
const results = []
const check = (name, ok, detail) => results.push({ name, ok, detail })
const todo = (id, title) => ({ id, title, note: '', done: false, createdAt: 1, reminderStyle: 'info', confirmOnComplete: false, reminded: false })
const docWith = (...todos) => ({ ...emptyDoc(), todos })

// 1) 首次写入：没有上一版，不该凭空造 .bak
saveDoc(docWith(todo('a', '第一条')), file)
check('首次写入不产生 .bak', !readdirSync(dir).includes('todos.json.bak'), readdirSync(dir).join(','))
check('首次写入生成当日快照', readdirSync(join(dir, 'backups')).some((f) => /^todos-\d{4}-\d{2}-\d{2}\.json$/.test(f)), 'daily ok')

// 2) 第二次写入：.bak 必须是第一次的内容
saveDoc(docWith(todo('a', '第一条'), todo('b', '第二条')), file)
const bak = JSON.parse(readFileSync(join(dir, 'todos.json.bak'), 'utf8'))
const live = JSON.parse(readFileSync(file, 'utf8'))
check('.bak 是上一版（1 条）', bak.todos.length === 1 && bak.todos[0].title === '第一条', String(bak.todos.length))
check('正式文件是新版（2 条）', live.todos.length === 2, String(live.todos.length))
check('.bak 也带 schemaVersion', bak.schemaVersion === 3, String(bak.schemaVersion))

// 3) 淘汰：先塞 7 份旧快照，再写一次 → 仍只留 7 份且最旧的被删
const backups = join(dir, 'backups')
const seeded = ['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-04', '2020-01-05', '2020-01-06', '2020-01-07']
for (const day of seeded) writeFileSync(join(backups, `todos-${day}.json`), '{}', 'utf8')
saveDoc(docWith(todo('a', '第一条'), todo('b', '第二条'), todo('c', '第三条')), file)
const kept = readdirSync(backups).filter((f) => f.startsWith('todos-') && f.endsWith('.json')).sort()
check('只保留 7 份', kept.length === 7, kept.join(','))
check('最旧的 2020-01-01 已删除', !kept.includes('todos-2020-01-01.json'), kept.join(','))
check('今天那份在列', kept.some((f) => /^todos-\d{4}-\d{2}-\d{2}\.json$/.test(f)), kept.at(-1) ?? '')

// 4) 每日快照内容 = 最新写入
const today = kept.at(-1)
const snap = JSON.parse(readFileSync(join(backups, today), 'utf8'))
check('当日快照是本次写入的内容', snap.todos.length === 3, `snapshot=${snap.todos.length}`)

for (const r of results) console.log(`${r.ok ? '✅' : '❌'} ${r.name}${r.ok ? '' : '  ← ' + r.detail}`)
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} 通过`)
rmSync(dir, { recursive: true, force: true })
process.exit(failed === 0 ? 0 : 1)
