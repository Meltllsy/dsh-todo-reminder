# dsh-todo-reminder

**DSH 的全局个人待办。** 侧边栏一个入口、窗口右缘一条常驻待办条，到点弹提醒、能出声、能确认完成——和你所有会话、所有项目都无关的一份清单。**到期可以一键交给 agent 真去做，浏览器关着也照跑完。**

![npm](https://img.shields.io/npm/v/dsh-todo-reminder)
![license](https://img.shields.io/npm/l/dsh-todo-reminder)
![dsh](https://img.shields.io/badge/dsh-%3E%3D0.2.2-blue)
![compat](https://github.com/Meltllsy/dsh-todo-reminder/actions/workflows/compat.yml/badge.svg)

![待办面板](docs/panel.png)

## 安装

```bash
dsh plugin --profile desktop add dsh-todo-reminder
```

`web` 版把 `desktop` 换成 `web` 即可；两个 profile 装的是同一份插件、同一份数据目录。

## 能做什么

- **全局面板**：侧边栏「待办」打开，任何会话下都是同一份内容、同一个位置；标题 / 备注 / 到期时间 / 提醒样式 / 完成需确认，待办与已完成分区。
- **右侧待办条**：窗口右缘常驻，收起时直接显示「下一件要做的事」（到期时间 + 标题），逾期变红；展开可快速添加、勾完成、稍后提醒；可上下拖动、可关闭。
- **到期提醒**：host 每 5 秒扫一次，到点推窗口内 toast，动作是「完成 / 稍后提醒 / 忽略」；绑了执行的待办多一个「交给 agent」。
- **四种样式**：info 提醒 / success 纪念 / warning 注意 / danger 紧急，各自可以单独开关响铃。
- **提醒音**：音量、音色可调，可试听；有自定义音效文件就用文件，没有就用内置合成音。
- **给 agent 的 8 个工具**：`todo_add` / `todo_list` / `todo_complete` / `todo_snooze` / `todo_delete` / `todo_run` / `todo_exec_status` / `todo_cancel_exec`——说一句「提醒我 20 分钟后交周报」它就记进去了。
- **数据是你的**：导 JSON / 导 Markdown / 导入去重 / 每日快照留 7 份 / `calendar.ics` 订阅。

## 交给 agent 去做

给待办绑一个「执行」配置（工作区 / 预设 / 权限 / 附加指令），到点后一键交给 agent：

- **点一次就跑**：待办行上的 `▶ 交给 agent`，或到期 toast 上的按钮。起跑的是 **Host 进程**里的会话，**关掉页面/标签页也照跑完**。
- **跑完自动回写**：收尾把待办置完成并写一行摘要；失败则保留未完成 + 记录原因，**再点一次就能重跑**（不需要额外开关）。
- **看得见**：待办行显示「执行中 / 已完成 / 执行失败 / 已取消」，执行中可取消，完成后可「打开会话」。
- **不烧冤枉额度**：到期**不会**自动跑，必须你点；单日上限 20 次；**完全访问权限（danger-full-access）的待办必须先确认**——确认令牌由宿主签发、一次性、2 分钟过期，请求体里的布尔值不认。
- **幂等**：同一待办 + 同一到期时间不会并发跑第二份；成功即完成；失败可重跑。
- 需要 DSH **0.2.2+**（`sessionController`）。低版本上待办与提醒照常，执行功能会明确提示「当前 DSH 不支持」。

## 限制（先说清楚）

1. **提醒要有界面在跑。** 到期判定发生在 host（每 5 秒一次），但「弹出」需要一个 DSH 界面连着。界面完全关掉期间到期的提醒会暂存，**下次打开时补弹——只在 30 分钟内**；超过 30 分钟的只汇总成一条「有 N 条提醒迟到」的提示，不逐条补弹。
2. **多窗口只弹一次，且靠租约。** 同时在开两个窗口时，一条提醒只在一个窗口弹；领走它的窗口如果被直接关掉，租约 **10 分钟**后释放，另一个窗口才会再拿到它。
3. **界面全关时没有页面内音效。** 那时只有系统通知，而系统通知只能用系统默认提示音，你自定义的 mp3 不会响。
4. **提醒精度约 5 秒。** 09:00 的提醒可能在 09:00:00–09:00:05 之间到。
5. **系统通知需要授权。** 被拒绝时页面内 toast 仍然工作，只是没有系统级通知。
6. **时间一律按 Host 本机时区。** 到期时间从浏览器的 `datetime-local` 按本地时区解析，host 也按本机时区判断；夏令时跳变那一小时里的提醒可能偏移或不触发（建议避开 02:00–03:00）。「单日 20 次」按 host 本地零点切分。
7. **数据只在本机。** 不联网、不同步。换机请拷 `todos.json` 或用「数据」区导出。
8. **「关页面」不等于「退出程序」。** 执行活在 Host 进程里，所以关窗口、关标签页不影响；但**完全退出 DSH** 会结束 Host，正在跑的 run 记 `failed`，待办保持未完成。**Host 所在机器断网**同样会失败（要调模型）。
9. **`permission` 只是记录。** 会话由宿主按自己的默认权限创建，插件不改权限；只有 `danger-full-access` 这一档会强制人工确认。

## 数据与接口

| 项 | 位置 |
|---|---|
| 数据文件 | `$DSH_HOME/todo-reminder/todos.json`（待办 + 提醒事件 + 运行记录 + 设置，原子写） |
| 上一版备份 | `todos.json.bak`（每次写入前留一份） |
| 每日快照 | `todo-reminder/backups/todos-YYYY-MM-DD.json`（留最近 7 份） |
| 损坏隔离 | 解析失败时原件改为 `todos.json.corrupt-<时间戳>`；个别条目非法时整份另存 `todos.json.dropped-<时间戳>.json`，可从这些文件手工恢复 |
| 自定义提醒音 | `$DSH_HOME/todo-reminder/sound.{mp3,wav,ogg,m4a}` |
| 只读状态 | `GET /api/todo/state` |
| 实时推送 | `GET /api/todo/events`（SSE） |
| 写入 | `POST /api/todo/{add,update,delete,complete,snooze,dismiss-reminder,set-settings}` |
| 执行 | `POST /api/todo/exec/{start,cancel}`、`GET /api/todo/exec/runs?id=` |
| 导出 / 导入 | `GET /api/todo/export?format=json\|md`、`POST /api/todo/import`（按 `id + createdAt` 去重） |
| 日历订阅 | `GET /api/todo/calendar.ics`（未完成 + 有截止时间 → VEVENT + VALARM） |

`/api/todo-reminder/*` 是 `/api/todo/*` 的运行时别名，注册期自动补齐，两套等价。
所有写接口走同源栅栏：只接受回环 Host（或在 `connection.trustedHosts` 里）且 `sec-fetch-site` 不是 `cross-site` 的请求。

### 结构版本与迁移

`todos.json` 带 `schemaVersion`（当前 **3**）。读到旧文件（无该字段 = v1）会逐级迁移再原子写回，原件另存 `todos.json.pre-v<旧版本>.bak`。
读到**比当前插件更新**的版本时进入**只读模式**：照常展示，但拒绝一切写入并返回原因，避免把未知字段写没。

### 日历订阅

系统日历里「订阅 URL」，填 `http://127.0.0.1:<端口>/api/todo/calendar.ics`（面板「数据」区有复制按钮）。
刷新由系统日历负责，所以**页面关着也能到点提醒**——前提是 Host 进程在跑、机器没休眠。

## 兼容性

DSH 演进快，插件依赖的一些**内部点**（服务名、事件名、类名、路由前缀）会变。仓库自带自检脚本：

```bash
npm run check:compat                         # 检查本机已装的 DSH
node scripts/check-compat.mjs --from <dir>   # 检查指定目录（CI 用）
```

| 项目 | 0.2.0-rc.2 | 0.2.1-alpha.2 | 0.2.2+ |
|---|---|---|---|
| 待办 / 提醒 / 待办条 | ✅ | ✅ | ✅ |
| 交给 agent 执行 | ❌ 无 `sessionController` | ❌ 同左 | ✅ |
| 15 个内部依赖点自检 | 15/15 | 15/15 | 15/15 |

`check:compat` 只核 **字符串契约**（服务名 / 事件名 / 类名 / 路由前缀），给的是 `n/15 通过，k 跳过，m 失败`；跳过表示扫描范围里没看到对应包，**不等于通过**。执行闭环、迁移、备份、导出导入、ICS 由 `test/` 下的 6 套自检覆盖。

## 开发

```bash
npm install
npm run build        # host 半：tsc → lib/
npm run build:client # client 半：tsdown → lib/client.js
npm run typecheck
npm test             # 6 套自检 143 条断言，零依赖
npm run test:i18n    # 词典覆盖率：源码用到的 key 是否都有英文
```

host 半只依赖 `node:` 内置模块；client 半由 tsdown 打成 ModuleLoader 包，React 交给宿主运行时。
从源码装：`git clone` 后 `dsh plugin --profile desktop add link:<克隆目录>`（仓库自带 `lib/`）。

自检覆盖：结构迁移与只读、备份轮转、ICS 生成、导出/导入路由、执行闭环（幂等 / 日上限 / 令牌确认 / 取消 / 摘要抽取）、安全（同源栅栏 / 令牌 / 重跑语义）。

`todos.json` 里若残留旧版二合一插件写的 `settings.attention` / `settings.ball`，本插件忽略不删，由 [dsh-session-attention](https://github.com/Meltllsy/dsh-session-attention) 首次启动时读走迁移。

## 配套插件

| 插件 | 管什么 |
|---|---|
| **dsh-todo-reminder**（本仓库） | 你自己记的事：清单、到期、提醒、交给 agent 去做 |
| [dsh-session-attention](https://github.com/Meltllsy/dsh-session-attention) | agent 的事：跑完一轮 / 向你提问 / 要审批时提醒，外加活跃会话悬浮球 |

## License

Apache-2.0
