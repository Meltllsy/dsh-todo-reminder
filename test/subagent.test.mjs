/**
 * subagent 承载路径自检（host 半，不需要真 DSH）：
 * 验证「待办 → ctx.subagents.startActivation → 结果回写」这条路，
 * 以及激活失败时**自动退回顶层会话**，不让执行整体挂掉。
 * 跑法：node test/subagent.test.mjs
 */
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { TodoService } from '../lib/service.js'
import { ExecRunner, pickProvider, execSessionLabel } from '../lib/exec.js'
process.env.DSH_HOME = mkdtempSync(join(tmpdir(), 'dsh-home-'))
// TODO_TEST_HOME

let pass = 0
const fails = []
function check(name, ok, detail = '') {
  if (ok) {
    pass += 1
    return
  }
  fails.push(name + (detail ? ' :: ' + detail : ''))
}

const dir = mkdtempSync(join(tmpdir(), 'todo-subagent-'))
let fileNo = 0

/** 假 sessionController：只用来建锚点和「退路」路径。 */
function fakeController() {
  const calls = { create: 0, prompt: 0, rename: 0 }
  return {
    calls,
    async create(_input, signal) {
      signal?.throwIfAborted?.()
      calls.create += 1
      return { sessionId: 'anchor-1' }
    },
    async prompt(input, signal) {
      signal?.throwIfAborted?.()
      calls.prompt += 1
      return { accepted: true }
    },
    async wait() {
      return { reason: 'idle', state: { active: false }, output: [{ type: 'text', text: '退路跑完了' }] }
    },
    async rename() {
      calls.rename += 1
      return {}
    },
  }
}

/** 假 subagents：activation.result 由用例决定兑现什么。 */
function fakeSubagents({ providers = ['spawn'], result = { stopReason: 'completed', output: [{ type: 'text', text: 'src 下最大的 5 个文件是 a,b,c' }] }, rejectStart = false } = {}) {
  const calls = { start: 0, dispose: 0, spec: undefined }
  return {
    calls,
    getProvider(name) {
      return providers.includes(name) ? { name } : undefined
    },
    async startActivation(spec) {
      calls.start += 1
      calls.spec = spec
      if (rejectStart) throw new Error('startActivation boom')
      return {
        childId: 'child-1',
        result: Promise.resolve(result),
        async dispose() {
          calls.dispose += 1
        },
      }
    },
  }
}

function makeRunner({ subagents, controller = fakeController(), agent = { id: 'anchor-1' }, registry } = {}) {
  const file = join(dir, 'todos-' + fileNo++ + '.json')
  const service = new TodoService(file)
  const runner = new ExecRunner({
    service,
    getController: () => controller,
    ...(subagents === undefined ? {} : { getSubagents: () => subagents }),
    ...(registry === undefined ? {} : { getWorkspaceRegistry: () => registry }),
    getAgents: () => ({
      get: (id) => (agent !== undefined && agent.id === id ? agent : undefined),
    }),
  })
  return { service, runner, controller }
}

