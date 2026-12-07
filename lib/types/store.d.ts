/**
 * 磁盘持久化：todo + 提醒事件 + 设置写一份 JSON 到 $DSH_HOME/todo-reminder/todos.json。
 * 原子写（tmp + rename）、容错读（损坏 → 先把原件改名留底，再以空清单启动）。
 * 只依赖 node: 内置模块。
 * @module dsh-todo-reminder/store
 */
import { type ReminderEvent, type TodoItem, type TodoSettings } from './types.js';
/** 持久化文档形态。 */
export interface PersistedTodoDoc {
    todos: TodoItem[];
    reminders: ReminderEvent[];
    settings: TodoSettings;
}
/** 持久化目录：$DSH_HOME（优先）或 ~/.dsh。 */
export declare function todoHomeDir(): string;
/** 数据文件绝对路径。 */
export declare function todoDataFile(): string;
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
};
/** 兼容入口：只要文档（告警由 loadDocWithStatus 提供）。 */
export declare function loadDoc(file?: string): PersistedTodoDoc;
/** 原子写持久化数据；失败返回告警文案（内存态照常工作，但界面必须看得见）。 */
export declare function saveDoc(doc: PersistedTodoDoc, file?: string): string | undefined;
