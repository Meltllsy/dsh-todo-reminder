/**
 * Todo 面板：新建表单 + 待办/已完成列表 + 完成（含确认）/ 删除。
 * @module dsh-todo-reminder/client/TodoPanel
 */

import { t, tp, useT } from './i18n.ts'
import { useEffect, useSyncExternalStore, useState, type ChangeEvent, type ReactElement } from 'react'
import { todoApi } from './api.ts'
import { todoStore } from './todo-store.ts'
import { STYLE_META } from './styles.ts'
import { previewSound } from './sound.ts'
import { DEFAULT_TODO_SETTINGS, EXEC_PERMISSIONS, REMINDER_STYLES, type ExecPermission, type ExecStatus, type ReminderStyle, type TodoItem } from '../types.ts'

/** 执行状态 → 文案 key（渲染时再过一遍 t()，切语言能跟着变）。 */
const RUN_STATUS_TEXT: Record<ExecStatus, string> = {
  running: '执行中',
  done: '已完成',
  failed: '执行失败',
  cancelled: '已取消',
}

/** 把 datetime-local 字符串转 epoch ms（无效返回 undefined）。 */
function toEpoch(value: string): number | undefined {
  if (value === '') return undefined
  const ms = new Date(value).getTime()
  return Number.isFinite(ms) ? ms : undefined
}

