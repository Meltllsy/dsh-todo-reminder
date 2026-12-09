/**
 * 执行闭环自检（host 半，不需要真 DSH）：用假 sessionController 验证
 * 幂等 / 单日上限 / 危险权限确认 / 成功回写 / 失败不回写 / 取消 / 降级。
 * 跑法：node D:\Deepseek\_exec_test.mjs
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { TodoService } from '../lib/service.js'
import { ExecRunner, extractSummary } from '../lib/exec.js'
process.env.DSH_HOME = mkdtempSync(join(tmpdir(), 'dsh-home-'))
// TODO_TEST_HOME

let pass = 0
const fails = []
function check(name, ok, detail = '') {
  if (ok) { pass += 1; return }
  fails.push(name + (detail ? ' :: ' + detail : ''))
}

const dir = mkdtempSync(join(tmpdir(), 'todo-exec-'))
const dataFile = join(dir, 'todos.json')

let fileNo = 0
function fresh(controller) {
  const file = join(dir, 'todos-' + fileNo++ + '.json')
  const service = new TodoService(file)
  const runner = new ExecRunner({ service, getController: () => controller })
  return { service, runner, file }
}

function fake({ reason = 'idle', output = [{ text: '列出完成：src 下最大 5 个文件是 …' }], active = false, failCreate = false, failWait = false, hang = false, strictSignal = false } = {}) {
  const calls = { create: 0, prompt: 0, wait: 0, cancel: 0, prompts: [], signals: 0 }
  // 真宿主的方法签名是 (request, signal)，实现里直接 signal.throwIfAborted()；
  // strictSignal 复刻这个契约，防止我们再把 signal 丢掉。
  const needSignal = (signal) => {
    if (!strictSignal) return
    signal.throwIfAborted()
    calls.signals += 1
  }
  return {
    calls,
    async create(_input, signal) {
      needSignal(signal)
      calls.create += 1
      if (failCreate) throw new Error('create boom')
      return { sessionId: 's-1' }
    },
    async prompt(input, signal) {
      needSignal(signal)
      calls.prompt += 1
      calls.prompts.push(input.content[0].text)
      return { accepted: true }
    },
    async wait(_input, signal) {
      needSignal(signal)
      calls.wait += 1
      if (failWait) throw new Error('wait boom')
      // hang：模拟会话一直在跑，wait 永不返回，直到被取消
      if (hang) return new Promise(() => {})
      return { reason, state: { active }, output }
    },
    async cancel() { calls.cancel += 1; return {} },
  }
}

/** 等到该 run 离开 running（后台 awaitCompletion 是异步的）。 */
async function settled(service, runId, tries = 60) {
  for (let i = 0; i < tries; i += 1) {
    const run = service.state().runs.find((r) => r.id === runId)
    if (run !== undefined && run.status !== 'running') return run
    await new Promise((r) => setTimeout(r, 10))
  }
  return service.state().runs.find((r) => r.id === runId)
}

// ① 成功路径：建会话 → 投喂 → 静默 → 待办完成 + 摘要
{
  const controller = fake()
  const { service, runner } = fresh(controller)
  const todo = service.add({ title: '列出 src 下最大的 5 个文件', dueAt: Date.now() + 60_000, exec: { target: 'session', workspaceId: 'w1', permission: 'read-only', prompt: '只看 src' } })
  check('支持执行（有控制器）', runner.available() === true)
  const result = await runner.start(todo.id)
  check('起跑成功', result.ok === true, JSON.stringify(result))
  check('会话 id 回填', result.run?.sessionId === 's-1')
  check('prompt 带待办标题', controller.calls.prompts[0]?.includes('列出 src 下最大的 5 个文件') === true)
  check('prompt 带附加指令', controller.calls.prompts[0]?.includes('只看 src') === true)
  const run = await settled(service, result.run.id)
  check('终态 done', run?.status === 'done', JSON.stringify(run))
  check('摘要写回', typeof run?.summary === 'string' && run.summary.length > 0)
  check('待办被置完成', service.getTodo(todo.id)?.done === true)

  // ② 幂等：同一到期点不重复起跑
  const again = await runner.start(todo.id)
  check('已完成不再跑', again.ok === false && again.error === 'already-done', JSON.stringify(again))
}

