window.__ModuleLoader__.load({
	id: "dsh-todo-reminder",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let react_jsx_runtime = require("react/jsx-runtime");
		//#region src/client/i18n.ts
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
		/** 本插件在 locale 注册表里的命名空间（与 cordis.patch.yml 的插件名一致）。 */
		const NS = "dsh-todo-reminder";
		/** 已登记的英文词典：key = 中文原文。 */
		const EN = {
			"待办": "Todos",
			"提醒": "Reminders",
			"提醒我": "Remind me",
			"设置": "Settings",
			"待办面板": "Todo panel",
			"添加": "Add",
			"取消": "Cancel",
			"完成": "Done",
			"忽略": "Dismiss",
			"删除": "Delete",
			"保存": "Save",
			"全部忽略": "Dismiss all",
			"确认完成": "Confirm done",
			"稍后 {minutes} 分钟": "Snooze {minutes} min",
			"确定完成「{title}」吗？": "Mark “{title}” as done?",
			"点击回到 DSH 处理（完成 / 稍后提醒 / 忽略）": "Open DSH to handle it (done / snooze / dismiss)",
			"信息": "Info",
			"完成提醒": "Done",
			"注意": "Warning",
			"紧急": "Urgent",
			"要提醒自己什么？": "What should I be reminded of?",
			"备注（可选）": "Note (optional)",
			"完成需确认": "Confirm before completing",
			"还没有待办。添加一条，或设置提醒时间，到期后这里会弹出提醒。": "No todos yet. Add one — optionally with a reminder time — and it will pop up when due.",
			"数据告警": "Storage warning",
			"已完成": "Completed",
			"待办提醒": "Todo reminders",
			"系统通知已阻止": "Notifications blocked",
			"开启系统通知": "Enable notifications",
			"📋 个人待办 —— 你自己的事情": "📋 Personal todos — your own things",
			"响铃样式": "Sound by style",
			"稍后提醒": "Snooze options",
			"分钟": "min",
			"待办提醒音": "Todo sound",
			"页面内响铃": "In-page sound",
			"音量": "Volume",
			"紧急连响": "Urgent repeats",
			"试听": "Preview",
			"打开文件夹": "Open folder",
			"右侧待办条": "Right-edge dock",
			"显示": "Show",
			"收起时显示下一条": "Show next item when collapsed",
			"有 {count} 条提醒超过 30 分钟才被检查到，没有弹窗打扰你。": "{count} reminder(s) were noticed more than 30 minutes late and did not pop up.",
			"标记完成": "Mark done",
			"稍后": "Snooze",
			"删除这条待办": "Delete this todo",
			"暂无待办": "No todos",
			"无待办": "Nothing scheduled",
			"收起到边缘": "Collapse to edge",
			"收起": "Collapse",
			"要做什么？回车添加": "What to do? Enter to add",
			"什么时候提醒": "When to remind",
			"没有待办。": "No todos.",
			"上面加一条，到点会提醒你。": "Add one above and it will remind you when due.",
			"打开完整面板": "Open full panel",
			"💾 数据": "💾 Data",
			"导出 JSON": "Export JSON",
			"导出 Markdown": "Export Markdown",
			"导入": "Import",
			"复制 ICS 地址": "Copy ICS URL",
			"已导入 {added} 条，跳过 {skipped} 条": "Imported {added}, skipped {skipped}",
			"导入失败：{error}": "Import failed: {error}",
			"ICS 地址已复制": "ICS URL copied",
			"不提醒": "No reminder",
			"10 分钟后": "In 10 min",
			"30 分钟后": "In 30 min",
			"1 小时后": "In 1 hour",
			"3 小时后": "In 3 hours",
			"明天 9:00": "Tomorrow 9:00",
			"点击展开清单 · 上下拖动可移动": "Click to expand · drag to move",
			"拖动可上下移动": "Drag to move",
			"稍后 {minutes} 分钟再提醒": "Snooze {minutes} min",
			"{style}：{title}": "{style}: {title}",
			"今天 {clock}": "Today {clock}",
			"明天 {clock}": "Tomorrow {clock}",
			"{month}/{day}": "{month}/{day}",
			"{month}月{day}日 {clock}": "{month}/{day} {clock}",
			"已逾期 {minutes} 分钟": "Overdue {minutes} min",
			"已逾期 {hours} 小时": "Overdue {hours} h",
			"纪念": "Milestone",
			"开启后，切出到别的窗口也能收到系统通知": "Also notify when the window is in the background",
			"关闭面板（Esc 也可以）": "Close panel (Esc)",
			"关闭": "Close",
			"{style}：这类待办提醒是否出声": "{style}: whether this kind of reminder plays a sound",
			"稍后提醒的分钟数（逗号分隔，如 5,15,60）": "Snooze minutes, comma separated (e.g. 5,15,60)",
			"开启后，标签页开着也会出声；关闭则只剩系统通知的默认提示音（且仅在切出时）": "On: ring while the tab is open. Off: only the system notification sound, and only when in the background.",
			"待办提醒音量（与会话提醒音量互相独立）": "Todo volume (independent of session reminders)",
			"danger 样式提醒连响几次": "How many times a danger reminder repeats",
			"试听待办提醒音": "Preview the todo sound",
			"在文件管理器里打开音效文件所在目录": "Reveal the sound folder in your file manager",
			"音源 ~/.dsh/todo-reminder/sound.mp3（缺省用内置合成音）": "Source: ~/.dsh/todo-reminder/sound.mp3 (falls back to the built-in tone)",
			"窗口右侧边缘常驻的待办小窗，可收起": "A small dock on the right edge, collapsible",
			"收起时直接显示下一件要做的事（到期时间 + 标题）": "When collapsed, show the next item (due time + title)",
			"导出为 JSON：含结构版本与设置，可以原样导回": "Export JSON: schema version + settings, importable as-is",
			"导出为 Markdown：给人看或贴进笔记": "Export Markdown: for humans and notes",
			"导入之前导出的 JSON；按 id + 创建时间去重，导两次也不会翻倍": "Import a previous JSON export; deduplicated by id + created time",
			"系统日历里「添加日历 → 订阅 URL」填这个地址；提醒由系统日历执行，浏览器关着也有效": "Subscribe to this URL in your calendar app; alarms fire even with the browser closed",
			"提醒时间": "Reminder time",
			"未解锁（在页面里点一下即可）": "Locked (click anywhere in the page)",
			"自定义音效文件": "Custom sound file",
			"内置合成音": "Built-in tone",
			"执行中": "Running",
			"执行失败": "Failed",
			"已取消": "Cancelled",
			"可执行": "Runnable",
			"执行目标：{target}": "Target: {target}",
			"取消执行": "Cancel run",
			"打开会话": "Open session",
			"交给 agent": "Hand to agent",
			"{n} 条正在由 agent 执行": "{n} running with an agent",
			"已交给 agent，跑完会自动完成并写摘要": "Handed to the agent; the todo completes itself with a summary when done",
			"执行未能启动：{error}": "Could not start the run: {error}",
			"这次执行要的权限高于当前会话默认，确认继续？执行会消耗 API 额度。": "This run needs more permission than the current session default. Continue? It consumes API quota.",
			"会话 {id}（当前外壳不支持直接跳转）": "Session {id} (this shell cannot jump to sessions)",
			"交给 agent 执行": "Run with an agent",
			"工作区 id（可选）": "Workspace id (optional)",
			"预设 id（可选）": "Preset id (optional)",
			"附加指令（可选）": "Extra instructions (optional)",
			"会拼在待办标题后面一起发给 agent": "Appended after the todo title when sent to the agent",
			"留空用当前会话的工作区": "Leave empty to use the current workspace",
			"agent 预设 id，留空用外壳默认": "Agent preset id; empty means the shell default",
			"权限高于当前会话默认时，起跑前会再问你一次": "If this exceeds the session default, you are asked again before it starts",
			"执行会消耗 API 额度，单日上限 20 次；需要 DSH 0.2.2 以上。到期不会自动跑，点「交给 agent」才跑。": "Runs consume API quota, max 20 per day, DSH 0.2.2+. Due time never auto-runs — press “Hand to agent”.",
			"让 agent 现在就把这条做掉；跑完待办自动完成并写一行摘要": "Let the agent do it now; the todo completes itself with a one-line summary",
			"勾上后，这条待办可以一键交给 agent 真去做：host 上起会话，浏览器关着也跑完并回写": "When checked, this todo can be handed to a real agent run (starts on the host, finishes even with the browser closed)",
			"现在就让 agent 去做；执行会消耗 API 额度": "Start the agent now; runs consume API quota"
		};
		/**
		* 中文词典：key 就是原文，值等于 key —— 看起来「什么都没做」，但必须显式登记。
		*
		* 外壳的查找顺序是「当前语言词典 → 该语言的 fallback 链 → 默认语言 → key 本身」，
		* **默认语言排在 key 之前**。只登记英文时，主界面是中文也会先命中默认语言（en-US）
		* 拿到我们登记的英文词典，界面就整体变成英文了 —— 这就是「为什么我的是英文版」。
		* 把中文语言 id 也登记一遍（自映射），中文环境才会先命中中文词典、原样显示原文。
		*/
		const ZH = Object.fromEntries(Object.keys(EN).map((key) => [key, key]));
		/** 需要登记英文的语言 id（主界面语言可能是 en / en-US / en-GB）。 */
		const EN_LOCALES = [
			"en",
			"en-US",
			"en-GB"
		];
		/** 需要登记中文的语言 id（繁体用简体原文也不别扭，总好过变英文）。 */
		const ZH_LOCALES = [
			"zh",
			"zh-CN",
			"zh-TW",
			"zh-HK",
			"zh-Hant"
		];
		let revision = 0;
		let host;
		let bound;
		let englishFallback = false;
		const listeners = /* @__PURE__ */ new Set();
		function emit() {
			revision += 1;
			for (const listener of listeners) listener();
		}
		function browserPrefersEnglish() {
			const language = typeof navigator === "undefined" ? "zh" : navigator.language || "zh";
			return !/^zh/i.test(language);
		}
		/** 外壳当前语言；服务不提供快照时退回浏览器语言。 */
		function activeLanguage() {
			try {
				const snapshot = host?.getLocale?.();
				if (snapshot !== void 0 && typeof snapshot.active === "string" && snapshot.active !== "") return snapshot.active;
			} catch {}
			return typeof navigator === "undefined" ? "zh" : navigator.language || "zh";
		}
		/**
		* 接入外壳 locale 服务；`undefined` 表示服务不存在（老版本 DSH），退回浏览器语言。
		* @returns 解绑函数（随插件 dispose 调用）。
		*/
		function attachLocale(face) {
			if (face !== void 0 && typeof face.register === "function" && typeof face.bind === "function") try {
				host = face;
				for (const locale of EN_LOCALES) try {
					face.register.call(face, NS, locale, EN);
				} catch {}
				for (const locale of ZH_LOCALES) try {
					face.register.call(face, NS, locale, ZH);
				} catch {}
				const fn = face.bind.call(face, NS);
				bound = (key) => {
					try {
						const value = fn(key);
						return typeof value === "string" && value !== "" ? value : key;
					} catch {
						return key;
					}
				};
				englishFallback = false;
				let off;
				if (typeof face.subscribe === "function") off = face.subscribe.call(face, emit);
				emit();
				return () => {
					if (typeof off === "function") off();
					host = void 0;
					bound = void 0;
					emit();
				};
			} catch (error) {
				console.warn("[dsh-todo-reminder] locale 服务接入失败，退回浏览器语言:", error);
			}
			host = void 0;
			bound = void 0;
			englishFallback = browserPrefersEnglish();
			emit();
			return () => {
				englishFallback = false;
				emit();
			};
		}
		/** 取词：直接按外壳当前语言二选一，不依赖词典链。 */
		function t(key) {
			if (host !== void 0 && typeof host.getLocale === "function") return /^zh/i.test(activeLanguage()) ? key : EN[key] ?? key;
			if (bound !== void 0) return bound(key);
			if (englishFallback) return EN[key] ?? key;
			return key;
		}
		/** 带占位符的取词：`t('稍后 {minutes} 分钟', { minutes: 15 })`。 */
		function tp(key, params) {
			let text = t(key);
			for (const [name, value] of Object.entries(params)) text = text.split(`{${name}}`).join(String(value));
			return text;
		}
		function subscribeLocale(listener) {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		}
		const getRevision = () => revision;
		/**
		* 组件用取词钩子：订阅 locale 变化，切换语言时原地刷新。
		* 返回 `t` 本身（函数引用稳定），调用时机在渲染期，读到的永远是最新语言。
		*/
		function useT() {
			(0, react.useSyncExternalStore)(subscribeLocale, getRevision, getRevision);
			return t;
		}
		//#endregion
		//#region src/client/api.ts
		async function todoFetch(path, body) {
			const response = await fetch(path, body === void 0 ? {} : {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(body)
			});
			if (!response.ok) throw new Error(`todo ${path} failed: ${response.status}`);
			return await response.json();
		}
		const todoApi = {
			/** 在文件管理器里打开数据目录（自定义音效放这里）。 */
			openDir: () => todoFetch("/api/todo/open-dir", {}),
			state: () => todoFetch("/api/todo/state"),
			add: (input) => todoFetch("/api/todo/add", input),
			update: (id, patch) => todoFetch("/api/todo/update", {
				id,
				patch
			}),
			remove: (id) => todoFetch("/api/todo/delete", { id }),
			complete: (id) => todoFetch("/api/todo/complete", { id }),
			snooze: (id, minutes) => todoFetch("/api/todo/snooze", {
				id,
				minutes
			}),
			dismissReminder: (reminderId) => todoFetch("/api/todo/dismiss-reminder", { reminderId }),
			/** 认领一条提醒：`won:true` 才由本窗口弹（多标签页互斥）。 */
			claimReminder: (reminderId) => todoFetch("/api/todo/claim-reminder", { reminderId }),
			/** 一键清掉过期未弹的提醒。 */
			dismissExpired: () => todoFetch("/api/todo/dismiss-expired", {}),
			setSettings: (settings) => todoFetch("/api/todo/set-settings", { settings }),
			/** 导入：接受导出文件原文；按 id + createdAt 去重，imported 里带计数。 */
			importTodos: (payload) => todoFetch("/api/todo/import", payload),
			/** 日历订阅地址（系统日历「添加日历 → 订阅 URL」）。 */
			calendarUrl: () => new URL("/api/todo/calendar.ics", window.location.origin).toString(),
			/** 交给 agent 执行：host 上起会话并回写结果（浏览器关着也照跑）。 */
			startExec: (id, options = {}) => todoFetch("/api/todo/exec/start", {
				id,
				...options.confirmToken === void 0 ? {} : { confirmToken: options.confirmToken }
			}),
			cancelExec: (runId) => todoFetch("/api/todo/exec/cancel", { runId }),
			execRuns: (id) => todoFetch("/api/todo/exec/runs" + (id === void 0 ? "" : "?id=" + encodeURIComponent(id)))
		};
		//#endregion
		//#region src/client/todo-store.ts
		/**
		* 浏览器端 store：单一实例，持有 host 状态快照 + 面板开合 + 待确认完成 +
		* 当前展示的提醒 + 新提醒（供系统通知消费）。React 组件经 useSyncExternalStore 订阅。
		* @module dsh-todo-reminder/client/todo-store
		*/
		var TodoStore = class {
			state = {
				data: null,
				error: null,
				activeReminders: [],
				expiredReminders: [],
				freshReminders: [],
				confirming: null,
				panelOpen: false
			};
			listeners = /* @__PURE__ */ new Set();
			/** 本窗口抢到的提醒 id：只有抢到的那一个窗口弹 toast / 响铃 / 发系统通知。 */
			mine = /* @__PURE__ */ new Set();
			/** 正在认领中的提醒 id（防并发重复请求）。 */
			claiming = /* @__PURE__ */ new Set();
			/** 外壳的 uiWorkspace（可选，惰性取）：有它才能从摘要跳到对应会话。 */
			uiWorkspace;
			/** 由 apply() 注入外壳服务；缺了不影响其余功能，只是「打开会话」退化为复制 id。 */
			attachShell(services) {
				const candidate = services.uiWorkspace;
				if (candidate !== void 0 && typeof candidate?.openSession === "function") this.uiWorkspace = candidate;
			}
			/** 跳到这次执行对应的会话；uiWorkspace 不可用时返回 false（调用方给出提示）。 */
			openRunSession(sessionId) {
				const open = this.uiWorkspace?.openSession;
				if (typeof open !== "function") return false;
				try {
					open.call(this.uiWorkspace, sessionId);
					return true;
				} catch {
					return false;
				}
			}
			subscribe = (listener) => {
				this.listeners.add(listener);
				return () => {
					this.listeners.delete(listener);
				};
			};
			getSnapshot = () => this.state;
			set(patch) {
				this.state = {
					...this.state,
					...patch
				};
				for (const listener of this.listeners) listener();
			}
			/** 用一份 host 状态更新 store，并认领还没人弹过的提醒。 */
			applyState(data) {
				this.set({
					data,
					error: null
				});
				this.recomputeReminders();
				this.claimPendingReminders();
			}
			/** 由当前 data 重算「要渲染的提醒」与「过期未弹的提醒」。 */
			recomputeReminders() {
				const data = this.state.data;
				if (data === null) return;
				for (const id of this.mine) if (!data.reminders.some((r) => r.id === id)) this.mine.delete(id);
				this.set({
					activeReminders: data.reminders.filter((r) => r.expired !== true && (r.claimedAt === void 0 || this.mine.has(r.id))),
					expiredReminders: data.reminders.filter((r) => r.expired === true)
				});
			}
			/**
			* 认领还没人弹过的提醒：host 侧 `claimedAt` 是互斥点，先到先得。
			* 抢到 → 进 freshReminders（响铃 + 系统通知）；没抢到 → 直接从本地列表移除。
			*/
			claimPendingReminders() {
				const data = this.state.data;
				if (data === null) return;
				for (const reminder of data.reminders) {
					if (reminder.expired === true) continue;
					if (reminder.claimedAt !== void 0) continue;
					if (this.claiming.has(reminder.id) || this.mine.has(reminder.id)) continue;
					this.claiming.add(reminder.id);
					const settle = (won) => {
						this.claiming.delete(reminder.id);
						if (!won) {
							this.recomputeReminders();
							return;
						}
						this.mine.add(reminder.id);
						this.set({ freshReminders: [reminder] });
						this.recomputeReminders();
					};
					todoApi.claimReminder(reminder.id).then((result) => settle(result.won !== false), () => settle(true));
				}
			}
			/** 清掉过期未弹的提醒（面板上的「全部忽略」）。 */
			async dismissExpired() {
				try {
					await todoApi.dismissExpired();
				} catch {}
				await this.refresh();
			}
			/** 拉取 host 状态（轮询兜底 / 标签页回到前台时调用）。 */
			async refresh() {
				try {
					this.applyState(await todoApi.state());
				} catch (error) {
					this.set({ error: error instanceof Error ? error.message : String(error) });
				}
			}
			/** 在文件管理器里打开数据目录（音效文件放这里）。失败静默 —— 打不开文件夹不该报错打扰。 */
			async openSoundDir() {
				try {
					await todoApi.openDir();
				} catch {}
			}
			togglePanel() {
				this.set({ panelOpen: !this.state.panelOpen });
			}
			setPanel(open) {
				if (this.state.panelOpen !== open) this.set({ panelOpen: open });
			}
			async addTodo(input) {
				await todoApi.add(input);
				await this.refresh();
			}
			async updateTodo(id, patch) {
				await todoApi.update(id, patch);
				await this.refresh();
			}
			async removeTodo(id) {
				await todoApi.remove(id);
				await this.refresh();
			}
			async setSoundByStyle(style, enabled) {
				await todoApi.setSettings({ soundByStyle: { [style]: enabled } });
				await this.refresh();
			}
			async setSnoozeMinutes(minutes) {
				await todoApi.setSettings({ snoozeMinutes: minutes });
				await this.refresh();
			}
			async setSound(patch) {
				await todoApi.setSettings({ sound: patch });
				await this.refresh();
			}
			async setDock(patch) {
				await todoApi.setSettings({ dock: patch });
				await this.refresh();
			}
			/**
			* 把待办交给 agent：host 上起会话，浏览器关着也照跑。
			* 权限高于会话默认时先返回 `confirm-required` 并附带一次性令牌，确认后再带令牌重试。
			*/
			async startExec(id, options = {}) {
				const result = await todoApi.startExec(id, options);
				await this.refresh();
				return result;
			}
			/** 取消一次还在跑的执行（会话内正在进行的轮次也会被中断）。 */
			async cancelExec(runId) {
				const result = await todoApi.cancelExec(runId);
				await this.refresh();
				return result;
			}
			/** 完成待办；若开启「完成需确认」则先弹确认框。 */
			async completeTodo(todo, reminderId) {
				if (todo.confirmOnComplete) {
					this.set({ confirming: {
						todo,
						reminderId
					} });
					return;
				}
				await todoApi.complete(todo.id);
				await this.refresh();
			}
			async confirmComplete() {
				const request = this.state.confirming;
				if (request === null) return;
				this.set({ confirming: null });
				await todoApi.complete(request.todo.id);
				if (request.reminderId !== void 0) await todoApi.dismissReminder(request.reminderId);
				await this.refresh();
			}
			cancelConfirm() {
				this.set({ confirming: null });
			}
			async snooze(reminder, minutes) {
				await todoApi.snooze(reminder.todoId, minutes);
				await this.refresh();
			}
			async dismissReminder(reminderId) {
				await todoApi.dismissReminder(reminderId);
				await this.refresh();
			}
		};
		/** 应用级单例（面板 / 提醒 / 确认框共用）。 */
		const todoStore = new TodoStore();
		//#endregion
		//#region src/client/styles.ts
		const STYLE_META = {
			info: {
				label: "提醒",
				icon: "ℹ️"
			},
			success: {
				label: "纪念",
				icon: "✅"
			},
			warning: {
				label: "注意",
				icon: "⚠️"
			},
			danger: {
				label: "紧急",
				icon: "🚨"
			}
		};
		const TODO_CSS = `/* --- 官方 main 座位里的页面外层（外壳只在选中本面板时挂载它） ----------- */
.todo-panel-page { display: flex; flex-direction: column; height: 100%; max-height: 100%; min-height: 0; overflow: hidden; box-sizing: border-box; }

.todo-panel-page > .todo-panel { flex: 1 1 auto; min-height: 0; }

/* --- 面板主体 ------------------------------------------------------------ */
.todo-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  min-height: 0;
  padding: 14px 16px 16px;
  gap: 12px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font-family);
}

.todo-header { display: flex; align-items: center; gap: 10px; flex: none; }

.todo-title { margin: 0; font-size: 16px; font-weight: 700; color: var(--dsw-alias-label-primary); white-space: nowrap; }

.todo-count { flex: none; font-size: 12px; color: var(--dsw-alias-label-tertiary); background: var(--dsw-alias-interactive-bg-hover); border-radius: 999px; padding: 1px 8px; }

.todo-form { display: flex; flex-direction: column; gap: 8px; flex: none; }

.todo-form-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }

.todo-input { flex: 1; min-width: 160px; padding: 7px 10px; font-size: 13px; color: var(--dsw-alias-label-primary); background: var(--dsw-specific-input-major); border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; outline: none; font-family: inherit; }

.todo-input:focus { border-color: var(--dsw-alias-state-business-primary); }

.todo-input::placeholder { color: var(--dsw-alias-label-tertiary); }

.todo-select { padding: 7px 8px; font-size: 12.5px; color: var(--dsw-alias-label-primary); background: var(--dsw-specific-input-major); border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; outline: none; }

.todo-select:focus { border-color: var(--dsw-alias-state-business-primary); }

.todo-check { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--dsw-alias-label-primary); cursor: pointer; user-select: none; }

.todo-check input { accent-color: var(--dsw-alias-state-business-primary); margin: 0; }

/* --- 设置行（响铃 / 稍后提醒分钟数） ------------------------------------ */
.todo-settings { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; flex: none; padding: 8px 10px; background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; }

.todo-settings-label { font-size: 12px; font-weight: 700; color: var(--dsw-alias-label-tertiary); }

.todo-settings-hint { font-size: 12px; color: var(--dsw-alias-label-tertiary); }

.todo-list { display: flex; flex-direction: column; gap: 8px; flex: 1; min-height: 0; overflow-y: auto; }

.todo-section-title { margin: 4px 0 0; font-size: 11px; font-weight: 700; color: var(--dsw-alias-label-tertiary); text-transform: none; letter-spacing: .02em; }

.todo-empty { padding: 24px 8px; text-align: center; font-size: 12px; color: var(--dsw-alias-label-tertiary); }

.todo-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  background: var(--dsw-alias-bg-layer-2);
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
}

.todo-item:hover { border-color: var(--dsw-alias-border-l3); }

.todo-item[data-done] { opacity: .6; }

.todo-item-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }

.todo-item-title { font-size: 13px; font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; }

.todo-item[data-done] .todo-item-title { text-decoration: line-through; }

.todo-item-note { font-size: 12px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; white-space: pre-wrap; }

.todo-item-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 11px; color: var(--dsw-alias-label-tertiary); }

.todo-badge { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; font-size: 11px; border: 1px solid var(--todo-accent, var(--dsw-alias-border-l2)); color: var(--todo-accent, var(--dsw-alias-label-secondary)); background: transparent; }

.todo-badge[data-style='info'] { --todo-accent: var(--dsw-alias-state-business-primary); }

.todo-badge[data-style='success'] { --todo-accent: var(--dsw-alias-state-success-primary); }

.todo-badge[data-style='warning'] { --todo-accent: var(--dsw-alias-state-warn-primary); }

.todo-badge[data-style='danger'] { --todo-accent: var(--dsw-alias-state-error-primary); }

/* 执行状态徽章：一行摘要，太长的部分省略，鼠标悬停看全文（title）。 */
.todo-run {
  display: inline-flex; align-items: center; gap: 6px;
  max-width: 100%; padding: 2px 8px; border-radius: 999px;
  font-size: 11px; border: 1px solid var(--todo-run-accent, var(--dsw-alias-border-l2));
  color: var(--todo-run-accent, var(--dsw-alias-label-secondary));
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.todo-run[data-status='running'] { --todo-run-accent: var(--dsw-alias-state-business-primary); }
.todo-run[data-status='done'] { --todo-run-accent: var(--dsw-alias-state-success-primary); }
.todo-run[data-status='failed'] { --todo-run-accent: var(--dsw-alias-state-error-primary); }
.todo-run[data-status='cancelled'] { --todo-run-accent: var(--dsw-alias-label-tertiary); }

.todo-actions { display: flex; align-items: center; gap: 4px; flex: none; }

.todo-btn {
  display: inline-flex; align-items: center; justify-content: center;
  height: 26px; padding: 0 10px;
  background: transparent; border: none; border-radius: 6px;
  color: var(--dsw-alias-label-secondary); cursor: pointer; font-size: 12px; white-space: nowrap;
}

.todo-btn:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }

.todo-btn.primary { color: #fff; background: var(--dsw-alias-button-info-fill); padding: 0 12px; font-weight: 600; }

.todo-btn.primary:hover { background: var(--dsw-alias-button-info-hover); }

.todo-btn.danger:hover { color: var(--dsw-alias-state-error-primary); background: var(--dsw-alias-state-error-secondary); }

.todo-btn[disabled] { opacity: .5; cursor: default; }

/* --- 提醒 toast ---------------------------------------------------------- */
.todo-toast-stack {
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 1400;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(360px, calc(100vw - 32px));
  pointer-events: none;
}

.todo-toast {
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  background: var(--dsw-alias-bg-base);
  border: 1px solid var(--todo-accent, var(--dsw-alias-border-l2));
  border-left-width: 4px;
  border-radius: 10px;
  box-shadow: var(--dsw-shadow-lv3);
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font-family);
  animation: todo-toast-in 220ms ease;
}

.todo-toast[data-style='info'] { --todo-accent: var(--dsw-alias-state-business-primary); }

.todo-toast[data-style='success'] { --todo-accent: var(--dsw-alias-state-success-primary); }

.todo-toast[data-style='warning'] { --todo-accent: var(--dsw-alias-state-warn-primary); }

.todo-toast[data-style='danger'] { --todo-accent: var(--dsw-alias-state-error-primary); animation: todo-toast-in 220ms ease, todo-toast-pulse 1.6s ease-in-out infinite; }

.todo-toast-head { display: flex; align-items: center; gap: 8px; }

.todo-toast-icon { font-size: 16px; line-height: 1; }

.todo-toast-title { flex: 1; min-width: 0; font-size: 13px; font-weight: 700; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }

.todo-toast-sub { font-size: 11px; color: var(--todo-accent, var(--dsw-alias-label-tertiary)); }

.todo-toast-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

/* 点完「交给 agent」后的就地状态行：占满左侧，右边只留一个「关闭」。 */
.todo-toast-note { flex: 1; min-width: 0; font-size: 12px; color: var(--todo-accent, var(--dsw-alias-label-secondary)); }

@keyframes todo-toast-in { from { opacity: 0; transform: translateX(16px); } to { opacity: 1; transform: none; } }

@keyframes todo-toast-pulse { 0%,100% { box-shadow: var(--dsw-shadow-lv3); } 50% { box-shadow: 0 0 0 3px var(--todo-accent, transparent); } }

/* --- 确认弹窗 ------------------------------------------------------------ */
.todo-modal-backdrop {
  position: fixed; inset: 0; z-index: 1500;
  display: flex; align-items: center; justify-content: center;
  background: var(--dsw-alias-bg-mask-1);
}

.todo-modal {
  display: flex; flex-direction: column; gap: 12px;
  width: min(440px, calc(100vw - 48px));
  padding: 18px;
  background: var(--dsw-alias-bg-base);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 14px;
  box-shadow: var(--dsw-shadow-lv3);
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font-family);
}

.todo-modal-title { margin: 0; font-size: 15px; font-weight: 700; }

.todo-modal-message { margin: 0; font-size: 13px; line-height: 1.5; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }

.todo-modal-footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 4px; }

/* --- 个人待办 Dock（右侧边缘吸附，可收起） ------------------------------- */
.todo-dock {
  position: fixed;
  right: 0;
  /* 硬上限：任何情况下都不许长标题把 Dock 撑开（收起/展开两态共用）。 */
  max-width: min(340px, 82vw);
  z-index: 1350;
  display: flex;
  background: var(--dsw-alias-bg-base);
  border: 1px solid var(--dsw-alias-border-l2);
  border-right: none;
  box-shadow: var(--dsw-shadow-lv3);
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font-family);
  touch-action: none;
}

/* 收起态：贴边药丸，直接显示下一件要做的事。 */
.todo-dock[data-collapsed='true'] {
  flex-direction: row;
  align-items: center;
  gap: 7px;
  max-width: 220px;
  padding: 7px 10px 7px 13px;
  border-radius: 999px 0 0 999px;
  box-shadow: var(--dsw-shadow-lv2);
  cursor: pointer;
  user-select: none;
}

.todo-dock[data-collapsed='true']:hover { background: var(--dsw-alias-fill-secondary); }

/* 悬停 / 快到点时探出：显示标题（宽度另有内联 style 兜底）。 */
.todo-dock[data-collapsed='true'][data-peek='true'] { max-width: 344px; }

/* 展开态：右侧待办面板。 */
.todo-dock[data-collapsed='false'] {
  flex-direction: column;
  gap: 8px;
  width: 320px;
  padding: 12px;
  border-radius: 12px 0 0 12px;
  /* 同上：控件面板用箭头指针，文字不做选中。 */
  cursor: default;
  user-select: none;
}

/* 表单控件恢复自身的输入光标与可选中，不受面板的 user-select: none 影响。 */
.todo-dock input, .todo-dock select, .todo-dock textarea { cursor: auto; user-select: auto; }

.todo-dock[data-overdue='true'] { border-color: var(--dsw-alias-state-error-primary); }

.todo-dock[data-collapsed='true'][data-overdue='true'] { animation: todo-dock-pulse 1.8s ease-in-out infinite; }

@keyframes todo-dock-pulse {
  0%, 100% { box-shadow: var(--dsw-shadow-lv2); }
  50% { box-shadow: 0 0 0 4px var(--dsw-alias-state-error-primary); }
}

.todo-dock-icon { flex: none; font-size: 14px; line-height: 1; }

.todo-dock-time { flex: none; font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; }

.todo-dock-time[data-overdue='true'] { color: var(--dsw-alias-state-error-primary); }

.todo-dock-next { flex: 1; min-width: 0; max-width: 150px; font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.todo-dock-idle { flex: none; font-size: 12px; color: var(--dsw-alias-label-tertiary); }

.todo-dock-head { display: flex; align-items: center; gap: 8px; cursor: grab; user-select: none; }

.todo-dock-head:active { cursor: grabbing; }

.todo-dock-title { margin: 0; flex: 1; font-size: 14px; font-weight: 700; }
.todo-dock-run { flex: none; font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 999px; color: var(--todo-accent, currentColor); background: color-mix(in srgb, var(--todo-accent, currentColor) 16%, transparent); }

.todo-dock-add { display: flex; gap: 6px; }

.todo-dock-add .todo-input { flex: 1; min-width: 0; }

.todo-dock-when { flex: none; width: 96px; }

.todo-dock-body { display: flex; flex-direction: column; overflow-y: auto; max-height: 46vh; }

.todo-dock-row { display: flex; align-items: center; gap: 7px; padding: 6px 2px; border-bottom: 1px solid var(--dsw-alias-border-l1); }

.todo-dock-row:last-child { border-bottom: none; }

.todo-dock-check {
  flex: none;
  width: 17px; height: 17px;
  padding: 0;
  border: 1.5px solid var(--dsw-alias-border-l3);
  border-radius: 50%;
  background: transparent;
  color: transparent;
  font-size: 10px;
  line-height: 1;
  cursor: pointer;
}

.todo-dock-check:hover { border-color: var(--dsw-alias-state-success-primary); color: var(--dsw-alias-state-success-primary); }

.todo-dock-row-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }

.todo-dock-row-title { font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.todo-dock-row-due { font-size: 11px; color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }

.todo-dock-row[data-overdue='true'] .todo-dock-row-due { color: var(--dsw-alias-state-error-primary); font-weight: 700; }

.todo-dock-row-actions { flex: none; display: flex; gap: 4px; opacity: 0; transition: opacity .12s ease; }

.todo-dock-row:hover .todo-dock-row-actions, .todo-dock-row:focus-within .todo-dock-row-actions { opacity: 1; }

.todo-dock-mini { flex: none; padding: 2px 7px; font-size: 11px; }

.todo-dock-empty { padding: 14px 4px; text-align: center; font-size: 12px; line-height: 1.6; color: var(--dsw-alias-label-tertiary); }

.todo-dock-foot { display: flex; gap: 6px; flex-wrap: wrap; }

.todo-settings-group {
  padding: 10px 2px 0;
  font-size: 12px;
  font-weight: 700;
  color: var(--dsw-alias-label-secondary);
}

.todo-range { flex: none; width: 96px; accent-color: var(--dsw-alias-state-business-primary); cursor: pointer; }

/* 存储告警 / 过期提醒提示条：只在真出问题时出现，平时不占位。 */
.todo-alert {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 8px 0 2px;
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.55;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-state-warning-secondary, #b58b00);
  background: var(--dsw-alias-state-warning-tertiary, rgba(181, 139, 0, 0.1));
  color: var(--dsw-alias-label-secondary);
}

.todo-alert-line { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

@media (prefers-reduced-motion: reduce){
  .todo-toast { animation: none; }
  .todo-toast[data-style='danger'] { animation: none; }
  .todo-dock[data-collapsed='true'][data-overdue='true'] { animation: none; }
}
`;
		/** 注入样式（幂等）。 */
		function injectStyles() {
			document.querySelectorAll("style[data-dsh-todo-css]").forEach((el) => el.remove());
			const style = document.createElement("style");
			style.dataset.dshTodoCss = "";
			style.textContent = TODO_CSS;
			document.head.appendChild(style);
		}
		//#endregion
		//#region src/types.ts
		const REMINDER_STYLES = [
			"info",
			"success",
			"warning",
			"danger"
		];
		const EXEC_PERMISSIONS = [
			"read-only",
			"workspace-write",
			"danger-full-access"
		];
		const DEFAULT_TODO_SETTINGS = {
			soundByStyle: {
				info: true,
				success: true,
				warning: true,
				danger: true
			},
			snoozeMinutes: [
				5,
				15,
				60
			],
			sound: {
				inPage: true,
				volume: .7,
				dangerRepeat: 3
			},
			dock: {
				enabled: true,
				showNext: true
			}
		};
		//#endregion
		//#region src/client/TodoDock.tsx
		/**
		* 个人待办 Dock：贴在窗口右侧边缘的常驻小窗，只管你自己的待办事项，与 DSH 会话无关。
		* 收起时是一枚贴边药丸，直接显示下一件要做的事（到期时间 + 标题），逾期变红并脉动；
		* 展开是待办清单，可快速添加、勾完成、稍后提醒。垂直位置可拖动，收起/展开与位置都
		* 记在 localStorage。DSH 活跃会话默认完全不显示，需要时才在设置里打开。
		* @module dsh-todo-reminder/client/TodoDock
		*/
		const Y_KEY = "dsh.todoReminder.dockY";
		const COLLAPSED_KEY = "dsh.todoReminder.dockCollapsed";
		/** 到期文案每 30 秒刷新一次，避免「还有 5 分钟」长期不动。 */
		const CLOCK_MS = 3e4;
		/** 距到期 ≤ 这个时间就自动探出（不用鼠标也知道该动了）。 */
		const DUE_SOON_MS = 6e5;
		const EDGE = 8;
		/** 快速添加时可选的提醒时机。 */
		const WHEN_OPTIONS = [
			{
				value: "none",
				label: t("不提醒")
			},
			{
				value: "10",
				label: t("10 分钟后")
			},
			{
				value: "30",
				label: t("30 分钟后")
			},
			{
				value: "60",
				label: t("1 小时后")
			},
			{
				value: "180",
				label: t("3 小时后")
			},
			{
				value: "tomorrow",
				label: t("明天 9:00")
			}
		];
		/** 把选项换算成到期时间戳；'none' 表示不提醒。 */
		function resolveWhen(value, now) {
			if (value === "none") return void 0;
			if (value === "tomorrow") {
				const d = new Date(now);
				d.setDate(d.getDate() + 1);
				d.setHours(9, 0, 0, 0);
				return d.getTime();
			}
			const minutes = Number(value);
			return Number.isFinite(minutes) ? now + minutes * 6e4 : void 0;
		}
		function pad(n) {
			return String(n).padStart(2, "0");
		}
		/** 判断两个时间戳是否同一天。 */
		function sameDay(a, b) {
			return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
		}
		/** 收起态药丸上的紧凑时间：今天只给时分，明天/更远带日期前缀。 */
		function shortTime(dueAt, now) {
			const due = new Date(dueAt);
			const today = new Date(now);
			const tomorrow = new Date(now);
			tomorrow.setDate(tomorrow.getDate() + 1);
			if (sameDay(due, today)) return `${pad(due.getHours())}:${pad(due.getMinutes())}`;
			if (sameDay(due, tomorrow)) return tp("明天 {clock}", { clock: `${pad(due.getHours())}:${pad(due.getMinutes())}` });
			return tp("{month}/{day}", {
				month: due.getMonth() + 1,
				day: due.getDate()
			});
		}
		/** 清单里的到期文案（逾期给出已过多久）。 */
		function dueLabel(dueAt, now) {
			const due = new Date(dueAt);
			const clock = `${pad(due.getHours())}:${pad(due.getMinutes())}`;
			if (dueAt <= now) {
				const minutes = Math.max(1, Math.round((now - dueAt) / 6e4));
				return minutes < 60 ? tp("已逾期 {minutes} 分钟", { minutes }) : tp("已逾期 {hours} 小时", { hours: Math.round(minutes / 60) });
			}
			const today = new Date(now);
			const tomorrow = new Date(now);
			tomorrow.setDate(tomorrow.getDate() + 1);
			if (sameDay(due, today)) return tp("今天 {clock}", { clock });
			if (sameDay(due, tomorrow)) return tp("明天 {clock}", { clock });
			return tp("{month}月{day}日 {clock}", {
				month: due.getMonth() + 1,
				day: due.getDate(),
				clock
			});
		}
		function loadCollapsed() {
			try {
				return localStorage.getItem(COLLAPSED_KEY) !== "false";
			} catch {
				return true;
			}
		}
		function loadY() {
			try {
				const raw = localStorage.getItem(Y_KEY);
				const value = raw === null ? NaN : Number(raw);
				if (Number.isFinite(value)) return value;
			} catch {}
			return Math.round(window.innerHeight * .45);
		}
		/** 收起态标题：超长截断（宽度另有 CSS 硬上限兜底）。 */
		function clip(title, max = 22) {
			return title.length > max ? `${title.slice(0, max)}…` : title;
		}
		function TodoDock() {
			useT();
			const { data } = (0, react.useSyncExternalStore)(todoStore.subscribe, todoStore.getSnapshot);
			const [collapsed, setCollapsed] = (0, react.useState)(loadCollapsed);
			const [y, setY] = (0, react.useState)(loadY);
			const [now, setNow] = (0, react.useState)(() => Date.now());
			const [draft, setDraft] = (0, react.useState)("");
			const [when, setWhen] = (0, react.useState)("none");
			const [busy, setBusy] = (0, react.useState)(false);
			/** 鼠标是否停在收起态药丸上（停住就探出看标题）。 */
			const [hovered, setHovered] = (0, react.useState)(false);
			const rootRef = (0, react.useRef)(null);
			const yRef = (0, react.useRef)(y);
			const drag = (0, react.useRef)(null);
			const dock = data?.settings.dock ?? DEFAULT_TODO_SETTINGS.dock;
			const snoozeMinutes = data?.settings.snoozeMinutes ?? DEFAULT_TODO_SETTINGS.snoozeMinutes;
			const reminders = data?.reminders ?? [];
			/** 正在被 agent 执行的条数：收起/展开两态都要看得见，否则点完「交给 agent」像什么都没发生。 */
			const running = (data?.runs ?? []).filter((run) => run.status === "running").length;
			const pending = (data?.todos ?? []).filter((t) => !t.done);
			const sorted = [...pending].sort((a, b) => {
				if (a.dueAt !== void 0 && b.dueAt !== void 0) return a.dueAt - b.dueAt;
				if (a.dueAt !== void 0) return -1;
				if (b.dueAt !== void 0) return 1;
				return b.createdAt - a.createdAt;
			});
			const next = sorted[0];
			const reminderByTodo = new Map(reminders.map((r) => [r.todoId, r]));
			const overdue = reminders.length > 0 || sorted.some((t) => t.dueAt !== void 0 && t.dueAt <= now);
			/** 下一件已经快到点（含逾期）：收起态自动探出。 */
			const soon = next !== void 0 && next.dueAt !== void 0 && next.dueAt - now <= DUE_SOON_MS;
			const clampY = (0, react.useCallback)((value) => {
				const height = rootRef.current?.offsetHeight ?? 48;
				return Math.max(EDGE, Math.min(value, Math.max(EDGE, window.innerHeight - height - EDGE)));
			}, []);
			const commitY = (0, react.useCallback)((value) => {
				yRef.current = value;
				setY(value);
				try {
					localStorage.setItem(Y_KEY, String(value));
				} catch {}
			}, []);
			(0, react.useEffect)(() => {
				const timer = window.setInterval(() => {
					setNow(Date.now());
				}, CLOCK_MS);
				return () => {
					window.clearInterval(timer);
				};
			}, []);
			(0, react.useEffect)(() => {
				const fit = () => {
					const fitted = clampY(yRef.current);
					if (fitted !== yRef.current) commitY(fitted);
				};
				fit();
				window.addEventListener("resize", fit);
				return () => {
					window.removeEventListener("resize", fit);
				};
			}, [
				clampY,
				commitY,
				collapsed
			]);
			const toggleCollapsed = (0, react.useCallback)((value) => {
				setCollapsed(value);
				try {
					localStorage.setItem(COLLAPSED_KEY, String(value));
				} catch {}
			}, []);
			const onPointerDown = (event) => {
				const target = event.target;
				if (target !== null && target.closest("button, input, select, textarea, a") !== null) return;
				drag.current = {
					startY: event.clientY,
					moved: false
				};
				event.currentTarget.setPointerCapture(event.pointerId);
			};
			const onPointerMove = (event) => {
				if (drag.current === null) return;
				const dy = event.clientY - drag.current.startY;
				if (Math.abs(dy) > 4) drag.current.moved = true;
				if (drag.current.moved) {
					commitY(clampY(yRef.current + dy));
					drag.current.startY = event.clientY;
				}
			};
			const finishDrag = (event) => {
				const state = drag.current;
				drag.current = null;
				try {
					event.currentTarget.releasePointerCapture(event.pointerId);
				} catch {}
				return state !== null && state.moved;
			};
			const onPointerUp = (event) => {
				if (!finishDrag(event) && collapsed) toggleCollapsed(false);
			};
			const onPointerCancel = (event) => {
				finishDrag(event);
				commitY(clampY(yRef.current));
			};
			const submit = async () => {
				const title = draft.trim();
				if (title === "" || busy) return;
				setBusy(true);
				try {
					await todoStore.addTodo({
						title,
						note: "",
						dueAt: resolveWhen(when, Date.now()),
						reminderStyle: "info",
						confirmOnComplete: false
					});
					setDraft("");
					setWhen("none");
				} finally {
					setBusy(false);
				}
			};
			const renderRow = (todo) => {
				const isOverdue = todo.dueAt !== void 0 && todo.dueAt <= now;
				const reminder = reminderByTodo.get(todo.id);
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "todo-dock-row",
					"data-overdue": isOverdue ? "true" : void 0,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "todo-dock-check",
							title: t("标记完成"),
							"aria-label": `${t("完成")} ${todo.title}`,
							onClick: () => void todoStore.completeTodo(todo),
							children: "✓"
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "todo-dock-row-main",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "todo-dock-row-title",
								title: todo.title,
								children: todo.title
							}), todo.dueAt !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "todo-dock-row-due",
								children: dueLabel(todo.dueAt, now)
							}) : null]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "todo-dock-row-actions",
							children: [reminder !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "todo-btn todo-dock-mini",
								title: tp("稍后 {minutes} 分钟再提醒", { minutes: snoozeMinutes[0] ?? 10 }),
								onClick: () => void todoStore.snooze(reminder, snoozeMinutes[0] ?? 10),
								children: t("稍后")
							}) : null, /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "todo-btn danger todo-dock-mini",
								title: t("删除这条待办"),
								onClick: () => void todoStore.removeTodo(todo.id),
								children: "✕"
							})]
						})
					]
				}, todo.id);
			};
			/** 有 toast 压着的时候把 Dock 让到 toast 下方：两者都贴右上角，否则必打架。 */
			const stackY = reminders.length > 0 ? Math.max(y, 136) : y;
			if (!dock.enabled) return null;
			if (collapsed) {
				const label = next === void 0 ? t("暂无待办") : `${next.title}${next.dueAt !== void 0 ? `（${dueLabel(next.dueAt, now)}）` : ""}`;
				const peek = hovered || soon;
				const showTitle = peek && dock.showNext;
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					ref: rootRef,
					className: "todo-dock",
					"data-collapsed": "true",
					"data-peek": peek ? "true" : void 0,
					"data-overdue": overdue ? "true" : void 0,
					style: {
						top: stackY,
						position: "fixed",
						right: 0,
						display: "flex",
						maxWidth: showTitle ? 344 : 132,
						overflow: "hidden"
					},
					role: "button",
					tabIndex: 0,
					"aria-label": `${t("待办")}：${label}`,
					title: `${label}\n${t("点击展开清单 · 上下拖动可移动")}`,
					onPointerEnter: () => setHovered(true),
					onPointerLeave: () => setHovered(false),
					onPointerDown,
					onPointerMove,
					onPointerUp,
					onPointerCancel,
					onKeyDown: (event) => {
						if (event.key === "Enter" || event.key === " ") {
							event.preventDefault();
							toggleCollapsed(false);
						}
					},
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "todo-dock-icon",
							style: { flex: "none" },
							children: running > 0 ? "🤖" : overdue ? "⏰" : "📋"
						}),
						next?.dueAt !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "todo-dock-time",
							style: { flex: "none" },
							"data-overdue": next.dueAt <= now ? "true" : void 0,
							children: shortTime(next.dueAt, now)
						}) : null,
						showTitle ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "todo-dock-next",
							style: {
								minWidth: 0,
								overflow: "hidden",
								textOverflow: "ellipsis",
								whiteSpace: "nowrap"
							},
							children: next === void 0 ? t("无待办") : clip(next.title, 48)
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "todo-dock-idle",
							style: { flex: "none" },
							children: pending.length
						})
					]
				});
			}
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				ref: rootRef,
				className: "todo-dock",
				"data-collapsed": "false",
				"data-overdue": overdue ? "true" : void 0,
				style: {
					top: stackY,
					maxWidth: 340,
					overflow: "hidden"
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "todo-dock-head",
						onPointerDown,
						onPointerMove,
						onPointerUp,
						onPointerCancel,
						title: t("拖动可上下移动"),
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "todo-dock-icon",
								children: running > 0 ? "🤖" : overdue ? "⏰" : "📋"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("h3", {
								className: "todo-dock-title",
								children: [
									t("待办"),
									" ",
									pending.length > 0 ? `(${pending.length})` : ""
								]
							}),
							running > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: "todo-dock-run",
								title: tp("{n} 条正在由 agent 执行", { n: running }),
								children: ["🤖 ", running]
							}) : null,
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "todo-btn todo-dock-mini",
								title: t("收起到边缘"),
								"aria-label": t("收起"),
								onClick: () => toggleCollapsed(true),
								children: "›"
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "todo-dock-add",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							className: "todo-input",
							placeholder: t("要做什么？回车添加"),
							value: draft,
							onChange: (event) => setDraft(event.target.value),
							onKeyDown: (event) => {
								if (event.key === "Enter") submit();
							}
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
							className: "todo-select todo-dock-when",
							value: when,
							onChange: (event) => setWhen(event.target.value),
							title: t("什么时候提醒"),
							children: WHEN_OPTIONS.map((option) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
								value: option.value,
								children: option.label
							}, option.value))
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "todo-dock-body",
						children: sorted.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "todo-dock-empty",
							children: [
								t("没有待办。"),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("br", {}),
								t("上面加一条，到点会提醒你。")
							]
						}) : sorted.map(renderRow)
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "todo-dock-foot",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "todo-btn todo-dock-mini",
							onClick: () => {
								todoStore.setPanel(true);
								toggleCollapsed(true);
							},
							children: t("打开完整面板")
						})
					})
				]
			});
		}
		//#endregion
		//#region src/client/sound.ts
		/** 每种音色的合成序列：[频率 Hz, 相对起始秒, 时长秒]。 */
		const TONES = {
			info: [[
				880,
				0,
				.12
			], [
				1174.7,
				.13,
				.18
			]],
			success: [
				[
					659.3,
					0,
					.1
				],
				[
					880,
					.1,
					.1
				],
				[
					1318.5,
					.2,
					.24
				]
			],
			warning: [[
				740,
				0,
				.16
			], [
				587.3,
				.19,
				.26
			]],
			danger: [
				[
					932.3,
					0,
					.1
				],
				[
					698.5,
					.12,
					.1
				],
				[
					932.3,
					.24,
					.1
				],
				[
					698.5,
					.36,
					.2
				]
			]
		};
		/** 自定义音效端点。 */
		const SOUND_URL = "/api/todo/sound";
		/** 两次重复播放之间的间隔（秒）。 */
		const REPEAT_GAP = .14;
		let audioContext = null;
		let customBuffer = null;
		let probe = null;
		let unlocked = false;
		let gestureBound = false;
		function contextCtor() {
			const w = window;
			return w.AudioContext ?? w.webkitAudioContext;
		}
		function ensureContext() {
			if (audioContext !== null) return audioContext;
			const Ctor = contextCtor();
			if (Ctor === void 0) return null;
			try {
				audioContext = new Ctor();
			} catch {
				audioContext = null;
			}
			return audioContext;
		}
		/** 探测自定义音效文件；404 / 解码失败则继续用合成音。 */
		async function probeSound() {
			if (probe !== null) return probe;
			const ctx = ensureContext();
			if (ctx === null) return;
			probe = (async () => {
				try {
					const response = await fetch(SOUND_URL, { cache: "no-store" });
					if (!response.ok) return;
					customBuffer = await ctx.decodeAudioData(await response.arrayBuffer());
				} catch {
					customBuffer = null;
				}
			})();
			return probe;
		}
		function unlock() {
			const ctx = ensureContext();
			if (ctx === null) return;
			if (ctx.state === "suspended") ctx.resume().catch(() => {});
			unlocked = true;
			probeSound();
		}
		/**
		* 挂手势监听自动解锁音频（浏览器自动播放策略）。
		* @returns 解除监听的 disposer。
		*/
		function armSoundUnlock() {
			if (gestureBound) return () => {};
			gestureBound = true;
			const events = [
				"pointerdown",
				"keydown",
				"touchstart"
			];
			const onGesture = () => {
				unlock();
			};
			for (const event of events) document.addEventListener(event, onGesture, {
				capture: true,
				passive: true
			});
			return () => {
				for (const event of events) document.removeEventListener(event, onGesture, { capture: true });
				gestureBound = false;
			};
		}
		/** 调度一段合成音；返回这段音的总时长（秒）。 */
		function scheduleSynth(ctx, tone, volume, startAt) {
			let span = 0;
			for (const [frequency, offset, duration] of TONES[tone]) {
				const osc = ctx.createOscillator();
				const gain = ctx.createGain();
				osc.type = "sine";
				osc.frequency.value = frequency;
				const t0 = startAt + offset;
				const t1 = t0 + duration;
				gain.gain.setValueAtTime(1e-4, t0);
				gain.gain.exponentialRampToValueAtTime(Math.max(2e-4, volume), t0 + .012);
				gain.gain.exponentialRampToValueAtTime(1e-4, t1);
				osc.connect(gain).connect(ctx.destination);
				osc.start(t0);
				osc.stop(t1 + .02);
				span = Math.max(span, offset + duration);
			}
			return span;
		}
		/** 调度一次自定义音效播放；返回时长（秒）。 */
		function scheduleBuffer(ctx, buffer, volume, startAt) {
			const source = ctx.createBufferSource();
			const gain = ctx.createGain();
			source.buffer = buffer;
			gain.gain.value = volume;
			source.connect(gain).connect(ctx.destination);
			source.start(startAt);
			return buffer.duration;
		}
		/**
		* 播放一次待办提醒音。
		* @param tone - 音色（合成音时生效）。
		* @param volume - 音量 0..1。
		* @param repeat - 连响次数（1..5）。
		* @returns 是否已成功调度（音频未解锁 / 不支持时返回 false）。
		*/
		function playSound(tone, volume, repeat = 1) {
			const ctx = ensureContext();
			if (ctx === null) return false;
			if (ctx.state === "suspended") ctx.resume().catch(() => {});
			if (!unlocked && ctx.state !== "running") return false;
			const vol = Math.min(1, Math.max(0, volume));
			if (vol === 0) return false;
			const times = Math.min(5, Math.max(1, Math.round(repeat)));
			const buffer = customBuffer;
			let cursor = ctx.currentTime + .02;
			for (let i = 0; i < times; i += 1) {
				const span = buffer !== null ? scheduleBuffer(ctx, buffer, vol, cursor) : scheduleSynth(ctx, tone, vol, cursor);
				cursor += span + REPEAT_GAP;
			}
			return true;
		}
		/** 试听：立即解锁（本次调用来自用户点击，必定允许出声）并播放一次。 */
		function previewSound(tone, volume, repeat = 1) {
			unlock();
			probeSound().then(() => {
				playSound(tone, volume, repeat);
			});
		}
		/** 音频是否已解锁可用；未就绪时调用方应让系统通知自己出声兜底。 */
		function isSoundReady() {
			return unlocked;
		}
		//#endregion
		//#region src/client/ReminderLayer.tsx
		/**
		* 提醒层：挂在外壳 `shell.overlay` 座位上的浮层，渲染**待办**提醒 toast 栈 +
		* 完成确认弹窗 + 待办 Dock，并通过 SSE 实时订阅 host 状态变化；标签页在后台时
		* 把新提醒转成系统原生通知（切出到别的窗口也能收到）。DSH 会话的完成/审批提醒
		* 不在这里 —— 那是 dsh-session-attention 的事。
		* @module dsh-todo-reminder/client/ReminderLayer
		*/
		function formatTime(ms) {
			const d = new Date(ms);
			const pad = (n) => String(n).padStart(2, "0");
			return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
		}
		function ReminderToast({ reminder, snoozeMinutes }) {
			const meta = STYLE_META[reminder.style];
			const canExec = (todoStore.getSnapshot().data?.todos.find((t) => t.id === reminder.todoId))?.exec !== void 0;
			/** 点完「交给 agent」这颗 toast 就地变成「在执行」态：不然按钮一按毫无变化，像没生效。 */
			const [handedOff, setHandedOff] = (0, react.useState)(false);
			const handOff = async () => {
				const id = reminder.todoId;
				const first = await todoStore.startExec(id);
				if (first.ok) {
					setHandedOff(true);
					return;
				}
				if (first.error === "confirm-required") {
					if (!window.confirm(t("这次执行要的权限高于当前会话默认，确认继续？执行会消耗 API 额度。"))) return;
					if ((await todoStore.startExec(id, { confirmToken: first.confirmToken })).ok) setHandedOff(true);
				}
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "todo-toast",
				"data-style": reminder.style,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "todo-toast-head",
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "todo-toast-icon",
							children: meta.icon
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "todo-toast-title",
							children: reminder.title
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "todo-toast-sub",
							children: formatTime(reminder.firedAt)
						})
					]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "todo-toast-actions",
					children: handedOff ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: "todo-toast-note",
						children: ["🤖 ", t("已交给 agent，跑完会自动完成并写摘要")]
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: "todo-btn",
						onClick: () => void todoStore.dismissReminder(reminder.id),
						children: t("关闭")
					})] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
						canExec ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "todo-btn primary",
							title: t("让 agent 现在就把这条做掉；跑完待办自动完成并写一行摘要"),
							onClick: () => {
								handOff();
							},
							children: ["🤖 ", t("交给 agent")]
						}) : null,
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: canExec ? "todo-btn" : "todo-btn primary",
							onClick: () => {
								const target = todoStore.getSnapshot().data?.todos.find((t) => t.id === reminder.todoId);
								if (target !== void 0) todoStore.completeTodo(target, reminder.id);
								else todoStore.dismissReminder(reminder.id);
							},
							children: t("完成")
						}),
						snoozeMinutes.map((minutes) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "todo-btn",
							onClick: () => void todoStore.snooze(reminder, minutes),
							children: tp("稍后 {minutes} 分钟", { minutes })
						}, minutes)),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "todo-btn",
							onClick: () => void todoStore.dismissReminder(reminder.id),
							children: t("忽略")
						})
					] })
				})]
			}, reminder.id);
		}
		function ConfirmDialog() {
			const { confirming } = (0, react.useSyncExternalStore)(todoStore.subscribe, todoStore.getSnapshot);
			if (confirming === null) return null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "todo-modal-backdrop",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "todo-modal",
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
							className: "todo-modal-title",
							children: t("确认完成")
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: "todo-modal-message",
							children: tp("确定完成「{title}」吗？", { title: confirming.todo.title })
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "todo-modal-footer",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "todo-btn",
								onClick: () => todoStore.cancelConfirm(),
								children: t("取消")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "todo-btn primary",
								onClick: () => void todoStore.confirmComplete(),
								children: t("确认完成")
							})]
						})
					]
				})
			});
		}
		function ReminderLayer() {
			useT();
			const { activeReminders, freshReminders, data } = (0, react.useSyncExternalStore)(todoStore.subscribe, todoStore.getSnapshot);
			const soundByStyle = data?.settings.soundByStyle ?? DEFAULT_TODO_SETTINGS.soundByStyle;
			const snoozeMinutes = data?.settings.snoozeMinutes ?? DEFAULT_TODO_SETTINGS.snoozeMinutes;
			const soundSettings = data?.settings.sound ?? DEFAULT_TODO_SETTINGS.sound;
			(0, react.useEffect)(() => armSoundUnlock(), []);
			const handled = (0, react.useRef)(/* @__PURE__ */ new Set());
			(0, react.useEffect)(() => {
				const fresh = freshReminders.filter((reminder) => !handled.current.has(reminder.id));
				if (fresh.length === 0 || !soundSettings.inPage) return;
				for (const reminder of fresh) {
					handled.current.add(reminder.id);
					if (soundByStyle[reminder.style] === false) continue;
					playSound(reminder.style, soundSettings.volume, reminder.style === "danger" ? soundSettings.dangerRepeat : 1);
				}
			}, [
				freshReminders,
				soundByStyle,
				soundSettings
			]);
			(0, react.useEffect)(() => {
				const es = new EventSource("/api/todo/events");
				es.onmessage = (event) => {
					try {
						const message = JSON.parse(event.data);
						if (message.type === "state" && message.state !== void 0) todoStore.applyState(message.state);
					} catch {}
				};
				const onVisibility = () => {
					if (document.visibilityState === "visible") todoStore.refresh();
				};
				document.addEventListener("visibilitychange", onVisibility);
				return () => {
					es.close();
					document.removeEventListener("visibilitychange", onVisibility);
				};
			}, []);
			(0, react.useEffect)(() => {
				if (typeof Notification === "undefined") return;
				if (Notification.permission === "default") Notification.requestPermission().catch(() => {});
			}, []);
			(0, react.useEffect)(() => {
				const fresh = freshReminders.filter((reminder) => !handled.current.has(reminder.id));
				if (fresh.length === 0) return;
				if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
				if (document.visibilityState !== "hidden") return;
				for (const reminder of fresh) {
					handled.current.add(reminder.id);
					const meta = STYLE_META[reminder.style];
					try {
						new Notification(tp("{style}：{title}", {
							style: `${meta.icon} ${t(meta.label)}`,
							title: reminder.title
						}), {
							body: t("点击回到 DSH 处理（完成 / 稍后提醒 / 忽略）"),
							tag: `dsh-todo-${reminder.id}`,
							silent: soundSettings.inPage && isSoundReady() ? true : soundByStyle[reminder.style] === false
						});
					} catch {}
				}
			}, [
				freshReminders,
				soundByStyle,
				soundSettings
			]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				activeReminders.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "todo-toast-stack",
					children: activeReminders.map((reminder) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ReminderToast, {
						reminder,
						snoozeMinutes
					}, reminder.id))
				}) : null,
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ConfirmDialog, {}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TodoDock, {})
			] });
		}
		//#endregion
		//#region src/client/TodoPanel.tsx
		/**
		* Todo 面板：新建表单 + 待办/已完成列表 + 完成（含确认）/ 删除。
		* @module dsh-todo-reminder/client/TodoPanel
		*/
		/** 执行状态 → 文案 key（渲染时再过一遍 t()，切语言能跟着变）。 */
		const RUN_STATUS_TEXT = {
			running: "执行中",
			done: "已完成",
			failed: "执行失败",
			cancelled: "已取消"
		};
		/** 把 datetime-local 字符串转 epoch ms（无效返回 undefined）。 */
		function toEpoch(value) {
			if (value === "") return void 0;
			const ms = new Date(value).getTime();
			return Number.isFinite(ms) ? ms : void 0;
		}
		function formatDue(ms) {
			const d = new Date(ms);
			const pad = (n) => String(n).padStart(2, "0");
			return tp("{month}月{day}日 {clock}", {
				month: d.getMonth() + 1,
				day: d.getDate(),
				clock: `${pad(d.getHours())}:${pad(d.getMinutes())}`
			});
		}
		function TodoPanel(props) {
			useT();
			const onClose = props.onClose;
			const { data, expiredReminders } = (0, react.useSyncExternalStore)(todoStore.subscribe, todoStore.getSnapshot);
			const soundByStyle = data?.settings.soundByStyle ?? DEFAULT_TODO_SETTINGS.soundByStyle;
			const snoozeMinutes = data?.settings.snoozeMinutes ?? DEFAULT_TODO_SETTINGS.snoozeMinutes;
			const sound = data?.settings.sound ?? DEFAULT_TODO_SETTINGS.sound;
			const dock = data?.settings.dock ?? DEFAULT_TODO_SETTINGS.dock;
			const [volume, setVolume] = (0, react.useState)(sound.volume);
			const [previewStyle, setPreviewStyle] = (0, react.useState)("info");
			/** 导入/复制的一行反馈（空 = 不显示）。 */
			const [dataNote, setDataNote] = (0, react.useState)("");
			/** 执行相关的表单态：勾上「交给 agent 执行」才把 exec 配置一起提交。 */
			const [execOn, setExecOn] = (0, react.useState)(false);
			const [execWs, setExecWs] = (0, react.useState)("");
			const [execPreset, setExecPreset] = (0, react.useState)("");
			const [execPerm, setExecPerm] = (0, react.useState)("workspace-write");
			const [execPrompt, setExecPrompt] = (0, react.useState)("");
			const runs = data?.runs ?? [];
			/** 读取用户选的 JSON 文件并导入；结果与失败原因都写回 dataNote。 */
			const importFile = async (event) => {
				const file = event.target.files?.[0];
				event.target.value = "";
				if (file === void 0 || file === null) return;
				try {
					const parsed = JSON.parse(await file.text());
					const result = await todoApi.importTodos(parsed);
					setDataNote(tp("已导入 {added} 条，跳过 {skipped} 条", {
						added: result.added,
						skipped: result.skipped
					}));
				} catch (error) {
					setDataNote(tp("导入失败：{error}", { error: error instanceof Error ? error.message : String(error) }));
				}
			};
			/** 复制日历订阅地址；剪贴板不可用（非 HTTPS / 无权限）时直接把地址显示出来。 */
			const copyIcs = async () => {
				const url = todoApi.calendarUrl();
				try {
					await navigator.clipboard.writeText(url);
					setDataNote(t("ICS 地址已复制"));
				} catch {
					setDataNote(url);
				}
			};
			const [title, setTitle] = (0, react.useState)("");
			const [note, setNote] = (0, react.useState)("");
			const [dueAt, setDueAt] = (0, react.useState)("");
			const [style, setStyle] = (0, react.useState)("info");
			const [confirm, setConfirm] = (0, react.useState)(false);
			const [busy, setBusy] = (0, react.useState)(false);
			const [snoozeText, setSnoozeText] = (0, react.useState)("");
			const [notifPermission, setNotifPermission] = (0, react.useState)(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
			(0, react.useEffect)(() => {
				if (typeof Notification === "undefined") return;
				setNotifPermission(Notification.permission);
			}, []);
			const requestNotification = async () => {
				if (typeof Notification === "undefined") return;
				try {
					const permission = await Notification.requestPermission();
					setNotifPermission(permission);
				} catch {
					setNotifPermission(Notification.permission);
				}
			};
			(0, react.useEffect)(() => {
				setVolume(sound.volume);
			}, [sound.volume]);
			const commitVolume = () => {
				if (volume !== sound.volume) todoStore.setSound({ volume });
			};
			(0, react.useEffect)(() => {
				setSnoozeText(snoozeMinutes.join(","));
			}, [snoozeMinutes]);
			const commitSnooze = () => {
				const numbers = snoozeText.split(/[^0-9]+/).map((s) => Number(s)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 1440);
				const unique = [...new Set(numbers)].sort((a, b) => a - b);
				const next = unique.length > 0 ? unique : DEFAULT_TODO_SETTINGS.snoozeMinutes;
				setSnoozeText(next.join(","));
				todoStore.setSnoozeMinutes(next);
			};
			const todos = data?.todos ?? [];
			const pending = todos.filter((t) => !t.done);
			const done = todos.filter((t) => t.done);
			const submit = async () => {
				const trimmed = title.trim();
				if (trimmed === "" || busy) return;
				setBusy(true);
				try {
					await todoStore.addTodo({
						title: trimmed,
						note: note.trim(),
						dueAt: toEpoch(dueAt),
						reminderStyle: style,
						confirmOnComplete: confirm,
						exec: execOn ? {
							target: "session",
							workspaceId: execWs.trim() === "" ? void 0 : execWs.trim(),
							presetId: execPreset.trim() === "" ? void 0 : execPreset.trim(),
							permission: execPerm,
							prompt: execPrompt.trim() === "" ? void 0 : execPrompt.trim()
						} : void 0
					});
					setTitle("");
					setNote("");
					setDueAt("");
					setStyle("info");
					setConfirm(false);
					setExecOn(false);
					setExecWs("");
					setExecPreset("");
					setExecPrompt("");
				} finally {
					setBusy(false);
				}
			};
			/** 交给 agent：权限高于会话默认时先确认一次，再带一次性令牌重试。 */
			const runExec = async (id) => {
				const first = await todoStore.startExec(id);
				if (first.ok) {
					setDataNote(t("已交给 agent，跑完会自动完成并写摘要"));
					return;
				}
				if (first.error === "confirm-required") {
					if (!window.confirm(t("这次执行要的权限高于当前会话默认，确认继续？执行会消耗 API 额度。"))) return;
					const second = await todoStore.startExec(id, { confirmToken: first.confirmToken });
					setDataNote(second.ok ? t("已交给 agent，跑完会自动完成并写摘要") : tp("执行未能启动：{error}", { error: second.error ?? "" }));
					return;
				}
				setDataNote(tp("执行未能启动：{error}", { error: first.error ?? "" }));
			};
			/** 跳到这次执行的会话；外壳没给 uiWorkspace 时退化成把 id 显示出来。 */
			const openRunSession = (sessionId) => {
				if (!todoStore.openRunSession(sessionId)) setDataNote(tp("会话 {id}（当前外壳不支持直接跳转）", { id: sessionId }));
			};
			const renderItem = (todo) => {
				const meta = STYLE_META[todo.reminderStyle];
				const lastRun = [...runs].reverse().find((r) => r.todoId === todo.id);
				const runSessionId = lastRun?.sessionId;
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "todo-item",
					"data-done": todo.done ? "true" : void 0,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "todo-item-main",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "todo-item-title",
								children: todo.title
							}),
							todo.note !== "" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "todo-item-note",
								children: todo.note
							}) : null,
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "todo-item-meta",
								children: [
									todo.dueAt !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: "todo-badge",
										"data-style": todo.reminderStyle,
										children: [
											meta.icon,
											" ",
											t(meta.label),
											" · ",
											formatDue(todo.dueAt)
										]
									}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: "todo-badge",
										"data-style": todo.reminderStyle,
										children: [
											meta.icon,
											" ",
											t(meta.label)
										]
									}),
									todo.confirmOnComplete ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("完成需确认") }) : null,
									todo.exec !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										title: tp("执行目标：{target}", { target: todo.exec.target }),
										children: ["🤖 ", t("可执行")]
									}) : null,
									lastRun !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: "todo-run",
										"data-status": lastRun.status,
										title: lastRun.error ?? lastRun.summary ?? "",
										children: [
											RUN_STATUS_TEXT[lastRun.status] !== void 0 ? t(RUN_STATUS_TEXT[lastRun.status]) : lastRun.status,
											lastRun.status === "done" && lastRun.summary !== void 0 ? " · " + lastRun.summary : "",
											lastRun.status === "failed" && lastRun.error !== void 0 ? " · " + lastRun.error : "",
											lastRun.status === "running" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: "todo-btn",
												onClick: () => void todoStore.cancelExec(lastRun.id),
												children: t("取消执行")
											}) : runSessionId !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: "todo-btn",
												onClick: () => openRunSession(runSessionId),
												children: t("打开会话")
											}) : null
										]
									}) : null
								]
							})
						]
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "todo-actions",
						children: [
							!todo.done && todo.exec !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "todo-btn",
								title: t("现在就让 agent 去做；执行会消耗 API 额度"),
								onClick: () => void runExec(todo.id),
								children: ["▶ ", t("交给 agent")]
							}) : null,
							!todo.done ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "todo-btn primary",
								onClick: () => void todoStore.completeTodo(todo),
								children: t("完成")
							}) : null,
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "todo-btn danger",
								title: t("删除"),
								onClick: () => void todoStore.removeTodo(todo.id),
								children: t("删除")
							})
						]
					})]
				}, todo.id);
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "todo-panel",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "todo-header",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
								className: "todo-title",
								children: t("待办提醒")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: "todo-count",
								children: [
									pending.length,
									" ",
									t("待办"),
									" · ",
									done.length,
									" ",
									t("已完成")
								]
							}),
							notifPermission !== "granted" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "todo-btn",
								onClick: () => void requestNotification(),
								title: t("开启后，切出到别的窗口也能收到系统通知"),
								children: notifPermission === "denied" ? t("系统通知已阻止") : t("开启系统通知")
							}) : null,
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "todo-btn",
								title: t("关闭面板（Esc 也可以）"),
								"aria-label": t("关闭"),
								onClick: () => {
									todoStore.setPanel(false);
									onClose?.();
								},
								children: "✕"
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "todo-settings-group",
						children: t("📋 个人待办 —— 你自己的事情")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "todo-settings",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "todo-settings-label",
								children: t("响铃样式")
							}),
							REMINDER_STYLES.map((s) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "todo-check",
								title: tp("{style}：这类待办提醒是否出声", { style: t(STYLE_META[s].label) }),
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: soundByStyle[s],
										onChange: (e) => void todoStore.setSoundByStyle(s, e.target.checked)
									}),
									STYLE_META[s].icon,
									" ",
									t(STYLE_META[s].label)
								]
							}, s)),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "todo-settings-label",
								children: t("稍后提醒")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: "todo-input",
								style: {
									width: 100,
									flex: "none"
								},
								value: snoozeText,
								onChange: (e) => setSnoozeText(e.target.value),
								onBlur: commitSnooze,
								onKeyDown: (e) => {
									if (e.key === "Enter") commitSnooze();
								},
								title: t("稍后提醒的分钟数（逗号分隔，如 5,15,60）")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "todo-settings-hint",
								children: t("分钟")
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "todo-settings",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "todo-settings-label",
								children: t("待办提醒音")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "todo-check",
								title: t("开启后，标签页开着也会出声；关闭则只剩系统通知的默认提示音（且仅在切出时）"),
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: sound.inPage,
									onChange: (e) => void todoStore.setSound({ inPage: e.target.checked })
								}), t("页面内响铃")]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "todo-settings-hint",
								children: t("音量")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: "todo-range",
								type: "range",
								min: 0,
								max: 100,
								step: 5,
								value: Math.round(volume * 100),
								onChange: (e) => setVolume(Number(e.target.value) / 100),
								onPointerUp: commitVolume,
								onKeyUp: commitVolume,
								onBlur: commitVolume,
								title: t("待办提醒音量（与会话提醒音量互相独立）")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: "todo-settings-hint",
								children: [Math.round(volume * 100), "%"]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "todo-settings-hint",
								children: t("紧急连响")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: "todo-input",
								style: {
									width: 56,
									flex: "none"
								},
								type: "number",
								min: 1,
								max: 5,
								value: sound.dangerRepeat,
								onChange: (e) => void todoStore.setSound({ dangerRepeat: Number(e.target.value) }),
								title: t("danger 样式提醒连响几次")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
								className: "todo-select",
								value: previewStyle,
								onChange: (e) => setPreviewStyle(e.target.value),
								children: REMINDER_STYLES.map((s) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
									value: s,
									children: [
										STYLE_META[s].icon,
										" ",
										t(STYLE_META[s].label)
									]
								}, s))
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "todo-btn",
								onClick: () => previewSound(previewStyle, volume, previewStyle === "danger" ? sound.dangerRepeat : 1),
								title: t("试听待办提醒音"),
								children: ["🔈 ", t("试听")]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "todo-btn",
								title: t("在文件管理器里打开音效文件所在目录"),
								onClick: () => void todoStore.openSoundDir(),
								children: ["📂 ", t("打开文件夹")]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "todo-settings-hint",
								children: t("音源 ~/.dsh/todo-reminder/sound.mp3（缺省用内置合成音）")
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "todo-settings",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "todo-settings-label",
								children: t("右侧待办条")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "todo-check",
								title: t("窗口右侧边缘常驻的待办小窗，可收起"),
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: dock.enabled,
									onChange: (e) => void todoStore.setDock({ enabled: e.target.checked })
								}), t("显示")]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "todo-check",
								title: t("收起时直接显示下一件要做的事（到期时间 + 标题）"),
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: dock.showNext,
									onChange: (e) => void todoStore.setDock({ showNext: e.target.checked })
								}), t("收起时显示下一条")]
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "todo-settings-group",
						children: t("💾 数据")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "todo-settings",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("a", {
								className: "todo-btn",
								href: "/api/todo/export?format=json",
								download: true,
								title: t("导出为 JSON：含结构版本与设置，可以原样导回"),
								children: ["⤓ ", t("导出 JSON")]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("a", {
								className: "todo-btn",
								href: "/api/todo/export?format=md",
								download: true,
								title: t("导出为 Markdown：给人看或贴进笔记"),
								children: ["⤓ ", t("导出 Markdown")]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "todo-btn",
								title: t("导入之前导出的 JSON；按 id + 创建时间去重，导两次也不会翻倍"),
								children: [
									"⤒ ",
									t("导入"),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "file",
										accept: "application/json,.json",
										style: { display: "none" },
										onChange: (e) => {
											importFile(e);
										}
									})
								]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "todo-btn",
								onClick: () => {
									copyIcs();
								},
								title: t("系统日历里「添加日历 → 订阅 URL」填这个地址；提醒由系统日历执行，浏览器关着也有效"),
								children: ["🔗 ", t("复制 ICS 地址")]
							}),
							dataNote !== "" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "todo-settings-hint",
								children: dataNote
							}) : null
						]
					}),
					data?.warning !== void 0 || expiredReminders.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "todo-alert",
						role: "status",
						children: [data?.warning !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "todo-alert-line",
							children: ["⚠ ", data.warning]
						}) : null, expiredReminders.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "todo-alert-line",
							children: [
								"🕘 ",
								tp("有 {count} 条提醒超过 30 分钟才被检查到，没有弹窗打扰你。", { count: expiredReminders.length }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "todo-btn",
									onClick: () => void todoStore.dismissExpired(),
									children: t("全部忽略")
								})
							]
						}) : null]
					}) : null,
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "todo-form",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "todo-form-row",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									className: "todo-input",
									placeholder: t("要提醒自己什么？"),
									value: title,
									onChange: (e) => setTitle(e.target.value),
									onKeyDown: (e) => {
										if (e.key === "Enter") submit();
									}
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "todo-btn primary",
									disabled: busy || title.trim() === "",
									onClick: () => void submit(),
									children: t("添加")
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "todo-form-row",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										className: "todo-input",
										placeholder: t("备注（可选）"),
										value: note,
										onChange: (e) => setNote(e.target.value)
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										className: "todo-input",
										type: "datetime-local",
										title: t("提醒时间"),
										value: dueAt,
										style: {
											flex: "0 1 auto",
											minWidth: 190
										},
										onChange: (e) => setDueAt(e.target.value)
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
										className: "todo-select",
										value: style,
										onChange: (e) => setStyle(e.target.value),
										children: REMINDER_STYLES.map((s) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
											value: s,
											children: [
												STYLE_META[s].icon,
												" ",
												t(STYLE_META[s].label)
											]
										}, s))
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
										className: "todo-check",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
											type: "checkbox",
											checked: confirm,
											onChange: (e) => setConfirm(e.target.checked)
										}), t("完成需确认")]
									})
								]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "todo-form-row",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "todo-check",
									title: t("勾上后，这条待办可以一键交给 agent 真去做：host 上起会话，浏览器关着也跑完并回写"),
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
											type: "checkbox",
											checked: execOn,
											onChange: (e) => setExecOn(e.target.checked)
										}),
										"🤖 ",
										t("交给 agent 执行")
									]
								}), execOn ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										className: "todo-input",
										placeholder: t("工作区 id（可选）"),
										value: execWs,
										style: { flex: "0 1 180px" },
										onChange: (e) => setExecWs(e.target.value),
										title: t("留空用当前会话的工作区")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										className: "todo-input",
										placeholder: t("预设 id（可选）"),
										value: execPreset,
										style: { flex: "0 1 140px" },
										onChange: (e) => setExecPreset(e.target.value),
										title: t("agent 预设 id，留空用外壳默认")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
										className: "todo-select",
										value: execPerm,
										onChange: (e) => setExecPerm(e.target.value),
										title: t("权限高于当前会话默认时，起跑前会再问你一次"),
										children: EXEC_PERMISSIONS.map((p) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: p,
											children: p
										}, p))
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										className: "todo-input",
										placeholder: t("附加指令（可选）"),
										value: execPrompt,
										onChange: (e) => setExecPrompt(e.target.value),
										title: t("会拼在待办标题后面一起发给 agent")
									})
								] }) : null]
							}),
							execOn ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "todo-settings-hint",
								children: t("执行会消耗 API 额度，单日上限 20 次；需要 DSH 0.2.2 以上。到期不会自动跑，点「交给 agent」才跑。")
							}) : null
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "todo-list",
						children: [
							pending.length === 0 && done.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "todo-empty",
								children: t("还没有待办。添加一条，或设置提醒时间，到期后这里会弹出提醒。")
							}) : null,
							pending.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "todo-section-title",
								children: t("待办")
							}) : null,
							pending.map(renderItem),
							done.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "todo-section-title",
								children: t("已完成")
							}) : null,
							done.map(renderItem)
						]
					})
				]
			});
		}
		//#endregion
		//#region src/client/panel-seat.tsx
		/**
		* 官方面板座位注册（DSH 0.2 起）。
		*
		* 以前是 DOM 注入：自己造一个 <button> 塞进侧边栏、再造一个绝对定位的浮层盖住对话列。
		* 那样行框、图标、高亮、折叠态、面板切换全得自己模仿，别插件一动布局就会错位甚至盖满界面。
		*
		* 现在改成往外壳自己的座位注册：
		*   sidebar.panellist —— 只画一个图标，行框/标签/高亮/折叠/点击切换都归外壳；
		*   main             —— 页面只在「本面板被选中」时才由外壳挂载，没选中时对话列完全不受影响。
		* 两者都走 slots.inject：外壳没声明该座位就什么都不做（不报错、不拖垮启动）。
		* @module dsh-todo-reminder/client
		*/
		/** 面板 id：侧边栏行与主视图页面共用它，也是 layout.selectPanel 的取值。 */
		const PANEL_ID = "todo-reminder";
		/**
		* 行序：待办 30 / 提醒 31。
		* 两个插件是一套组合，外壳按 order 排序；以前两边都写 30，谁在上谁在下
		* 取决于注册先后（换个加载顺序就翻转），所以这里显式错开。
		* 外壳自带入口：插件页 0、定时页 10、任务看板 20。
		*/
		const PANEL_ORDER = 30;
		/** 行图标：外壳给尺寸与选中态，本组件只画 glyph。 */
		function PanelIcon({ size }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				"data-dsh-panel-entry": PANEL_ID,
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1.3",
				strokeLinecap: "round",
				strokeLinejoin: "round",
				"aria-hidden": "true",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
					x: "2.5",
					y: "3",
					width: "11",
					height: "10.5",
					rx: "2"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M5.4 8.2l1.7 1.7 3.5-3.6" })]
			});
		}
		/** 注册侧边栏行 + 主视图页面。 */
		function registerPanel(ctx) {
			const slots = ctx.slots;
			const disposers = [];
			disposers.push(slots.inject("sidebar.panellist", () => slots.register({
				name: "sidebar.panellist",
				id: PANEL_ID,
				order: PANEL_ORDER,
				label: () => t("待办")
			}, PanelIcon)));
			const Page = () => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "todo-panel-page",
				"data-dsh-plugin": "todo-reminder-layer",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TodoPanel, { onClose: () => closePanel(ctx) })
			});
			disposers.push(slots.inject("main", () => slots.register({
				name: "main",
				key: PANEL_ID
			}, Page)));
			return () => {
				for (const dispose of disposers.splice(0)) try {
					dispose();
				} catch {}
			};
		}
		/**
		* 显式关闭：只在用户点面板里的 ✕ 时调用 —— 让外壳把主视图切回对话。
		* 刻意不做任何自动/订阅式的切换：之前那版订阅在挂载时就触发了一次，
		* 表现就是「插件一加载，界面自己跳回会话」，把你正在看的页面顶掉。
		* 选中态完全由外壳拥有，本插件只写不读。
		*/
		function closePanel(ctx) {
			try {
				ctx.layout?.selectPanel?.(null);
			} catch (error) {
				console.warn("[dsh-todo-reminder] 切回对话失败:", error);
			}
		}
		/**
		* 悬浮层（到期 toast + 右侧待办条）注册进外壳的 shell.overlay 座位：
		* 这是「整帧浮动层，位于所有列之上」。以前是自己 append 到 document.body ——
		* 于是外壳停用插件时只回收了它的座位内容，我们的节点留在页面上（悬浮窗不消失）。
		* 顺序 60：先于会话提醒的浮层（61）注册。
		*/
		function registerOverlay(ctx) {
			const slots = ctx.slots;
			return slots.inject("shell.overlay", () => slots.register({
				name: "shell.overlay",
				id: "todo-reminder-layer",
				order: 60
			}, ReminderLayer));
		}
		//#endregion
		//#region src/client/index.tsx
		/**
		* dsh-todo-reminder 浏览器半：注入样式，注册外壳的三个官方座位 ——
		* 侧边栏「待办」行、主面板页、全局浮层（到期 toast + 右侧待办条）。
		*
		* 面板是外壳 `main` 座位的独立页面：只有被选中时才挂载，未选中时对话列完全不受影响。
		* 失败策略：座位注册异常只记录、不抛出（外部插件不得拖垮 GUI 启动）。
		* @module dsh-todo-reminder/client
		*/
		/** 依赖的外壳服务：官方座位（slots）+ 布局（✕ 时切回对话）。 */
		const inject = ["slots", "layout"];
		function apply(ctx) {
			injectStyles();
			const disposers = [];
			try {
				disposers.push(attachLocale(ctx.get?.("locale")));
			} catch (error) {
				console.error("[dsh-todo-reminder] locale 接线失败:", error);
			}
			try {
				todoStore.attachShell({ uiWorkspace: ctx.get?.("uiWorkspace") });
			} catch {}
			try {
				disposers.push(registerPanel(ctx));
			} catch (error) {
				console.error("[dsh-todo-reminder] 面板座位注册失败:", error);
			}
			try {
				disposers.push(registerOverlay(ctx));
			} catch (error) {
				console.error("[dsh-todo-reminder] 悬浮层注册失败:", error);
			}
			/** 统一清理：幂等（splice 后为空即无事），dispose 事件与返回值共用。 */
			const cleanup = () => {
				for (const dispose of disposers.splice(0)) try {
					dispose();
				} catch {}
			};
			try {
				const onDispose = ctx.on;
				if (typeof onDispose === "function") onDispose.call(ctx, "dispose", cleanup);
			} catch {}
			return cleanup;
		}
		//#endregion
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map