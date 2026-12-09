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

import { randomUUID } from 'node:crypto'

const TTL_MS = 2 * 60_000

interface Pending {
  todoId: string
  expiresAt: number
}

const pending = new Map<string, Pending>()

/** 签发一个给指定待办的确认令牌（2 分钟内有效）。 */
export function issueConfirmToken(todoId: string, now = Date.now()): string {
  // 顺手清理过期项，避免长跑进程里无限增长。
  for (const [token, item] of pending) {
    if (item.expiresAt <= now) pending.delete(token)
  }
  const token = randomUUID()
  pending.set(token, { todoId, expiresAt: now + TTL_MS })
  return token
}

/** 消费令牌：todo 对得上且没过期才返回 true，无论成败都作废。 */
export function consumeConfirmToken(token: string | undefined, todoId: string, now = Date.now()): boolean {
  if (typeof token !== 'string' || token === '') return false
  const item = pending.get(token)
  if (item === undefined) return false
  pending.delete(token)
  return item.todoId === todoId && item.expiresAt > now
}

/** 仅供测试：清空所有令牌。 */
export function resetConfirmTokens(): void {
  pending.clear()
}
