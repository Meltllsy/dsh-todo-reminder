# dsh-todo-reminder

**A global personal to-do list for DSH.** One sidebar entry, one always-on strip at the right edge, alarms that pop and actually make a sound — one list, shared by every session and every project. **A due todo can be handed to an agent with one click, and it finishes even with the browser closed.**

![npm](https://img.shields.io/npm/v/dsh-todo-reminder)
![license](https://img.shields.io/npm/l/dsh-todo-reminder)
![dsh](https://img.shields.io/badge/dsh-%3E%3D0.2.2-blue)
![compat](https://github.com/Meltllsy/dsh-todo-reminder/actions/workflows/compat.yml/badge.svg)

![Panel](docs/panel.png)

## Install

```bash
dsh plugin --profile desktop add dsh-todo-reminder
```

Use `web` instead of `desktop` for the browser profile — both profiles share the same plugin and the same data directory.

## What it does

- **Global panel**: sidebar → the todo entry. Same content and same place in every session. Title / note / due time / reminder style / confirm-on-complete; open and completed sections.
- **Right-edge strip**: always on screen; collapsed it shows the *next* thing (due time + title) and turns red when overdue. Expand to add, tick off, or snooze. Draggable, closable.
- **Due reminders**: the host scans every 5 seconds and shows an in-window toast with *Done / Snooze / Ignore*. Todos bound to an execution also get a *Hand to agent* button.
- **Four styles**: info / success / warning / danger, each with its own sound on/off.
- **Reminder sound**: volume and tone adjustable with preview; drop in a custom file or fall back to the built-in synth.
- **Eight agent tools**: `todo_add`, `todo_list`, `todo_complete`, `todo_snooze`, `todo_delete`, `todo_run`, `todo_exec_status`, `todo_cancel_exec` — say "remind me to send the weekly report in 20 minutes" and it is recorded.
- **The data is yours**: export JSON / export Markdown / de-duplicated import / 7 daily snapshots / `calendar.ics` subscription.

## Hand it to an agent

Bind an execution config (workspace / preset / permission / extra instructions) to a todo, then hand it over when it fires:

- **One click runs it**: the `▶ Hand to agent` button on the row, or the button on the due toast. The session is created in the **host process**, so it keeps running with the page closed.
- **It writes back**: on finish the todo is completed and a one-line summary is stored; on failure the todo stays open with the reason recorded — **click again to rerun**, no extra switch needed.
- **Visible state**: the row shows running / done / failed / cancelled, offers cancel while running and open-session after it finishes.
- **No surprise spend**: firing never auto-runs — you click. Daily cap 20. Todos pinned to **danger-full-access must be confirmed first**; the token is issued by the host, single-use and expires in 2 minutes, and a boolean in the request body is ignored.
- **Idempotent**: the same todo at the same due time never starts twice; success completes it; failure can be retried.
- Needs DSH **0.2.2+** (`sessionController`). On older hosts todos and reminders still work; execution reports "not supported" explicitly.

## Limits (up front)

1. **A reminder needs a UI attached.** Due-ness is decided in the host (every 5 s), but *popping* needs a DSH window/tab. Reminders that fall due while everything is closed are queued and **replayed on next open — within 30 minutes only**; older ones collapse into a "N reminders arrived late" notice.
2. **One popup across windows, leased.** With two windows open a reminder pops once; if that window is closed without acting, the lease expires after **10 minutes** and the other window gets it.
3. **No in-window sound when everything is closed.** Only a system notification fires then, and it can only use the system sound — your custom mp3 will not play.
4. **~5 second precision.** A 09:00 reminder may arrive between 09:00:00 and 09:00:05.
5. **System notifications need permission.** If denied, the in-window toast still works; there is just no OS-level notification.
6. **All times use the host's local timezone.** Due times come from a `datetime-local` input parsed in the browser's local zone and are evaluated on the host; reminders inside a DST jump can shift or be skipped (avoid 02:00–03:00). The daily cap resets at host-local midnight.
7. **Local only.** No network, no sync. Move machines by copying `todos.json` or using export.
8. **"Closed page" is not "quit the app".** Execution runs in the host, so closing windows/tabs is fine; **quitting DSH** ends the host and marks a running job failed (todo stays open). A **network outage on the host machine** fails it too — the model call needs the network.
9. **`permission` is a record, not a lever.** The session is created with the host's own default permission; only `danger-full-access` forces an explicit confirmation.

## Data and endpoints

| Item | Where |
|---|---|
| Data file | `$DSH_HOME/todo-reminder/todos.json` (todos + reminder events + runs + settings, atomic writes) |
| Previous version | `todos.json.bak` (written before each save) |
| Daily snapshot | `todo-reminder/backups/todos-YYYY-MM-DD.json` (keeps the last 7) |
| Corrupt / dropped | unparsable file → `todos.json.corrupt-<stamp>`; entries that fail validation → the whole original is kept as `todos.json.dropped-<stamp>.json` |
| Custom sound | `$DSH_HOME/todo-reminder/sound.{mp3,wav,ogg,m4a}` |
| Read state | `GET /api/todo/state` |
| Live stream | `GET /api/todo/events` (SSE) |
| Mutations | `POST /api/todo/{add,update,delete,complete,snooze,dismiss-reminder,set-settings}` |
| Execution | `POST /api/todo/exec/{start,cancel}`, `GET /api/todo/exec/runs?id=` |
| Export / import | `GET /api/todo/export?format=json\|md`, `POST /api/todo/import` (dedupe on `id + createdAt`) |
| Calendar | `GET /api/todo/calendar.ics` (open todos with a due time → VEVENT + VALARM) |

`/api/todo-reminder/*` is a runtime alias of `/api/todo/*`, completed at registration time; both are equivalent.
Every mutating route sits behind a same-origin fence: loopback Host (or one listed in `connection.trustedHosts`) and `sec-fetch-site` other than `cross-site`.

### Schema and migration

`todos.json` carries `schemaVersion` (currently **3**). An older file (no field = v1) is migrated step by step and written back atomically, with the original kept as `todos.json.pre-v<old>.bak`.
Reading a file from a **newer** plugin puts the store in **read-only mode**: it renders, but refuses every write with a reason instead of dropping unknown fields.

### Calendar subscription

Add a subscribed calendar pointing at `http://127.0.0.1:<port>/api/todo/calendar.ics` (the panel's data row has a copy button).
The system calendar refreshes it, so **reminders fire without any page open** — as long as the host runs and the machine is awake.

## Compatibility

DSH moves fast and a plugin leans on internal points (service names, event names, class names, route prefixes). The repo ships a checker:

```bash
npm run check:compat                         # check the locally installed DSH
node scripts/check-compat.mjs --from <dir>   # check a given directory (CI)
```

| Area | 0.2.0-rc.2 | 0.2.1-alpha.2 | 0.2.2+ |
|---|---|---|---|
| Todos / reminders / strip | ✅ | ✅ | ✅ |
| Hand to agent | ❌ no `sessionController` | ❌ same | ✅ |
| 15 internal dependency checks | 15/15 | 15/15 | 15/15 |

`check:compat` only verifies **string contracts** and prints `n/15 passed, k skipped, m failed`; a skip means the package was outside the scanned range and is **not** a pass. Execution, migration, backups, export/import and ICS are covered by the 6 suites under `test/`.

## Development

```bash
npm install
npm run build        # host half: tsc → lib/
npm run build:client # client half: tsdown → lib/client.js
npm run typecheck
npm test             # 6 suites, 143 assertions, zero dependencies
npm run test:i18n    # dictionary coverage for source keys
```

The host half depends on `node:` builtins only; the client half is bundled into a ModuleLoader package and borrows React from the host.
Install from source: `git clone`, then `dsh plugin --profile desktop add link:<clone-dir>` (the repo ships `lib/`).

Covered by tests: schema migration and read-only mode, backup rotation, ICS generation, export/import routes, the execution loop (idempotency / daily cap / confirm token / cancel / summary extraction), and security (same-origin fence / tokens / rerun semantics).

If `todos.json` still holds `settings.attention` / `settings.ball` from the old combined plugin, this one ignores them; [dsh-session-attention](https://github.com/Meltllsy/dsh-session-attention) migrates them on first start.

## Companion plugin

| Plugin | Owns |
|---|---|
| **dsh-todo-reminder** (this repo) | Your own things: list, due dates, reminders, handing work to an agent |
| [dsh-session-attention](https://github.com/Meltllsy/dsh-session-attention) | The agent's things: turn finished / question / approval, plus the active-session ball |

## License

Apache-2.0
