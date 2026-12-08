/**
 * 客户端文案层：**跟随 DSH 主界面语言**，不猜操作系统语言。
 *
 * 做法：向外壳的 `locale` 服务登记英文词典，再用 `locale.bind(ns)` 取词。
 * key 直接用界面上的中文原文 —— locale 服务的查找顺序是「当前语言 → 该语言的
 * fallback 链 → common → 最后显示 key 本身」，所以：
 *   · 没登记的 key 自动显示中文（不会出现空白或乱码）
 *   · 英文只维护一份差异词典，不必和 key 保持两套命名同步
 *   · locale 服务不存在（老版本 DSH）时退回浏览器语言判断，仍然能显示英文
 *
 * 组件侧用 `useT()`：订阅 locale 快照，切语言时原地重渲染。
 * @module dsh-todo-reminder/client/i18n
 */

import { useSyncExternalStore } from 'react'

/** 本插件在 locale 注册表里的命名空间（与 cordis.patch.yml 的插件名一致）。 */
const NS = 'dsh-todo-reminder'

/** 已登记的英文词典：key = 中文原文。 */
export const EN: Record<string, string> = {
  // 入口 / 面板骨架
  '待办': 'Todos',
  '提醒': 'Reminders',
  '提醒我': 'Remind me',
  '设置': 'Settings',
  '待办面板': 'Todo panel',
  // 通用按钮
  '添加': 'Add',
  '取消': 'Cancel',
  '完成': 'Done',
  '忽略': 'Dismiss',
  '删除': 'Delete',
  '保存': 'Save',
  '全部忽略': 'Dismiss all',
  '确认完成': 'Confirm done',
  // 提醒 toast
  '稍后 {minutes} 分钟': 'Snooze {minutes} min',
  '确定完成「{title}」吗？': 'Mark “{title}” as done?',
  '点击回到 DSH 处理（完成 / 稍后提醒 / 忽略）': 'Open DSH to handle it (done / snooze / dismiss)',
  // 样式名
  '信息': 'Info',
  '完成提醒': 'Done',
  '注意': 'Warning',
  '紧急': 'Urgent',
  // 表单
  '要提醒自己什么？': 'What should I be reminded of?',
  '备注（可选）': 'Note (optional)',
  '完成需确认': 'Confirm before completing',
  '还没有待办。添加一条，或设置提醒时间，到期后这里会弹出提醒。':
    'No todos yet. Add one — optionally with a reminder time — and it will pop up when due.',
  // 存储告警
  '数据告警': 'Storage warning',
  // 面板细节
  '已完成': 'Completed',
  '待办提醒': 'Todo reminders',
  '系统通知已阻止': 'Notifications blocked',
  '开启系统通知': 'Enable notifications',
  '📋 个人待办 —— 你自己的事情': '📋 Personal todos — your own things',
  '响铃样式': 'Sound by style',
  '稍后提醒': 'Snooze options',
  '分钟': 'min',
  '待办提醒音': 'Todo sound',
  '页面内响铃': 'In-page sound',
  '音量': 'Volume',
  '紧急连响': 'Urgent repeats',
  '试听': 'Preview',
  '打开文件夹': 'Open folder',
  '右侧待办条': 'Right-edge dock',
  '显示': 'Show',
  '收起时显示下一条': 'Show next item when collapsed',
  '有 {count} 条提醒超过 30 分钟才被检查到，没有弹窗打扰你。':
    '{count} reminder(s) were noticed more than 30 minutes late and did not pop up.',
  // 右侧待办条
  '标记完成': 'Mark done',
  '稍后': 'Snooze',
  '删除这条待办': 'Delete this todo',
  '暂无待办': 'No todos',
  '无待办': 'Nothing scheduled',
  '收起到边缘': 'Collapse to edge',
  '收起': 'Collapse',
  '要做什么？回车添加': 'What to do? Enter to add',
  '什么时候提醒': 'When to remind',
  '没有待办。': 'No todos.',
  '上面加一条，到点会提醒你。': 'Add one above and it will remind you when due.',
  '打开完整面板': 'Open full panel',
  '💾 数据': '💾 Data',
  '导出 JSON': 'Export JSON',
  '导出 Markdown': 'Export Markdown',
  '导入': 'Import',
  '复制 ICS 地址': 'Copy ICS URL',
  '已导入 {added} 条，跳过 {skipped} 条': 'Imported {added}, skipped {skipped}',
  '导入失败：{error}': 'Import failed: {error}',
  'ICS 地址已复制': 'ICS URL copied',
  '不提醒': 'No reminder',
  '10 分钟后': 'In 10 min',
  '30 分钟后': 'In 30 min',
  '1 小时后': 'In 1 hour',
  '3 小时后': 'In 3 hours',
  '明天 9:00': 'Tomorrow 9:00',
  '点击展开清单 · 上下拖动可移动': 'Click to expand · drag to move',
  '拖动可上下移动': 'Drag to move',
  '稍后 {minutes} 分钟再提醒': 'Snooze {minutes} min',
}

