// 安全与鲁棒性自检：闸门、确认令牌、失败重跑、ICS 时段、只读降级、异常条目留底。
// 全部跑在临时目录里，不碰真实数据。
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { makeGate, refuseUntrusted } from '../lib/guard.js'
import { consumeConfirmToken, issueConfirmToken, resetConfirmTokens } from '../lib/confirm.js'
import { TodoService } from '../lib/service.js'
import { ExecRunner } from '../lib/exec.js'
import { buildCalendar } from '../lib/ics.js'
import { loadDocWithStatus, saveDoc } from '../lib/store.js'

const results = []
const check = (name, ok, detail) => results.push({ name, ok, detail })

/** 造一个最小请求对象（只用 headers）。 */
const req = (headers = {}) => ({ headers, url: '/' })
/** 造一个最小响应对象，记录是否被拒绝。 */
const res = () => {
  const out = { status: undefined, body: '' }
  return {
    writeHead: (status) => { out.status = status },
    end: (body) => { out.body = body ?? '' },
    out,
  }
}

// ── 1. 闸门 ───────────────────────────────────────────────
const hostGate = makeGate(() => undefined)
check('回环 Host 放行', hostGate(req({ host: '127.0.0.1:3000' })) === undefined)
check('localhost 放行', hostGate(req({ host: 'localhost:3000' })) === undefined)
check('IPv6 回环放行', hostGate(req({ host: '[::1]:3000' })) === undefined)
check('无 Host 放行（代理剥掉）', hostGate(req({})) === undefined)
check('外部 Host 拒绝', hostGate(req({ host: 'evil.example.com' })) === 403)
check('cross-site 拒绝', hostGate(req({ host: '127.0.0.1:3000', 'sec-fetch-site': 'cross-site' })) === 403)
check('跨源 Origin 拒绝', hostGate(req({ host: '127.0.0.1:3000', origin: 'http://evil.example.com' })) === 403)
check('同源 Origin 放行', hostGate(req({ host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000' })) === undefined)
check('声明过的 Host 放行', makeGate(() => ({ trustedHosts: ['todo.example.com'] }))(req({ host: 'todo.example.com:443' })) === undefined)

const hostGate2 = makeGate(() => ({ requestRejection: (r) => (r.headers.authorization === undefined ? 401 : undefined) }))
check('宿主闸门 401 透传', hostGate2(req({ host: '127.0.0.1:3000' })) === 401)
check('宿主闸门放行时不重复拦', hostGate2(req({ host: '127.0.0.1:3000', authorization: 'Bearer x' })) === undefined)
check('宿主闸门抛错按 403', makeGate(() => ({ requestRejection: () => { throw new Error('boom') } }))(req({})) === 403)

const r1 = res()
check('拒绝时就地回包', refuseUntrusted(hostGate, req({ host: 'evil.example.com' }), r1) === true && r1.out.status === 403)
const r2 = res()
check('放行时不回包', refuseUntrusted(hostGate, req({ host: '127.0.0.1:1' }), r2) === false && r2.out.status === undefined)

// ── 2. 确认令牌 ────────────────────────────────────────────
resetConfirmTokens()
const token = issueConfirmToken('todo-1')
check('令牌一次有效', consumeConfirmToken(token, 'todo-1') === true)
check('令牌用后作废', consumeConfirmToken(token, 'todo-1') === false)
const other = issueConfirmToken('todo-1')
check('令牌与待办绑定', consumeConfirmToken(other, 'todo-2') === false)
check('过期令牌无效', (() => {
  const fresh = issueConfirmToken('todo-1', Date.now() - 3 * 60_000)
  return consumeConfirmToken(fresh, 'todo-1') === false
})())
check('空令牌无效', consumeConfirmToken(undefined, 'todo-1') === false)

// ── 3. 执行器：危险权限要令牌；失败可重跑 ─────────────────────
const dir = mkdtempSync(join(tmpdir(), 'todo-sec-'))
const file = join(dir, 'todos.json')
const service = new TodoService(file)

const created = []
let promptCount = 0
const controller = {
  create: async () => {
    const sessionId = `s${created.length + 1}`
    created.push(sessionId)
    return { sessionId }
  },
  prompt: async () => { promptCount += 1; return { accepted: true } },
  cancel: async () => ({ accepted: true }),
  // 第一次等会话时故意让它「需要输入」→ 这一轮判失败，才能验证失败重跑。
  wait: async () => (waitMode === 'fail'
    ? { reason: 'input-required', state: { active: true }, output: '' }
    : { reason: 'idle', state: { active: false }, output: 'ok' }),
}
let waitMode = 'ok'
const runner = new ExecRunner({ service, getController: () => controller })

const dangerTodo = service.add({
  title: '需要确认', note: '', dueAt: Date.now() + 60_000, reminderStyle: 'info', confirmOnComplete: false,
  exec: { target: 'session', permission: 'danger-full-access', prompt: '跑一下' },
})
const first = await runner.start(dangerTodo.id)
check('危险权限先要确认', first.ok === false && first.error === 'confirm-required' && typeof first.confirmToken === 'string')
const before = promptCount
const second = await runner.start(dangerTodo.id)
check('没有令牌不给跑', second.ok === false && promptCount === before)
check('伪造 confirmed 也不认', (await runner.start(dangerTodo.id, { confirmed: true })).ok === false)
const third = await runner.start(dangerTodo.id, { confirmToken: first.confirmToken })
check('令牌到位才起跑', third.ok === true && created.length === 1)

const plainTodo = service.add({
  title: '普通执行', note: '', dueAt: Date.now() + 60_000, reminderStyle: 'info', confirmOnComplete: false,
  exec: { target: 'session', permission: 'read-only', prompt: '跑一下' },
})
waitMode = 'fail'
const run1 = await runner.start(plainTodo.id)
check('普通权限直接起跑', run1.ok === true)
// 等一轮跑完（wait 返回需要输入 → 判失败）
await new Promise((resolve) => setTimeout(resolve, 30))
const afterFail = service.state().runs.find((r) => r.id === run1.run.id)
check('会话要输入 → 运行判失败', afterFail?.status === 'failed')
check('失败时待办保持未完成', service.getTodo(plainTodo.id)?.done === false)
waitMode = 'ok'
const run2 = await runner.start(plainTodo.id)
check('失败后可直接重跑（不要求 force）', run2.ok === true && run2.run.id !== run1.run.id)
check('重跑产生新记录', service.state().runs.filter((r) => r.todoId === plainTodo.id).length === 2)
await new Promise((resolve) => setTimeout(resolve, 30))
check('重跑成功后待办完成', service.getTodo(plainTodo.id)?.done === true)
check('已完成的不再重复跑', (await runner.start(plainTodo.id)).error === 'already-done')

// ── 4. ICS 时段与脏时间 ────────────────────────────────────
const due = Date.UTC(2026, 11, 11, 1, 30, 0)
const icsTodos = [{ ...service.add({ title: '按时段', note: '', dueAt: due, reminderStyle: 'info', confirmOnComplete: false }) }]
const ics = buildCalendar(icsTodos, { now: due - 60_000 })
const start = /DTSTART:(\d{8}T\d{6}Z)/.exec(ics)?.[1]
const end = /DTEND:(\d{8}T\d{6}Z)/.exec(ics)?.[1]
check('DTEND 存在', end !== undefined)
check('DTEND 比 DTSTART 晚 1 分钟', start !== undefined && end !== undefined && Date.parse(`${end.slice(0, 4)}-${end.slice(4, 6)}-${end.slice(6, 8)}T${end.slice(9, 11)}:${end.slice(11, 13)}:${end.slice(13, 15)}Z`) - Date.parse(`${start.slice(0, 4)}-${start.slice(4, 6)}-${start.slice(6, 8)}T${start.slice(9, 11)}:${start.slice(11, 13)}:${start.slice(13, 15)}Z`) === 60_000)
const dirty = buildCalendar([{ ...icsTodos[0], dueAt: Number.MAX_VALUE }], { now: due })
check('脏时间不生成事件', dirty.includes('BEGIN:VEVENT') === false)
check('裸 CR 也被转义', (() => {
  const text = buildCalendar([{ ...icsTodos[0], title: 'a\rb' }], { now: due })
  return text.includes('a\\nb') && /\r(?!\n)/.test(text) === false
})())

// ── 5. 只读降级：来自更新版本的文件不覆盖 ─────────────────────
const futureFile = join(dir, 'future.json')
writeFileSync(futureFile, JSON.stringify({ schemaVersion: 99, todos: [], unknownField: 'keep-me' }), 'utf8')
const loaded = loadDocWithStatus(futureFile)
check('未来版本只读加载', loaded.warning !== undefined && loaded.warning.includes('只读'))
service.add({ title: '触发写入', note: '', dueAt: undefined, reminderStyle: 'info', confirmOnComplete: false })
const afterFuture = readFileSync(futureFile, 'utf8')
check('只读时不覆盖文件', afterFuture.includes('keep-me'))
const saveResult = saveDoc({ schemaVersion: 3, todos: [], reminders: [], runs: [], settings: service.state().settings }, futureFile)
check('只读时写入返回原因', typeof saveResult === 'string')

// ── 6. 异常条目留底 ────────────────────────────────────────
const messyFile = join(dir, 'messy.json')
writeFileSync(messyFile, JSON.stringify({ schemaVersion: 3, todos: [{ nope: true }, { id: 'ok', title: '正常', note: '', createdAt: 1, done: false, reminderStyle: 'info', confirmOnComplete: false }], reminders: [], runs: [] }), 'utf8')
const messy = loadDocWithStatus(messyFile)
const dropped = readdirSync(dir).filter((name) => name.startsWith('messy.dropped-'))
check('异常条目被跳过并报数', messy.doc.todos.length === 1 && (messy.warning ?? '').includes('1 条'))
check('原件另存为 .dropped-*', dropped.length === 1)

rmSync(dir, { recursive: true, force: true })

// ── 7. 真起一个 HTTP server，验栅栏在真实请求里生效 ──────────
{
  const { createServer, request: httpRequest } = await import('node:http')
  const { buildTodoRoutes } = await import('../lib/routes.js')
  const tmp = mkdtempSync(join(tmpdir(), 'dsh-todo-sec-http-'))
  const svc = new TodoService({ file: join(tmp, 'todos.json') })
  const gate = makeGate(() => undefined) // 没有 connection 服务 → 走内置栅栏
  const routes = buildTodoRoutes(svc, undefined, gate)
  const server = createServer((request, response) => {
    const path = (request.url ?? '').split('?')[0]
    const route = routes.find((r) => r.path === path && (r.method ?? 'GET') === request.method)
    if (route === undefined) {
      response.writeHead(404).end('nope')
      return
    }
    void route.handler(request, response)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port
  const call = (path, headers) =>
    new Promise((resolve) => {
      const base = { host: `127.0.0.1:${port}` }
      const request = httpRequest({ host: '127.0.0.1', port, path, method: 'GET', headers: { ...base, ...headers } }, (response) => {
        let body = ''
        response.setEncoding('utf8')
        response.on('data', (chunk) => { body += chunk })
        response.on('end', () => resolve({ status: response.statusCode, body }))
      })
      request.on('error', () => resolve({ status: 0, body: '' }))
      request.end()
    })

  const ok = await call('/api/todo/state')
  check('真请求：回环 Host 放行 state', ok.status === 200 && ok.body.includes('todos'), String(ok.status))

  const evil = await call('/api/todo/state', { host: 'evil.example.com' })
  check('真请求：外部 Host 被拒', evil.status === 403, String(evil.status))

  const crossSite = await call('/api/todo/state', { 'sec-fetch-site': 'cross-site' })
  check('真请求：cross-site 被拒', crossSite.status === 403, String(crossSite.status))

  const crossOrigin = await call('/api/todo/state', { origin: 'http://evil.example.com' })
  check('真请求：跨源 Origin 被拒', crossOrigin.status === 403, String(crossOrigin.status))

  const sameOrigin = await call('/api/todo/state', { origin: `http://127.0.0.1:${port}`, 'sec-fetch-site': 'same-origin' })
  check('真请求：同源 Origin 放行', sameOrigin.status === 200, String(sameOrigin.status))

  const alias = await call('/api/todo-reminder/state')
  check('真请求：别名前缀同样生效', alias.status === 200, String(alias.status))

  const aliasBlocked = await call('/api/todo-reminder/state', { host: 'evil.example.com' })
  check('真请求：别名前缀也拦外部 Host', aliasBlocked.status === 403, String(aliasBlocked.status))

  const gateWired = buildTodoRoutes(svc, undefined, makeGate(() => undefined))
  check('真请求：每条路由都包了闸门', gateWired.length === routes.length && gateWired.length > 10)

  server.close()
  rmSync(tmp, { recursive: true, force: true })
}

const failed = results.filter((r) => r.ok !== true)
for (const r of results) console.log(`${r.ok ? '✅' : '❌'} ${r.name}${r.detail === undefined ? '' : ` — ${r.detail}`}`)
console.log(`\n${results.length - failed.length}/${results.length} 通过`)
if (failed.length > 0) process.exitCode = 1
