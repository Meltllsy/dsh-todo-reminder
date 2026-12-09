/**
 * Todo HTTP 路由：浏览器经同源 /api/todo/* JSON 端点读写（与 dsh-pet 的
 * /api/pet/* 同模式），另加 /api/todo/events SSE 事件流实时推送状态变化。
 * host 用 ctx.webServer.register 注册这些 exact 路由。
 * @module dsh-todo-reminder/routes
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { TodoService } from './service.js';
import type { ExecRunner } from './exec.js';
import { type Gate } from './guard.js';
/** webServer 路由描述（局部类型，避免 host 运行时依赖 @deepseek-ai/dsh-host-webserver）。 */
export interface WebRoute {
    kind: 'exact' | 'prefix';
    path: string;
    handler(req: IncomingMessage, res: ServerResponse): void | Promise<void>;
}
/** Browser-facing base path. */
export declare const TODO_API_PREFIX = "/api/todo";
/** 文档里写明的稳定前缀；与 `/api/todo` 等价，两个都注册（旧客户端不受影响）。 */
export declare const TODO_API_ALIAS = "/api/todo-reminder";
/** 构建完整路由族。 */
export declare function makeTodoRoutes(service: TodoService, runner?: ExecRunner): WebRoute[];
/** 对外入口：先补齐别名前缀，再统一套闸门。 */
export declare function buildTodoRoutes(service: TodoService, runner?: ExecRunner, gate?: Gate): WebRoute[];
