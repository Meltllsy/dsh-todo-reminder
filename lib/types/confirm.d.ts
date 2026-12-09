/**
 * 一次性确认令牌。
 *
 * 为什么不是请求体里的 `confirmed: true`：那是调用方自己声明"用户同意了"，
 * 任何能碰到 HTTP 的人（或任何能调工具的模型）都能伪造。确认必须由真正
 * 渲染界面的一方发起、由宿主签发，且**只能用一次**。
 *
 * 令牌只活在内存里：宿主重启即失效，正好符合"这一次点过才算"的语义。
 * @module dsh-todo-reminder/confirm
 */
/** 签发一个给指定待办的确认令牌（2 分钟内有效）。 */
export declare function issueConfirmToken(todoId: string, now?: number): string;
/** 消费令牌：todo 对得上且没过期才返回 true，无论成败都作废。 */
export declare function consumeConfirmToken(token: string | undefined, todoId: string, now?: number): boolean;
/** 仅供测试：清空所有令牌。 */
export declare function resetConfirmTokens(): void;