/** 需要登记英文的语言 id（主界面语言可能是 en / en-US / en-GB）。 */
const EN_LOCALES = ['en', 'en-US', 'en-GB']

type Translate = (key: string) => string

/** 外壳 locale 服务的最小接口（只用到登记与取词）。 */
export interface LocaleFace {
  register(ns: string, locale: string, dict: Record<string, string>): unknown
  bind(ns: string): Translate
  subscribe?(listener: () => void): () => void
}

let revision = 0
let bound: Translate | undefined
let englishFallback = false
const listeners = new Set<() => void>()

function emit(): void {
  revision += 1
  for (const listener of listeners) listener()
}

function browserPrefersEnglish(): boolean {
  const language = typeof navigator === 'undefined' ? 'zh' : navigator.language || 'zh'
  return !/^zh/i.test(language)
}

/**
 * 接入外壳 locale 服务；`undefined` 表示服务不存在（老版本 DSH），退回浏览器语言。
 * @returns 解绑函数（随插件 dispose 调用）。
 */
export function attachLocale(face: LocaleFace | undefined): () => void {
  if (face !== undefined && typeof face.register === 'function' && typeof face.bind === 'function') {
    try {
      // 同一 (ns, locale) 只能登记一次：热重载时第二次会抛，但词典已在，
      // 吞掉即可继续 bind —— 否则一次热更新就把英文界面悄悄弄丢。
      for (const locale of EN_LOCALES) {
        try { face.register.call(face, NS, locale, EN) } catch { }
      }
      const fn = face.bind.call(face, NS)
      bound = (key: string): string => {
        try {
          const value = fn(key)
          return typeof value === 'string' && value !== '' ? value : key
        } catch {
          return key
        }
      }
      englishFallback = false
      let off: unknown
      if (typeof face.subscribe === 'function') off = face.subscribe.call(face, emit)
      emit()
      return () => {
        if (typeof off === 'function') (off as () => void)()
        bound = undefined
        emit()
      }
    } catch (error) {
      console.warn('[dsh-todo-reminder] locale 服务接入失败，退回浏览器语言:', error)
    }
  }
  bound = undefined
  englishFallback = browserPrefersEnglish()
  emit()
  return () => {
    englishFallback = false
    emit()
  }
}

/** 取词：优先走主界面语言；服务缺失时按浏览器语言决定是否用英文词典。 */
export function t(key: string): string {
  if (bound !== undefined) return bound(key)
  if (englishFallback) return EN[key] ?? key
  return key
}

/** 带占位符的取词：`t('稍后 {minutes} 分钟', { minutes: 15 })`。 */
export function tp(key: string, params: Record<string, string | number>): string {
  let text = t(key)
  for (const [name, value] of Object.entries(params)) text = text.split(`{${name}}`).join(String(value))
  return text
}

function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getRevision = (): number => revision

/**
 * 组件用取词钩子：订阅 locale 变化，切换语言时原地刷新。
 * 返回 `t` 本身（函数引用稳定），调用时机在渲染期，读到的永远是最新语言。
 */
export function useT(): Translate {
  useSyncExternalStore(subscribeLocale, getRevision, getRevision)
  return t
}
