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
    /** 宿主支持给会话改名时用它把锚点会话标成「待办执行」。 */
    rename?(input: {
        sessionId: string;
        title: string;
    }, signal?: AbortSignal): Promise<unknown>;
}
/**
 * `ctx.get('agents')` 的最小面：拿到锚点会话的**活体 Agent**。
 *
 * 为什么不能只 create：`SessionCreateRequest` 没有权限 / 模型字段，
 * 而 `sessionController.prompt` 对 `origin:'subagent'` 的会话有守卫
 * （`session "…" is owned by subagent routing`），自己造的 subagent 会话
 * 驱动不了。正确的驱动入口是 `ctx.subagents.startActivation()`，
 * 而它要一个**活着的 parent Agent**——所以这里只保留 `get`。
 */
/** 活体 Agent 的最小形状（`ctx.agents.get()` 的返回值）。 */
export interface AgentLike {
    id: string;
}
/** `ctx.agents.resume()` 的返回值里我们用到的那部分。 */
export interface AgentHandleLike {
    agent: AgentLike;
    dispose(): Promise<void>;
}
export interface AgentsLike {
    get?(id: string): AgentLike | undefined;
    /**
     * 把持久化的会话重新加载成活体 Agent。重启之后锚点会话没被打开过就拿不到 Agent，
     * 只能用这个入口把它拉起来；老宿主没有该方法时保持降级。
     */
    resume?(options: {
        resumeSessionId: string;
        signal?: AbortSignal;
    }): Promise<AgentHandleLike>;
}
/** `wait` 之后的收尾结果。 */
export interface SubagentResultLike {
    output?: readonly unknown[];
    stopReason?: string;
    diagnostic?: string;
}
/** 一次 subagent 激活（`ctx.subagents.startActivation` 的返回值）。 */
export interface SubagentActivationLike {
    childId: string;
    name?: string;
    messageId?: string;
    result: Promise<SubagentResultLike>;
    dispose(): Promise<void>;
}
/**
 * `ctx.get('subagents')` 的最小面：把待办当成一次真正的 subagent 任务跑。
 * `result` 在子会话结束后兑现，直接给我们结论，不用再轮询会话。
 */
export interface SubagentsLike {
    getProvider?(name: string): {
        name: string;
    } | undefined;
    startActivation(spec: {
        provider: string;
        label: string;
        prompt: Array<{
            type: 'text';
            text: string;
        }>;
        parent: unknown;
        signal: AbortSignal;
        delivery: 'parent' | 'caller';
        cwd?: string;
        agentPreset?: string;
    }): Promise<SubagentActivationLike>;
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
    /** `ctx.get('subagents')`：有它才能把执行跑成 subagent（0.2.2+ 的官方投递通道）。 */
    getSubagents?(): SubagentsLike | undefined;
    /** `ctx.get('agents')`：拿到锚点会话的活体 Agent 给 subagents 当 parent。 */
    getAgents?(): AgentsLike | undefined;
    /** `ctx.get('workspaceRegistry')`：把执行会话归到具名工作区（只影响侧边栏归类）。 */
    getWorkspaceRegistry?(): WorkspaceRegistryLike | undefined;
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
/**
 * 侧边栏里这个分组显示的名字。默认没有工作区时所有执行会话都会掉进「未分组」，
 * 名字等于什么都没说；挂到一个具名工作区之后，用户一眼知道这组是谁产生的。
 */
export declare const EXEC_WORKSPACE_TITLE = "\u5F85\u529E\u6267\u884C";
/** `workspaceRegistry`（可选服务，缺了就退回「未分组」）。 */
export interface WorkspaceRegistryLike {
    create(path: string, title?: string): Promise<WorkspaceLike | undefined>;
}
/** `workspaceRegistry.create()` 的返回值里我们用到的那部分。 */
export interface WorkspaceLike {
    id: string;
    attachSession?(sessionId: string): Promise<void>;
}
/** 执行工作区的绝对路径：数据目录下的 `exec-workspace/`。 */
export declare function execWorkspaceDir(): string;
/**
 * 执行子会话的标题：带上待办标题，这样会话列表里一串「待办执行」也能一眼分辨。
 * 待办没标题时退回锚点标题。
 */
export declare function execSessionLabel(todo: TodoItem): string;
/** 调度执行器。 */
export declare class ExecRunner {
    private readonly deps;
    /** 同一锚点的 resume 只跑一次：并发执行时共用同一个 Promise。 */
    private readonly reviving;
    constructor(deps: ExecDeps);
    /** 当前宿主是否支持真正的后台执行。 */
    available(): boolean;
    /** 起跑：幂等键 + 单日上限 + 危险权限确认，三关都过才建会话。 */
    start(todoId: string, opts?: {
        confirmToken?: string;
        force?: boolean;
    }): Promise<ExecStartResult>;
    /**
     * 用官方 subagent 通道起一次执行。返回 undefined = 这条路走不通（没有锚点
     * 活体 Agent / 没有可用 provider / 宿主拒绝），调用方退回顶层会话。
     */
    private startActivation;
    /**
     * 拿到锚点会话的活体 Agent。
     *
     * 重启之后持久化的锚点**不在**活体表里（没人打开过它），这时用 `agents.resume()`
     * 把它加载回来——否则每次重启后的第一次执行都会退化成「顶层会话」，
     * 侧边栏里就会又冒出一条新的重名会话。
     */
    private resolveAnchorAgent;
    /**
     * 等 subagent 跑完：成功 → 待办置完成 + 写摘要；其它 → 保持未完成。
     * 结果由 activation.result 直接兑现，不用再轮询会话。
     */
    private awaitActivation;
    /**
     * 取「待办执行」锚点会话：记在 settings 里，跨重启复用；没有就建一条并改名。
     * 改名失败不影响功能（只是外壳里显示成"新会话"）。
     *
     * 顺手把会话挂进具名的执行工作区：不挂的话侧边栏会把它塞进「未分组」，
     * 那个名字对用户没有任何信息量。工作区相关失败一律忽略，执行不受影响。
     */
    private ensureAnchor;
    /**
     * 忘记一条失效的锚点：只清这一桶，下次执行会重建。
     * 会话被删掉/移走之后必须清，否则每次都会撞同一具尸体。
     */
    private forgetAnchor;
    /** 建/取执行工作区。宿主没有 workspaceRegistry、或目录建不出来 → undefined。 */
    private ensureWorkspace;
    /** 把（可能是历史遗留的）锚点会话挂进工作区；幂等，失败只记现场。 */
    private attachToWorkspace;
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
/** 幂等键：同一待办 + 同一到期点只跑一次；改过提醒时间就是新的一次。 */
export declare function execKey(todo: TodoItem): string;
/**
 * 挑一个 subagent provider：优先 `spawn`（干净子会话，不继承父上下文），
 * 没有就退 `fork`。两个都不在 = 这台机器没装 subagent 插件，走退路。
 */
export declare function pickProvider(subagents: SubagentsLike): string | undefined;
/** 投喂给 agent 的第一条消息：待办标题 + 附加指令 + 收尾要求。 */
export declare function buildPrompt(todo: TodoItem): string;
/** 从 `wait().output` 里抽最后一段助手正文：结构优先，形状不认识才退回宽递归。 */
export declare function extractSummary(output: unknown): string;