// ③ 幂等（未完成场景）：同一到期点已跑过 → already-ran；force 可再跑
{
  const controller = fake({ reason: 'input-required' })
  const { service, runner } = fresh(controller)
  const todo = service.add({ title: '等你回答的活', dueAt: 1_700_000_000_000, exec: { target: 'session', prompt: '干活' } })
  const first = await runner.start(todo.id)
  const run = await settled(service, first.run.id)
  check('input-required 判失败', run?.status === 'failed' && String(run.error).includes('等你回答'))
  check('失败时待办保持未完成', service.getTodo(todo.id)?.done === false)
  // 语义变更（0.5.0 修）：失败后允许直接重跑，不再要求 force —— 这正是
  // 文档承诺的"重开再点一次即可"。
  const second = await runner.start(todo.id)
  check('失败后可直接重跑', second.ok === true && second.run.id !== run.id, JSON.stringify(second))
  // 并发守卫单独验：用会一直挂住的 wait，让 run 保持 running。
  {
    const holding = fake({ hang: true })
    const ctx2 = fresh(holding)
    const slow = ctx2.service.add({ title: '挂住', exec: { target: 'session', prompt: 'x' } })
    const first = await ctx2.runner.start(slow.id)
    check('挂住的 run 处于 running', first.ok === true && first.run.status === 'running')
    const again = await ctx2.runner.start(slow.id)
    check('正在跑时拒绝并发', again.ok === false && again.error === 'already-running', JSON.stringify(again))
    const forcedRun = await ctx2.runner.start(slow.id, { force: true })
    check('force 也不越过 already-running', forcedRun.ok === false && forcedRun.error === 'already-running')
  }
}

// ④ 危险权限要确认
{
  const controller = fake()
  const { service, runner } = fresh(controller)
  const todo = service.add({ title: '删库跑路', exec: { target: 'session', prompt: 'x', permission: 'danger-full-access' } })
  const denied = await runner.start(todo.id)
  check('未确认 → confirm-required', denied.ok === false && denied.error === 'confirm-required')
  check('未确认时没建会话', controller.calls.create === 0)
  // 语义变更（0.5.0 修）：确认令牌由宿主签发、一次性；请求体里的布尔值不认。
  const token = denied.confirmToken
  check('拒绝时给出确认令牌', typeof token === 'string' && token.length > 0)
  const forged = await runner.start(todo.id, { confirmed: true })
  check('伪造 confirmed 不认', forged.ok === false && forged.error === 'confirm-required')
  const allowed = await runner.start(todo.id, { confirmToken: token })
  check('带令牌才可跑', allowed.ok === true)
  const replay = await runner.start(todo.id, { confirmToken: token })
  check('令牌不能重放', replay.ok === false)
}

// ⑤ 单日上限 20
{
  const controller = fake()
  const { service, runner } = fresh(controller)
  for (let i = 0; i < 20; i += 1) service.beginRun({ todoId: 'x' + i, title: 't', key: 'k' + i })
  const todo = service.add({ title: '第 21 次', exec: { target: 'session', prompt: 'x' } })
  const result = await runner.start(todo.id)
  check('第 21 次被单日上限挡住', result.ok === false && result.error === 'daily-limit', JSON.stringify(result))
}

// ⑥ 建会话失败 / 等待失败
{
  const bad = fake({ failCreate: true })
  const a = fresh(bad)
  const t1 = a.service.add({ title: '建会话失败', exec: { target: 'session', prompt: 'x' } })
  const r1 = await a.runner.start(t1.id)
  check('建会话失败 → start-failed', r1.ok === false && r1.error === 'start-failed')
  check('失败也留下 run 记录', a.service.state().runs.length === 1 && a.service.state().runs[0].status === 'failed')

  const badWait = fake({ failWait: true })
  const b = fresh(badWait)
  const t2 = b.service.add({ title: '等待异常', exec: { target: 'session', prompt: 'x' } })
  const r2 = await b.runner.start(t2.id)
  const run2 = await settled(b.service, r2.run.id)
  check('wait 抛错 → failed', run2?.status === 'failed' && String(run2.error).includes('wait boom'))
  check('异常时待办未完成', b.service.getTodo(t2.id)?.done === false)
}

// ⑦ 取消
{
  const controller = fake({ hang: true })
  const { service, runner } = fresh(controller)
  const todo = service.add({ title: '跑很久', exec: { target: 'session', prompt: 'x' } })
  const started = await runner.start(todo.id)
  await new Promise((r) => setTimeout(r, 20))
  const cancelled = await runner.cancel(started.run.id)
  check('取消成功', cancelled.ok === true && cancelled.run?.status === 'cancelled', JSON.stringify(cancelled))
  check('取消会调 host 会话 cancel', controller.calls.cancel === 1)
  check('取消后待办仍未完成', service.getTodo(todo.id)?.done === false)
  // 后台 awaitCompletion 之后才回来，也不能把 cancelled 翻成 done
  const still = service.finishRun(started.run.id, { status: 'done', summary: '迟到的摘要' })
  check('取消是粘性的（晚到结算不改状态）', still?.status === 'cancelled')
}

