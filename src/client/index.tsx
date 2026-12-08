/**
 * dsh-todo-reminder 浏览器半：注入样式，注册外壳的三个官方座位 ——
 * 侧边栏「待办」行、主面板页、全局浮层（到期 toast + 右侧待办条）。
 *
 * 面板是外壳 `main` 座位的独立页面：只有被选中时才挂载，未选中时对话列完全不受影响。
 * 失败策略：座位注册异常只记录、不抛出（外部插件不得拖垮 GUI 启动）。
 * @module dsh-todo-reminder/client
 */

import { attachLocale } from './i18n.ts'
import { registerOverlay, registerPanel } from './panel-seat.tsx'
import { injectStyles } from './styles.ts'
import { todoStore } from './todo-store.ts'

/** 依赖的外壳服务：官方座位（slots）+ 布局（✕ 时切回对话）。 */
export const inject = ['slots', 'layout']

/** 客户端上下文最小接口（与 panel-seat 的 SeatContext 同构）。 */
export interface TodoClientContext {
  readonly slots: { inject(key: string, callback: () => () => void): () => void, register(options: Record<string, unknown>, component: unknown): () => void }
  readonly layout?: { selectPanel?: (id: string | null) => void }
}

export function apply(ctx: TodoClientContext): () => void {
  injectStyles()

  const disposers: Array<() => void> = []

  // 文案跟随 DSH 主界面语言（locale 服务可选，缺了退回浏览器语言），随插件一起解绑。
  try { disposers.push(attachLocale((ctx as any).get?.('locale'))) } catch (error) { console.error('[dsh-todo-reminder] locale 接线失败:', error) }

  // 执行摘要里「打开会话」用：uiWorkspace 可选，缺了只退化成显示会话 id（不新增内部依赖）。
  try { todoStore.attachShell({ uiWorkspace: (ctx as any).get?.('uiWorkspace') }) } catch { }

  // 面板 = 外壳官方座位（sidebar.panellist 行 + main 页面），单一实现。
  // 不保留 DOM 注入回退：回退会静默接管，让人以为修好了，实际一直跑旧路径 ——
  // 重复入口、灰底、✕ 关不掉，全是它造成的。座位不可用时宁可不显示，也不假装正常。
  try { disposers.push(registerPanel(ctx)) } catch (error) { console.error('[dsh-todo-reminder] 面板座位注册失败:', error) }
  try { disposers.push(registerOverlay(ctx)) } catch (error) { console.error('[dsh-todo-reminder] 悬浮层注册失败:', error) }

  /** 统一清理：幂等（splice 后为空即无事），dispose 事件与返回值共用。 */
  const cleanup = (): void => {
    for (const dispose of disposers.splice(0)) {
      try { dispose() } catch { }
    }
  }

  // 外壳停用插件时不一定调用返回的清理函数（表现：关掉插件后右侧悬浮窗仍在），
  // 顺手订阅 cordis 的 dispose 事件兜住；上下文不支持就忽略。
  try {
    const onDispose = (ctx as any).on
    if (typeof onDispose === 'function') onDispose.call(ctx, 'dispose', cleanup)
  } catch { }

  return cleanup
}
