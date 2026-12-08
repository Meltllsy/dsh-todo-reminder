/**
 * 共享类型：host 与 client 都引用的数据结构（纯类型 + 少量纯函数）。
 * 本包只管**个人待办** —— 一份全局清单，与 DSH 会话、与任何具体任务无关。
 * 会话的完成/审批提醒在另一个独立插件 dsh-session-attention 里。
 * @module dsh-todo-reminder/types
 */
export const REMINDER_STYLES = ['info', 'success', 'warning', 'danger'];
export function isReminderStyle(value) {
    return typeof value === 'string' && REMINDER_STYLES.includes(value);
}
/** 夹紧数值到 [min,max]；非有限数回退 fallback。 */
export function clampNumber(value, min, max, fallback) {
    const n = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(n))
        return fallback;
    return Math.min(max, Math.max(min, n));
}
export const EXEC_TARGETS = ['session', 'board'];
export const EXEC_PERMISSIONS = ['read-only', 'workspace-write', 'danger-full-access'];
export function isExecTarget(value) {
    return typeof value === 'string' && EXEC_TARGETS.includes(value);
}
export function isExecPermission(value) {
    return typeof value === 'string' && EXEC_PERMISSIONS.includes(value);
}
/** 超过这个时长才被调度发现的提醒算「过期」：不再弹 toast / 不再响铃，只计数。 */
export const STALE_REMINDER_MS = 30 * 60_000;
export const DEFAULT_TODO_SETTINGS = {
    soundByStyle: { info: true, success: true, warning: true, danger: true },
    snoozeMinutes: [5, 15, 60],
    sound: { inPage: true, volume: 0.7, dangerRepeat: 3 },
    dock: { enabled: true, showNext: true },
};
/** 清洗分钟数列表：只留 1..1440 的整数、去重、升序、限长 8。空返回空数组。 */
export function sanitizeMinutesList(values) {
    const set = new Set();
    for (const value of values) {
        const n = typeof value === 'number' ? value : Number(value);
        if (Number.isInteger(n) && n >= 1 && n <= 1440)
            set.add(n);
    }
    return [...set].sort((a, b) => a - b).slice(0, 8);
}
/** 单日执行次数上限：重复待办一到期就跑会烧额度，给个硬闸。 */
export const MAX_RUNS_PER_DAY = 20;
/** 历史执行记录保留条数。 */
export const MAX_RUNS_KEPT = 50;
/** 清洗执行配置：字段缺失 / 类型不对一律丢弃，不猜。 */
export function coerceExecConfig(raw) {
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const record = raw;
    const target = isExecTarget(record.target) ? record.target : 'session';
    const text = (value) => {
        const s = typeof value === 'string' ? value.trim() : '';
        return s === '' ? undefined : s;
    };
    const config = { target };
    const workspaceId = text(record.workspaceId);
    if (workspaceId !== undefined)
        config.workspaceId = workspaceId;
    const presetId = text(record.presetId);
    if (presetId !== undefined)
        config.presetId = presetId;
    const model = text(record.model);
    if (model !== undefined)
        config.model = model;
    const prompt = text(record.prompt);
    if (prompt !== undefined)
        config.prompt = prompt;
    if (isExecPermission(record.permission))
        config.permission = record.permission;
    return config;
}
/** 执行是否「配全了」：会话目标必须至少有 workspace 或附加指令，否则跑起来也是空转。 */
export function isExecConfigured(config) {
    if (config === undefined)
        return false;
    if (config.target === 'session')
        return config.workspaceId !== undefined || config.prompt !== undefined;
    return true;
}
//# sourceMappingURL=types.js.map