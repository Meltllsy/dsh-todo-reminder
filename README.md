# dsh-todo-reminder

**DSH 的全局个人待办。** 侧边栏一个入口、窗口右缘一条常驻待办条，到点弹提醒、能出声、能确认完成——和你所有会话、所有项目都无关的一份清单。

![npm](https://img.shields.io/npm/v/dsh-todo-reminder)
![license](https://img.shields.io/npm/l/dsh-todo-reminder)
![dsh](https://img.shields.io/badge/dsh-%3E%3D0.2.0--rc.2-blue)
![compat](https://github.com/Meltllsy/dsh-todo-reminder/actions/workflows/compat.yml/badge.svg)

![待办面板](docs/panel.png)

![操作演示](docs/demo.gif)

## 安装

```bash
dsh plugin --profile desktop add dsh-todo-reminder
```

`web` 版把 `desktop` 换成 `web` 即可；两个 profile 装的是同一份插件、同一份数据目录。

从源码装（仓库自带 `lib/` 构建产物，克隆即可用）：

```bash
git clone https://github.com/Meltllsy/dsh-todo-reminder.git
dsh plugin --profile desktop add link:<克隆目录>
```

## 能做什么

- **全局面板**：侧边栏「待办」打开，任何会话下都是同一份内容、同一个位置；标题 / 备注 / 到期时间 / 提醒样式 / 完成需确认，待办与已完成分区；`Esc` 或点空白关闭。
- **右侧待办条**：窗口右缘常驻，收起时直接显示「下一件要做的事」（到期时间 + 标题），逾期变红；展开可快速添加、勾完成、稍后提醒；可上下拖动、可关闭。
- **到期提醒**：host 每 5 秒扫一次，到点推富 toast，动作是「完成 / 稍后提醒 / 忽略」；切出到别的窗口时转成系统原生通知。
- **四种样式**：info 提醒 / success 纪念 / warning 注意 / danger 紧急，各自可以单独开关响铃。
- **提醒音**：音量、音色可调，可试听；有自定义音效文件就用文件，没有就用内置合成音。
- **给 agent 的 8 个工具**：`todo_add` / `todo_list` / `todo_complete` / `todo_snooze` / `todo_delete` / `todo_run` / `todo_exec_status` / `todo_cancel_exec`——你直接说「提醒我 20 分钟后交周报」，它就记进去了。

## 交给 agent 去做（0.5.0）

待办不只是提醒——可以绑一个「执行」配置（工作区 / 预设 / 权限 / 附加指令），到点后一键交给 agent 真去做：

- **点一次就跑**：待办行上的 `▶ 交给 agent`，或到期 toast 上的第四个按钮。起跑的是 **Host 进程**里的会话，**浏览器关着也照跑完**。
- **跑完自动回写**：收尾把待办置完成，并写一行摘要（失败则保留未完成 + 记录原因，你可以重跑）。
- **看得见**：待办行显示「执行中 / 已完成 / 执行失败 / 已取消」，执行中可取消，完成后可「打开会话」。
- **不烧冤枉额度**：到期**不会**自动跑，必须你点；单日上限 20 次；权限高于会话默认时先弹确认，取消就记 `cancelled`、待办不动。
- **幂等**：同一待办 + 同一到期时间只跑一次；改过提醒时间算新的一次。需要 DSH 0.2.2+（`sessionController`），老版本上会明确提示不支持。

## 限制（先说清楚）

这几条是设计使然，不是待修的 bug：

1. **提醒要有界面在跑。** 到期的判定发生在 host 进程里（每 5 秒一次），但「弹出」必须有一个 DSH 界面（桌面窗口或浏览器标签页）连着。界面完全关掉期间到期的提醒会**暂存在数据文件里，下次打开时补弹**——不会丢，但不会准点响。
2. **界面全关时没有页面内音效。** 那时只有系统通知，而系统通知只能用系统默认提示音，你自定义的 mp3 不会响。
3. **提醒精度约 5 秒。** tick 周期是 5 秒，09:00 的提醒可能在 09:00:00–09:00:05 之间到。
4. **系统通知需要授权。** 首次使用要在系统/浏览器里允许 DSH 发通知，否则只剩页面内 toast。
5. **数据只在本机。** 不上传、不联网、不同步；换机请自己拷 `todos.json`（或用面板「💾 数据」导出，`schemaVersion` 会一起带走）。
6. **「关浏览器」不等于「退出程序」。** 交给 agent 的活在 **Host 进程**里跑，所以关窗口、关标签页、断网都不影响它跑完并回写；但**完全退出 DSH** 会把 Host 一起结束，正在跑的 run 记 `failed`（`Session observation ended before a stopping state`），待办保持未完成，重开后再点一次即可。这条边界在真机上验过。

## 数据与接口

| 项 | 位置 |
|---|---|
| 数据文件 | `$DSH_HOME/todo-reminder/todos.json`（待办 + 提醒事件 + 设置，原子写） |
| 上一版备份 | `todos.json.bak`（每次写入前自动留一份，覆盖后仍可回退一格） |
| 每日快照 | `todo-reminder/backups/todos-YYYY-MM-DD.json`（留最近 7 份，自动淘汰） |
| 自定义提醒音 | `$DSH_HOME/todo-reminder/sound.{mp3,wav,ogg,m4a}` |
| 只读状态 | `GET /api/todo/state` |
| 实时推送 | `GET /api/todo/events`（SSE） |
| 写入 | `POST /api/todo/{add,update,delete,complete,snooze,dismiss-reminder,set-settings}` |
| 导出 | `GET /api/todo/export?format=json`（可原样导回）/ `?format=md`（给人看） |
| 导入 | `POST /api/todo/import`，按 `id + createdAt` 去重，导两次不会翻倍 |
| 日历订阅 | `GET /api/todo/calendar.ics`（未完成 + 有截止时间的待办 → VEVENT + VALARM） |
| 其他 | `GET /api/todo/sound`、`POST /api/todo/open-dir` |

文档里写明的 `/api/todo-reminder/*` 前缀与上面的 `/api/todo/*` 完全等价，两套都注册。

### 结构版本与迁移

`todos.json` 里带 `schemaVersion`。读到旧文件（没有该字段 = v1）会先逐级迁移、再**原子写回**，
迁移前把原件另存为 `todos.json.pre-v1.bak`；遇到比当前插件更新的版本只做兼容读取、不覆盖。
升级路径写在 `src/store.ts` 的 `MIGRATIONS` 里，加字段时补一级即可。

### 日历订阅怎么用

在系统日历里「添加日历 → 订阅 URL」，填 `http://127.0.0.1:<端口>/api/todo/calendar.ics`
（面板「数据」区有复制按钮）。订阅由系统日历自己刷新，所以**浏览器关着也能到点提醒**——
这是本插件唯一不依赖页面打开的提醒方式。只有「未完成且设了截止时间」的待办会进日历。

`todos.json` 里如果残留旧版二合一插件写的 `settings.attention` / `settings.ball`，本插件忽略不删，由 [dsh-session-attention](https://github.com/Meltllsy/dsh-session-attention) 首次启动时读走做迁移。

## 配套插件

| 插件 | 管什么 |
|---|---|
| **dsh-todo-reminder**（本仓库） | 你自己记的事：清单、到期、提醒 |
| [dsh-session-attention](https://github.com/Meltllsy/dsh-session-attention) | agent 的事：跑完一轮 / 向你提问 / 要审批时提醒，外加活跃会话悬浮球 |

两者数据、设置、音效文件、HTTP 接口全部独立，可单独安装、单独卸载；一起装是「你自己的事 + agent 的事」都有人提醒。

## 兼容性

插件依赖 DSH 的一些**内部点**（服务名、事件名、DOM 类名、客户端包格式），DSH 演进快，这些点会变。仓库自带自检脚本：

```bash
npm run check:compat                         # 检查本机已装的 DSH
node scripts/check-compat.mjs --from <dir>   # 检查指定目录（CI 用）
```

| DSH 版本 | 结果 |
|---|---|
| `0.2.0-rc.2` | ✅ 15/15 |
| `0.2.1-alpha.2` | ✅ 15/15 |

15 个依赖点覆盖：客户端加载器 `__ModuleLoader__` 与 `/plugins` 资源路由、`uiWorkspace.openSession`、host 的 `webServer` / `systemPrompt`、DOM 类名 `sessionRow` / `newSession` / `centerCol`、事件 `session/event` / `turn/end` / `approval/asked` / `tool/call`、工具 `ask_user_question`。断哪条、坏哪个功能，脚本输出里逐条写着。

GitHub Actions 每周跑一次（含 alpha），不通过自动开 issue。

## 开发

```bash
npm install
npm run build        # host 半：tsc → lib/
npm run build:client # client 半：tsdown → lib/client.js
npm run typecheck
npm run check:compat
npm test             # 5 套自检，99 条断言，零依赖（node: 起临时目录 + 假 HTTP server）
npm run test:i18n    # 词典覆盖率：源码里用到的 key 是否都有英文
```

host 半只依赖 `node:` 内置模块（零运行时依赖）；client 半由 tsdown 打成 ModuleLoader 客户端包，React 交给宿主运行时。自检覆盖结构迁移、备份轮转、ICS 生成、导出/导入路由、执行闭环（幂等 / 日上限 / 权限确认 / 取消 / 摘要抽取），其中执行闭环那条用的是一个「缺 signal 就崩」的假 `sessionController`，用来锁住调用契约。

## License

Apache-2.0
