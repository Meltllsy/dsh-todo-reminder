# dsh-todo-reminder

**A global personal to-do list for DSH.** One sidebar entry, one always-on todo strip at the right edge of the window, alarms that pop and actually make a sound — one list, shared by every session and every project.

![npm](https://img.shields.io/npm/v/dsh-todo-reminder)
![license](https://img.shields.io/npm/l/dsh-todo-reminder)
![dsh](https://img.shields.io/badge/dsh-%3E%3D0.2.0--rc.2-blue)
![compat](https://github.com/Meltllsy/dsh-todo-reminder/actions/workflows/compat.yml/badge.svg)

![Panel](docs/panel.png)

![Demo](docs/demo.gif)

## Install

```bash
dsh plugin --profile desktop add dsh-todo-reminder
```

Use `web` instead of `desktop` for the browser profile — both profiles share the same plugin and the same data directory.

From source (the repo ships ready-to-run `lib/`, so a clone is enough):

```bash
git clone https://github.com/Meltllsy/dsh-todo-reminder.git
dsh plugin --profile desktop add link:<clone-dir>
```

## What it does

- **Global panel**: sidebar → "待办". Same content and same place in every session. Title / note / due time / reminder style / confirm-on-complete; open and completed sections; close with `Esc`.
- **Right-edge strip**: always on screen; collapsed it shows the *next* thing (due time + title) and turns red when overdue. Expand to add, tick off, or snooze. Draggable, closable.
- **Due reminders**: the host scans every 5 seconds and pushes a rich toast with *Done / Snooze / Ignore*. When the window is in the background it becomes a native system notification.
- **Four styles**: info / success / warning / danger, each with its own sound on/off.
- **Reminder sound**: volume and timbre adjustable with preview; drop in a custom file or fall back to the built-in synth.
- **Eight agent tools**: `todo_add`, `todo_list`, `todo_complete`, `todo_snooze`, `todo_delete`, `todo_run`, `todo_exec_status`, `todo_cancel_exec` — say "remind me to send the weekly report in 20 minutes" and it is recorded.

## Hand it to an agent (0.5.0)

A todo can carry an execution binding: target session, permission, optional workspace / preset / model, and free-form extra instructions. Then one click turns it into real work.

- **One click runs it**: the `▶ Hand to agent` button on a todo row, or the fourth button on the due toast. The session is created in the **host process**, so it keeps running and writing back **with the browser closed**.
- **Writes back by itself**: when the run finishes, the todo is completed and a one-line summary is stored. On failure it stays open with the reason recorded, and you can run it again.
- **Visible**: rows show *running / done / failed / cancelled*; you can cancel a run in place, and "open session" jumps to the conversation afterwards.
- **No accidental spend**: due times never auto-run — you click. 20 runs per day max. If the run needs more permission than the current session default you get a confirmation first; declining records `cancelled` and leaves the todo untouched.
- **Idempotent**: the same todo at the same due time only runs once (changing the due time counts as a new one). Needs DSH 0.2.2+ (`sessionController`); older hosts say so explicitly instead of pretending.

## Limitations (up front)

These are by design, not bugs waiting to be fixed:

1. **A UI must be running.** Due times are evaluated in the host process (every 5 s), but *delivery* needs a DSH UI (desktop window or browser tab) attached. Reminders that come due while the UI is fully closed are **kept in the data file and delivered on next open** — nothing is lost, but they are not punctual.
2. **No in-page sound when the UI is fully closed.** Only the system notification fires, and OS notifications can only use the default alert sound — your custom mp3 will not play.
3. **~5 second accuracy.** The tick period is 5 seconds, so a 09:00 reminder may land between 09:00:00 and 09:00:05.
4. **System notifications need permission.** Allow DSH to notify in the OS/browser, otherwise only the in-page toast appears.
5. **Data stays on this machine.** No upload, no network, no sync; copy `todos.json` yourself (or export it from the panel, `schemaVersion` included).
6. **"Browser closed" is not "app quit".** Agent runs live in the **host process**, so closing the window or the tab, or losing the network, does not stop a run from finishing and writing back. Fully quitting DSH ends the host too: the running run is recorded as `failed` (`Session observation ended before a stopping state`) and the todo stays open — click it again after reopening. Verified on a real machine.

## Data and endpoints

| Item | Location |
|---|---|
| Data file | `$DSH_HOME/todo-reminder/todos.json` (todos + reminder events + settings, atomic writes) |
| Previous version | `todos.json.bak` (written before every save, so you can roll back one step) |
| Daily snapshot | `todo-reminder/backups/todos-YYYY-MM-DD.json` (last 7 kept, oldest pruned) |
| Custom sound | `$DSH_HOME/todo-reminder/sound.{mp3,wav,ogg,m4a}` |
| Read state | `GET /api/todo/state` |
| Live push | `GET /api/todo/events` (SSE) |
| Writes | `POST /api/todo/{add,update,delete,complete,snooze,dismiss-reminder,set-settings}` |
| Export | `GET /api/todo/export?format=json` (importable as-is) / `?format=md` (for humans) |
| Import | `POST /api/todo/import`, deduplicated by `id + createdAt` |
| Calendar feed | `GET /api/todo/calendar.ics` (open + dated todos → VEVENT + VALARM) |
| Other | `GET /api/todo/sound`, `POST /api/todo/open-dir` |

The `/api/todo-reminder/*` prefix documented in the task spec is equivalent to `/api/todo/*`; both are registered.

### Schema version and migrations

`todos.json` carries a `schemaVersion`. An older file (no field = v1) is migrated step by step and **written back atomically**; the original is kept as `todos.json.pre-v1.bak`. A file from a newer plugin version is read compatibly and never overwritten.

### Calendar subscription

Add the URL `http://127.0.0.1:<port>/api/todo/calendar.ics` as a subscribed calendar (the panel's Data section has a copy button). Your system calendar refreshes and fires the alarms itself, so **reminders still land with the browser closed** — the only delivery path here that does not depend on an open page. Only open todos with a due time become events.

If `todos.json` still carries `settings.attention` / `settings.ball` from the old combined plugin, this plugin ignores (and never deletes) them; [dsh-session-attention](https://github.com/Meltllsy/dsh-session-attention) reads them once as a migration seed.

## Companion plugin

| Plugin | Owns |
|---|---|
| **dsh-todo-reminder** (this repo) | Your own items: list, due times, reminders |
| [dsh-session-attention](https://github.com/Meltllsy/dsh-session-attention) | The agent's side: turn finished / asking you / approval needed, plus an active-session orb |

Data, settings, sound files and HTTP endpoints are fully separate; either installs and uninstalls alone. Together they cover both "your stuff" and "the agent's stuff".

## Compatibility

The plugin depends on a handful of DSH **internals** (service names, event names, DOM class names, client package format). DSH moves fast and those points do change. The repo ships a self-check:

```bash
npm run check:compat                         # inspect the locally installed DSH
node scripts/check-compat.mjs --from <dir>   # inspect a given directory (used by CI)
```

| DSH version | Result |
|---|---|
| `0.2.0-rc.2` | ✅ 15/15 |
| `0.2.1-alpha.2` | ✅ 15/15 |

The 15 points cover: client loader `__ModuleLoader__` and the `/plugins` asset route, `uiWorkspace.openSession`, host `webServer` / `systemPrompt`, DOM classes `sessionRow` / `newSession` / `centerCol`, events `session/event` / `turn/end` / `approval/asked` / `tool/call`, and the `ask_user_question` tool. The script says which point and which feature each one breaks.

GitHub Actions runs it weekly (alpha included) and opens an issue on failure.

## Development

```bash
npm install
npm run build        # host half: tsc -> lib/
npm run build:client # client half: tsdown -> lib/client.js
npm run typecheck
npm run check:compat
```

The host half uses only `node:` built-ins (zero runtime dependencies); the client half is bundled by tsdown into a ModuleLoader client package and borrows React from the host runtime.

## License

Apache-2.0
