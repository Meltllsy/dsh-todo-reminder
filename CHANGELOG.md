# 更新日志

本项目遵循[语义化版本](https://semver.org/lang/zh-CN/)；破坏性变更以 `!` 标注。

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
