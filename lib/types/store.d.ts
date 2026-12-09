/**
 * 磁盘持久化：todo + 提醒事件 + 设置写一份 JSON 到 $DSH_HOME/todo-reminder/todos.json。
 * 原子写（tmp + rename）、容错读（损坏 → 先把原件改名留底，再以空清单启动）。
 * 结构升级走 `schemaVersion` + 迁移链：读到旧文件先逐级升到当前版本，再原子写回。
 * 只依赖 node: 内置模块。
 * @module dsh-todo-reminder/store
 */
import { type ExecRun, type ReminderEvent, type TodoItem, type TodoSettings } from './types.js';
/** 当前持久化结构版本：加字段或改语义时 +1，并在 MIGRATIONS 里补一级。 */
export declare const SCHEMA_VERSION = 3;
/** 持久化文档形态。 */
export interface PersistedTodoDoc {
    schemaVersion: number;
    todos: TodoItem[];
    reminders: ReminderEvent[];
    runs: ExecRun[];
    settings: TodoSettings;
}
/** 持久化目录：$DSH_HOME（优先）或 ~/.dsh。 */
export declare function todoHomeDir(): string;
/** 数据文件绝对路径。 */
export declare function todoDataFile(): string;
/**
 * 把外部 JSON 里的待办数组转成合法条目（导入用）。
 * 与读盘同一条容错路径：字段缺失照常补默认，整条不像待办才计入 invalid。
 */
export declare function coerceTodos(raw: unknown): {
    todos: TodoItem[];
    invalid: number;
};
export declare function emptyDoc(): PersistedTodoDoc;
/**
 * 读取持久化数据；缺失 → 空。
 * 损坏时**先把原件改名留底**（`todos.json.corrupt-<时间戳>`）再返回空清单 +
 * warning —— 否则下一次写入会把用户唯一的原件覆盖成空，等于静默丢数据。
 * @returns 文档 + 可选的非致命告警文案。
 */
export declare function loadDocWithStatus(file?: string): {
    doc: PersistedTodoDoc;
    warning?: string;
    migratedFrom?: number;
};
/** 兼容入口：只要文档（告警由 loadDocWithStatus 提供）。 */
export declare function loadDoc(file?: string): PersistedTodoDoc;
/** 当前存储是否处于只读降级（供界面提示用）。 */
export declare function readOnlyState(): string | undefined;
/** 原子写持久化数据；失败返回告警文案（内存态照常工作，但界面必须看得见）。 */
export declare function saveDoc(doc: PersistedTodoDoc, file?: string): string | undefined;
