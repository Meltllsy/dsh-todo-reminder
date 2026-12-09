/**
 * 执行闭环：把一条待办真的交给 agent 跑，跑完回写。
 *
 * 走 DSH 的 **host 服务 `sessionController`**（不是浏览器里的 uiWorkspace）：
 * 建会话 → 投喂指令 → 等静默 → 取助手最后一段回复当摘要。
 * 因为全在 Host 进程里，**浏览器关掉照样跑**；服务不存在（老版本 DSH）时
 * `available()` 返回 false，功能整体降级而不是报错。
 *
 * 只依赖 node: 与本地类型，不 import 任何 @deepseek-ai/*。
 * @module dsh-todo-reminder/exec
 */
import type { TodoService } from './service.js';
import { type ExecRun, type TodoItem } from './types.js';
/**
 * `sessionController` 用到的那几个方法（局部类型，避免运行时依赖）。
 * 注意：这几个方法都把**取消信号**放在第二个位置参数上（契约里的
 * `cancellation: { parameter: 'signal' }`），不是放进 request 对象 ——
 * 缺了它，实现内部的 `signal.throwIfAborted()` 会直接抛 TypeError。
 */
export interface SessionControllerLike {
    create(input: {
        workspaceId?: string;
        cwd?: string;
        sessionId?: string;
        agentPreset?: string;
    }, signal?: AbortSignal): Promise<{
        sessionId: string;
    }>;
    prompt(input: {
        requestId: string;
        sessionId: string;
        mode: 'queue' | 'steer';
        content: Array<{
            type: 'text';
            text: string;
        }>;
        clientTimeZone?: string;
    }, signal?: AbortSignal): Promise<{
        accepted: boolean;
    }>;
    wait(input: {
        sessionId: string;
        timeoutMs?: number;
        afterSeq?: number;
        maxMessages?: number;
        signal?: AbortSignal;
    }, signal?: AbortSignal): Promise<ExecWaitValue>;
    cancel?(input: {
        sessionId: string;
    }, signal?: AbortSignal): Promise<unknown>;
}
/** `wait` 的返回值（只取我们真正用到的字段）。 */
export interface ExecWaitValue {
    reason?: 'idle' | 'input-required' | 'timeout';
    state?: {
        active?: boolean;
    };
    output?: unknown;
}
export interface ExecDeps {
    service: TodoService;
    /** 惰性取 host 服务：老版本 DSH 上没有，取到 undefined 就走降级。 */
    getController(): SessionControllerLike | undefined;
}
export type ExecError = 'not-found' | 'already-done' | 'no-exec-config' | 'confirm-required' | 'already-running' | 'already-ran' | 'daily-limit' | 'exec-unsupported' | 'start-failed';
export interface ExecStartResult {
    ok: boolean;
    error?: ExecError;
    message?: string;
    run?: ExecRun;
    /** `confirm-required` 时一并给出：界面拿它再发一次才算用户真点过。 */
    confirmToken?: string;
}
/** 调度执行器。 */
export declare class ExecRunner {
    private readonly deps;
    constructor(deps: ExecDeps);
    /** 当前宿主是否支持真正的后台执行。 */
    available(): boolean;
    /** 起跑：幂等键 + 单日上限 + 危险权限确认，三关都过才建会话。 */
    start(todoId: string, opts?: {
        confirmToken?: string;
        force?: boolean;
    }): Promise<ExecStartResult>;
    /** 取消一次执行（同时取消 host 上的会话）。 */
    cancel(runId: string): Promise<{
        ok: boolean;
        error?: string;
        run?: ExecRun;
    }>;
    /**
     * 等会话静默：成功 → 待办置完成 + 写摘要；失败/超时 → 保持未完成。
     * 这个循环活在 Host 里，页面关掉也不影响。
     */
    private awaitCompletion;
    /** 尽力停掉会话；宿主不支持 cancel 时安静跳过。 */
    private stopSession;
}
/** 幂等键：同一待办 + 同一到期点只跑一次；改过提醒时间就是新的一次。 */ export declare function execKey(todo: TodoItem): string;
/** 投喂给 agent 的第一条消息：待办标题 + 附加指令 + 收尾要求。 */
export declare function buildPrompt(todo: TodoItem): string;
/** 从 `wait().output` 里抽最后一段助手正文：结构优先，形状不认识才退回宽递归。 */
export declare function extractSummary(output: unknown): string;