// ⑧ 降级：没有 sessionController（0.2.0/0.2.1）
{
  const { service, runner } = fresh(undefined)
  const todo = service.add({ title: '老版本', exec: { target: 'session', prompt: 'x' } })
  check('无控制器 → available=false', runner.available() === false)
  const result = await runner.start(todo.id)
  check('无控制器 → exec-unsupported', result.ok === false && result.error === 'exec-unsupported')
}

// ⑨ 持久化：runs 落在同一份文件里，且 schemaVersion=3
{
  const controller = fake()
  const { service, runner, file } = fresh(controller)
  const todo = service.add({ title: '落盘检查', dueAt: 1, exec: { target: 'session', prompt: 'x' } })
  const started = await runner.start(todo.id)
  await settled(service, started.run.id)
  const raw = JSON.parse(readFileSync(file, 'utf8'))
  check('schemaVersion=3', raw.schemaVersion === 3, String(raw.schemaVersion))
  check('runs 已落盘', Array.isArray(raw.runs) && raw.runs.length >= 1)
  check('exec 配置已落盘', raw.todos.find((t) => t.id === todo.id)?.exec?.target === 'session')
}

// ⑨ 回归：宿主方法要第二个参数 signal（真机就是这里抛的
//    "Cannot read properties of undefined (reading 'throwIfAborted')"）
{
  const controller = fake({ strictSignal: true })
  const { service, runner } = fresh(controller)
  const todo = service.add({ title: 'signal 契约', dueAt: Date.now() + 60_000, exec: { target: 'session', prompt: 'x' } })
  const started = await runner.start(todo.id)
  check('strictSignal：create/prompt 都收到了 signal', started.ok === true && controller.calls.signals >= 2, JSON.stringify(started))
  const run = await settled(service, started.run.id)
  check('strictSignal：wait 也收到 signal', controller.calls.signals >= 3 && run?.status === 'done', `signals=${controller.calls.signals} status=${run?.status}`)
}

// ⑩ 摘要抽取：真宿主的 output 是 { records: [{ type:'event', event:{ data:{ message:{ content:[{type:'text',text}] } } } }] }
{
  const real = {
    truncated: false,
    records: [{ type: 'event', event: { type: 'assistant/message', data: { turn: 1, message: { role: 'assistant', content: [{ type: 'text', text: '1+1 等于 2。' }] } } } }],
  }
  check('摘要：事件记录形状', extractSummary(real) === '1+1 等于 2。', extractSummary(real))
  check('摘要：数组形状', extractSummary([{ text: '数组形状' }]) === '数组形状')
  check('摘要：空记录', extractSummary({ records: [] }) === '')
  check('摘要：不把事件名当正文', extractSummary(real).includes('assistant/message') === false)

  // 真机踩过的坑：工具事件里的 params/args 会被宽递归当成"最后一段人话"，
  // 于是摘要变成了 `append`。结构优先之后必须只认 content[].text。
  const noisy = {
    records: [
      { type: 'event', event: { type: 'tool/call', data: { name: 'grep', args: { mode: 'append', path: 'src' } } } },
      { type: 'event', event: { type: 'tool/result', data: { output: 'src/a.ts\nsrc/b.ts' } } },
      { type: 'event', event: { type: 'assistant/message', data: { message: { role: 'assistant', content: [{ type: 'text', text: '最大的 5 个文件：a.ts b.ts c.ts' }] } } } },
    ],
  }
  const noisySummary = extractSummary(noisy)
  check('摘要：不吃工具参数', noisySummary === '最大的 5 个文件：a.ts b.ts c.ts', noisySummary)
  check('摘要：不是 append', noisySummary !== 'append', noisySummary)

  // 真机第二次踩坑：整轮只有工具调用、没有助手正文（会话在等用户回答就失败了），
  // 宽递归把工具名 append 当成正文。现在必须给出空串而不是工具名。
  const onlyTool = {
    records: [
      { type: 'event', event: { type: 'tool/call', data: { name: 'append' } } },
      { type: 'event', event: { type: 'turn/end', data: { turn: 1, reason: { kind: 'blocked', explanation: '等你回答' } } } },
    ],
  }
  const onlyToolSummary = extractSummary(onlyTool)
  check('摘要：只有工具调用时不给工具名', onlyToolSummary === '', onlyToolSummary)
}

rmSync(dir, { recursive: true, force: true })

console.log(`\n${pass}/${pass + fails.length} 通过`)
if (fails.length > 0) {
  console.log('失败项：')
  for (const f of fails) console.log('  - ' + f)
  process.exit(1)
}
