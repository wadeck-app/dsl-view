# YAML features of dsl-view and the glue they leave to code

Written 2026-12-20 from the code of every app-module and dsl app (read-only scan, `.claude/session/refonte/scan-modules.md`). Question: do the YAML features give clean glue, so a business component never fetches, polls or reads the URL?

## 1. What the YAML offers today

| Area | Feature | Notes |
|---|---|---|
| Page | `$route`, `$nav*`, `$vars` (seeded by expression), `$sources`, `$actions`, `$queries`, node tree | `$brains` removed |
| Source (read, pulled by page state) | `url` with `{placeholders}`, `params` (`$urlParam.*`, `$route.*`, `$source.x.y`), `poll`, `pollWhen`, `cache` | A tick reloads only the polling source and the sources reading its data; paused on a hidden tab |
| Action (command, called by a component) | `$type` (host type, with `url`...), `confirm`, `successMessage`, `errorPrefix`, `notify`, `notifyFailure`, `concurrent`, `reloadSources`, `resultKey`, `requestKey`, `clear`, `$type` keys belong to the host's type | The host's action type shapes the request |
| Node | `$type`, `$id`, `$if`, `$context`, `$extends`; expressions with `!`, `==`, `!=`, `&&`, `\|\|`, `$concat(...)` | Operators exist since 2026-10-25 |
| Controls bound to the URL | `urlParam`, `storageKey`, `defaultValue` on CompactSelect and search bars | Covers single values; a search bar outside a URL takes `bind` (a `$vars` key) instead |
| Runtime values | `$ctx.$sourceErrors`, pending flags of actions, `refresh('<source>')` | |
| dsl-ui hooks | `useTickingClock`, `usePollTick` | A business component re-reads on each tick with an action |
| Build | compile and `check`: unknown keys, placeholders without value | |

## 2. What the scan found, by module

| Module | Glue in code | Verdict |
|---|---|---|
| health, todo | none | Clean |
| flow | one `useSearchParams` writer (UrlLogFilter.ts:17); graph loader with a poll stopped by the answer (flow-chart FlowGraphLoader.ts:92-150) | YAML covers all else |
| project, queue | none (no component, only views and routes) | Clean; the cost is YAML boilerplate (section 4) |
| capability-framework apps (library, fleet, wdrive) | wdrive/fleet wrote through `$brains` (removed: now `$actions`); a version poller and a nav badge outside any page | Mostly migratable today |
| agent-manager | migrated this session; left: 4 polling reads, denials read, `http.ts` fetch/CSRF | Needs `$queries` or the tick pattern |
| task (dsl-lib-task) | 5 writes bypassing `$actions`, 3 on-demand reads, 1 fallback poll, SSE, list state in URL+storage, 2 localStorage, 1 navigation | See section 3 |
| machine (dsl-lib-machine) | ~25 writes through an `api.post` prop, 9 parameterised reads, 6 polls paced by state or answer, URL state, 5+ localStorage, 4 clipboard, ~8 countdown timers | See section 3 |
| orchestrator (dsl-lib-orch) | ~12 raw fetch writes, 4 plain GETs with timers, 4 parameterised reads, 4 polls, SSE, URL state, 3 localStorage, 2 navigations | See section 3 |

## 3. Needs by class (facts across the scan)

| Class | Sites | Covered by today's YAML | What closes it |
|---|---|---|---|
| Write (command) | task 5, machine ~25, orchestrator ~12, wdrive/fleet brains (removed) | Yes, as `$actions` (they just do not use them) | Migration, no new feature |
| Plain read | orchestrator 4, machine 3 | Yes, as `$sources` | Migration |
| Parameterised read driven by a component (typing, selection, detail) | task 3, machine 9, orchestrator 4, agent-manager ~12, wdrive file-preview 1 | No: action is the wrong concept (no loading/error/latest-wins/optional params) | `$queries` |
| Poll paced by state or by the answer | flow-chart 1, task 1, machine 6, orchestrator 4, agent-manager 4 | Partly (the source type owns polling) | `$queries` with a pace given by the caller, or a stop condition on the answer |
| Live push (SSE) | task useLiveBoard, orchestrator useLogStream | No | Host capability (app-core), or `$sources` `refreshOn` |
| Write URL state (multi-field) | flow UrlLogFilter, task useListState, machine useActivityPage, orchestrator `?run=` | Single values only (`urlParam`) | URL-state component or key in dsl-ui |
| Persisted UI preferences (localStorage) | task 2, machine 5+, orchestrator 3 | `storageKey` on selects only | Host preference store (app-core) |
| Navigation effect | task 1, orchestrator 2 | `$ctx.navigate` brain (removed) | Action key `navigate` or host |
| Clipboard, countdown timers | machine 4 + 8 | dsl-ui has `CopyButton`, `useTickingClock` | Use them |
| Blob download/upload | wdrive | No (source and action types return JSON) | Host type capability |
| Browser crypto, signer port | machine | Not glue: component logic | Stays in code |

## 4. YAML that is awkward (repeated in several modules)

| Pattern | Where | Cost |
|---|---|---|
| Same keys on every action (`successMessage`, `errorPrefix`, `reloadSources: true`, `?project=`, `inlineErrors`) | project 20, queue 11, task 21 (+ copy of 318 lines) | Defaults for actions would remove them |
| `inlineErrors=true` on 72+ urls: a failed source blanks the page, so routes answer 200 with `errorText` | task, project, queue | Failed source should expose its error without dropping the page |
| `row` not injected in a row expansion (`row: $ctx.row` by hand) | queue 4 | Runner should provide it |
| Same 3-4 sources copied across pages | queue, task (`projects` for `projectQuery`) | Shared sources |
| Server-computed flags because `$if` was thought to lack negation | flow (execution-detail-page.yaml:56 and others) | Stale: operators exist since 2026-10-25 |
| Brains that only relay events to a reload | orchestrator, wdrive | Replaced by `$actions` |
| Slot contributions cannot declare `$sources`; slot views read whole-string expressions only | project, flow | Documented limits |

## 5. Verdict

- **Pure YAML modules** (health, todo, flow, project, queue, library) already have clean glue. Their gap is boilerplate, not missing features.
- **Component-heavy modules** (agent-manager, task, machine, orchestrator): about 70% of the glue sites are plain `$actions` and `$sources` that were never migrated. Of the rest, the largest class is the parameterised read plus state-paced poll: roughly 30 sites over 4 modules. Neither `$sources` nor `$actions` fits it.
- **What closes the gap**: `$queries`, and five host capabilities that are not dsl-view's job: live push, multi-field URL state, preferences store, navigation effects, blob transfer.
- **Not glue**: in-page crypto and signer port (machine); countdown timers have a dsl-ui hook already.
- **Decision to take** (#278): `$queries` yes or no. Without it, the tick pattern (`usePollTick` plus an action) keeps working but each hook rebuilds loading, error and latest-wins by hand.
