/**
 * Todo HTTP 路由：浏览器经同源 /api/todo/* JSON 端点读写（与 dsh-pet 的
 * /api/pet/* 同模式），另加 /api/todo/events SSE 事件流实时推送状态变化。
 * host 用 ctx.webServer.register 注册这些 exact 路由。
 * @module dsh-todo-reminder/routes
 */
import { existsSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { todoHomeDir } from './store.js';
import { buildCalendar } from './ics.js';
import { refuseUntrusted } from './guard.js';
import { coerceExecConfig, isReminderStyle } from './types.js';
/** Browser-facing base path. */
export const TODO_API_PREFIX = '/api/todo';
/** 文档里写明的稳定前缀；与 `/api/todo` 等价，两个都注册（旧客户端不受影响）。 */
export const TODO_API_ALIAS = '/api/todo-reminder';
function json(res, status, body) {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
}
function requireMethod(req, res, method) {
    if (req.method === method)
        return true;
    json(res, 405, { ok: false, error: 'method-not-allowed' });
    return false;
}
function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        let size = 0;
        const chunks = [];
        req.on('data', (chunk) => {
            size += chunk.length;
            if (size > 64 * 1024) {
                reject(new Error('body-too-large'));
                queueMicrotask(() => req.destroy());
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => {
            if (chunks.length === 0) {
                resolve({});
                return;
            }
            try {
                const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                resolve(typeof parsed === 'object' && parsed !== null ? parsed : {});
            }
            catch {
                reject(new Error('invalid-json'));
            }
        });
        req.on('error', reject);
    });
}
/** GET 路由封装。 */
function getRoute(path, run) {
    return {
        kind: 'exact',
        path,
        handler: (req, res) => {
            if (!requireMethod(req, res, 'GET'))
                return;
            try {
                json(res, 200, run());
            }
            catch (error) {
                json(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
            }
        },
    };
}
/** POST 路由封装（body 传入 run；run 可以返回 Promise）。 */
function postRoute(path, run) {
    return {
        kind: 'exact',
        path,
        handler: (req, res) => {
            if (!requireMethod(req, res, 'POST'))
                return Promise.resolve();
            return readJsonBody(req).then(async (body) => {
                try {
                    json(res, 200, await run(body));
                }
                catch (error) {
                    json(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) });
                }
            }, (error) => {
                json(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) });
            });
        },
    };
}
function num(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}
/** SSE 事件流：连接即推送当前状态，之后状态变化实时推送。 */
function sseRoute(service) {
    return {
        kind: 'exact',
        path: `${TODO_API_PREFIX}/events`,
        handler: (req, res) => {
            if (req.method !== 'GET') {
                json(res, 405, { ok: false, error: 'method-not-allowed' });
                return;
            }
            res.writeHead(200, {
                'content-type': 'text/event-stream; charset=utf-8',
                'cache-control': 'no-cache, no-transform',
                'connection': 'keep-alive',
            });
            res.write(': connected\n\n');
            const send = (message) => {
                try {
                    res.write(`data: ${JSON.stringify(message)}\n\n`);
                }
                catch {
                    // 连接已断，忽略。
                }
            };
            send({ type: 'state', state: service.state() });
            const unsubscribeState = service.subscribe((state) => send({ type: 'state', state }));
            const cleanup = () => {
                unsubscribeState();
            };
            req.on('close', cleanup);
            res.on('close', cleanup);
        },
    };
}
/** 自定义音效文件扩展名 → mime，按顺序取第一个存在的。 */
const SOUND_EXTENSIONS = [
    { ext: 'mp3', mime: 'audio/mpeg' },
    { ext: 'wav', mime: 'audio/wav' },
    { ext: 'ogg', mime: 'audio/ogg' },
    { ext: 'm4a', mime: 'audio/mp4' },
];
/**
 * 自定义音效路由：读 $DSH_HOME/todo-reminder/<basename>.*，缺失返回 404
 * （客户端会退回内置合成音）。
 * @param path - 路由路径。
 * @param basename - 音效文件基名（不含扩展名）。
 */
