# 更新日志

本项目遵循[语义化版本](https://semver.org/lang/zh-CN/)；破坏性变更以 `!` 标注。

## 0.4.0 — 2026-12-08

### 新增

- **结构版本与迁移**：`todos.json` 现在带 `schemaVersion`（当前 `2`）。读到旧文件（没有该字段 = v1）先逐级迁移、再**原子写回**；迁移前把原件另存为 `todos.json.pre-v1.bak`。遇到比当前插件更新的版本只做兼容读取、不覆盖。升级路径集中写在 `src/store.ts` 的 `MIGRATIONS`，加字段时补一级即可。
- **导出 / 导入**：`GET /api/todo/export?format=json|md`（JSON 可原样导回，Markdown 给人看）、`POST /api/todo/import`。导入按 `id + createdAt` 去重，同一份文件导两次不会翻倍；非法条目单独计数。面板「💾 数据」区有三个按钮 + 导入文件选择器。
- **自动备份**：每次写入前把上一版留成 `todos.json.bak`（回退一格），每天一份 `backups/todos-YYYY-MM-DD.json`，只保留最近 7 份，自动淘汰最旧的。备份失败只告警，不影响本次写入。
- **日历订阅**：`GET /api/todo/calendar.ics`，把「未完成 + 有截止时间」的待办导出成 VEVENT + VALARM，交给系统日历提醒——**浏览器关着也能到点响**，这是本插件第一个不依赖页面打开的送达通道。
- `/api/todo-reminder/*` 与既有的 `/api/todo/*` 两套前缀等价，文档写哪个都能用。

### 兼容性

- 旧 `todos.json` 直接可读；所有写入仍是 `tmp → rename` 原子替换。
- 没有新增任何运行时依赖（host 半依旧只有 `node:` 内置模块）。
- `check:compat` 在 `0.2.0-rc.2` 与 `0.2.1-alpha.2` 两个夹具上仍为 **15/15**。

### 自检

新增四份可重跑的自检脚本：迁移 14 项、导出导入 20 项（真起 http 服务打接口）、备份 9 项、ICS 14 项，全部通过。

## 0.3.1 — 2026-12-07

### 文档

- README 重写：一句话定位 → 截图/动图 → 一条安装命令；新增**「限制（先说清楚）」独立小节**，把 5 条边界写在明面上：界面完全关闭期间到期的提醒会暂存、下次打开补弹但不会准点响；页面全关时没有页面内音效、系统通知只能用系统默认音；提醒精度约 5 秒；系统通知需要授权；数据只在本机。
- 新增 `README.en.md`，与中文版内容对应。
- 与 [dsh-session-attention](https://github.com/Meltllsy/dsh-session-attention) 互相链接，说明两者数据、设置、音效文件、HTTP 接口完全独立，可单独安装卸载。

### 包元数据

- `description` 改为中英双语一句话（进 GitHub 搜索与社交预览）。
- `keywords` 补长尾词：`dsh-plugin`、`deepseek`、`todo-list`、`task-list`、`due-date`、`desktop-notification`、`待办事项`、`任务清单`、`提醒事项`、`到期提醒`。
- `files` 增加 `README.en.md` 与 `docs`（npm 页面上的截图才能显示）。

没有运行时代码变更。`check:compat` 在 `0.2.0-rc.2` 与 `0.2.1-alpha.2` 两个夹具上仍为 **15/15**。

## 0.3.0 — 2026-10-16

### 破坏性变更

- **界面全部改为外壳官方座位**：侧边栏图标走 `sidebar.panellist`、面板页走 `main`、提醒层与悬浮球走 `shell.overlay`，删除 DOM 注入实现。不再往 `#root` 里塞节点，也不再依赖 `[data-pane="sidebar"]` 之类的结构；外壳不声明某个座位时，对应部分静默不渲染（不报错、不拖垮启动）。

### 修复

- 入口与悬浮窗同时消失：读取服务异常不再连坐整个全局层。
- 侧边栏入口重复出现。
- 面板挂载点校验 + CSS 作用域化，避免切换插件后样式占满整个 UI。
- 侧边栏入口样式：修掉样式表升级失效与选中态灰底。

## 0.1.0 — 2026-09

首个版本：全局面板、右侧待办条、到期提醒（富 toast + 系统通知）、四种提醒样式、自定义音效、完成需确认、5 个 agent 工具（`todo_add` / `todo_list` / `todo_complete` / `todo_snooze` / `todo_delete`）。
