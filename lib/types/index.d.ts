/**
 * dsh-todo-reminder host 半 —— 挂载 TodoService、HTTP 路由（含 SSE 推送）、定时调度、
 * agent 工具与 systemPrompt 公告。
 *
 * 本插件是**全局个人待办**：一份清单、与 DSH 会话无关，不监听任何 session 事件。
 * DSH 会话的完成 / 提问 / 审批提醒是另一个独立插件 dsh-session-attention。
 * host 半只依赖 node: 内置模块（自包含）。
 * @module dsh-todo-reminder
 */
import { type TodoServiceConfig } from './service.js';
/** host 上下文最小接口（webServer / timer / tools / systemPrompt 由 cordis 注入）。 */
export interface TodoHostContext {
    webServer: {
        register(route: {
            kind: 'exact' | 'prefix';
            path: string;
            handler: unknown;
        }): () => void;
    };
    interval(callback: () => void, ms: number): () => void;
    effect(fn: () => (() => void) | void, label?: string): () => void;
    tools: {
        register(definition: unknown): () => void;
    };
    systemPrompt?: {
        section(opts: {
            name: string;
            order: number;
            text: string;
        }): () => void;
    };
    /** 惰性取服务（sessionController 只在 0.2.2+ 存在，取不到就走降级）。 */
    get?<T>(name: string): T | undefined;
}
/** 稳定的 cordis 插件名（与 cordis.patch.yml insert id 一致）。 */
export declare const name = "todo-reminder";
/** host 半需要的注入服务。 */
export declare const inject: string[];
/**
 * 面向模型的公告（每轮都会占用上下文，所以只留必要事实：入口、工具、限制、数据位置）。
 */
export declare const TODO_GUIDANCE = "\u672C\u673A\u5DF2\u5B89\u88C5 dsh-todo-reminder\uFF08\u4E2A\u4EBA\u5F85\u529E\uFF1A\u4E00\u4EFD\u5168\u5C40\u6E05\u5355\uFF0C\u4E0E\u5177\u4F53\u4F1A\u8BDD\u65E0\u5173\uFF09\u3002\u5165\u53E3\uFF1A\u4FA7\u8FB9\u680F\u300C\u5F85\u529E\u300D\u6216\u7A97\u53E3\u53F3\u4FA7\u5E38\u9A7B Dock\uFF1B\u5DE5\u5177\uFF1Atodo_add / todo_list / todo_complete / todo_snooze / todo_delete / todo_run / todo_exec_status / todo_cancel_exec\u3002\u7ED1\u5B9A\u4E86\u6267\u884C\u7684\u5F85\u529E\u53EF\u7528 todo_run \u4EA4\u7ED9 agent \u771F\u8DD1\uFF08host \u4E0A\u8D77\u4F1A\u8BDD\uFF0C\u6D4F\u89C8\u5668\u5173\u7740\u4E5F\u8DD1\u5B8C\u5E76\u56DE\u5199\u5B8C\u6210 + \u6458\u8981\uFF09\u3002\u7528\u6237\u8BF4\u300C\u5F85\u529E / \u63D0\u9192\u6211 / \u4EFB\u52A1\u6E05\u5355\u300D\u5373\u6307\u672C\u63D2\u4EF6\u3002\u9650\u5236\uFF1A\u63D0\u9192\u8981 GUI \u5F00\u7740\u624D\u5F39\uFF0C\u5168\u5173\u671F\u95F4\u7684\u63D0\u9192\u4E0B\u6B21\u6253\u5F00\u8865\u5F39\uFF0C\u8D85\u8FC7 30 \u5206\u949F\u7684\u53EA\u8BA1\u6570\u4E0D\u5F39\uFF1B\u6267\u884C\u9700 DSH 0.2.2+\uFF0C\u5355\u65E5\u4E0A\u9650 20 \u6B21\u5E76\u6D88\u8017 API \u989D\u5EA6\u3002\u6570\u636E\u5728 ~/.dsh/todo-reminder/todos.json\u3002\u4F1A\u8BDD\u7684\u8DD1\u5B8C / \u63D0\u95EE / \u5BA1\u6279\u63D0\u9192\u5C5E\u4E8E\u53E6\u4E00\u63D2\u4EF6 dsh-session-attention\u3002";
/**
 * host 装配：创建服务、注册路由、注册工具、启动调度、注入公告。
 * @param ctx - host 上下文（webServer + timer + tools + systemPrompt 已注入）。
 * @param config - 插件配置（缺省用默认值）。
 */
export declare function apply(ctx: TodoHostContext, config?: TodoServiceConfig): void;
export { TodoService } from './service.js';
export type { TodoServiceConfig } from './service.js';
export type { ReminderEvent, ReminderStyle, TodoAddInput, TodoItem, TodoPatch, TodoSettings, TodoState } from './types.js';
