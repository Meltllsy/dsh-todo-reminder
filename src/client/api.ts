/**
 * 浏览器 → host 的同源 JSON API 封装（与 dsh-pet 的 /api/pet/* 同模式）。
 * @module dsh-todo-reminder/client/api
 */

import type { DockSettings, ExecRun, ReminderStyle, SoundSettings, TodoExecConfig, TodoState } from '../types.ts'

async function todoFetch<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, body === undefined
    ? {}
    : {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
  if (!response.ok) {
    throw new Error(`todo ${path} failed: ${response.status}`)
  }
  return (await response.json()) as T
}

export interface TodoAddPayload {
  title: string
  note: string
  dueAt?: number
  reminderStyle: ReminderStyle
  confirmOnComplete: boolean
  /** 绑上就给这条待办开「交给 agent 执行」。 */
  exec?: TodoExecConfig
}

export const todoApi = {
  /** 在文件管理器里打开数据目录（自定义音效放这里）。 */
  openDir: () => todoFetch<{ ok: boolean, dir?: string }>('/api/todo/open-dir', {}),
  state: () => todoFetch<TodoState>('/api/todo/state'),
  add: (input: TodoAddPayload) => todoFetch<{ ok: boolean }>('/api/todo/add', input),
  update: (id: string, patch: Record<string, unknown>) =>
    todoFetch<{ ok: boolean }>('/api/todo/update', { id, patch }),
  remove: (id: string) => todoFetch<{ ok: boolean }>('/api/todo/delete', { id }),
  complete: (id: string) => todoFetch<{ ok: boolean }>('/api/todo/complete', { id }),
  snooze: (id: string, minutes: number) => todoFetch<{ ok: boolean }>('/api/todo/snooze', { id, minutes }),
  dismissReminder: (reminderId: string) =>
    todoFetch<{ ok: boolean }>('/api/todo/dismiss-reminder', { reminderId }),
  /** 认领一条提醒：`won:true` 才由本窗口弹（多标签页互斥）。 */
  claimReminder: (reminderId: string) =>
    todoFetch<{ ok: boolean, won: boolean, claimedAt?: number }>('/api/todo/claim-reminder', { reminderId }),
  /** 一键清掉过期未弹的提醒。 */
  dismissExpired: () => todoFetch<{ ok: boolean, removed: number }>('/api/todo/dismiss-expired', {}),
  setSettings: (settings: {
    soundByStyle?: Partial<Record<ReminderStyle, boolean>>
    snoozeMinutes?: number[]
    sound?: Partial<SoundSettings>
    dock?: Partial<DockSettings>
  }) => todoFetch<{ ok: boolean }>('/api/todo/set-settings', { settings }),
  /** 导入：接受导出文件原文；按 id + createdAt 去重，imported 里带计数。 */
  importTodos: (payload: unknown) =>
    todoFetch<{ ok: boolean, added: number, skipped: number, invalid: number }>('/api/todo/import', payload),
  /** 日历订阅地址（系统日历「添加日历 → 订阅 URL」）。 */
  calendarUrl: (): string => new URL('/api/todo/calendar.ics', window.location.origin).toString(),
  /** 交给 agent 执行：host 上起会话并回写结果（浏览器关着也照跑）。 */
  startExec: (id: string, options: { confirmToken?: string } = {}) =>
    todoFetch<{ ok: boolean, error?: string, confirmToken?: string, run?: ExecRun }>('/api/todo/exec/start', {
      id,
      ...(options.confirmToken === undefined ? {} : { confirmToken: options.confirmToken }),
    }),
  cancelExec: (runId: string) =>
    todoFetch<{ ok: boolean, error?: string, run?: ExecRun }>('/api/todo/exec/cancel', { runId }),
  execRuns: (id?: string) =>
    todoFetch<{ ok: boolean, runs: ExecRun[] }>('/api/todo/exec/runs' + (id === undefined ? '' : '?id=' + encodeURIComponent(id))),
}