function soundRoute(path, basename) {
    const candidates = SOUND_EXTENSIONS.map((e) => ({ file: `${basename}.${e.ext}`, mime: e.mime }));
    return {
        kind: 'exact',
        path,
        handler: (req, res) => {
            if (req.method !== 'GET' && req.method !== 'HEAD') {
                res.writeHead(405);
                res.end();
                return;
            }
            const dir = join(todoHomeDir(), 'todo-reminder');
            for (const candidate of candidates) {
                const file = join(dir, candidate.file);
                if (!existsSync(file))
                    continue;
                return readFile(file).then((body) => {
                    res.writeHead(200, {
                        'content-type': candidate.mime,
                        'content-length': String(body.byteLength),
                        'cache-control': 'no-cache',
                    });
                    if (req.method === 'HEAD') {
                        res.end();
                        return;
                    }
                    res.end(body);
                }, () => {
                    res.writeHead(404);
                    res.end();
                });
            }
            res.writeHead(404);
            res.end();
        },
    };
}
/**
 * 打开本插件的数据目录（自定义音效就放这里）。
 * 只打开插件自己的固定目录，不接受任何入参，因此没有路径注入面。
 */
function openDirRoute() {
    return {
        kind: 'exact',
        path: `${TODO_API_PREFIX}/open-dir`,
        handler: (req, res) => {
            if (!requireMethod(req, res, 'POST'))
                return;
            const dir = join(todoHomeDir(), 'todo-reminder');
            try {
                mkdirSync(dir, { recursive: true });
                // 跨平台：Windows 用资源管理器，macOS 用 open，Linux 用 xdg-open。
                const opener = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
                const child = spawn(opener, [dir], { detached: true, stdio: 'ignore' });
                // 必须挂 error 监听：spawn 失败（命令不存在 / EACCES）会 emit 'error'，
                // 没人接就是未捕获异常，直接把 host 进程带下去。
                child.on('error', (error) => {
                    console.warn('[dsh-todo-reminder] 打开文件夹失败:', error.message);
                });
                child.unref();
                json(res, 200, { ok: true, dir });
            }
            catch (error) {
                json(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
            }
        },
    };
}
/** 查询串参数（导出格式用）。 */
function queryParam(url, name) {
    if (typeof url !== 'string')
        return undefined;
    const at = url.indexOf('?');
    if (at === -1)
        return undefined;
    return new URLSearchParams(url.slice(at + 1)).get(name) ?? undefined;
}
/** 文件名日期戳 `YYYYMMDD-HHmm`（导出的下载名）。 */
function fileStamp(now) {
    const date = new Date(now);
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}
/**
 * 导出：`?format=json`（默认，含 schemaVersion/设置，可直接导回）或 `?format=md`。
 * 走 attachment，浏览器点击即下载，不需要前端再拼 Blob。
 */
function exportRoute(service, path) {
    return {
        kind: 'exact',
        path,
        handler: (req, res) => {
            if (!requireMethod(req, res, 'GET'))
                return;
            const now = Date.now();
            const format = (queryParam(req.url, 'format') ?? 'json').toLowerCase();
            try {
                if (format === 'md' || format === 'markdown') {
                    const body = service.exportMarkdown(now);
                    res.writeHead(200, {
                        'content-type': 'text/markdown; charset=utf-8',
                        'content-disposition': `attachment; filename="todos-${fileStamp(now)}.md"`,
                        'cache-control': 'no-store',
                    });
                    res.end(body);
                    return;
                }
                const body = JSON.stringify(service.exportPayload(now), null, 2);
                res.writeHead(200, {
                    'content-type': 'application/json; charset=utf-8',
                    'content-disposition': `attachment; filename="todos-${fileStamp(now)}.json"`,
                    'cache-control': 'no-store',
                });
                res.end(body);
            }
            catch (error) {
                json(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
            }
        },
    };
}
/**
 * ICS 订阅：未完成 + 有截止时间的待办 → VEVENT + VALARM。
 * 浏览器关着也照样提醒，因为提醒由订阅方（系统日历）执行。
 */
function icsRoute(service, path) {
    return {
        kind: 'exact',
        path,
        handler: (req, res) => {
            if (req.method !== 'GET' && req.method !== 'HEAD') {
                json(res, 405, { ok: false, error: 'method-not-allowed' });
                return;
            }
            try {
                const body = buildCalendar(service.state().todos);
                res.writeHead(200, {
                    'content-type': 'text/calendar; charset=utf-8',
                    'content-length': String(Buffer.byteLength(body)),
                    'cache-control': 'no-cache',
                });
                if (req.method === 'HEAD') {
                    res.end();
                    return;
                }
                res.end(body);
            }
            catch (error) {
                json(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
            }
        },
    };
}
/**
 * 给路由套上闸门：宿主的 `/api` 闸门在 exact 路由之前就返回了，插件自己注册的
 * exact 路由必须自行校验，否则本机任意进程（以及隧道暴露出去的公网）都能调用
 * `exec/start` 起真实会话。闸门缺席时原样返回，保持老宿主的可用性。
 */
function gated(route, gate) {
    if (gate === undefined)
        return route;
    return {
        ...route,
        handler: (req, res) => {
            if (refuseUntrusted(gate, req, res))
                return;
            return route.handler(req, res);
        },
    };
}
/** 把 `/api/todo/*` 同时挂到 `/api/todo-reminder/*`，两套前缀真正等价。 */
function withAlias(routes) {
    const byPath = new Map();
    for (const route of routes) {
        byPath.set(route.path, route);
        if (route.path.startsWith(`${TODO_API_PREFIX}/`)) {
            const alias = `${TODO_API_ALIAS}${route.path.slice(TODO_API_PREFIX.length)}`;
            if (!byPath.has(alias))
                byPath.set(alias, { ...route, path: alias });
        }
    }
    return [...byPath.values()];
}
/** 构建完整路由族。 */
export function makeTodoRoutes(service, runner) {
    /** 执行能力不可用时的统一回答：不抛错，交给前端置灰。 */
    const unavailable = { ok: false, error: 'exec-unsupported' };
    const execRoutes = [
        // 起跑：服务端二次校验幂等 / 单日上限 / 危险权限。
        ...[TODO_API_PREFIX, TODO_API_ALIAS].map((prefix) => postRoute(`${prefix}/exec/start`, (body) => {
            if (runner === undefined)
                return unavailable;
            const id = typeof body.id === 'string' ? body.id : '';
            return runner.start(id, {
                ...(typeof body.confirmToken === 'string' ? { confirmToken: body.confirmToken } : {}),
                ...(body.force === true ? { force: true } : {}),
            });
        })),
        ...[TODO_API_PREFIX, TODO_API_ALIAS].map((prefix) => postRoute(`${prefix}/exec/cancel`, async (body) => {
            if (runner === undefined)
                return unavailable;
            const runId = typeof body.runId === 'string' ? body.runId : '';
            return runner.cancel(runId);
        })),
        // `?id=` 只看某一条待办的运行记录（新的在前）；不带则给全量。
        ...[TODO_API_PREFIX, TODO_API_ALIAS].map((prefix) => ({
            kind: 'exact',
            path: `${prefix}/exec/runs`,
            handler: (req, res) => {
                const id = queryParam(req.url ?? '', 'id');
                json(res, 200, { ok: true, runs: id === undefined ? service.state().runs : service.runsFor(id) });
            },
        })),
    ];
    return [
        getRoute(`${TODO_API_PREFIX}/state`, () => service.state()),
        ...execRoutes,
        sseRoute(service),
        openDirRoute(),
        // 待办自定义音效文件：$DSH_HOME/todo-reminder/sound.*
        soundRoute(`${TODO_API_PREFIX}/sound`, 'sound'),
        // 数据主权：导出（json / md）与导入（按 id + createdAt 去重）。
        // 两套前缀都挂：`/api/todo/*` 是本插件既有约定，`/api/todo-reminder/*` 是文档里写明的稳定地址。
        exportRoute(service, `${TODO_API_PREFIX}/export`),
        exportRoute(service, `${TODO_API_ALIAS}/export`),
        // 日历订阅：系统日历拉一次就自己提醒，浏览器关着也有效。
        icsRoute(service, `${TODO_API_PREFIX}/calendar.ics`),
        icsRoute(service, `${TODO_API_ALIAS}/calendar.ics`),
        postRoute(`${TODO_API_PREFIX}/import`, (body) => {
            // 接受导出文件原样（{schemaVersion, todos, …}）或裸数组/裸 {todos}。
            const payload = Array.isArray(body) ? body : body.todos ?? body;
            const result = service.importTodos(payload);
            return { ok: true, ...result };
        }),
        postRoute(`${TODO_API_ALIAS}/import`, (body) => {
            const payload = Array.isArray(body) ? body : body.todos ?? body;
            const result = service.importTodos(payload);
            return { ok: true, ...result };
        }),
        postRoute(`${TODO_API_PREFIX}/add`, (body) => {
            const input = {
                title: typeof body.title === 'string' ? body.title : '',
                note: typeof body.note === 'string' ? body.note : '',
                dueAt: num(body.dueAt),
                reminderStyle: isReminderStyle(body.reminderStyle) ? body.reminderStyle : 'info',
                confirmOnComplete: body.confirmOnComplete === true,
                // 带 exec 就能"建一条并绑好执行"，工具和脚本都走这里。
                exec: coerceExecConfig(body.exec),
            };
            return { ok: true, todo: service.add(input) };
        }),
        postRoute(`${TODO_API_PREFIX}/update`, (body) => {
            const id = typeof body.id === 'string' ? body.id : '';
            const raw = (typeof body.patch === 'object' && body.patch !== null ? body.patch : {});
            const patch = {};
            if (typeof raw.title === 'string')
                patch.title = raw.title;
            if (typeof raw.note === 'string')
                patch.note = raw.note;
            if (raw.dueAt === null)
                patch.dueAt = undefined;
            else if (num(raw.dueAt) !== undefined)
                patch.dueAt = num(raw.dueAt);
            if (isReminderStyle(raw.reminderStyle))
                patch.reminderStyle = raw.reminderStyle;
            if (typeof raw.confirmOnComplete === 'boolean')
                patch.confirmOnComplete = raw.confirmOnComplete;
            if (typeof raw.done === 'boolean')
                patch.done = raw.done;
            // null 表示"取消执行绑定"，对象表示"改绑定"，缺省表示"不动"。
            if ('exec' in raw)
                patch.exec = raw.exec === null ? null : coerceExecConfig(raw.exec);
            const todo = service.update(id, patch);
            return todo === null ? { ok: false, error: 'not-found' } : { ok: true, todo };
        }),
        postRoute(`${TODO_API_PREFIX}/delete`, (body) => {
            const id = typeof body.id === 'string' ? body.id : '';
            service.remove(id);
            return { ok: true };
        }),
        postRoute(`${TODO_API_PREFIX}/complete`, (body) => {
            const id = typeof body.id === 'string' ? body.id : '';
            const todo = service.complete(id);
            return todo === null ? { ok: false, error: 'not-found' } : { ok: true, todo };
        }),
        postRoute(`${TODO_API_PREFIX}/snooze`, (body) => {
            const id = typeof body.id === 'string' ? body.id : '';
            const minutes = num(body.minutes) ?? 10;
            const todo = service.snooze(id, minutes);
            return todo === null ? { ok: false, error: 'not-found' } : { ok: true, todo };
        }),
        postRoute(`${TODO_API_PREFIX}/dismiss-reminder`, (body) => {
            const reminderId = typeof body.reminderId === 'string' ? body.reminderId : '';
            service.dismissReminder(reminderId);
            return { ok: true };
        }),
        // 认领一条提醒：多标签页 / 重启后只有第一个调用者能弹（won:true）。
        postRoute(`${TODO_API_PREFIX}/claim-reminder`, (body) => {
            const reminderId = typeof body.reminderId === 'string' ? body.reminderId : '';
            return service.claimReminder(reminderId);
        }),
        // 一键清掉「过期未弹」的提醒。
        postRoute(`${TODO_API_PREFIX}/dismiss-expired`, () => ({ ok: true, removed: service.dismissExpired() })),
        postRoute(`${TODO_API_PREFIX}/set-settings`, (body) => {
            const raw = (typeof body.settings === 'object' && body.settings !== null ? body.settings : {});
            const settings = service.setSettings({
                ...(typeof raw.soundByStyle === 'object' && raw.soundByStyle !== null
                    ? { soundByStyle: raw.soundByStyle }
                    : {}),
                ...(Array.isArray(raw.snoozeMinutes) ? { snoozeMinutes: raw.snoozeMinutes } : {}),
                ...(typeof raw.sound === 'object' && raw.sound !== null
                    ? { sound: raw.sound }
                    : {}),
                ...(typeof raw.dock === 'object' && raw.dock !== null
                    ? { dock: raw.dock }
                    : {}),
            });
            return { ok: true, settings };
        }),
    ];
}
/** 对外入口：先补齐别名前缀，再统一套闸门。 */
export function buildTodoRoutes(service, runner, gate) {
    return withAlias(makeTodoRoutes(service, runner)).map((route) => gated(route, gate));
}
//# sourceMappingURL=routes.js.map