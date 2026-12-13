/**
 * TodoService：待办 CRUD + 到期提醒调度 + 设置 + 订阅（SSE 推送源）。纯框架无关
 * （不 extend cordis Service、不依赖 @deepseek-ai/* 运行时），只依赖 node: 内置 +
 * 本地 store/types，因此 host 半 tsc 产物自包含、任何装配路径都能加载。
 * @module dsh-todo-reminder/service
 */
import { type DockSettings, type ExecRun, type ExecStatus, type ReminderStyle, type SoundSettings, type TodoAddInput, type TodoItem, type TodoPatch, type TodoSettings, type TodoState } from './types.js';
export interface TodoServiceConfig {
    /** 调度 tick 间隔（ms）。 */
    tickMs?: number;
}
/** 默认调度间隔：5 秒。 */
export declare const DEFAULT_TICK_MS = 5000;
type StateListener = (state: TodoState) => void;
/** 设置补丁（按字段允许部分更新）。 */
export interface TodoSettingsPatch {
    soundByStyle?: Partial<Record<ReminderStyle, boolean>>;
    snoozeMinutes?: number[];
    sound?: Partial<SoundSettings>;
    dock?: Partial<DockSettings>;
    /** 传入锚点会话 id；空串表示清掉（下次执行会重新建一条）。 */
    execAnchorSessionId?: string;
    /**
     * 按工作区分桶的锚点表：整表覆盖，值为空串表示删掉这一桶。
     * 空对象表示清空全部锚点（下次执行重新建）。
     */
    execAnchors?: Record<string, string>;
}
export declare class TodoService {
    private doc;
    private readonly dataFile;
    private readonly subscribers;
    /** 启动时的读取告警（数据文件损坏已留底 / 有条目被跳过）。 */
    private readonly loadWarning?;
    /** 最近一次写入失败的原因（成功即清空）。 */
    private writeWarning?;
    constructor(dataFile?: string);
    /** 订阅状态变化（SSE 推送用）。返回取消订阅函数。 */
    subscribe(listener: StateListener): () => void;
    /** 完整状态快照。 */
    state(): TodoState;
    /** 新建待办。 */
    add(input: TodoAddInput): TodoItem;
    /** 更新待办字段。 */
    update(id: string, patch: TodoPatch): TodoItem | null;
    /** 删除待办（并清理其提醒）。 */
    remove(id: string): void;
    /** 完成待办（并清理其提醒）。 */
    complete(id: string): TodoItem | null;
    /** 稍后提醒：把已触发的提醒延后 minutes 分钟。 */
    snooze(id: string, minutes: number): TodoItem | null;
    /** 忽略一条提醒（确认已看到，不再提醒）。 */
    dismissReminder(reminderId: string): void;
    /**
     * 认领一条提醒（多标签页 / 重启后不重放的互斥点）。
     * 谁先把 `claimedAt` 写进 host，谁负责弹；后到的窗口拿 `won:false` 就不再弹。
     * @returns `won` 表示本次调用是否抢到（首次认领）。
     */
    claimReminder(reminderId: string): {
        ok: boolean;
        won: boolean;
        claimedAt?: number;
    };
    /** 清掉所有「过期未弹」的提醒（面板上的一键忽略）。@returns 清掉的条数。 */
    dismissExpired(): number;
    /** 更新用户设置。 */
    setSettings(patch: TodoSettingsPatch): TodoSettings;
    /** 当前设置（深拷贝）。 */
    settings(): TodoSettings;
    /**
     * 调度 tick：扫描到期且未触发的待办，生成提醒事件。
     * @param now - 当前 epoch ms。
     */
    tick(now: number): void;
    /** 导出负载：结构版本 + 全部待办 + 设置（提醒事件是运行时状态，不导出）。 */
    exportPayload(now?: number): {
        schemaVersion: number;
        exportedAt: number;
        todos: TodoItem[];
        settings: TodoSettings;
    };
    /** 导出成 Markdown：给人看、贴进笔记，字段与 JSON 导出一致。 */
    exportMarkdown(now?: number): string;
    /**
     * 导入待办：按 `id + createdAt` 去重（同一份文件导两次不会翻倍）。
     * 已存在的条目以本地为准、原地不动；新条目按创建时间并入。
     */
    importTodos(raw: unknown): {
        added: number;
        skipped: number;
        invalid: number;
    };
    /** 按 id 取一条待办（执行器用）。 */
    getTodo(id: string): TodoItem | undefined;
    /** 今天（本地日）已经起跑的次数 —— 单日上限的计数口径。 */
    runsToday(now?: number): number;
    /**
     * 同一幂等键的**最近一次**运行。必须取最新那条：失败后重跑会新增一条，
     * 若取最旧的，重跑会永远被那条失败记录挡住。
     */
    findRunByKey(key: string): ExecRun | undefined;
    /** 某条待办的执行记录（新的在前）。 */
    runsFor(todoId: string): ExecRun[];
    /** 登记一次起跑：先占住幂等键，再真正建会话。 */
    beginRun(input: {
        todoId: string;
        title: string;
        key: string;
    }): ExecRun;
    /** 会话建好后回填 sessionId（前端据此跳转）。 */
    attachRunSession(runId: string, sessionId: string): void;
    /** 收尾：写终态 + 摘要/错误。已经是终态的运行不再改动（取消是粘性的）。 */
    finishRun(runId: string, patch: {
        status: ExecStatus;
        summary?: string;
        error?: string;
    }): ExecRun | null;
    private clearRemindersFor;
    private flush;
    private notify;
}
export {};