/** 等一次 awaitActivation 收尾（它挂在 void 上，不在 start() 里 await）。 */
async function settle(service, runId, want = 'done') {
  for (let i = 0; i < 200; i += 1) {
    const run = service.state().runs.find((r) => r.id === runId)
    if (run !== undefined && run.status !== 'running') return run
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
  return service.state().runs.find((r) => r.id === runId)
}

// ① provider 选择：spawn 优先，其次 fork，都没有就返回 undefined
check('有 spawn 就选 spawn', pickProvider(fakeSubagents({ providers: ['fork', 'spawn'] })) === 'spawn')
check('没有 spawn 退 fork', pickProvider(fakeSubagents({ providers: ['fork'] })) === 'fork')
check('一个都没有 → undefined', pickProvider(fakeSubagents({ providers: [] })) === undefined)
check('没有 getProvider 时按 spawn 试', pickProvider({}) === 'spawn')

// ② 成功路径：走 subagent，不建顶层会话，待办置完成并写摘要
{
  const subagents = fakeSubagents()
  const { service, runner, controller } = makeRunner({ subagents })
  const todo = service.add({ title: '列出 src 下最大的 5 个文件', exec: { target: 'session', prompt: '只看 src' } })
  const started = await runner.start(todo.id)
  check('subagent 路径启动成功', started.ok === true, JSON.stringify(started))
  check('会话 id 来自 activation.childId', started.run?.sessionId === 'child-1', String(started.run?.sessionId))
  check('只建了一条锚点会话（没有额外顶层会话）', controller.calls.create === 1, String(controller.calls.create))
  check('没有走 controller.prompt', controller.calls.prompt === 0, String(controller.calls.prompt))
  check('provider 传到 spawn', subagents.calls.spec?.provider === 'spawn')
  check('投喂的是待办正文', String(subagents.calls.spec?.prompt?.[0]?.text ?? '').includes('列出 src'), String(subagents.calls.spec?.prompt?.[0]?.text))
  check('parent 是活体 Agent', subagents.calls.spec?.parent?.id === 'anchor-1')
  const run = await settle(service, started.run.id)
  check('跑完记 done', run?.status === 'done', String(run?.status))
  check('摘要取自 result.output', String(run?.summary ?? '').includes('最大的 5 个文件'), String(run?.summary))
  check('待办被勾完成', service.state().todos.find((t) => t.id === todo.id)?.done === true)
  check('activation 用完释放', subagents.calls.dispose === 1, String(subagents.calls.dispose))
}

// ③ 子任务失败：待办保持未完成，错误里带诊断
{
  const subagents = fakeSubagents({ result: { stopReason: 'error', diagnostic: '模型返回 400', output: [] } })
  const { service, runner } = makeRunner({ subagents })
  const todo = service.add({ title: '会失败的活', exec: { target: 'session', prompt: 'x' } })
  const started = await runner.start(todo.id)
  const run = await settle(service, started.run.id)
  check('非 completed 判失败', run?.status === 'failed', String(run?.status))
  check('错误里带 diagnostic', String(run?.error ?? '').includes('模型返回 400'), String(run?.error))
  check('失败时待办仍未完成', service.state().todos.find((t) => t.id === todo.id)?.done === false)
}

// ④ 激活失败 → 自动退回顶层会话，执行照常完成
{
  const subagents = fakeSubagents({ rejectStart: true })
  const { service, runner, controller } = makeRunner({ subagents })
  const todo = service.add({ title: '激活炸了也要跑', exec: { target: 'session', prompt: 'x' } })
  const started = await runner.start(todo.id)
  check('stub 失败后仍然启动成功', started.ok === true, JSON.stringify(started))
  check('退路建了顶层会话', controller.calls.prompt === 1, String(controller.calls.prompt))
  check('会话 id 来自 controller.create', started.run?.sessionId === 'anchor-1', String(started.run?.sessionId))
  const run = await settle(service, started.run.id)
  check('退路也能跑完', run?.status === 'done', String(run?.status))
  check('退路摘要来自 wait.output', String(run?.summary ?? '').includes('退路跑完了'), String(run?.summary))
}

// ⑤ 没有 subagents 服务（老版本 DSH）：直接走退路
{
  const { service, runner, controller } = makeRunner({ subagents: undefined })
  const todo = service.add({ title: '老宿主', exec: { target: 'session', prompt: 'x' } })
  const started = await runner.start(todo.id)
  check('无 subagents 时照常启动', started.ok === true)
  check('无 subagents 时走顶层会话', controller.calls.prompt === 1, String(controller.calls.prompt))
}

// ⑥ 幂等：跑成功后同一条待办不会再跑一次
// （先被「已完成」挡住；`already-ran` 那道闸留给"跑完但没勾完成"的旧数据）
{
  const subagents = fakeSubagents()
  const { service, runner } = makeRunner({ subagents })
  const todo = service.add({ title: '只跑一次', dueAt: 1_800_000_000_000, exec: { target: 'session', prompt: 'x' } })
  const first = await runner.start(todo.id)
  await settle(service, first.run.id)
  const second = await runner.start(todo.id)
  check(
    '第二次被挡下（已完成）',
    second.ok === false && (second.error === 'already-done' || second.error === 'already-ran'),
    JSON.stringify(second),
  )
  check('只起了一次 activation', subagents.calls.start === 1, String(subagents.calls.start))
}

// 子会话标题：带待办标题，便于在会话列表里区分（一串「待办执行」根本认不出谁是谁）
{
  check('标题带前缀', execSessionLabel({ id: 'x', title: '写周报' }).startsWith('待办 · '), execSessionLabel({ id: 'x', title: '写周报' }))
  check('标题原样保留', execSessionLabel({ id: 'x', title: '写周报' }) === '待办 · 写周报')
  check('空标题退回锚点标题', execSessionLabel({ id: 'x', title: '   ' }) === '待办执行')
  const long = execSessionLabel({ id: 'x', title: '把这一周所有项目的进展、每个决策的来龙去脉、以及下周计划全部汇总成一份周报发给我' })
  check('超长标题被截断', long.length <= 5 + 30 + 1 && long.endsWith('…'), long)
  check('换行被压成空格', execSessionLabel({ id: 'x', title: '第一行\n第二行' }) === '待办 · 第一行 第二行')
}

// ⑤ 工作区分组：没指定工作区 → 归到具名的「待办执行」工作区（不再掉「未分组」）
{
  const calls = { create: 0, attach: [] }
  const registry = {
    async create(path, title) {
      calls.create += 1
      calls.path = path
      calls.title = title
      return {
        id: 'ws-exec',
        async attachSession(id) {
          calls.attach.push(id)
        },
      }
    },
  }
  const subagents = fakeSubagents()
  const { service, runner, controller } = makeRunner({ subagents, registry })
  const todo = service.add({ title: '归组测试', exec: { target: 'session', prompt: 'x' } })
  const started = await runner.start(todo.id)
  check('启动了', started.ok === true, JSON.stringify(started))
  check('工作区只建/取一次', calls.create === 1, String(calls.create))
  check('工作区标题是「待办执行」', calls.title === '待办执行', String(calls.title))
  check('工作区目录落在数据目录下', String(calls.path).includes('exec-workspace'), String(calls.path))
  check('锚点会话挂进工作区', calls.attach.includes('anchor-1'), JSON.stringify(calls.attach))
  check('锚点按 default 桶记账', service.state().settings.execAnchors?.default === 'anchor-1', JSON.stringify(service.state().settings.execAnchors))
  check('建锚点时带上了 workspaceId', String(controller.calls.create) === '1', String(controller.calls.create))
  await settle(service, started.run.id)
}

// ⑥ 指定了工作区的待办：不建专用工作区，锚点落在那个工作区
{
  let created = 0
  const registry = {
    async create() {
      created += 1
      return { id: 'ws-should-not-be-used' }
    },
  }
  const subagents = fakeSubagents()
  const { service, runner } = makeRunner({ subagents, registry })
  const todo = service.add({ title: '在项目里跑', exec: { target: 'session', workspaceId: 'ws-project', prompt: 'x' } })
  const started = await runner.start(todo.id)
  check('启动了', started.ok === true, JSON.stringify(started))
  check('指定工作区时不建专用工作区', created === 0, String(created))
  check('按 workspaceId 分桶', service.state().settings.execAnchors?.['ws-project'] === 'anchor-1', JSON.stringify(service.state().settings.execAnchors))
  await settle(service, started.run.id)
}

// ⑦ 工作区取不到（老宿主 / 目录建不出来）：执行照常，只是回到「未分组」
{
  const registry = {
    async create() {
      throw new Error('no such service')
    },
  }
  const subagents = fakeSubagents()
  const { service, runner } = makeRunner({ subagents, registry })
  const todo = service.add({ title: '没有工作区也要跑', exec: { target: 'session', prompt: 'x' } })
  const started = await runner.start(todo.id)
  check('工作区失败不影响启动', started.ok === true, JSON.stringify(started))
  const run = await settle(service, started.run.id)
  check('工作区失败也能跑完', run?.status === 'done', String(run?.status))
}

// ⑧ 两次执行复用同一条锚点（settings 的深拷贝曾经把锚点 id 丢掉，每次执行多一条会话）
{
  const subagents = fakeSubagents()
  const { service, runner, controller } = makeRunner({ subagents })
  const first = service.add({ title: '第一条', exec: { target: 'session', prompt: 'x' } })
  const second = service.add({ title: '第二条', exec: { target: 'session', prompt: 'x' } })
  const a = await runner.start(first.id)
  await settle(service, a.run.id)
  const b = await runner.start(second.id)
  await settle(service, b.run.id)
  check('两次执行只建一条锚点', controller.calls.create === 1, String(controller.calls.create))
  check('锚点 id 落进了 settings', typeof service.state().settings.execAnchors?.default === 'string', JSON.stringify(service.state().settings))
}

// ⑨ 重启之后：持久化的锚点不在活体表里，要能 resume 回来，并且用完释放
{
  const subagents = fakeSubagents()
  const resumed = []
  const disposed = []
  const { service, runner, controller } = makeRunner({ subagents, agent: undefined })
  // 让 get() 一开始拿不到，resume() 才把它「加载」回来
  const realRunner = new ExecRunner({
    service,
    getController: () => controller,
    getSubagents: () => subagents,
    getAgents: () => ({
      get: () => undefined,
      async resume({ resumeSessionId }) {
        resumed.push(resumeSessionId)
        return {
          agent: { id: resumeSessionId },
          async dispose() {
            disposed.push(resumeSessionId)
          },
        }
      },
    }),
  })
  service.setSettings({ execAnchors: { default: 'anchor-restart' } })
  const todo = service.add({ title: '重启后第一次执行', exec: { target: 'session', prompt: 'x' } })
  const started = await realRunner.start(todo.id)
  check('重启后能用旧锚点启动', started.ok === true, JSON.stringify(started))
  check('resume 拿到的是持久化的那条会话', resumed[0] === 'anchor-restart', JSON.stringify(resumed))
  check('没有因为拿不到 Agent 就丢掉复用', controller.calls.create === 0, String(controller.calls.create))
  const run = await settle(service, started.run.id)
  check('resume 起来的那次能跑完', run?.status === 'done', String(run?.status))
  check('跑完把临时 resume 的 Agent 释放了', disposed[0] === 'anchor-restart', JSON.stringify(disposed))
}

// ⑩ 锚点会话已经被删掉（resume 也失败）：清掉这一桶，建一条新的重试
{
  const subagents = fakeSubagents()
  const { service, controller } = makeRunner({ subagents })
  service.setSettings({ execAnchors: { default: 'anchor-gone' }, execAnchorSessionId: 'anchor-gone' })
  const runner = new ExecRunner({
    service,
    getController: () => controller,
    getSubagents: () => subagents,
    getAgents: () => ({
      get: () => undefined,
      async resume() {
        throw new Error('session not found')
      },
    }),
  })
  const todo = service.add({ title: '锚点没了也要能跑', exec: { target: 'session', prompt: 'x' } })
  const started = await runner.start(todo.id)
  const run = await settle(service, started.run.id)
  check('锚点失效后退回顶层会话也能跑完', run?.status === 'done', String(run?.status))
  check('失效的锚点被清掉了', service.state().settings.execAnchorSessionId !== 'anchor-gone', JSON.stringify(service.state().settings.execAnchorSessionId))
  check('重试时建了一条新会话', controller.calls.create >= 1, String(controller.calls.create))
}

if (fails.length > 0) {
  console.error('❌ 失败 ' + fails.length + ' 条：')
  for (const f of fails) console.error(' - ' + f)
}
console.log(pass + '/' + (pass + fails.length) + ' 通过')