/** 把 epoch ms 转 datetime-local 字符串。 */
function fromEpoch(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function formatDue(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return tp('{month}月{day}日 {clock}', {
    month: d.getMonth() + 1,
    day: d.getDate(),
    clock: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  })
}

export function TodoPanel(props: { onClose?: () => void }): ReactElement {
  useT() // 订阅主界面语言切换
  const onClose = props.onClose
  const { data, expiredReminders } = useSyncExternalStore(todoStore.subscribe, todoStore.getSnapshot)
  const soundByStyle = data?.settings.soundByStyle ?? DEFAULT_TODO_SETTINGS.soundByStyle
  const snoozeMinutes = data?.settings.snoozeMinutes ?? DEFAULT_TODO_SETTINGS.snoozeMinutes
  const sound = data?.settings.sound ?? DEFAULT_TODO_SETTINGS.sound
  const dock = data?.settings.dock ?? DEFAULT_TODO_SETTINGS.dock
  const [volume, setVolume] = useState(sound.volume)
  const [previewStyle, setPreviewStyle] = useState<ReminderStyle>('info')
  /** 导入/复制的一行反馈（空 = 不显示）。 */
  const [dataNote, setDataNote] = useState('')
  /** 执行相关的表单态：勾上「交给 agent 执行」才把 exec 配置一起提交。 */
  const [execOn, setExecOn] = useState(false)
  const [execWs, setExecWs] = useState('')
  const [execPreset, setExecPreset] = useState('')
  const [execPerm, setExecPerm] = useState<ExecPermission>('workspace-write')
  const [execPrompt, setExecPrompt] = useState('')
  const runs = data?.runs ?? []

  /** 读取用户选的 JSON 文件并导入；结果与失败原因都写回 dataNote。 */
  const importFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0]
    // 清空 value：同一个文件连续导入两次也要触发 change。
    event.target.value = ''
    if (file === undefined || file === null) return
    try {
      const parsed = JSON.parse(await file.text()) as unknown
      const result = await todoApi.importTodos(parsed)
      setDataNote(tp('已导入 {added} 条，跳过 {skipped} 条', { added: result.added, skipped: result.skipped }))
    } catch (error) {
      setDataNote(tp('导入失败：{error}', { error: error instanceof Error ? error.message : String(error) }))
    }
  }

  /** 复制日历订阅地址；剪贴板不可用（非 HTTPS / 无权限）时直接把地址显示出来。 */
  const copyIcs = async (): Promise<void> => {
    const url = todoApi.calendarUrl()
    try {
      await navigator.clipboard.writeText(url)
      setDataNote(t('ICS 地址已复制'))
    } catch {
      setDataNote(url)
    }
  }
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [style, setStyle] = useState<ReminderStyle>('info')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [snoozeText, setSnoozeText] = useState('')
  const [notifPermission, setNotifPermission] = useState<string>(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)

  useEffect(() => {
    if (typeof Notification === 'undefined') return
    setNotifPermission(Notification.permission)
  }, [])

  const requestNotification = async (): Promise<void> => {
    if (typeof Notification === 'undefined') return
    try {
      const permission = await Notification.requestPermission()
      setNotifPermission(permission)
    } catch {
      setNotifPermission(Notification.permission)
    }
  }

  // 音量滑块的编辑态：拖动时只更新本地，松手才落盘（避免每帧打一次接口）。
  useEffect(() => {
    setVolume(sound.volume)
  }, [sound.volume])

  const commitVolume = (): void => {
    if (volume !== sound.volume) void todoStore.setSound({ volume })
  }

  // 稍后提醒分钟数的编辑态：跟随 store 同步，失焦/回车时提交。
  useEffect(() => {
    setSnoozeText(snoozeMinutes.join(','))
  }, [snoozeMinutes])

  const commitSnooze = (): void => {
    const numbers = snoozeText
      .split(/[^0-9]+/)
      .map((s) => Number(s))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 1440)
    const unique = [...new Set(numbers)].sort((a, b) => a - b)
    const next = unique.length > 0 ? unique : DEFAULT_TODO_SETTINGS.snoozeMinutes
    setSnoozeText(next.join(','))
    void todoStore.setSnoozeMinutes(next)
  }

  const todos = data?.todos ?? []
  const pending = todos.filter((t) => !t.done)
  const done = todos.filter((t) => t.done)

  const submit = async (): Promise<void> => {
    const trimmed = title.trim()
    if (trimmed === '' || busy) return
    setBusy(true)
    try {
      await todoStore.addTodo({
        title: trimmed,
        note: note.trim(),
        dueAt: toEpoch(dueAt),
        reminderStyle: style,
        confirmOnComplete: confirm,
        exec: execOn
          ? {
              target: 'session',
              workspaceId: execWs.trim() === '' ? undefined : execWs.trim(),
              presetId: execPreset.trim() === '' ? undefined : execPreset.trim(),
              permission: execPerm,
              prompt: execPrompt.trim() === '' ? undefined : execPrompt.trim(),
            }
          : undefined,
      })
      setTitle('')
      setNote('')
      setDueAt('')
      setStyle('info')
      setConfirm(false)
      setExecOn(false)
      setExecWs('')
      setExecPreset('')
      setExecPrompt('')
    } finally {
      setBusy(false)
    }
  }

  /** 交给 agent：权限高于会话默认时先确认一次，再带一次性令牌重试。 */
  const runExec = async (id: string): Promise<void> => {
    const first = await todoStore.startExec(id)
    if (first.ok) {
      setDataNote(t('已交给 agent，跑完会自动完成并写摘要'))
      return
    }
    if (first.error === 'confirm-required') {
      if (!window.confirm(t('这次执行要的权限高于当前会话默认，确认继续？执行会消耗 API 额度。'))) return
      const second = await todoStore.startExec(id, { confirmToken: first.confirmToken })
      setDataNote(second.ok
        ? t('已交给 agent，跑完会自动完成并写摘要')
        : tp('执行未能启动：{error}', { error: second.error ?? '' }))
      return
    }
    setDataNote(tp('执行未能启动：{error}', { error: first.error ?? '' }))
  }

  /** 跳到这次执行的会话；外壳没给 uiWorkspace 时退化成把 id 显示出来。 */
  const openRunSession = (sessionId: string): void => {
    if (!todoStore.openRunSession(sessionId)) {
      setDataNote(tp('会话 {id}（当前外壳不支持直接跳转）', { id: sessionId }))
    }
  }

  const renderItem = (todo: TodoItem): ReactElement => {
    const meta = STYLE_META[todo.reminderStyle]
    // runs 在最旧在前，取**最后**一条才是这次运行的记录;
  const lastRun = [...runs].reverse().find((r) => r.todoId === todo.id)
    // 提前取成 const：闭包里只有 const 的窄化能被 TS 保住。
    const runSessionId = lastRun?.sessionId
    return (
      <div key={todo.id} className="todo-item" data-done={todo.done ? 'true' : undefined}>
        <div className="todo-item-main">
          <div className="todo-item-title">{todo.title}</div>
          {todo.note !== '' ? <div className="todo-item-note">{todo.note}</div> : null}
          <div className="todo-item-meta">
            {todo.dueAt !== undefined ? (
              <span className="todo-badge" data-style={todo.reminderStyle}>
                {meta.icon} {t(meta.label)} · {formatDue(todo.dueAt)}
              </span>
            ) : (
              <span className="todo-badge" data-style={todo.reminderStyle}>{meta.icon} {t(meta.label)}</span>
            )}
            {todo.confirmOnComplete ? <span>{t('完成需确认')}</span> : null}
            {todo.exec !== undefined ? <span title={tp('执行目标：{target}', { target: todo.exec.target })}>🤖 {t('可执行')}</span> : null}
            {lastRun !== undefined ? (
              <span className="todo-run" data-status={lastRun.status} title={lastRun.error ?? lastRun.summary ?? ''}>
                {RUN_STATUS_TEXT[lastRun.status] !== undefined ? t(RUN_STATUS_TEXT[lastRun.status]) : lastRun.status}
                {lastRun.status === 'done' && lastRun.summary !== undefined ? ' · ' + lastRun.summary : ''}
                {lastRun.status === 'failed' && lastRun.error !== undefined ? ' · ' + lastRun.error : ''}
                {lastRun.status === 'running' ? (
                  <button type="button" className="todo-btn" onClick={() => void todoStore.cancelExec(lastRun.id)}>{t('取消执行')}</button>
                ) : runSessionId !== undefined ? (
                  <button type="button" className="todo-btn" onClick={() => openRunSession(runSessionId)}>{t('打开会话')}</button>
                ) : null}
              </span>
            ) : null}
          </div>
        </div>
        <div className="todo-actions">
          {!todo.done && todo.exec !== undefined ? (
            <button type="button" className="todo-btn" title={t("现在就让 agent 去做；执行会消耗 API 额度")} onClick={() => void runExec(todo.id)}>
              ▶ {t('交给 agent')}
            </button>
          ) : null}
          {!todo.done ? (
            <button type="button" className="todo-btn primary" onClick={() => void todoStore.completeTodo(todo)}>
              {t('完成')}
            </button>
          ) : null}
          <button type="button" className="todo-btn danger" title={t('删除')} onClick={() => void todoStore.removeTodo(todo.id)}>
            {t('删除')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="todo-panel">
      <div className="todo-header">
        <h2 className="todo-title">{t('待办提醒')}</h2>
        <span className="todo-count">{pending.length} {t('待办')} · {done.length} {t('已完成')}</span>
        {notifPermission !== 'granted' ? (
          <button
            type="button"
            className="todo-btn"
            onClick={() => void requestNotification()}
            title={t("开启后，切出到别的窗口也能收到系统通知")}
          >
            {notifPermission === 'denied' ? t('系统通知已阻止') : t('开启系统通知')}
          </button>
        ) : null}
              <button
          type="button"
          className="todo-btn"
          title={t("关闭面板（Esc 也可以）")}
          aria-label={t("关闭")}
          onClick={() => { todoStore.setPanel(false); onClose?.() }}
        >
          ✕
        </button>
      </div>

      <div className="todo-settings-group">{t('📋 个人待办 —— 你自己的事情')}</div>

      <div className="todo-settings">
        <span className="todo-settings-label">{t('响铃样式')}</span>
        {REMINDER_STYLES.map((s) => (
          <label className="todo-check" key={s} title={tp('{style}：这类待办提醒是否出声', { style: t(STYLE_META[s].label) })}>
            <input
              type="checkbox"
              checked={soundByStyle[s]}
              onChange={(e) => void todoStore.setSoundByStyle(s, e.target.checked)}
            />
            {STYLE_META[s].icon} {t(STYLE_META[s].label)}
          </label>
        ))}
        <span className="todo-settings-label">{t('稍后提醒')}</span>
        <input
          className="todo-input"
          style={{ width: 100, flex: 'none' }}
          value={snoozeText}
          onChange={(e) => setSnoozeText(e.target.value)}
          onBlur={commitSnooze}
          onKeyDown={(e) => { if (e.key === 'Enter') commitSnooze() }}
          title={t("稍后提醒的分钟数（逗号分隔，如 5,15,60）")}
        />
        <span className="todo-settings-hint">{t('分钟')}</span>
      </div>

      <div className="todo-settings">
        <span className="todo-settings-label">{t('待办提醒音')}</span>
        <label className="todo-check" title={t("开启后，标签页开着也会出声；关闭则只剩系统通知的默认提示音（且仅在切出时）")}>
          <input type="checkbox" checked={sound.inPage} onChange={(e) => void todoStore.setSound({ inPage: e.target.checked })} />
          {t('页面内响铃')}
        </label>
        <span className="todo-settings-hint">{t('音量')}</span>
        <input
          className="todo-range"
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(volume * 100)}
          onChange={(e) => setVolume(Number(e.target.value) / 100)}
          onPointerUp={commitVolume}
          onKeyUp={commitVolume}
          onBlur={commitVolume}
          title={t("待办提醒音量（与会话提醒音量互相独立）")}
        />
        <span className="todo-settings-hint">{Math.round(volume * 100)}%</span>
        <span className="todo-settings-hint">{t('紧急连响')}</span>
        <input
          className="todo-input"
          style={{ width: 56, flex: 'none' }}
          type="number"
          min={1}
          max={5}
          value={sound.dangerRepeat}
          onChange={(e) => void todoStore.setSound({ dangerRepeat: Number(e.target.value) })}
          title={t("danger 样式提醒连响几次")}
        />
        <select className="todo-select" value={previewStyle} onChange={(e) => setPreviewStyle(e.target.value as ReminderStyle)}>
          {REMINDER_STYLES.map((s) => (
            <option key={s} value={s}>{STYLE_META[s].icon} {t(STYLE_META[s].label)}</option>
          ))}
        </select>
        <button
          type="button"
          className="todo-btn"
          onClick={() => previewSound(previewStyle, volume, previewStyle === 'danger' ? sound.dangerRepeat : 1)}
          title={t("试听待办提醒音")}
        >
          🔈 {t('试听')}
        </button>
        <button
          type="button"
          className="todo-btn"
          title={t("在文件管理器里打开音效文件所在目录")}
          onClick={() => void todoStore.openSoundDir()}
        >
          📂 {t('打开文件夹')}
        </button>
        <span className="todo-settings-hint">{t('音源 ~/.dsh/todo-reminder/sound.mp3（缺省用内置合成音）')}</span>
      </div>

      <div className="todo-settings">
        <span className="todo-settings-label">{t('右侧待办条')}</span>
        <label className="todo-check" title={t("窗口右侧边缘常驻的待办小窗，可收起")}>
          <input type="checkbox" checked={dock.enabled} onChange={(e) => void todoStore.setDock({ enabled: e.target.checked })} />
          {t('显示')}
        </label>
        <label className="todo-check" title={t("收起时直接显示下一件要做的事（到期时间 + 标题）")}>
          <input type="checkbox" checked={dock.showNext} onChange={(e) => void todoStore.setDock({ showNext: e.target.checked })} />
          {t('收起时显示下一条')}
        </label>
      </div>



      <div className="todo-settings-group">{t('💾 数据')}</div>
      <div className="todo-settings">
        <a className="todo-btn" href="/api/todo/export?format=json" download title={t("导出为 JSON：含结构版本与设置，可以原样导回")}>
          ⤓ {t('导出 JSON')}
        </a>
        <a className="todo-btn" href="/api/todo/export?format=md" download title={t("导出为 Markdown：给人看或贴进笔记")}>
          ⤓ {t('导出 Markdown')}
        </a>
        <label className="todo-btn" title={t("导入之前导出的 JSON；按 id + 创建时间去重，导两次也不会翻倍")}>
          ⤒ {t('导入')}
          <input
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => { void importFile(e) }}
          />
        </label>
        <button
          type="button"
          className="todo-btn"
          onClick={() => { void copyIcs() }}
          title={t("系统日历里「添加日历 → 订阅 URL」填这个地址；提醒由系统日历执行，浏览器关着也有效")}
        >
          🔗 {t('复制 ICS 地址')}
        </button>
        {dataNote !== '' ? <span className="todo-settings-hint">{dataNote}</span> : null}
      </div>

      {(data?.warning !== undefined || expiredReminders.length > 0) ? (
        <div className="todo-alert" role="status">
          {data?.warning !== undefined ? <div className="todo-alert-line">⚠ {data.warning}</div> : null}
          {expiredReminders.length > 0 ? (
            <div className="todo-alert-line">
              🕘 {tp('有 {count} 条提醒超过 30 分钟才被检查到，没有弹窗打扰你。', { count: expiredReminders.length })}
              <button type="button" className="todo-btn" onClick={() => void todoStore.dismissExpired()}>{t('全部忽略')}</button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="todo-form">
        <div className="todo-form-row">
          <input
            className="todo-input"
            placeholder={t('要提醒自己什么？')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void submit() }}
          />
          <button type="button" className="todo-btn primary" disabled={busy || title.trim() === ''} onClick={() => void submit()}>
            {t('添加')}
          </button>
        </div>
        <div className="todo-form-row">
          <input
            className="todo-input"
            placeholder={t('备注（可选）')}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <input
            className="todo-input"
            type="datetime-local"
            title={t("提醒时间")}
            value={dueAt}
            style={{ flex: '0 1 auto', minWidth: 190 }}
            onChange={(e) => setDueAt(e.target.value)}
          />
          <select className="todo-select" value={style} onChange={(e) => setStyle(e.target.value as ReminderStyle)}>
            {REMINDER_STYLES.map((s) => (
              <option key={s} value={s}>{STYLE_META[s].icon} {t(STYLE_META[s].label)}</option>
            ))}
          </select>
          <label className="todo-check">
            <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
            {t('完成需确认')}
          </label>
        </div>
        <div className="todo-form-row">
          <label className="todo-check" title={t("勾上后，这条待办可以一键交给 agent 真去做：host 上起会话，浏览器关着也跑完并回写")}>
            <input type="checkbox" checked={execOn} onChange={(e) => setExecOn(e.target.checked)} />
            🤖 {t('交给 agent 执行')}
          </label>
          {execOn ? (
            <>
              <input
                className="todo-input"
                placeholder={t('工作区 id（可选）')}
                value={execWs}
                style={{ flex: '0 1 180px' }}
                onChange={(e) => setExecWs(e.target.value)}
                title={t("留空用当前会话的工作区")}
              />
              <input
                className="todo-input"
                placeholder={t('预设 id（可选）')}
                value={execPreset}
                style={{ flex: '0 1 140px' }}
                onChange={(e) => setExecPreset(e.target.value)}
                title={t("agent 预设 id，留空用外壳默认")}
              />
              <select
                className="todo-select"
                value={execPerm}
                onChange={(e) => setExecPerm(e.target.value as ExecPermission)}
                title={t("权限高于当前会话默认时，起跑前会再问你一次")}
              >
                {EXEC_PERMISSIONS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <input
                className="todo-input"
                placeholder={t('附加指令（可选）')}
                value={execPrompt}
                onChange={(e) => setExecPrompt(e.target.value)}
                title={t("会拼在待办标题后面一起发给 agent")}
              />
            </>
          ) : null}
        </div>
        {execOn ? (
          <div className="todo-settings-hint">
            {t('执行会消耗 API 额度，单日上限 20 次；需要 DSH 0.2.2 以上。到期不会自动跑，点「交给 agent」才跑。')}
          </div>
        ) : null}
      </div>

      <div className="todo-list">
        {pending.length === 0 && done.length === 0 ? (
          <div className="todo-empty">{t('还没有待办。添加一条，或设置提醒时间，到期后这里会弹出提醒。')}</div>
        ) : null}

        {pending.length > 0 ? <div className="todo-section-title">{t('待办')}</div> : null}
        {pending.map(renderItem)}

        {done.length > 0 ? <div className="todo-section-title">{t('已完成')}</div> : null}
        {done.map(renderItem)}
      </div>
    </div>
  )
}
