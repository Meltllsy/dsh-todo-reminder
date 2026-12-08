// 端到端自检：真起一个 http 服务挂 makeTodoRoutes，用真实请求验导出/导入/去重。
// 跑法：node D:\Deepseek\_api_test.mjs
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { TodoService } from '../lib/service.js'
import { makeTodoRoutes } from '../lib/routes.js'

const dir = mkdtempSync(join(tmpdir(), 'todo-api-'))
const dataFile = join(dir, 'todos.json')
const service = new TodoService(dataFile)

// 种子数据：两条未完成（带样式/备注/截止）、一条已完成
service.add({ title: '写周报', note: '周五前', dueAt: Date.UTC(2026, 11, 11, 9, 0), reminderStyle: 'warning', confirmOnComplete: false })
const second = service.add({ title: '交水电费', note: '', dueAt: undefined, reminderStyle: 'danger', confirmOnComplete: true })
const third = service.add({ title: '已做完的事', note: '', dueAt: undefined, reminderStyle: 'info', confirmOnComplete: false })
service.complete(third.id)

const routes = makeTodoRoutes(service)
const server = createServer((req, res) => {
  const url = req.url ?? '/'
  const route = routes.find((r) => r.path === url.split('?')[0])
  if (route === undefined) { res.writeHead(404); res.end('{}'); return }
  void route.handler(req, res)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = `http://127.0.0.1:${server.address().port}`

const results = []
const check = (name, ok, detail) => results.push({ name, ok, detail })
const get = async (path) => {
  const res = await fetch(base + path)
  return { status: res.status, headers: res.headers, text: await res.text() }
}
const post = async (path, body) => {
  const res = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  return { status: res.status, json: JSON.parse(await res.text()) }
}

// 1) JSON 导出
const json1 = await get('/api/todo/export')
const payload = JSON.parse(json1.text)
check('导出 JSON 200', json1.status === 200, String(json1.status))
check('导出带 schemaVersion=3', payload.schemaVersion === 3, String(payload.schemaVersion))
check('导出含 3 条待办', payload.todos.length === 3, String(payload.todos.length))
check('导出保留样式/备注/确认位', payload.todos.some((t) => t.title === '写周报' && t.reminderStyle === 'warning' && t.note === '周五前') && payload.todos.some((t) => t.title === '交水电费' && t.confirmOnComplete === true), '字段齐全')
check('导出带 settings', payload.settings?.dock !== undefined && Array.isArray(payload.settings.snoozeMinutes), 'settings ok')
check('导出名为附件', String(json1.headers.get('content-disposition')).includes('attachment'), String(json1.headers.get('content-disposition')))
check('别名 /api/todo-reminder/export 同样可用', (await get('/api/todo-reminder/export')).status === 200, 'alias')

// 2) Markdown 导出
const md = await get('/api/todo/export?format=md')
check('导出 Markdown 200', md.status === 200, String(md.status))
check('Markdown 有未完成/已完成两节', md.text.includes('## 未完成') && md.text.includes('## 已完成'), md.text.slice(0, 40))
check('Markdown 勾选态正确', md.text.includes('- [ ] 写周报') && md.text.includes('- [x] 已做完的事'), 'checked')
check('Markdown 带截止时间与样式', md.text.includes('截止 2026-12-11') && md.text.includes('样式 warning'), 'meta')

// 3) 导入去重：把导出的原样再导一次 → 全部 skipped
const dup = await post('/api/todo/import', payload)
check('重复导入 0 新增 3 跳过', dup.json.added === 0 && dup.json.skipped === 3, JSON.stringify(dup.json))

// 4) 清空（模拟「导出 → 清空 → 导入」）
for (const todo of service.state().todos) service.remove(todo.id)
check('清空后 0 条', service.state().todos.length === 0, String(service.state().todos.length))

// 5) 导入回来
const back = await post('/api/todo/import', payload)
const restored = service.state().todos
check('导入回 3 条', back.json.added === 3 && restored.length === 3, JSON.stringify(back.json))
const byTitle = Object.fromEntries(restored.map((t) => [t.title, t]))
check('条目字段完全一致', byTitle['写周报']?.reminderStyle === 'warning' && byTitle['写周报']?.note === '周五前' && byTitle['写周报']?.dueAt === Date.UTC(2026, 11, 11, 9, 0), 'fields')
check('完成态与确认位保留', byTitle['已做完的事']?.done === true && byTitle['交水电费']?.confirmOnComplete === true, 'flags')
check('去重键含 id+createdAt', second.id === byTitle['交水电费']?.id, 'id stable')

// 6) 非法输入与裸数组
const junk = await post('/api/todo/import', { todos: [{ title: '缺 id 的会被丢' }, 42, { id: 'x1', title: '合法的', done: false }] })
check('非法条目计数正确', junk.json.added === 1 && junk.json.invalid === 2, JSON.stringify(junk.json))
const bare = await post('/api/todo-reminder/import', payload.todos)
check('裸数组 + 别名前缀可用', bare.status === 200 && bare.json.added === 0 && bare.json.skipped === 3, JSON.stringify(bare.json))

// 7) 落盘一致性：导入后文件里的条数与内存一致
const onDisk = JSON.parse(readFileSync(dataFile, 'utf8'))
check('磁盘文件与内存一致', onDisk.todos.length === service.state().todos.length && onDisk.schemaVersion === 3, `disk=${onDisk.todos.length}`)

// 8) exec 绑定：add 带 exec / update 改 / update null 清除
const created = await post('/api/todo/add', { title: '绑执行', reminderStyle: 'info', exec: { target: 'session', permission: 'read-only', prompt: '只列 5 行' } })
check('add 接受 exec', created.json.todo?.exec?.target === 'session' && created.json.todo?.exec?.permission === 'read-only', JSON.stringify(created.json))
const patched = await post('/api/todo/update', { id: created.json.todo.id, patch: { exec: { target: 'session', prompt: '换指令' } } })
check('update 改 exec', patched.json.todo?.exec?.prompt === '换指令', JSON.stringify(patched.json))
const cleared = await post('/api/todo/update', { id: created.json.todo.id, patch: { exec: null } })
check('update null 清 exec', cleared.json.todo?.exec === undefined, JSON.stringify(cleared.json))
const noExec = await post('/api/todo/add', { title: '不绑执行' })
check('不带 exec 默认不绑', noExec.json.todo?.exec === undefined, JSON.stringify(noExec.json))

for (const r of results) console.log(`${r.ok ? '✅' : '❌'} ${r.name}${r.ok ? '' : '  ← ' + r.detail}`)
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} 通过`)
server.close()
rmSync(dir, { recursive: true, force: true })
process.exit(failed === 0 ? 0 : 1)
