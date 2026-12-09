/**
 * Agent 工具：让 assistant 直接增删查改「同一份全局个人待办列表」。
 * 手写工具 descriptor（name/description/parameters JSON Schema/output/execute），
 * 不 import @deepseek-ai/dsh-tools —— 保持 host 半自包含、tsc 直编、免打包。
 * @module dsh-todo-reminder/tools
 */
import { coerceExecConfig, EXEC_PERMISSIONS, EXEC_TARGETS, isReminderStyle, REMINDER_STYLES } from './types.js';
/** 字符串输出的通用 render。 */
function textRender(_args, value) {
    return [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }];
}
const STRING_SCHEMA = { type: 'string' };
function asArgs(args) {
    return typeof args === 'object' && args !== null ? args : {};
}
/** 按 id（精确）或 title（精确/子串）定位一条待办。 */
function findTodo(service, args) {
    const id = typeof args.id === 'string' ? args.id : '';
    const title = typeof args.title === 'string' ? args.title.trim() : '';
    const todos = service.state().todos;
    if (id !== '') {
        const byId = todos.find((t) => t.id === id);
        if (byId !== undefined)
            return byId;
    }
    if (title !== '') {
        const exact = todos.find((t) => t.title === title);
        if (exact !== undefined)
            return exact;
        const sub = todos.find((t) => t.title.includes(title));
        if (sub !== undefined)
            return sub;
    }
    return undefined;
}
function fmtTime(ms) {
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function renderList(state, status) {
    const todos = state.todos.filter((t) => {
        if (status === 'pending')
            return !t.done;
        if (status === 'done')
            return t.done;
        return true;
    });
    if (todos.length === 0)
        return '（无）';
    return todos.map((t) => {
        const mark = t.done ? '✓' : '·';
        const parts = [`${mark} ${t.title}`];
        if (t.dueAt !== undefined)
            parts.push(`提醒 ${fmtTime(t.dueAt)}`);
        parts.push(`样式 ${t.reminderStyle}`);
        if (t.confirmOnComplete)
            parts.push('完成需确认');
        parts.push(`id=${t.id}`);
        return parts.join('  ');
    }).join('\n');
}
/** 构建全部工具（注册时逐个 ctx.tools.register）。 */
export function makeTodoTools(service, runner) {
    const addTool = {
        name: 'todo_add',
        description: '在用户的「个人待办/提醒」列表（全局，跨所有会话，持久化）中添加一条。用户说"提醒我 X 分钟后做 Y"、"加个待办"、"帮我记一下"等时使用。到期后会在 DSH 里弹提醒（切出到别的窗口也会弹系统通知）。',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: '待办标题（要提醒的事，简短）' },
                note: { type: 'string', description: '备注（可选）' },
                dueInMinutes: { type: 'integer', description: '相对提醒：多少分钟后提醒（与 dueAt 二选一，优先用这个，如 30）' },
                dueAt: { type: 'integer', description: '绝对提醒时间（epoch 毫秒），与 dueInMinutes 二选一' },
                reminderStyle: {
                    type: 'string',
                    enum: [...REMINDER_STYLES],
                    description: '提醒样式：info 提醒 / success 纪念 / warning 注意 / danger 紧急，默认 info',
                },
                confirmOnComplete: { type: 'boolean', description: '完成前是否需要用户确认，默认 false' },
                exec: {
                    type: 'object',
                    description: '（可选）给这条待办绑一个 agent 执行：绑上后可以用 todo_run 让它真去做。不给就不绑。',
                    properties: {
                        target: { type: 'string', enum: [...EXEC_TARGETS], description: "执行目标，目前只有 'session'（host 上起会话）" },
                        workspaceId: { type: 'string', description: '工作区 id（可选，留空用外壳默认）' },
                        presetId: { type: 'string', description: 'agent 预设 id（可选）' },
                        permission: { type: 'string', enum: [...EXEC_PERMISSIONS], description: "执行权限；默认 workspace-write，'danger-full-access' 需要用户确认" },
                        model: { type: 'string', description: '模型（可选，provider/model）' },
                        prompt: { type: 'string', description: '附加指令（会拼在待办标题后面一起发给 agent）' },
                    },
                },
            },
            required: ['title'],
        },
        output: { schema: STRING_SCHEMA, render: textRender },
        execute: (args) => {
            const a = asArgs(args);
            const title = typeof a.title === 'string' ? a.title.trim() : '';
            if (title === '')
                throw new Error('title 不能为空');
            const dueInMinutes = typeof a.dueInMinutes === 'number' && Number.isFinite(a.dueInMinutes) ? a.dueInMinutes : undefined;
            const dueAt = typeof a.dueAt === 'number' && Number.isFinite(a.dueAt) ? a.dueAt : undefined;
            const effectiveDueAt = dueAt ?? (dueInMinutes !== undefined && dueInMinutes > 0 ? Date.now() + dueInMinutes * 60_000 : undefined);
            const todo = service.add({
                title,
                note: typeof a.note === 'string' ? a.note : '',
                dueAt: effectiveDueAt,
                reminderStyle: isReminderStyle(a.reminderStyle) ? a.reminderStyle : 'info',
                confirmOnComplete: a.confirmOnComplete === true,
                exec: coerceExecConfig(a.exec),
            });
            const tail = todo.dueAt !== undefined ? `，将在 ${fmtTime(todo.dueAt)} 提醒（样式 ${todo.reminderStyle}）` : '（未设提醒时间，仅记入待办）';
            const canRun = todo.exec !== undefined ? '；已绑定执行，可以 todo_run 让它现在就跑' : '';
            return `已添加待办「${todo.title}」${tail}${canRun}`;
        },
    };
    const listTool = {
        name: 'todo_list',
        description: '列出用户的「个人待办/提醒」列表（全局，跨会话）。',
        parameters: {
            type: 'object',
            properties: {
                status: { type: 'string', enum: ['pending', 'done', 'all'], description: 'pending 待办 / done 已完成 / all 全部，默认 pending' },
            },
            required: [],
        },
        output: { schema: STRING_SCHEMA, render: textRender },
        execute: (args) => {
            const a = asArgs(args);
            const status = a.status === 'done' || a.status === 'all' ? a.status : 'pending';
            const state = service.state();
            const count = state.todos.filter((t) => (status === 'all' ? true : status === 'done' ? t.done : !t.done)).length;
            return `待办列表（${count} 条）：\n${renderList(state, status)}`;
        },
    };
    const completeTool = {
        name: 'todo_complete',
        description: '完成一条待办（按 id 或标题匹配）。',
        parameters: {
            type: 'object',
            properties: {
                id: { type: 'string', description: '待办 id（todo_list 返回的 id）' },
                title: { type: 'string', description: '或按标题匹配（精确/子串）' },
            },
            required: [],
        },
        output: { schema: STRING_SCHEMA, render: textRender },
        execute: (args) => {
            const todo = findTodo(service, asArgs(args));
            if (todo === undefined)
                throw new Error('找不到该待办（请用 todo_list 查看 id 或标题）');
            service.complete(todo.id);
            return `已完成「${todo.title}」`;
        },
    };
    const snoozeTool = {
        name: 'todo_snooze',
        description: '把一条待办的提醒延后（稍后提醒）。',
        parameters: {
            type: 'object',
            properties: {
                id: { type: 'string', description: '待办 id' },
                title: { type: 'string', description: '或按标题匹配' },
                minutes: { type: 'integer', description: '延后多少分钟，默认 10' },
            },
            required: [],
        },
        output: { schema: STRING_SCHEMA, render: textRender },
        execute: (args) => {
            const a = asArgs(args);
            const todo = findTodo(service, a);
            if (todo === undefined)
                throw new Error('找不到该待办');
            const minutes = typeof a.minutes === 'number' && Number.isFinite(a.minutes) ? a.minutes : 10;
            service.snooze(todo.id, minutes);
            return `已把「${todo.title}」延后 ${minutes} 分钟提醒`;
        },
    };
    const deleteTool = {
        name: 'todo_delete',
        description: '删除一条待办（按 id 或标题匹配）。',
        parameters: {
            type: 'object',
            properties: {
                id: { type: 'string', description: '待办 id' },
                title: { type: 'string', description: '或按标题匹配' },
            },
            required: [],
        },
        output: { schema: STRING_SCHEMA, render: textRender },
        execute: (args) => {
            const todo = findTodo(service, asArgs(args));
            if (todo === undefined)
                throw new Error('找不到该待办');
            service.remove(todo.id);
            return `已删除「${todo.title}」`;
        },
    };
    const runTool = {
        name: 'todo_run',
        description: '把一条「绑定了执行」的待办立刻交给 agent 去做（在 host 上起一个真实会话，浏览器关着也会跑完并回写）。只有编辑弹层里配过执行的待办能跑。',
        parameters: {
            type: 'object',
            properties: {
                id: { type: 'string', description: '待办 id' },
                title: { type: 'string', description: '或按标题匹配' },
                force: { type: 'boolean', description: '同一到期点已经成功跑过时强制再跑一次，默认 false' },
            },
            required: [],
        },
        output: { schema: STRING_SCHEMA, render: textRender },
        execute: async (args) => {
            if (runner === undefined)
                throw new Error('当前 DSH 版本不支持后台执行');
            const a = asArgs(args);
            const todo = findTodo(service, a);
            if (todo === undefined)
                throw new Error('找不到该待办（请用 todo_list 查看 id 或标题）');
            // 注意：这里没有「确认」参数。标注为完全访问权限的待办必须由用户在界面上
            // 点一次，宿主签发的一次性令牌才认；模型自签等于绕过人工确认。
            const result = await runner.start(todo.id, a.force === true ? { force: true } : {});
            if (result.error === 'confirm-required') {
                throw new Error('该待办标记为完全访问权限，需要在待办面板里点「交给 agent」确认一次；我无法代签。');
            }
            if (!result.ok)
                throw new Error(`${result.error}${result.message === undefined ? '' : `：${result.message}`}`);
            return `已开始执行「${todo.title}」（run=${result.run?.id ?? '?'}，会话=${result.run?.sessionId ?? '创建中'}）；跑完会自动完成该待办。`;
        },
    };
    const execStatusTool = {
        name: 'todo_exec_status',
        description: '查看待办的执行状态与最近一次运行的摘要/错误。',
        parameters: {
            type: 'object',
            properties: {
                id: { type: 'string', description: '待办 id（省略则列出最近 10 次运行）' },
                title: { type: 'string', description: '或按标题匹配' },
            },
            required: [],
        },
        output: { schema: STRING_SCHEMA, render: textRender },
        execute: (args) => {
            const a = asArgs(args);
            const todo = a.id === undefined && a.title === undefined ? undefined : findTodo(service, a);
            const runs = todo === undefined ? service.state().runs.slice(-10) : service.runsFor(todo.id).slice(0, 10);
            if (runs.length === 0)
                return '（没有执行记录）';
            return runs.map(renderRun).join('\n');
        },
    };
    const cancelExecTool = {
        name: 'todo_cancel_exec',
        description: '取消一次正在执行的待办（同时取消 host 上的会话）；待办保持未完成。',
        parameters: {
            type: 'object',
            properties: {
                runId: { type: 'string', description: '运行 id（todo_exec_status 返回）' },
                id: { type: 'string', description: '或按待办 id 取消它最近一次运行' },
                title: { type: 'string', description: '或按标题匹配' },
            },
            required: [],
        },
        output: { schema: STRING_SCHEMA, render: textRender },
        execute: async (args) => {
            if (runner === undefined)
                throw new Error('当前 DSH 版本不支持后台执行');
            const a = asArgs(args);
            let runId = typeof a.runId === 'string' ? a.runId : '';
            if (runId === '') {
                const todo = findTodo(service, a);
                if (todo === undefined)
                    throw new Error('找不到该待办');
                const running = service.runsFor(todo.id).find((r) => r.status === 'running');
                if (running === undefined)
                    throw new Error('该待办没有正在执行的运行');
                runId = running.id;
            }
            const result = await runner.cancel(runId);
            if (!result.ok)
                throw new Error(result.error ?? '取消失败');
            return `已取消运行 ${runId}`;
        },
    };
    return [addTool, listTool, completeTool, snoozeTool, deleteTool, runTool, execStatusTool, cancelExecTool];
}
/** 一行运行摘要。 */
function renderRun(run) {
    const when = fmtTime(run.startedAt);
    const cost = run.finishedAt === undefined ? '' : ` 用时 ${Math.round((run.finishedAt - run.startedAt) / 1000)}s`;
    const tail = run.summary !== undefined ? ` — ${run.summary}` : run.error !== undefined ? ` — ${run.error}` : '';
    return `· ${when} ${run.status}${cost}「${run.title}」${tail}`;
}
//# sourceMappingURL=tools.js.map