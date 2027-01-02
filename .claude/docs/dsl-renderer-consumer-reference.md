# @wadeck-app/dsl-renderer — Consumer Reference

Complete reference for building apps with `@wadeck-app/dsl-renderer`. For framework internals, see the root `CLAUDE.md`. To choose a component, see `inventory.md`.

## Core concepts

- **DSL page** — a YAML file declaring `$route`, `$sources`, `$actions`, `$queries`, `$vars` and a node tree.
- **Node** — any YAML object with a `$type` key; maps to a registered React component.
- **Contract** — TypeScript module using `defineRoutes()` + Zod that declares API route shapes.

---

## Page YAML spec

```yaml
$route: /path/:id               # react-router-dom pattern; omit if page has no route
$navLabel: My Page              # optional nav label
$navOrder: 1                    # optional nav ordering

$vars:
  myVar: defaultValue           # local reactive state, written by a `bind:` field or an action's resultKey
  draft: $sources.item.text     # an expression seeds the var once, when the source value first arrives (see "Editable payload")

# Every entry below is written with `$type`: the HOST registers the types (`sourceTypes` / `actionTypes` props), the keys other than
# `$type` and `params` (sources) or the lifecycle keys (actions) belong to the type. `http` below is what app-core registers.
$sources:
  items:
    $type: http
    url: /api/items/
  item:
    $type: http
    url: /api/items/{id}
    params:
      id: $route.id             # resolved by dsl-renderer from ctx ($vars, $route, $urlParam, $source.*)
    poll: 10s                   # `poll`, `cache`, `strictParams`: keys of the host's type, not of dsl-renderer

$actions:
  update:
    $type: http
    url: PATCH /api/items/{id}
    resultKey: updatedItem      # store response in ctx under this key
    requestKey: sentItem        # store the body of the last SUCCESSFUL call under this key (cleared after a failure)
    reloadSources: true         # refetch all sources after the action; or [name1, name2]
    confirm: Delete this item?  # window.confirm text before executing
  openDialog:                   # no $type, no url: page state, stays valid
    resultKey: dialog
  closeDialog:
    resultKey: dialog
    clear: true

$queries:
  detail:
    $type: get                  # a read type; calls may overlap, no notification

# Node tree starts here — all keys below are component props
$type: PageContent
sections:
  - $type: DataTable
    rows: $sources.items
    # ...
```

---

## Node special keys

| Key | Effect |
|-----|--------|
| `$type` | Required — maps to registry component name |
| `$id: myId` | Identifies the node |
| `$if: $vars.show` | Skip rendering when expression is falsy |
| `$context.expose: { newKey: ctxKey }` | Re-expose ctx keys under different names for children |

---

## Expression syntax (prop values)

Any string starting with `$` in a node prop is resolved at render time.

| Expression | Resolves to |
|------------|-------------|
| `$sources.name` | Full source response object |
| `$sources.name.field` | Field from source response |
| `$vars.key` | Page var |
| `$route.param` | URL route param |
| `$urlParam.name` | URLSearchParams value, first value of a repeated key; `undefined` when absent. Readable in any node prop (and so in nodes contributed to an `ExtensionSlot`) and in `$sources.params` |
| `$ctx.key` | Raw value from ctx |
| `$props.key` | From `ctx['$props']` |

Inside `$sources.params`, `$source.name.field.sub[0]` (singular, dot-path + array index) resolves a nested field from another source's response.

**Operators.** An expression may combine `$paths` and literals (`'text'`, `"text"`, numbers, `true`, `false`, `null`) with `!`, `==`, `!=`, `&&`, `||` and parentheses; a negation may start the string (`!$validation.valid`).

| Rule | Detail |
|---|---|
| Precedence, loosest first | `\|\|`, `&&`, `==` / `!=`, `!` |
| Equality | strict: `'1'` is not `1`; two unresolved paths are equal (both `undefined`) |
| `&&` / `\|\|` | return the operand that decided, like JavaScript (`$a \|\| 'none'` is a fallback) and skip the right side when the left decides |
| Not an expression | a string that does not parse (`!important`, `$a ==`, an unclosed quote) keeps its old meaning: a plain path, or the literal text |

```yaml
disabled: "!$validation.valid || $vars.payload != $validated.payload"   # quote it: YAML reads a leading ! as a tag
```

**Building a string: `$concat(a, b, ...)`.** Joins its arguments as text; arguments are `$paths`, quoted strings, numbers, booleans or any operator expression, and `$concat` nests. The whole value must start with `$concat(` (a prefix before it makes it a literal), and it is quoted in YAML because of the `'`:

```yaml
$type: Link
to: "$concat('/modules/project/p/', $route.project)"
```

| Rule | Detail |
|---|---|
| Missing piece | if any argument is `undefined`, `null`, an object or a list, the result is `undefined`, never the text "undefined". A link whose target is still loading renders as if `to` were absent |
| Numbers, booleans | written as text (`0` and `false` included); an empty string is a value |
| Malformed | an unparseable `$concat(` resolves to `undefined` and logs one console error per distinct string; it does not throw |
| Where it works | node props (the generated entries resolve each prop with `resolveExpressionValue`), `$if` and `$vars` seeds; no regeneration of `entries.tsx`. Not in `$sources.<key>.params` or `url`: those use their own resolver (paths and `$urlParam.*` only) |

---

## Contract definition

```ts
import { z } from 'zod';
import { defineRoutes } from '@wadeck-app/dsl-renderer';

export const MY_ROUTES = defineRoutes({
  '/api/items/': {
    GET:  { response: ItemListSchema },
    POST: { body: CreateItemSchema, response: ItemSchema },
  },
  '/api/items/:id': {
    PATCH:  { params: IdParamSchema, body: UpdateItemSchema, response: ItemSchema },
    DELETE: { params: IdParamSchema, response: z.object({ success: z.boolean() }) },
  },
});

// Merging multiple defineRoutes results — strip __baseUrl first or TypeScript errors result:
const { __baseUrl: _, ...myRoutes } = MY_ROUTES;
const { __baseUrl: __, ...otherRoutes } = OTHER_ROUTES;
export const ALL_ROUTES = { ...myRoutes, ...otherRoutes };
```

---

## Build setup

### `vite.config.ts`

```ts
import { entriesGenerator } from '@wadeck-app/dsl-renderer/build/entriesGenerator';
import { pageTypesGenerator } from '@wadeck-app/dsl-renderer/build/pageTypesGenerator';
import { actionTypes, sourceTypes } from './src/hostTypes'; // the objects passed to GenericPageRunner

export default defineConfig({
  plugins: [
    react(),
    entriesGenerator(),
    // Types come from each type's typeOf; the removed `adapter` option throws.
    pageTypesGenerator({ sourceTypes, actionTypes, componentTypes }),
  ],
});
```

#### Typed bindings: `componentTypes`

`pageTypesGenerator` also checks the props bound to a source. The host supplies `componentTypes(name) => { typeExpr, imports? } | { error }`: the TypeScript type of the PROPS of a registered component (`import('@wadeck-app/dsl-ui').DataTableProps`, or any expression the host builds; `imports` are full statements, same shape as the `typeOf` of a source or action type). dsl-view ships no default.

- Each prop whose WHOLE value is `$sources.<name>` or `$sources.<name>.<path>` (keys, `.0` or `[0]` for array elements) gets `type _Bind_<Page>_<n> = Assert<...>` in the generated file (`src/generated/page-types.ts` by default), above it a comment `// src/dsl/pages/<file>.yaml <node path>.<prop> <- <value>` (node path `$.children[2].items[0]`). The module's own `tsc` rejects it when the source value (null/undefined dropped at each step) is not assignable to the prop type, or when the component has no such prop.
- Nodes are found under any non-`$` key whose value is a node (map with `$type`) or a list of nodes. Not walked: nodes inside a plain map or list of maps (`columns[].render`, map slots).
- Reported, not failed: a prop bound by an expression (`$sources.a || x`, `!$sources.a`, `$vars.x`, `$concat(...)`) is a `binding-unchecked` note (file, node path, prop), returned in `result.unchecked` and printed by the Vite plugin with `console.warn`. Nothing is emitted for it and it never fails.
- A problem (listed in `result.problems`, a `@ts-expect-error` line in the generated file so `tsc` fails too): a node with a bound prop whose component `componentTypes` answers `{ error }` (or throws, or is not given at all), and a `$sources.x` where `x` is not a source of the page. A component with no bound prop is never asked.
- Not covered: `$actions` / `$queries` bindings, `$vars`, `$ctx`, `params` values, props written as expressions.

#### Which views, where, and the problems

```ts
import { buildPageTypesFile } from '@wadeck-app/dsl-renderer/build/pageTypesGenerator';

const { file, problems, unchecked } = await buildPageTypesFile(appRoot, {
  sourceTypes, actionTypes, componentTypes,
  pages: ['/abs/mod/src/dsl-views/home.yaml'], // default: <appRoot>/src/dsl/pages/*.yaml
  outFile: '/abs/mod/src/generated/page-types.ts', // default: <appRoot>/src/generated/page-types.ts
});
if (problems.length > 0) { /* print them, exit non-zero */ }
```

- `pages`: absolute paths, used INSTEAD of the `src/dsl/pages` convention (an app-core module declares its views in its manifest, in any folder). A path that does not exist, is not valid YAML or not a mapping is a problem naming it; two views with the same file name are a problem (the type names come from it). In problems and comments a view is named by its path from `appRoot`.
- `outFile`: absolute path of the generated file; its folder is created.
- Result `{ file: string | null, problems: string[], unchecked: string[] }`. `buildPageTypesFile` never prints and never throws for an authoring mistake. The file is written even with problems (it carries the `@ts-expect-error` markers); `file` is `null` only when there was no view to check. Fail on `problems.length > 0`; `unchecked` is for warnings.
- No view is never a silent skip: with neither `pages` nor a `src/dsl/pages` folder (or `pages: []`) `problems` is `no views to check: <appRoot>/src/dsl/pages does not exist; pass \`pages: [...]\``, nothing is written.
- The Vite plugin takes the same `pages` / `outFile`. `buildStart` throws an Error listing every problem (the build fails); a hot update of a view only prints them with `console.error` (the dev server survives). An app that legitimately has no views sets `allowNoPages: true`: one warning, nothing written.

### Routes: `routesGenerator`

`$route` lives only in the page YAML. `routesGenerator()` (from `@wadeck-app/dsl-renderer/build/routesGenerator`, add it to `plugins`) emits `src/generated/routes.ts` with route data only; `App.tsx` stays hand-written and maps over it:

```tsx
import { dslRoutes } from './generated/routes.js';

{dslRoutes.map(r => (
  <Route key={r.route} path={r.route} element={<GenericPageRunner yamlText={r.yamlText} registry={appRegistry} sourceTypes={sourceTypes} actionTypes={actionTypes} />} />
))}
// r.navLabel / r.navOrder (optional) feed the nav; r.source is the YAML filename.
```

Nav keys: `$navLabel` (string, or `false` to hide), `$navOrder` (number), `$navVisible` (`false` hides the nav entry but keeps the route). `navVisible` is always emitted (default `true`); `navLabel` is absent when hidden. Every other `$nav<Name>` key lands in `navExtra` as `{ name: value }` (`$navBadge` -> `navExtra.badge`), unvalidated, its meaning owned by the consumer's `App.tsx`. A wrongly typed `$navLabel`/`$navOrder`/`$navVisible` fails the build, but a misspelled extra key (`$navLable`) just becomes an extra entry, so check `navExtra` key names on the consumer side.

`dslRoutes` is typed `readonly DslRouteEntry[]` (the interface is exported from the generated file), not an `as const` union, so filtering or sorting on optional fields like `navOrder` type-checks without a consumer-side re-declaration.

Two pages declaring the same `$route` fail the build, naming both files; so do routes differing only by param name (`/w/:id` vs `/w/:workerId`), which match the same URLs. Pages without `$route` are skipped. `GenericPageRunner` remounts (vars, source data, action feedback all reset) when a route param changes (`/workers/001` to `/workers/002`) or when the document changes (`yamlText` text or `compiled` artifact), so no consumer-side keyed wrapper is needed, even when one element stays mounted and only swaps the document (`/jobs/new` to `/jobs`, both without params). Re-rendering the same document, polling and query-string changes never remount. Optional `pageKey` overrides the document part of the identity: the page remounts exactly when it changes.

### `dsl.config.yaml` (adjacent to `vite.config.ts`)

```yaml
packages:
  "@alias": my-dsl-ui-package   # additional component packages to scan; dsl-ui is always included

```

---

## Registry wiring

```ts
// src/registry.ts
import { createRegistry } from '@wadeck-app/dsl-renderer';
import { allEntries } from './generated/entries.js';

export const appRegistry = createRegistry(allEntries);
```

---

## Runtime

`RouterProvider` (from `@wadeck-app/dsl-ui`) must wrap the app, inside a react-router `BrowserRouter` — required for any `urlParam`-backed component (`Pagination`, `PageSizeSelect`, anything using `useUrlParam`/`useOptionalUrlParam`). Omitting it doesn't degrade gracefully: the page throws `useOptionalUrlParam(...) requires UrlParamContext` and renders blank.

```tsx
import pageYaml from './dsl/pages/items.yaml?raw';  // ?raw required
import { GenericPageRunner } from '@wadeck-app/dsl-renderer';
import { RouterProvider } from '@wadeck-app/dsl-ui';
import { BrowserRouter } from 'react-router-dom';
import { appRegistry } from './registry.js';

<BrowserRouter>
  <RouterProvider>
    <GenericPageRunner
      yamlText={pageYaml}
      registry={appRegistry}
      sourceTypes={hostSourceTypes}   // the host's `$sources` types, see "Source types"
      actionTypes={hostActionTypes}   // the host's `$actions` / `$queries` types, see "Action and query types"
      suspenseFallback={<Spinner />}   // optional, see below — irrelevant for generated @registryLazy entries
      onActionError={(error, { action, kind }) => toast.error(error.message)}   // optional, see below
    />
  </RouterProvider>
</BrowserRouter>
```

**Row and batch actions** (a DataTable `action:` item, a bulk action):
- The request (url, `{key}` placeholders, encoding) is built by the action's type from the call: the clicked row, the route, the query string. dsl-renderer owns the lifecycle around it.
- A failure the type rejects with is reported to the notifier, to `onActionError` and to `console.error`, never as an unhandled rejection.
- **Choice inside a batch action.** `batchActions: [{ label: Allow, action: allow, options: [{ id: once, label: Once }, { id: 15m, label: 15 min }], moreOptions: [{ id: 1d, label: 1 day }, { id: forever, label: Permanent }] }]` shows `Allow` as a group of buttons (Once, 15 min) and a `More...` menu (1 day, Permanent). The request body is `{ ids, option: <id> }` (`{ ids }` without options); a TSX handler gets `info.optionId`. `moreOptions` needs `options`; ids are unique across both lists (reported otherwise). The bar itself is neutral (surface and border), never the primary tint; the accent is the `variant` of the action.

**A button outside a table row** (`ActionButton`): `{ $type: ActionButton, action: pushTest, params: { name: $sources.event.name }, icon: rocket, label: Push test event }` runs the `$actions.pushTest` entry like a row action: same `confirm`, `reloadSources`, feedback and percent-encoded `{name}` in the url, filled from `params` (each value may be an expression), then route params, then URL search params.
- `body: { payload: $vars.payload }` is sent as the request body (each value may be an expression); without it no body is sent, as for a row action.
- `resultKey` on the action also works for a url action: the response is readable as `$<resultKey>` (e.g. `$validation.valid`). A failed call (HTTP error, missing placeholder) replaces it by `{ error, status }`, so a stale success is never left next to an error; the notifier still shows the message.
- Enabled by default; `disabled`, `disabledReason`, `variant`, `size` as on `ButtonAction`. `disabled` takes a boolean or an expression, operators included (`disabled: $vars.noSelection`, `disabled: "!$validation.valid"`). `iconOnly: true` shows only the icon (`icon` is a name from the icon vocabulary) and keeps `label` as accessible name and tooltip.
- While the action runs the button is disabled and `aria-busy`; the flag is per action name, so two buttons of one action share it.
- A missing `params` value, an unknown `action` (the error lists the page's actions) and an action with neither `url` nor `resultKey` (a one-time `console.warn`) send nothing. Use it, not a `Form` with `fields: []` (its save button stays disabled until the form is dirty).
- A prop tagged `@resolveDeep` in a component resolves the expressions inside a map or list (today only `ActionButton.params`).

### Opening and closing a dialog (`resultKey`, `clear`)

A `DialogForm` is open while its `visible` is truthy, and the page owns that value: a url-less action with a `resultKey` stores the clicked row (or `{ _ts }`) there to open it, and an action with `clear: true` removes it to close it. The dialog does not close itself; without `onClose` it stays open and logs how to wire it (development only).

```yaml
$actions:
  openItem:  { resultKey: itemDialog }              # row action or onClick: $openItem; stores the row (edit) or { _ts } (create)
  closeItem: { resultKey: itemDialog, clear: true } # stores nothing: removes itemDialog
  saveItem:  { url: POST /api/items, reloadSources: [items] }
$type: DialogForm
title: Item
visible: $itemDialog
initialData: $itemDialog
onSubmit: $saveItem
onClose: $closeItem    # Cancel, the X, Escape and a successful Save
fields: [...]
```

- `clear` needs `resultKey` and no `url`; it works as a named handler (`onClose: $closeItem`) and as a row action.
- The same wiring closes a `Dialog` or `ConfirmDialog` (`open: $itemDialog`, `onOpenChange: $closeItem`, called when the user closes it) and a `Drawer` (`open: $itemDialog`, `onClose: $closeItem`). Only `DialogForm` warns when it has no close handler.
- A failed save keeps the dialog open with the typed values: `onClose` runs only after `onSubmit` resolved.

### Source types: `$type` on a `$sources` entry

The host decides what a source is (a request, a storage read, polling, caching); a page says which with `$type`. dsl-renderer owns the `$`-keys of an entry (`$type`, `params`) and when it may start; every bare key belongs to the type. Never implied: an entry written with `$type` is always read by that type.

```yaml
$sources:
  owner:
    $type: http
    url: GET /api/owner
  job:
    $type: http
    url: GET /api/jobs/{id}
    # resolved by dsl-renderer; the entry starts once `owner` has data
    params:
      id: $source.owner.id
```

- `params` values are resolved from `$route`, `$urlParam`, `$vars`, `$ctx.<key>` and `$source.<name>.<path>`; the type receives them as strings (an absent value is `''`, `null` too).
- The host registers the types: `<GenericPageRunner sourceTypes={{ http, storage }} />`, and passes the same object as `sourceTypes` to `compileDslDocument` / `findUnknownKeys` (without it a `$type` entry is reported as `source-types-unchecked`, a warning). Contract: `SourceType` in `@wadeck-app/dsl-renderer` (`specKeys`, `validate(name, spec)`, `subscribe(spec, params, emit)` returning the cancel function; `emit.loading()`, `emit.data(value)`, `emit.error(error)`).
- The type owns timing: polling, cache and ordering of its own answers. The page sees the usual `$sources.<name>`, `$ctx.$initialLoading` (until the entry answers once), `$ctx.$refreshing` and `$ctx.$sourceErrors`; `$refresh('<name>')` / `RefreshButton` cancel and restart the subscription.
- Checked at build: unknown type (lists the host's), key the type does not declare, problems the type's `validate` finds, a dependency that is not a source, a loop.
- An entry without `$type` is an error (`untyped-source` at build, a dev error and `$ctx.$sourceErrors.<name>` at run time): write `$type: http` or the host's type. dsl-renderer ships no `http` or `storage` type: each host writes its own. Code is shared through a library only when a second real consumer needs it, never inside dsl-view.

- Result type: the type may declare `typeOf(name, spec)` returning `{ typeExpr, imports? }` (a TypeScript type, written into `page-types.ts` as `<Page>PageSources`) or `{ error }` (fails the build). Pass the same `sourceTypes` object to `pageTypesGenerator({ sourceTypes })`. An entry without `$type` is reported with the `untyped-source` message (no contract typing any more; a `contracts:` section of `dsl.config.yaml` is no longer read and warns). A type without `typeOf`, no `sourceTypes` option or an unknown type fails the generator build, naming the entry: there is no silent `unknown`. `typeOf` is required in the type (a host without it fails the build; no grace period any more).

### Action and query types: `$type` on `$actions` / `$queries`

Same rule as for sources: the host decides what an action is (the request, the url grammar, CSRF, what is sent), a page says which with `$type`. dsl-renderer keeps the lifecycle around the call; every other key belongs to the type.

```yaml
$actions:
  createJob:
    $type: http
    # keys of the host's type
    url: POST /api/jobs
    onSuccess: $goHome
    # lifecycle, owned by dsl-renderer
    confirm: Create this job?
    successMessage: Job created
    reloadSources: [jobs]
  goHome:
    $type: navigate
    to: /jobs/{id}
$queries:
  search:
    $type: http
    url: GET /api/jobs?q={q?}
```

- Lifecycle keys of a typed `$actions` entry: `confirm`, `successMessage`, `errorPrefix`, `notify`, `notifyFailure`, `concurrent`, `resultKey`, `requestKey`, `reloadSources`, `clear`. A typed `$queries` entry takes the keys of its type only; it always gets the read defaults (no feedback, calls may overlap).
- The host registers `actionTypes={{ http, navigate }}` and passes the same object as `actionTypes` to `compileDslDocument` / `findUnknownKeys`. Contract `ActionType`: `specKeys`, `access` (`'read'` or `'write'`: a query accepts `'read'` only), `validate(name, spec, actionNames)` (`actionNames` lets a key point at another handler), `execute(spec, call, run)`.
- `call` carries the raw ingredients: `kind` (`named`: a form or button handler, `row`, `batch`), `name`, `routeParams`, `searchParams`, `row` or `rows` and `option` (the choice made in the batch bar), and the plain `body`. The type decides which value wins for a placeholder, so a row action and a form action can differ without dsl-renderer knowing.
- `execute` resolves with the answer (a `message` string in it is the success feedback, `resultKey` stores it) or rejects to fail the action. `run(name, payload)` calls another handler of the page with its own confirm, feedback and reload: it is how a type implements a "then" (`onSuccess`) with the answer as payload. An unknown name rejects, listing the handlers.
- The page reads `$ctx.$actionPending.<name>` while a call runs and `$ctx.$actionError.<name>` (the message of the last failure, until the next call of that action starts) for every action, typed or not.
- Types of an entry: `typeOf(name, spec)` returns `{ body?, response? }` (each `{ typeExpr, imports? }`) or `{ error }`; `pageTypesGenerator({ actionTypes })` writes `<Page>PageActions = { <name>: { body; response } }` for typed `$actions` and `$queries` (a missing `body` is `never`). Same failures as for sources (including a type without `typeOf`).
- An `$actions` entry without `$type` and with a `url` (string or object) is an error (`untyped-action-url`; calling it rejects with the same message); a `$queries` entry without `$type` too (`untyped-query`, write `$type: get`). An `$actions` entry without a url stays valid untyped (`resultKey`, `clear`: page state such as a dialog). dsl-renderer ships no `http` or `navigate` type.
- `reloadSources` (and the default reload of row and batch actions) restarts the subscription of the named typed sources; a name that is not a source warns in development.

### Reads a component drives: `$queries` and `useQuery`

A read a component asks for (typing, selection, a detail pane, a state-paced poll) is a `$queries` entry, not an action and not a `$sources` entry. A query is written with a read type (`$type: get`) and takes the keys of that type only; a write, a confirmation, a message or a reload is an `$actions` entry.

```yaml
$queries:
  readRun: { $type: get, url: "GET /api/runs/{runId}" }
$type: RunPane
readRun: $ctx.readRun
```

- The runner puts `ctx.readRun` on the page like an action's handler (the payload fills the placeholders, the answer is the body, a failure rejects) with the read defaults: no notification of its own, calls may overlap. The type decides what a missing placeholder does.
- A name used in both `$actions` and `$queries` is an error. The compiler reports an entry without `$type` (`untyped-query`), a write type (`query-type-not-read`) and a key its type does not know (`unknown-query-key`).
- The url grammar (placeholders, optional values, what goes in the body) belongs to the host type of the entry; dsl-renderer exports no url helper.
- In the component, `useQuery(runner, params, { paceMs })` (exported by `@wadeck-app/dsl-renderer`) returns `{ data, error, loading, refresh }`: the last good answer is kept when a later read fails, the data is cleared when the parameters change (the answer of the previous parameters is dropped), `params: null` asks nothing, equal parameters are one read. `paceMs(data, error)` gives the delay before the next read (`null` stops); the next read starts when the previous answer arrived, a hidden tab asks nothing and reads once when shown. No timer in the component.

### Editable payload: edit, validate, then push

A bound field (`bind: payload`) with no `Form` and no table row around it edits the page variable `$vars.payload`. A `$vars` entry written as an expression is seeded once, when the expression first resolves (a source arrives after the first render); it is never re-seeded or overwritten once the page or the user has set the variable, so a poll cannot erase an edit. `requestKey` echoes the body the server accepted, which lets the page tell that the text changed since the last successful validation. `ctx.$setVar(key, value)` is what bound fields call to write a variable.

```yaml
$vars:
  payload: $sources.event.exampleText
$sources:
  event: GET /api/events/ping
$actions:
  validatePayload:
    url: POST /api/events/ping/validate-payload
    resultKey: validation        # the answer: { valid, errors }
    requestKey: validated        # the body of the last successful validation
    successMessage: Validation answered
  pushTest:
    url: POST /api/events/ping/push-test
    successMessage: Test event pushed
$type: VerticalStack
items:
  - $type: FieldTextarea
    label: Example payload
    bind: payload
    mono: true
    rows: 8
  - $type: ActionButton
    label: Validate
    action: validatePayload
    body:
      payload: $vars.payload
  - $type: ActionButton
    label: Push test event
    action: pushTest
    icon: rocket
    iconOnly: true
    disabled: "!$validation.valid || $vars.payload != $validated.payload"
    disabledReason: Validate the payload first
    body:
      payload: $vars.payload
  - $type: Badge
    $if: "$validation.valid && $vars.payload == $validated.payload"
    label: Valid
    variant: success
  - $type: JsonViewer
    $if: "$validation.valid == false"
    row: $validation
    field: errors
```

- Push is disabled before any validation, after `valid: false`, after a failed call (the failure clears `requestKey` and replaces `validation` by `{ error, status }`), and after any edit that differs from the validated text.
- `Valid` follows the validated text (it disappears on an edit); the errors viewer tests `valid == false` because an empty `errors` list is truthy and would print `[]`.
- `generatedEntries.payloadPage.test.tsx` in dsl-ui runs this exact page with the real components.

**Action feedback** (every `$actions` call that sent a request):
- Success -> `{ kind: 'success', message }`, failure -> `{ kind: 'error', message, status? }`, both with `action` = the `$actions` name. The failure message is the `Error.message` the action type rejects with (put the actionable server text there); `status` is the Error's numeric `status` when present.
- No host setup needed: without a notifier the runner shows an inline banner above the page (`role="status"` for success, auto-dismissed after 5 s; `role="alert"` for errors, dismissed by the user). Newest first; an identical notification right after the previous one folds into it (`×3`); at most five show at once and the older ones wait behind a "+N more" control (an error is folded, never dropped). Feedback is never console-only.
- To route feedback to your toast stack, wrap the runner (or the whole app) once:

```tsx
<NotifierProvider notify={({ kind, message }) => (kind === 'error' ? toast.error(message) : toast.success(message))}>
  <GenericPageRunner ... />
</NotifierProvider>
```

  dsl-ui's `ToastProvider` fits this mapping: `toast.error` stays until dismissed and is `role="alert"`; success and info auto-dismiss after 4 s and are `role="status"`. The stack follows the same rules as the inline banner (newest first, identical toasts fold into `×N` and restart the timer, five shown, the rest behind "+N more").

  Types: `Notify = (n: Notification) => void`, `Notification = { kind: 'success' | 'error'; message: string; status?: number; action?: string; transient?: boolean }`. A provider replaces the banner. Widgets use `useNotifier()`, which throws outside a runner or provider. `onActionError` still fires for row and batch failures, in addition to the notifier.

**Unknown component type** (a node whose `$type` is not in the registry): without setup the renderer draws `<div role="alert">Unknown component type: <type></div>`. A host that knows WHY the type is missing (a library still loading, failed to load, not listed) wraps the page once and draws the real reason:

```tsx
<UnknownComponentProvider render={(type, node) => (type.includes(":") ? <LibraryState type={type} /> : undefined)}>
  <GenericPageRunner ... />
</UnknownComponentProvider>
```

  `render` returns an element (drawn inside the node's error boundary), `null` (nothing drawn) or `undefined` (not handled: the default alert). It runs while the page renders, so keep it pure; an element that reads the host's own state re-renders by itself, and the renderer asks again at every render of the node, so the real component replaces the placeholder as soon as the registry holds the type. A throw inside `render` itself is not caught here.

- No feedback for an action that sent no request (no `$type`, or `confirm` declined).
- Per-action keys in `$actions.<name>` (unknown keys are a compile-time error and a `console.error` at runtime):

| Key | Effect |
|---|---|
| `successMessage` | Success text. Default `Done`. A `message` string in the JSON response overrides it. |
| `errorPrefix` | Failure text becomes `<prefix>: <message>`. |
| `notify: false` | No SUCCESS message for this action (e.g. a silent background reload). A failure is shown (with `errorPrefix`), logged and passed to `onActionError`, unless `notifyFailure: false`. |
| `concurrent: true` | Several calls of this named handler may run at the same time (a GET driven by typing or paging: `GET /folders/search?q={q}` called as `$ctx.search({ q })`). Default false: a call made while another runs is ignored (it resolves `undefined`, a console warning names the action), which protects a write from a double submit. |
| `notifyFailure: false` | The page adds no error notification: the CALLER of the handler (`$ctx.<action>(payload)`) receives the rejection with the server message and shows it itself (a dialog that writes the error next to its button is not doubled by a toast). Default true: a failure is never silent. |

- Double submit: while an action runs, a repeated call of the same action (same row for row actions) is ignored with a console warning. `$ctx.$actionPending.<name>` is `true` while it runs, e.g. `disabled: $ctx.$actionPending.clearEntry` on a button. `$ctx.$actionPendingRows.<name>` lists the row ids in flight for that action (`*` for a batch call). DataTable follows both by default: a row button is disabled and `aria-busy` only for its own row (or every row during a batch call), and the batch button follows `$actionPending`. A host that passes only `actionPending` keeps the per-action-name behaviour.
- A failed named handler (`$ctx.<name>`) still rejects after notifying, so a form keeps its values.

`GenericPageRunner` always wraps its render tree in one page-level `<Suspense>`, but this is a no-op for generated `@registryLazy` entries — `LazyBoundary` (see above) already resolves their suspension locally before it ever reaches this outer boundary. `suspenseFallback` only matters for a hand-authored `ComponentRegistryEntry` using bare `React.lazy` with no `Suspense` ancestor of its own; omitting it warns once in the dev console (pass `null` explicitly to silence it).

There is deliberately no page-level error boundary: catching every rendering error (not just a failed lazy chunk) would mask unrelated bugs behind a misleading message. `LazyBoundary` already warns in the console when a `@registryLazy` component's chunk is loading (no visible fallback configurable per-component for v1) and catches a rejected import with a visible error scoped to that component's own slot. If you hand-author a `ComponentRegistryEntry` using `React.lazy` yourself, wrap its output in `LazyBoundary` for the same containment.

---

## Writing custom components

```tsx
/**
 * @registryCategory atomic
 * @registryTags field select
 * @registryBind formData onChange
 */
export function FieldSelectSource({ label, options, value, onChange }: FieldSelectSourceProps) {
  return <FieldSelect label={label} options={options} value={value} onChange={onChange} />;
}

interface FieldSelectSourceProps {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  /** @slot tag:icon */
  icon?: React.ReactNode;   // React.ReactNode -> renderChildren(node['icon'], registry, ctx)
}
```

### entriesGenerator prop classification

| Prop type | Generated render behavior |
|-----------|--------------------------|
| `React.ReactNode` (named prop) | `renderChildren(node['propName'], registry, ctx)` |
| `children: React.ReactNode` | `renderChildren(node['items'], registry, ctx)` — DSL key is `items` |
| `children: React.ReactNode \| ((…) => React.ReactNode)` (FieldWrapper) | Same as above: YAML can only author the node form. The label/ARIA props FieldWrapper clones onto its first child do not reach a nested DSL node's input, so wire labels on the field itself (`FieldText label:`) rather than through FieldWrapper in YAML. |
| `(node, ctx) => React.ReactNode` | A closure re-entering `renderChildren` per call, merging the caller's own extra ctx |
| `@registryBind formData onChange` | Wrapped with FormContext accessor |
| Everything else | `resolveExpressionValue(node['propName'], ctx)` |

Skipped props: `className`, `style`, `ref`, `key`, `aria-*`, `data-*`.

### `(node, ctx) => ReactNode` props — e.g. DataTable's `expansion`/`renderNode`

Unlike a plain `React.ReactNode` slot (resolved once, up front), this shape is a function the *component itself* calls, once per invocation, with its own extra ctx — e.g. `DataTable` calls `renderNode(expansion, { row })` once per expanded row, where `row` is the clicked row's data (not knowable at render time, only when the user expands that specific row).

```yaml
- $type: DataTable
  expansionCondition: payloadText
  expansion:
    $type: JsonViewer
    row: $ctx.row       # required — not auto-injected, "YAML declares all wiring" applies here too
    field: payloadText
    maxHeight: 20rem    # optional — caps height with internal scroll; omit for unbounded growth
```

`row` must be wired explicitly via `$ctx.row` — nothing injects it automatically. Before this was wired at the generator level, `renderNode` resolved via the generic `resolveExpressionValue(node['renderNode'], ctx)` path, which is always `undefined` (no YAML can author a function literal) — the expand toggle existed and clicked, but rendered nothing. Same bug class as the pre-fix `Pagination`/`PageSizeSelect` `urlParam` gap.

Components without `@registryCategory` are silently skipped — no warning.

`@registryLazy` — component is `React.lazy()`-wrapped and split into its own chunk instead of statically imported. Opt in per component, for ones with a heavy own dependency (e.g. `Chart`/recharts cut app-core's bundle ~40%). The generated entry wraps just that component's own output in `LazyBoundary` (exported from `@wadeck-app/dsl-renderer`), so both a loading chunk and a failed chunk load only affect its own slot, not the rest of the page.

### The three layers of an app

| Layer | Where | May contain | Never |
|---|---|---|---|
| Views | `src/dsl-views` (YAML) | dsl-ui nodes and your registered components | code, raw colours |
| Business components | `src/dsl-components` (any folder but `forks/`) | logic, data access, calls to dsl-ui and to other business components | markup (`<div>`), `className`, `style`, stylesheets, styling libraries (`clsx`, `lucide-react`, `@radix-ui/*`...), strings of utility classes |
| Forks | `src/dsl-forks/` (or `forks/` under `dsl-components`, still accepted) | what a business component may not: markup and classes | an undocumented component, an import of a business component |

Dependency direction: business components import forks; a fork never imports business components (it receives data through props). New forks go in `src/dsl-forks/`, a sibling of `src/dsl-components/`, not inside the business folder. Both locations count in the same package for `fork-budget`.

Worked example (running, in the showcase module): `packages/app-module-showcase/src/dsl-components/` (three business components, logic only) and `src/dsl-forks/TargetMeter.tsx` (a fork with its `@fork` block, model and stories), used by the page `src/dsl-views/business-components.yaml`.

A fork exists because no dsl-ui component does the job; it is a candidate for upstream. It starts with:

```tsx
/**
 * @fork
 * @upstream KeyValueList
 * @lacks a two-column list of label and value with a mono option; Table does not do it
 * @considered Table, Text
 */
```

`@upstream` is the generic name it would get in dsl-ui (it must not exist yet), or `none` for a domain-specific visual. `@lacks` is a checkable sentence (20 characters at least). `@considered` lists dsl-ui components you looked at; each must exist. Read `inventory.md` first: most forks written so far re-implemented a component dsl-ui has.

Rules of the `violations` runner, shipped by `@wadeck-app/dsl-renderer`, active on `**/dsl-lib-*/src/**/*.tsx` and `**/app-module-*/src/dsl-components/**/*.tsx`, `**/app-module-*/src/dsl-forks/**/*.tsx` (tests, stories and `generated/` are skipped). Register them in `.violations/config.ts`, with no local file (a local re-export file would itself need a test):

| Config key | Checks |
|---|---|
| `'@wadeck-app/dsl-renderer/violations/no-styling-in-business': true` | the Never column above, outside `src/dsl-forks/` and `forks/`; also in the `.ts` files (a table of utility classes or a styling import in a helper is a look too; tests and the `build/` scripts are skipped) |
| `'@wadeck-app/dsl-renderer/violations/fork-contract': true` | the `@fork` block, and that nothing marked `@fork` lives outside `src/dsl-forks/` (or `forks/`) |
| `'@wadeck-app/dsl-renderer/violations/no-duplicate-of-dsl-ui': true` | an exported component named like one of dsl-ui, or like one with a copy ending added (`View`, `Wrapper`, `Container`, `Base`, `Custom`, `Component`, `New`, `V2`, `2`: `BadgeView` is `Badge` again) |
| `'@wadeck-app/dsl-renderer/violations/fork-budget': true` | per package: forks are at most 25% of its components (judged from 4 forks on), and at most 40% of them say `@upstream none`. A package that forks most of its components re-implements dsl-ui behind a justification: compose dsl-ui, or ask the dsl-view owner for the missing prop and delete the fork It is a warning only (`blocking: false`): `app-core-cli check` and `package` print it and never stop on it. |
| `'@wadeck-app/dsl-renderer/violations/fork-native-controls': true` | in a fork: `<input>`, `<select>`, `<textarea>`, `<button>`, `<table>`, `<dialog>` and the native `title=` tooltip. dsl-ui has the component, with its focus, keyboard and theme |
| `'@wadeck-app/dsl-renderer/violations/fork-draws-something': true` | a fork whose elements only lay out components (flex, gap, padding, width, with no colour, border, radius, font or shadow): `VerticalStack` and `HorizontalStack` do that |
| `'@wadeck-app/dsl-renderer/violations/no-handwritten-css': true` | more than 60 lines of hand-written CSS outside `src/dsl-forks/` and `forks/` (the Tailwind entry and a few tokens fit; compiled sheets, recognised by their `--tw-*` properties, and `generated/` do not count) |
| `'@wadeck-app/dsl-renderer/violations/no-look-pinning-tests': true` | in the tests of business components: `toHaveClass`, `className`, `classList`, `toHaveStyle`, `getComputedStyle`. A test says what the component does (role, text, state, `data-*`), not how it looks |
| `'@wadeck-app/dsl-renderer/violations/component-size': true` | a business component file over 200 lines of code (a fork: 350). Comments and blank lines do not count. Split the pure model, the hooks and the views |
| `'@wadeck-app/dsl-renderer/violations/component-has-story': true` | a FORK with no story next to it (business components need none: unit tests cover them): `X.tsx` needs `X.stories.tsx` (or `.stories.ts`, `.stories.jsx`, `.stories.mdx`), one story per state it can be in, so it is seen and measured without a live session. An error; an app needs a Storybook of its own to satisfy it. |
| `'@wadeck-app/dsl-renderer/violations/no-glue-in-business': true` | a business component (`dsl-components`, not a fork, not a test) that loads data itself (`fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`), polls (`setInterval`: a clock that only re-renders is `useTickingClock` of dsl-ui) or reads or writes the URL (`location.search/href/hash/pathname`, `useSearchParams`, `history.pushState/replaceState`; building a query with `URLSearchParams` is not flagged). The view declares it instead: `$sources` (url, params, `poll`), `$urlParam`, and passes the result as props. Only these primitives are seen (a component calling a helper that calls `fetch` is reported at the helper; its callers are reported by `no-glue-via-helper`); `setTimeout` is not flagged. A warning until 2026-12-26T00:00Z, an error from then on. |
| `'@wadeck-app/dsl-renderer/violations/no-glue-via-helper': true` | a business component (same scope and exclusions as `no-glue-in-business`) that imports, by a non-type-only named import from a relative specifier, a binding that reaches one of those primitives: the helper itself (an HTTP client such as `requestJson`), a barrel re-export of it (`export { a } from`, `export { a as b } from`, `export * from`), or a function that calls it, followed to a fixpoint over the checked files. Reported at the import line, with the file and line of the primitive; the file holding the primitive is reported by `no-glue-in-business` only. Declare the request as a `$sources` entry or an action of the YAML view and pass the result or the action runner as a prop. Static: a specifier it cannot resolve in the checked files (`@/` alias, a package) is skipped, a default or namespace import and a binding passed as a value (not called) are not followed. A warning until 2027-01-09T00:00Z, an error from then on. |
| `'@wadeck-app/dsl-renderer/violations/no-css-scope': true` | a module that scopes its CSS. (1) In a `tailwind.config.*`, `build-css.*` or `postcss.config.*` (anywhere in the package, `dsl-components/build/` included; not `node_modules`, `dist`, `generated`, tests): an object property named `important` whose value is not the literal `false` (`important: '.agents-scope'`, `true`, an identifier). (2) In `dsl-components` / `dsl-forks` sources (not tests, stories, generated): an EXPORTED function, class or const named `Scope` or ending with `Scope` or `ScopeFork` (upper-case initial), and an exported `SCOPE_CLASS`; imports (`ThemeScope` of dsl-ui), re-exports and non-exported declarations are not flagged. The module follows the dsl-ui theme and style: remove the scope; if two stylesheets collide, report it to dsl-owner. Parsed with the TypeScript parser, not text. A warning until 2027-01-09T00:00Z, an error from then on. |
| `'@wadeck-app/dsl-renderer/violations/experiment-expiry': true` | a dated experiment marker, in a comment of `dsl-components` / `dsl-forks` sources (not tests, generated, `node_modules`): `// @experiment <kind> <YYYY-MM-DD> <reason>`, the date being the START day (UTC), the reason 20 characters or more. Kinds and life: `probe` 1 day (debug logging), `spike` 2 days (learn whether an approach works), `migration` 7 days (compat code while consumers move to a new API or CLI), `ab-variant` 7 days (UI variants the user compares); it lives to the end of the day start+N (N = its days), so it expires at 00:00Z of the day after. This rule is an ERROR (no grace) for a malformed marker (unknown kind, bad date, start in the future, short reason) and for an EXPIRED one: delete the experiment, or implement the fix at the source (a dsl-view feature or an app-core capability). Comments are read from the syntax tree, not as text. |
| `'@wadeck-app/dsl-renderer/violations/experiment-active': true` | companion of `experiment-expiry`: each experiment marker not yet expired, as a non blocking info naming its kind and expiry. Remove the code or fix it for real before then. |
| `'@wadeck-app/dsl-renderer/violations/experiment-undeclared': true` | companion of `experiment-expiry`: a comment saying `workaround`, `work around`, `hack`, `for now`, `temporary`/`temporarily` or `quick fix` with no `@experiment` marker. Declare it or fix it at the source. A warning until 2027-01-09T00:00Z, an error from then on. |

An older renderer does not export these keys: the runner then stops with the command to update it.

`app-core-cli check` (so `package`, 2026.12.9-306 and later) runs the three rules itself on every module that has components, with no `.violations/config.ts` needed, using the dsl-renderer installed in the module (the `dslLibRules` export; `no-duplicate-of-dsl-ui` also reads its dsl-ui). A finding fails the check (decision of the user: blocking is what makes agents write clean code). The module config is `.violations/config.ts` in the MODULE folder (not the repo root), keys `'@wadeck-app/dsl-renderer/violations/<rule>'` (measured by agent-manager-owner on CLI 306-309). It can only soften a rule, per rule: `{ $severity: 'warning' | 'info' }` or `false` (only `$severity` is honoured, not `$exclude` or `$scopeAdd`); softened, the check prints one warning line per rule with files and counts and does not stop. A module with styled business components fails until it is fixed (a business component without markup, or a fork in `forks/` with a `@fork` block) or softened. Source: app-core-cli `module-authoring.md`, "Rules about the components" (reported by app-core-owner, not re-run here).

### Manifest and dependency tree of a dsl-lib

`generateKnownKeysManifest([componentsDir])` (from `@wadeck-app/dsl-renderer/build/entriesGenerator`) returns, for each registered component of a directory, what a CLI without React needs: `knownKeys`, `allowedChildren`, `category`, `tags`, contexts and `uses`, the components its render calls (its component JSX tags, sorted: the dependency tree an agent reads to know what a component is made of). `known-keys.json` of dsl-ui is produced the same way. A dsl-lib writes the manifest of its own components next to `entries.tsx` (`src/generated/known-keys.json`, committed, a test compares it with a fresh run) so that a check can judge `<module>:<Component>` nodes like the dsl-ui ones. `app-core-cli check` (2026.12.9-303 and later) reads it: components written in the module put it at `src/dsl-components/known-keys.json`; a lib in its own package imported by `src/dsl-components` puts it at `src/generated/known-keys.json` of that package. Without the file `check` still skips the module's own types, with a warning naming both places. Writing the file also switches on the slot checks of the views for those components (`slot-tag-mismatch`): a component whose `@slot tag:atomic, tag:composite, tag:display` now holds a layout or a dialog fails until the slot lists the tag (`tag:layout`, `tag:dialog`).

The manifest lists only the `export function` components that carry `@registryCategory`. A module that registers its components by hand (an `index.ts` of entries, no JSDoc tag) gets an error from `generateKnownKeysManifest` and not an empty `{}` (a `{}` file makes `app-core-cli check` report `unknown-component-type` for every one of them): put `@registryCategory atomic|composite|disposition` on each component, or write no `known-keys.json`. The tag also puts the component in the generated registry, so move the hand entry to it rather than keeping both. The keys are the props of the `<Component>Props` interface, declared in the component file or imported from a relative file (`import type { LogStreamProps } from './LogStreamProps.js'`, one hop, since 497; an interface that is not found leaves only `items`). A component whose YAML keys differ from the props of its React implementation is written as a thin component whose props ARE the YAML keys (annotated, rendering the inner one): the manifest and the renderer read the props, there is no second list of YAML keys to keep in step.

`collectForks(roots)` and `formatForkReport(forks, base)` (same package) list every `@fork` under some folders, grouped by the `@upstream` name: the backlog of dsl-ui, a name asked for by several repositories first.

The rules read `@wadeck-app/dsl-ui/known-keys.json` of the dsl-ui installed in the package, and fail loudly when it cannot be resolved. They report as information while the projects are cleaned up, then move to error.

---

## URL-param-backed components

`$sources` reactively refetches when a `params` value references `$urlParam.<key>` or `$route.<key>` (a source reads `params` from the URL; the source type refetches when a resolved value changes) — but only a real react-router URL change moves a `$urlParam` value. A component makes a click actually cause that refetch by writing the URL itself, via `useUrlParam`/`useOptionalUrlParam` from `@wadeck-app/dsl-ui`:

```tsx
import { useOptionalUrlParam } from '@wadeck-app/dsl-ui';

export function MyWidget({ urlParam, value, onChange }: { urlParam?: string; value?: number; onChange?: (n: number) => void }) {
  const [urlValue, setUrlValue] = useOptionalUrlParam(urlParam);
  const activeValue = urlParam ? Number(urlValue) : value;
  const change = urlParam ? (n: number) => setUrlValue(String(n)) : onChange;
  // ...
}
```

`useOptionalUrlParam(undefined)` returns `[null, noop]` — the component falls back to its own controlled `value`/`onChange` props, no `RouterProvider` needed for that call. Pass a real key — to either `useOptionalUrlParam` or the non-optional `useUrlParam` — and both throw without a `UrlParamContext` provider (i.e. outside `RouterProvider`). Both call react-router's `setSearchParams` under the hood (soft URL update, no reload), so `useSourceLoader`'s reactive watch picks it up.

This is the sanctioned mechanism for any `dsl-ui-*` component accepting a `urlParam: foo` YAML prop — use it instead of hand-rolling react-router plumbing per component. `Pagination` and `PageSizeSelect` are the first two adopters:

```yaml
- $type: Pagination
  urlParam: page        # 0-based, backed by ?page= in the URL
  total: $sources.rows.total
  size: $sources.rows.limit
- $type: PageSizeSelect
  urlParam: size         # backed by ?size= in the URL
  options: [25, 50, 100]
```

Omit `urlParam` to use either component in plain controlled mode (`page`/`onPageChange`, `value`/`onChange`).

**Resetting `page` when a filter changes.** `SearchBar`, `CompactSelect` and `PageSizeSelect` accept `resetUrlParams: [page]`: those keys are deleted in the same URL update as the control's own key (one `replace` navigation, other params kept). Not applied by default, so without it a filter change on `page=3` leaves `page=3` and the table shows an empty page.

```yaml
- $type: SearchBar
  urlParam: event
  resetUrlParams: [page]
- $type: CompactSelect
  urlParam: status
  resetUrlParams: [page]
  ariaLabel: Status
  options: [...]
```

`resetUrlParams` without `urlParam`, or containing the control's own `urlParam`, throws. A custom `UrlParamService` host must honour `set(key, value, { remove })`; `useOptionalUrlParam(key, { resetUrlParams })` is the hook form.

To clear a filter, call the setter with `null`: it deletes the key itself (`useUrlParam` / `useOptionalUrlParam` setters take `string | null`, `UrlParamService.set(key, null)`), so no `?step=` is left behind; an empty string still writes `?step=`. A custom `UrlParamService` host must handle `null` (delete) as well.

**Default shown while the param is absent.** `CompactSelect` accepts `defaultValue`: the option displayed while the URL has no `<urlParam>`. It is only displayed, the URL is not written (unlike `PageSizeSelect`'s `default`, which fills an absent param once on mount), so a source reading `$urlParam.<name>` still sees it absent and applies its own default. A param that is present wins, and whether an empty one (`?name=`) counts depends on the `placeholder`: with one, `?name=` is a choice (what picking the placeholder writes) and the default does not come back; without one no option can represent it, so it is treated exactly like an absent param and the default is shown (without a default, the native first-option display, as before). Ignored without `urlParam`.

```yaml
- $type: CompactSelect
  urlParam: range
  ariaLabel: Period
  defaultValue: 6M
  options:
    - { value: 1M, label: 1 month }
    - { value: 6M, label: 6 months }
    - { value: 1Y, label: 1 year }
```

`defaultValue` should be one of the option values (`""` counts when a `placeholder` is set). A text that is not is still shown, as `Unknown: <value>`, and reported once in development; any other type is ignored and reported.

**Value no option carries.** With `urlParam`, a non-empty value matching no option (hand-edited link, changed options) is shown as an extra disabled option `Unknown: <value>` instead of silently displaying the first option. The empty value keeps its display, and a controlled `value` (no `urlParam`) is unchanged: its options often load later, so the option would flash.

**Remembering the choice (`storageKey`).** `CompactSelect` accepts `storageKey`, a localStorage key; it needs `urlParam` (ignored and reported once in development without it). Precedence: URL param, then stored value, then `defaultValue`.

```yaml
- $type: CompactSelect
  urlParam: range
  storageKey: orders.period
  defaultValue: 6M
  ariaLabel: Period
  options: [...]
```

- **Restore writes the URL.** With the param absent and a stored value that is an option and differs from `defaultValue`, the stored value is written to the URL once (history `replace`, other params kept). Sources reading `$urlParam.<name>` load once without it, then refetch once with it. A stored value equal to `defaultValue` writes nothing.
- **Storage mirrors the URL value.** An option is stored (also when it comes from a link); the empty text (`?name=`) depends on the `placeholder`: with one it is a choice, shows the placeholder, removes the entry and is never stored or restored; without one it is not a choice and is treated exactly like an absent param (the stored option is restored to the URL, the entry is kept); any other text is shown as `Unknown: <value>` and leaves the entry alone. Every user change writes both. Removing the param from the URL later restores the stored choice again; pick an option to replace it.
- **Format.** The raw option value under exactly the key you gave, no prefix or JSON: the host can read, write or clear it. Pick a key unique to the select (`orders.period`), since any other code using the key shares it.
- **Other tabs.** A `storage` event storing an option updates the select and the URL.
- **Failures.** A stored text that is not an option is ignored, reported once in development naming the key, and left in place. A localStorage that throws (private mode, quota, disabled) is reported once in development and the select keeps working from the URL alone. No `window`/`localStorage`: nothing is read or written. `storageKey` must be a non-empty text; another type is ignored and reported (`null` means no value).

**Several values: `CompactMultiSelect`.** A `filtersTop` filter that takes several values (same `sm` toolbar scale as `CompactSelect`). With `urlParam: status` the URL holds `?status=available,loaned` (absent or empty means no filter), so a source filters with `params: { status: $urlParam.status }` and the server splits on the comma. An option value must not contain a comma (reported). A value in the URL that no option carries stays in the list as a checked `Unknown: <value>` row, so it can be removed. No `storageKey`.

```yaml
filtersTop:
  - $type: CompactMultiSelect
    urlParam: status
    resetUrlParams: [page]
    size: sm
    ariaLabel: Status
    placeholder: All statuses
    options: [{ value: available, label: Available }, { value: loaned, label: Loaned }]
```

---

## Generated files

Both files are auto-generated at `vite dev` / `vite build` start and committed to the repo.

| File | Generator | Do not edit |
|------|-----------|-------------|
| `src/generated/entries.tsx` | `entriesGenerator` | ✓ |
| `src/generated/page-types.ts` | `pageTypesGenerator` | ✓ |

dsl-renderer generates nothing else — in particular, not the app shell. `App.tsx` (routes, nav, layout) is hand-written by the consumer and lives at `src/App.tsx`, importing `@wadeck-app/dsl-renderer`/`@wadeck-app/dsl-ui` as plain bare package imports (no aliases, no relative paths into these packages) — confirmed in `orch-app`, `dsl-library-app`, `dsl-agent-fleet-app`. If an app adds its own local, unpublished generator for its App.tsx (e.g. `dsl-wdrive-app`'s `appGenerator.ts`), that output belongs under `src/generated/` too, for the same "do not edit" signal — it's an app-specific extension, not something dsl-renderer provides.

---

## Compiled DSL artifacts and check-dsl CI

`compileDslDocument`/`compileDslPagesDir` (from `@wadeck-app/dsl-renderer/build/dslCompiler`, Node-only) pre-parse a page's YAML and run the DSL's *static* checks — unknown `$type`, unknown `$`-directive, unknown key, `nodeSchema` failures — ahead of time, so a broken page fails CI instead of showing a red error box to a user.

Unknown keys (`unknown-key`, error) come from `knownKeys` on each generated registry entry: the keys the render actually reads (`children` props are read from `items`). A registry entry without `knownKeys` (hand-written, or generated by an older `entriesGenerator`) yields an `unchecked-keys` warning instead of a silent skip.

The same check runs in `DslRenderer` in development (same `NODE_ENV` guard as the unknown-`$`-directive alert), for pages that run without the compiler: a `console.warn` naming the component, the key, a suggestion (`children` -> `items`, closest known key) and the known keys, plus the keys of `itemKeys` props such as DataTable `columns`. It never changes what renders. Runtime has no node path, so a warning appears once per component type + key per page load; a hand-written entry without `knownKeys` gets one "keys not checked" line per type. Both checks share `src/nodeKeyCheck.ts`.

Shape errors, all `error`, all because the node would render nothing:

| Code | Meaning |
|---|---|
| `invalid-node` | A slot item (or the whole page, e.g. an empty file) is not a map. |
| `missing-type` | A map in a slot, or the page itself, has no `$type`. |
| `invalid-slot` | A slot (`items`) is neither a list nor an expression string; `items:` with nothing under it counts. |
| `unchecked-component-type` | warning | `skipType` skipped this type: its keys, children and contexts are NOT checked. Said once per type; give its keys in the manifest to have it judged. A host that skips the components of other modules must turn this into its own explicit issue (no silent skip). |

Placement constraints a component declares, checked from the registry entry (the shipped `known-keys.json` carries them too: `category`, `tags`, `requiresContext`, `providesContext`):

| Code | Severity | Meaning |
|---|---|---|
| `slot-tag-mismatch` | error | A child sits in a slot whose `@slot tag:x` list contains none of the child's `@registryTags` or its category (a button in `Form.fields`). A slot with no tag, an expression string, and a child whose entry has neither category nor tags are not judged. |
| `missing-context` | warning | A component needs a context that a registry component provides (`ButtonSave` needs `FormContext`, from `Form`) and has no such ancestor. Only a warning: `requiresContext` comes from `useContext` calls, so it also lists optional contexts, and an app may provide one (`RouterContext`) that its views never contain. |
| `missing-prop-group` | error | A component that needs one of several alternatives (`SearchBar`: `urlParam` or `bind`) has none of them written, so it would fail to render. Declared by `@requiresOneOf urlParam | bind` on the component (alternatives split on `|`, props of one alternative on `+`; list what a YAML author can write). `placement: 'warning'` downgrades it while a module is migrated; a node with `$extends` is not blamed. |
| `missing-host-context` | warning | A prop value that only works with something the HOST provides (`PageHeader` `placement: trail` needs `HeaderActionsContext`, the shell's header slot) while the host declared its contexts (`providedContexts`) without it. Declared by `@requiresContextWhen <Context> prop=value`. Judged only when `providedContexts` is given; an `$expression` value is not judged. `HOST_CONTEXTS` (exported by `@wadeck-app/dsl-ui`) is the list of context names a host can offer, readable offline by a module's build or test. |
| `unknown-source-key` | error | A `$sources.<name>` entry has a key its source type does not list in `specKeys` (besides `$type` and `params`): it does nothing. A source refetches only through a `params` value (see "URL-param-backed components"). |
| `untyped-source` | error | A `$sources` entry has no `$type`: the untyped url form was removed. |
| `untyped-action-url` | error | An `$actions` entry without `$type` carries a `url`. A url-less entry (`resultKey`, `clear`) stays valid. |
| `untyped-query` | error | A `$queries` entry has no `$type`. |
| `brains-removed` | error | The page declares `$brains`, which was removed (the runner throws on it too). |
| `unknown-reload-source` | error | `reloadSources: [x]` of an `$actions` entry names an `x` that is not in `$sources` (typo: nothing is reloaded). |
| `host-contexts-unchecked` | warning | A node needs a host context (`@requiresContextWhen`) and the compiler got no `providedContexts`, so it could not judge it: a pass is never silent. Pass the shell's contexts (names of `HOST_CONTEXTS` from `@wadeck-app/dsl-ui`). |

A misplaced child blocks by default: that is the point (a plain button in an `ActionBar`, where the design wants an `ActionButton`). To migrate an existing app module step by step, pass `{ placement: 'warning' }` to `compileDslDocument` / `compileDslPagesDir` (or `findUnknownKeys`): the same finding is reported as a warning that says it will become an error, and the page compiles. Remove the option once the warnings are fixed; it is not a place to stay. `{ providedContexts: ['ToastContext'] }` declares the contexts the app shell provides around its views, so `missing-context` does not report them. A provider with no slot for nodes (`RouterProvider`) is treated as app-level and is never expected in a view.

The `@slot` vocabulary is kept honest by `slotVocabulary.test.ts` in dsl-ui: every tag a slot allows must be a tag or the category of at least one component, so a slot can never be declared against a word nothing carries (it used to name `btn`, `display` and one app's page tags). The container slots (`PageContent`, `Section`, `Card`, `HorizontalStack`, `VerticalStack`, `Dialog`, `Collapsible`) take the three categories, i.e. any component.

An invalid YAML file makes `compileDslDocument` throw `[dslCompiler] <file>: invalid YAML - …` (the file name js-yaml does not give). `$actions` keys the compiler does not know are `unknown-action-key` errors.

Build-time generators (Vite plugins) fail or warn loudly instead of skipping:

- `entriesGenerator` warns when a configured package has no components directory, and when a page `$type` matches no scanned component (ignore it for components you register by hand; `ExtensionSlot` and `<module>:<Name>` are not reported). Test, spec and stories files are never scanned.
- `routesGenerator` fails when two page filenames map to the same import identifier (`a-b.yaml`, `a_b.yaml`).
- `dsl.config.yaml` that is invalid YAML or not a map fails with its path. A `contracts` package installed under the app's `node_modules` is imported through its `package.json` entry (`exports["."]` import/default, `module`, `main`).
- Hot updates regenerate files on Windows too: the watched-path check normalises separators and drive-letter case.

Not checked at compile time (need runtime `$sources` data): `ctxSchema`, and whether `$context.expose` references a ctx key that actually exists. `DslRenderer.tsx` still checks both of these at render, in dev, regardless of whether the page was compiled.

### `scripts/check-dsl.ts` (consuming app, not shipped by dsl-renderer)

```ts
import path from 'path';
import { compileDslPagesDir } from '@wadeck-app/dsl-renderer/build/dslCompiler';
import { appRegistry } from '../src/registry.js';

const { results, hasErrors } = compileDslPagesDir(path.join(__dirname, '../src/dsl/pages'), appRegistry);

for (const artifact of results) {
  for (const d of artifact.diagnostics) {
    console[d.severity === 'error' ? 'error' : 'warn'](`${artifact.sourcePath} ${d.nodePath} [${d.code}] ${d.message}`);
  }
}

process.exit(hasErrors ? 1 : 0);
```

Wire it into CI as its own step, e.g. `"dsl:check": "tsx scripts/check-dsl.ts"` in `package.json`, run before `npm run build`. There is no Vite plugin wrapper for this — it's a plain Node script, same model as `pageTypesGenerator` but invoked standalone instead of from `vite.config.ts`.

### Validating without a registry (CLIs)

A tool with no React and no generated `entries.tsx` can check built-in keys from the manifest shipped by `dsl-ui`:

```ts
import manifest from '@wadeck-app/dsl-ui/known-keys.json' with { type: 'json' };
import { findUnknownKeys } from '@wadeck-app/dsl-renderer/build/unknownKeys';

// skipType: app-local `<moduleId>:<Name>` components are not in the manifest.
const diagnostics = findUnknownKeys(parsedYamlDoc, manifest, { skipType: (t) => t.includes(':') });
```

The manifest has keys only, no prop-value schemas (zod schemas do not survive JSON, and a JSON Schema round trip would lose refinements). To also judge literal prop values (`invalid-prop-value`, `missing-required-prop`), attach the schemas the package already exports; `DslKeysEntry` accepts a `propSchema`:

```ts
import * as schemas from '@wadeck-app/dsl-ui/src/schemas/generated-node-schemas.ts';

const withSchemas = Object.fromEntries(
  Object.entries(manifest).map(([name, entry]) => [name, { ...entry, propSchema: (schemas as Record<string, any>)[`${name}NodeSchema`] }])
);
findUnknownKeys(parsedYamlDoc, withSchemas, { skipType: (t) => t.includes(':') });
```

Checked against the real manifest: 89 of 91 components have a schema; the rest are checked for keys only.

`findUnknownKeys` is the same walk `compileDslDocument` uses (a registry is also a valid manifest). It throws when given a generated registry loaded under `NODE_ENV=production` (production entries carry empty `knownKeys` lists): run the check with `NODE_ENV=development`, or pass the manifest. `known-keys.json` is regenerated with `npm run generate-known-keys` in `packages/dsl-ui`; a test fails when it is stale.

Unknown icon names (`unknown-icon`, error) are checked statically: a prop that takes an icon name from YAML carries `@iconProp` in its JSDoc, the manifest lists it under `iconProps`, and `findUnknownIcons(doc, manifest, { iconNames, closest })` from `@wadeck-app/dsl-renderer/build/unknownIcons` reports each name outside `iconNames` with the closest names. Pass `ICON_NAMES` and `closestIconNames` of the installed `@wadeck-app/dsl-ui`. Expressions (`$sources...`) and types absent from the manifest are skipped; an empty `iconNames` throws. Tag your own component's icon prop the same way.

### Example: a page with an error

```yaml
# src/dsl/pages/items.yaml
$type: DataTbale        # typo — not a registered component
rows: $sources.items
```

```
src/dsl/pages/items.yaml $ [unknown-component-type] Unknown component type: DataTbale
```
Exit code `1`, build fails before deploy — instead of every user who opens this page seeing the red error box.

### Consuming a compiled artifact at runtime (optional)

`GenericPageRunner` accepts a pre-compiled artifact instead of `yamlText` — skips the per-mount YAML parse:

```tsx
import compiled from './dsl/pages/items.compiled.json';  // produced by your own build step from compileDslDocument()
import { GenericPageRunner } from '@wadeck-app/dsl-renderer';

<GenericPageRunner compiled={compiled} registry={appRegistry} sourceTypes={sourceTypes} actionTypes={actionTypes} />
```

Rules enforced by `GenericPageRunner` itself:
- Neither `yamlText` nor `compiled` passed → throws (programming error).
- `compiled.formatVersion` doesn't match the installed `@wadeck-app/dsl-renderer`'s `COMPILED_DSL_FORMAT_VERSION` → throws (artifact shape may be incompatible).
- `compiled.registryFingerprint` (from `computeRegistryFingerprint(appRegistry)` at compile time) doesn't match the current registry's fingerprint → `console.warn`, unconditionally (also in production), then renders anyway. This means an artifact compiled against an older/different registry is never silently stale — it warns every time, every environment, until recompiled.

The fingerprint is a structural hash (component names, categories, presence of `nodeSchema`/`ctxSchema`, `allowedChildren` keys) — best-effort drift detection, not a content hash of what's inside a schema. Changing what a `nodeSchema` validates internally, without adding/removing it, won't change the fingerprint or trigger the warning.

Packaging/distributing a `.compiled.json` artifact (zip, install, versioning) is **not** covered by dsl-renderer — that's app-core's domain. This only defines the artifact format and the two consumption points (`compileDslPagesDir` at build time, `compiled` prop at render time).

---

## A/B experiments in views (`AbTest`, `AbExperiments`)

A view declares a test with the `AbTest` node; the host mounts ONE dock for all of them.

```yaml
$type: AbTest
id: tab-style            # letters, digits, _ and -; names localStorage `ab.<id>` and the URL parameter
label: Tab style         # row name in the dock
initial: pill            # reference variant; must be a key of `variants`
variants:
  pill: { label: Pill, hint: Tinted pill behind the active tab., view: { $type: Tabs, ... } }
  ring: { label: Ring, hint: Outline ring around the active tab., view: { $type: Tabs, ... } }
```

Host (once, near the root; React, not YAML):

```tsx
import { AbExperiments } from '@wadeck-app/dsl-ui';
<AbExperiments enabled={settings.experiments}>{app}</AbExperiments>   // `tests={[...]}` adds useAbTest tests to the same dock; `align="start" | "end"` moves it off the centre of the bottom edge (default `center`)
```

| Situation | Behaviour |
|---|---|
| `enabled` false, or omitted outside a development build | Every `AbTest` renders `initial`. Storage and URL are never read. No dock. |
| `enabled` true | Chosen variant renders; choice kept in `localStorage ab.<id>`; `?ab.<id>=<variant>` wins for that page load without being stored; other tabs sync. |
| No `AbExperiments` in development | Stored choice applies, nobody can change it; warned once. Outside development: `initial`, silent. |
| Same id, identical declaration, in two places | One dock row, one choice (e.g. a repeated widget). |
| Same id, different declaration (or same id as a host `useAbTest`) | `console.error` naming the id; the second is not in the dock. |
| Bad declaration (unknown `initial`, no variants, variant without `label`/`hint`/`view`) | `console.error` plus an `alert` box, never a guessed variant. |
| `AbTest` inside a variant | Allowed, with its own id; its row exists while its variant is shown, listed ABOVE the row of its parent (the dock grows upwards, so the clicked row does not move). |
| `AbExperiments` inside `AbExperiments` | `console.error`; only the outer dock exists. |

- `enabled` may turn on after the first render (a setting fetched from the server): the fold state, the hidden rows and the stored choices are read at that moment, so a reload keeps them.
- Host tests declared deeper than the `AbExperiments` mount: call `useRegisterAbTests([test, ...])` where `useAbTest` is called. A new array each render is fine; rows are removed on unmount or when a test leaves the array. Same duplicate-id rule as above; without `AbExperiments` it warns once in development.
- Folding the dock (`AbDock` and `AbExperiments`): the chevron on its top edge, or Escape while the focus is inside it, folds it into an `A/B (N)` pill (N counts every test, hidden rows included); the pill unfolds it. Choices stay applied while folded. State in `localStorage ab.collapsed` (`open` / `collapsed`), synced across tabs; an unknown stored value warns `[ab]` and stays open. Escape elsewhere on the page does nothing.
- Dock layout (`AbDock` and `AbExperiments`): never wider than the window; a row is one line that never wraps (any number of choices, cells keep their natural width) and scrolls sideways; the chosen option is scrolled into view on change, on resize and when the pointer leaves a row the user scrolled. Below 640px the label is cut at 6rem (full text in its tooltip), the label column has no minimum and the dock keeps 0.5rem at each side; the dock never goes under a side menu (`--ab-dock-inset-left` / `--app-shell-menu-width`), so its width is the window minus that inset, the paddings and the copy button. Labels are `text-xs`, options `text-sm` (32px targets). The hint of an option or action is the `Tooltip` of its button (hover after the default delay, keyboard focus at once), the same card as the test name's, and stays the option's `aria-describedby` (the `title` stays). While shown (or folded), the dock appends a spacer of its height to the page flow so the end of the page stays reachable; it only helps when the document scrolls, an app with an inner scroll container must leave the room itself.
- The build-time check (`compileDslDocument`, `findUnknownKeys`) walks `variants.*.view` and rejects unknown keys at both levels (`mapSlots` metadata, from `@mapSlot view` on the prop). It does not check that `initial` is a variant; the renderer does.
- Non-initial variants ship in the view: nothing confidential in them. `enabled` hides the tool, it does not shrink the bundle.
- Needs `@wadeck-app/dsl-renderer` and `dsl-ui` generated registries from the same release: an older generator lacks `mapSlots`, so the nested views go unchecked without a message.
- A module that uses `AbTest` in its views must declare a `dslLib.shared` range on `@wadeck-app/dsl-ui` that excludes shells without it (see app-core `module-authoring.md`).

## Chart

```yaml
$type: Chart
data: $sources.series
xAxisKey: ts
xAxisType: time          # real timestamps; `category` shows the value as is
xFormat: time            # date (default) | time | datetime; language, clock and zone of the date settings (see Dates); warns on `category`
yFormat: number          # bytes (DEFAULT) | number
yUnit: "%"               # optional suffix on every Y tick and tooltip value
variant: sparkline       # default | sparkline
showLegend: false        # default true; false for sparkline
height: 80
series:
  - { key: events, name: Events, type: bar, yAxisId: left }   # no `color` -> theme palette
```

- `yFormat` defaults to `bytes` (1753 -> "1.7 KB") because byte charts exist (wdrive disk usage). A count must set `yFormat: number` (1753 -> "1.8K", locale-aware). Bytes ticks use the same formatter as the `bytes` table column: values under 1 KB now read "512 B" (they were bare "512"), `TB` exists, negatives scale ("-2.0 KB"), and 1048575 reads "1.0 MB" instead of "1024.0 KB".
- `sparkline` = no grid, no axes, no legend, tooltip kept, tight padding; the series still bind to their axes, which are only hidden.
- A series without `color` takes the next entry of a theme palette (`--color-primary-solid`, then success, warning, danger, purple, cyan, orange), so it follows light and dark. An explicit `color` is used as is.

## TimeSeriesChart and TimeBrush

New nodes next to `Chart`; `Chart` is unchanged. Use `TimeSeriesChart` when the x axis is a timestamp and the reader should pan and zoom, several charts must line up, or the data has gaps, bars, zones or a second scale. Keep `Chart` for category axes, sparklines, byte values and a one-off chart.

```yaml
- $type: TimeBrush                      # overview strip + zoom buttons, optional
  data: $sources.series.rows
  valueKey: a
  kind: line                            # line (default) | bars (one tick per row with a value)
  syncGroup: page
- $type: TimeSeriesChart
  title: Temperature
  data: $sources.series.rows            # rows: { t: <ms timestamp>, a: 20.5, ... }
  xKey: t                               # default t
  syncGroup: page                       # charts and brushes with the same group share one time window
  gapDashAfterDays: 2                   # a segment between two values further apart is dashed (absent = never)
  xFormat: date                         # date (default) | time | datetime
  yUnit: deg
  series:
    - { key: a, name: Series A, width: 1.5, dots: 3, detailKey: note }                 # no `color`: next theme palette colour
    - { key: b, name: Series B, kind: area, axis: right, color: "var(--color-danger)" }  # right axis: marginRight >= yRightAxisWidth
    - { key: end, fromKey: start, name: Span, kind: bar }                              # floating bar; kind: bar alone grows from 0
  bands: [{ from: 18, to: 22, color: "var(--color-success)", opacity: 0.12 }]
  rangeAreas:                           # edges from row fields; a missing lowKey / highKey is the edge of the axis
    - { highKey: low, name: Below, color: "var(--color-danger)", legend: false }
```

- Props: `data`, `xKey`, `domain` (`[min, max]` ms), `series`, `bands`, `rangeAreas`, `legendItems`, `gapDashAfterDays`, `syncGroup`, `title`, `height` (220), `yUnit`, `yFormat` (`number` | `clock`: hours of the day shown `HH:MM`, `+1` after midnight), `yDecimals`, `yIncludeZero`, `yAxisWidth` (56), `marginRight` (16), `emptyMessage`, `xFormat`, `yRight*`. `series`, `bands`, `rangeAreas` and `legendItems` resolve expressions inside their maps (`name: $sources.x.label`).
- Series: `key`, `name`, `color`, `width`, `dots`, `pointColorKey` (row field with the dot colour), `detailKey` (row field with a tooltip line), `gapDash`, `legend`, `kind` (`line` | `area` | `bar`), `fromKey`, `decimals`, `showValue`, `axis` (`left` | `right`).
- `initialWindow: [from, to]` (ms; on the chart and on the `TimeBrush`): the window the group opens on while `domain` stays the whole extent, so a period select (1 month ... all) is only the starting zoom and the user can still zoom out to everything. Applied on mount and again when its two numbers change; clamped to the extent; absent or null = the whole extent. Pan, zoom and brush in between are kept (the same value passed again by a re-render or another chart of the group never resets them); reset (button, key `0`, double click) goes to the whole extent. Not two finite numbers with from < to: ignored, one development warning.
- Stacked charts with the same `yAxisWidth` and `marginRight`, and the `TimeBrush` given the same two values, line up to the pixel; a right axis is drawn inside `marginRight`.
- Window: drag = pan, Ctrl or Cmd + wheel = zoom, double click = whole period; the plot is focusable (arrows pan, `+` and `-` zoom, `0` resets). Zoom stops at 7 days (or the whole period when shorter).
- Dates (see "Dates"): ticks, tooltip heading and brush label go through the date settings, so language, clock (24h / 12h) and time zone follow them. `time` shows the clock only, but the first tick and every tick that starts a new day (in the settings' zone) also carry the date. The tooltip heading always has the date. `yFormat: clock` is a plain `HH:MM` of a number of hours and ignores the clock setting.
- Window state lives in a module-level store, one group per `syncGroup` name, dropped when its last chart or brush unmounts. Two page runners on one page share a group name unless each is wrapped in `TimeSeriesSyncProvider` (React) or uses different names.
- Accessibility: the plot is a `role="img"` labelled with a summary of the visible window (latest, min, max, count per series) and described by the keyboard hint; the legend markers are hidden from assistive technology.
- Odd input: props the component cannot use (no series, a right-axis setting without a right series, a `marginRight` under `yRightAxisWidth`, a bad `domain`) show an inline `role="alert"` naming the fix, plus one development warning; odd data (null, NaN, text, unsorted or duplicate x, a missing key) is skipped, and no row shows `emptyMessage`.
- Not in `TimeSeriesChart`: category axis, `variant: sparkline`, `fill`, byte ticks. Y tick numbers are plain numbers (no locale grouping).

## Filling a dashboard tile

A dashboard tile is a box of fixed height; the widget has to take it, whatever its content. `fill: true` (default `false`) on `VerticalStack`, `HorizontalStack`, `Card`, `Section`, `ScrollArea`, `StatTile` and `Chart` makes that element take the room its parent gives (`h-full min-h-0 flex-1`): inside a flex parent it takes what its siblings leave, otherwise 100% of the parent height.

```yaml
$type: Card
fill: true
items:
  - $type: VerticalStack
    fill: true
    gap: gap-2
    items:
      - { $type: StatTile, label: Last hour, value: $sources.stats.lastHour, compact: true, nowrap: true }
      - $type: Chart
        fill: true                 # the plot takes what the stat tile leaves
        data: $sources.stats.perHour
        xAxisKey: hour
        xAxisType: category
        yFormat: number
        series: [{ key: events, name: Events, type: bar }]
```

- The chain must be unbroken from a box with a DEFINITE height: the host gives the widget root a container with a height (`h-full` up to the tile, or a fixed height), and every container between the tile and the element that fills sets `fill` itself. One container without it and the elements below revert to their content height.
- `DslRenderer` adds no element between a container and its children, so `fill` on a child acts on the container you wrote.
- `Chart` keeps a floor under the room it is given: `height` when set, otherwise 64px. A tile shorter than the floor clips the chart (the card has `overflow-hidden`) instead of drawing a 0px chart; set `height` to change the floor. Without `fill`, `height` is the exact plot height (default 300), unchanged.
- `HorizontalStack` stretches its UNWRAPPED children vertically only with `align: items-stretch`. With `fill: true`, the wrapper of every item that has an `itemSizes` entry stretches to the row by itself and hosts its child as a column, so a `fill` child grows there whatever `align` is. Without `fill` on the row the wrappers keep only their width classes.
- `Card` with `fill`: the body grows between header and footer and is itself a column, so a `fill` child inside it stretches. `ScrollArea` with `fill` scrolls its content inside the room left.
- `DataTable` with `fill`: the table takes the tile height; filters, header row and a `bottom` batch bar keep their height, and the rows scroll in the room left under a header row that stays on screen (one scroll box for both axes, so the header follows a horizontal scroll). While it scrolls the box is a keyboard-reachable region named "Table rows"; a table that fits gets no tab stop. Skeleton rows are clipped, not scrolled. An empty result centres its message in the room under the header. Rows never stretch to share the height: a table with fewer rows than the tile can show keeps blank space under its last row, which `fill` cannot remove (give the tile a second element under the table, or a smaller tile).
- Only the boolean `true` switches it on; `fill: "yes"` is ignored (with the usual schema warning in development).
- `StatTile`: `nowrap: true` keeps the figure, unit included ("68.6 kg"), on one line and cuts it with an ellipsis (the full text is the tooltip); `compact: true` uses tighter padding and a smaller figure. Both default to `false`: a long text value still wraps.

## DataTable columns

```yaml
$type: DataTable
columns:
  - { field: event, label: Event, mono: true, truncate: true }          # ellipsis + full text as tooltip
  - { field: state, label: State, nowrap: true,
      badge: { completed: success, failed: danger, pending: warning } } # cell value -> Badge variant
  - { field: at, label: At, format: datetime }                          # datetime | date | time | bytes | ms, or a format the app registered
  - { field: tries, label: Tries, width: 12, sortable: true }           # width in Tailwind units (12 = 3rem)
  - { type: actions, items: [{ label: Clear, action: clearEntry, variant: danger-outline, condition: "!locked" },
                             { label: Push test event, action: push, icon: rocket }] }  # icon: icon-only button, label = name + tooltip
  - { field: seen, label: Seen, title: "Last seen {lastSeenAt}" }        # cell tooltip from the row
  - { type: link, to: "/modules/flow/executions/{executionId}", icon: external-link,
      label: Open details, position: start }                              # icon-only link, rows stay non-clickable
  - { field: event, label: Event, href: "/modules/queue/history?event={event}" }  # the cell value is a link
```

- Column keys: `field` (alias `key`), `label`, `width`, `truncate`, `nowrap`, `mono`, `muted`, `sortable`, `format`, `dateStyle`, `badge`, `href`, `external`, `title`. Actions column: `type`, `items`, `width`; item keys: `label`, `action`, `variant`, `condition`, `icon`. Link column: `type`, `to`, `label`, `icon`, `position`, `external`, `width`.
- Any other column key is an error: `compileDslDocument` / `findUnknownKeys` report it with the column path, and `DataTable` logs it once with `console.error`. Earlier versions dropped everything but `field`/`label` silently, so `width`, `truncate`, `mono`, `muted`, `format` and `sortable` start taking effect on pages that already declared them.
- An actions column is `type: actions`. `$type: actions` (older wdrive pages) was never recognised: the column rendered as an empty data column; it is now reported.
- Default wrapping is unchanged: a plain column breaks anywhere (`break-all`). In a narrow container use `nowrap` (never wraps, the column widens), `truncate`, or `width`.
- `badge`: values missing from the map stay plain text; a variant other than `default | primary | success | warning | danger | info` logs an error and shows the neutral variant.
- `format: datetime | date | time` follows the date settings (see Dates); `dateStyle: short | medium | long` (default `short`) sets the length. Every date cell's tooltip is the exact timestamp; an explicit `title` wins. App-specific formats (an HTTP status swatch, an expiry countdown) are registered by the app before its first page renders: `registerColumnFormat('httpStatus', (value, row) => <MyStatusBadge status={Number(value)} />)`, then `format: httpStatus` in YAML. Registering a built-in name or a malformed name throws; registering a name twice replaces the renderer; an unregistered name logs the supported formats and shows the plain value. Same rule for filters: a non-equality rule such as an HTTP status family (`4xx`) is the app's, registered by its filter component with `registerFilterPredicate`.
- Action item `icon` is a name from the icon vocabulary (below). The button is icon-only: `label` stays its accessible name and tooltip, and `variant`, `condition`, `confirm` (on the `$actions` entry) and the per-row busy spinner work as for a text button. An item without `icon` renders a text button and logs a warning.
- `title` fills `{field}` from the row's own fields as plain text (no encoding) into the cell's tooltip. Any placeholder without a usable value (missing, empty, null, an object) means no tooltip and no error; an explicit title wins over the one `truncate` derives from the cell text. A tooltip is not keyboard-reachable: never put essential information only there.

Icon vocabulary (`icon:` of an action item, link column, `StatTile`/`Badge` links): `archive`, `arrow-right`, `check`, `chevron-right`, `copy`, `download`, `external-link`, `eye`, `file-text`, `info`, `link`, `list`, `pencil`, `play`, `plus`, `refresh-cw`, `rocket`, `rotate-ccw`, `search`, `send`, `trash`, `x`. An unknown name logs an error listing them and shows `external-link`.

## Removable `Badge`

```yaml
$actions:
  leaveSudo: { url: POST /api/sudo/leave }
...
- { $type: Badge, label: Sudo, variant: danger, tone: subtle, onRemove: $leaveSudo, removeLabel: Leave sudo mode }
```

`onRemove` takes a page action (`$name`) or, in React, a function. The badge is outlined by an inset ring in its variant colour (same height as other badges); the cross becomes a solid disc on hover and shows a focus ring on keyboard focus. `title` sets one tooltip for the whole badge. `removeLabel` defaults to `Remove <label>`. Combined with `href` the cross is not shown and an error is logged.

## Links: `StatTile`, `Badge`, `DataTable`

```yaml
- { $type: StatTile, label: Failed (24h), value: $sources.stats.failed, href: "/modules/queue/history?status=failed" }
- { $type: Badge, label: Relay connected, variant: success, href: /modules/queue/webhooks }
```

- `href` makes the whole tile or badge a real `<a>`: router navigation without a page load, middle-click, new tab and copy link work. The `aria-label` is `label: value` (tile) or the badge label. Without `href` nothing changes.
- An internal target must be an absolute app path with a single leading `/`. `external: true` opens an `http:`, `https:` or `mailto:` URL in a new tab with `rel="noopener noreferrer"`.
- A target that breaks these rules (`javascript:`, `data:`, `//host`, a relative path) is ignored: the non-link form renders and an error is logged once naming the component.
- Table templates (`to`, column `href`, and `navigateTo`) fill `{field}` from the row's own fields, percent-encoded (an id `a/b?c` stays one segment). A row whose placeholder is missing or empty gets no link (plain value, or no icon) and an error is logged once with the row's keys; there is never an empty path segment. A `navigateTo` row click with a missing field does nothing and logs the same error, instead of opening a half-filled path.
- A template that is just one placeholder (`navigateTo: '{href}'`, `to: '{href}'`, `{url}`) takes the whole target from the row, unencoded; internal targets must still be an absolute app path (not `//host`), and `external: true` targets are scheme-checked (http, https, mailto). Earlier versions spliced `navigateTo` values unencoded: pre-encode nothing, or the value is encoded twice.
- Link column `icon`: a name from the icon vocabulary above (`external-link` by default). `label` is required (accessible name and tooltip; "Open" is used with a warning when missing).
- `position: start` places the link right after the expansion chevron; link clicks do not trigger row clicks.
- Registries generated before this version do not know the new keys: regenerate `entries.tsx` and restart the dev server fully.

### `ExternalSvgLink` (React only)

Not in the YAML registry: it only exists inside an `<svg>` you draw. Import `ExternalSvgLink` from `@wadeck-app/dsl-ui`. For a link in text, use `Link` with `external`.

- Wraps a shape (a mark of a chart) in an anchor that opens an `http:`, `https:` or `mailto:` URL in a new tab with `noopener noreferrer`. It is built on `AppLink`; a keyboard focus ring is drawn on the anchor.
- `label` is the accessible name (required); " (opens an external page)" is added, because a mark cannot hold an icon.
- Any other target (`javascript:`, an app path, a relative path) or a missing label is reported once and the shape is drawn without a link. An empty `href` draws the shape without a link and reports nothing.

### Chart building blocks (React only)

Primitives for drawing a chart yourself, with the look and the tooltip of `Chart`, `TimeSeriesChart` and `SparklineView` (same card, same layer, same palette scope). Not in the YAML registry. Import from `@wadeck-app/dsl-ui`. Colours are CSS colours or theme variables; the caller formats every text.

- `ChartFrame`: the box around a drawing. Props: `hover` (from `useChartHover()`), `note` (above), `legend` (under), `frameRef`, `className`, `style`. It clears the hover when the pointer leaves and shows the tooltip (a portal in the theme scope of the frame, internal: it cannot be placed elsewhere). It does not measure itself: give `frameRef` the ref of `useElementWidth` and pass the width to the drawing.
- `useChartHover()`: `{ hi, tip, stop(index, lines), over(index, lines), focus(index, lines?), leave }`. Spread `stop(i, ['Title', 'Detail'])` on a mark: it becomes a focus stop, described by the tooltip, that lights its column and opens the tooltip on hover and on focus (first line is the title). `over` and `focus` are the two halves of it for a mark that is not a focus stop.
- `chartMarkProps({ label, onOpen, focusable, role })`: props that make an SVG mark reachable without a mouse. `label` is required (a focus stop with no name says nothing; an empty one is reported). `onOpen` makes a link (Enter opens it); `focusable` makes an image. Combine it with `hover.stop` for the tooltip.
- `ChartSvg`: the `<svg>`. With `label` it is an image (`role="group"` on request); without, it is hidden from a screen reader. `decorative` overrides.
- `ChartAxisText`, `ChartYGrid`, `ChartHitArea`, `ChartHoverBand`, `ChartLegend`: axis label, grid lines with labels (`ticks` that is not a list is reported), invisible hover rectangle, hover band, legend. `ChartLegend` takes `items: [{ text, color?, shape?, title? }]` (data, so an entry cannot sit outside a legend) and draws the same marker as the charts (`shape`: bar, area, line, dot, range); an entry without a `color` has no marker.
- `BoxGlyph`: a box-and-whisker glyph for an `<svg>`. `stats` is `{ p10, p25, median, p75, p90 }`, finite and in order (else nothing is drawn and the cause is reported); the caller gives `scale` (value to pixel), `orientation`, `center` and `thickness`. Optional: `outliers`, `dashed`, `className` (Tailwind fill and stroke classes written in full), `title`, `format` + `subject` (one tooltip per part for the mouse; the glyph is named with the five numbers, so the keyboard reads the same), `minLen`.

## `Gantt`

React-only (not in the YAML registry: its data is an array of records). Import `Gantt` and the types `GanttData` and `GanttRecord` from `@wadeck-app/dsl-ui`. It follows `Chart`: `data` is an array of records read through key props, `undefined` means loading (skeleton), an empty array shows `emptyMessage` (default "No data"), it is drawn in the card of `Chart`.

- One record per bar: `{ row, start, end, variant?, tone?, color?, endText?, title? }`. `rowKey`, `startKey` and `endKey` name the fields when yours differ. Rows are listed in the order their first record appears.
- `variant: 'outline'` is a dashed reference span behind the solid bars of its row. `tone: 'danger'` paints the bar in the danger colour. Without `color` a bar takes the first colour of the theme palette.
- The solid bar that ends last closes its row: only it writes its `endText`, and a cross before it when it is `danger`. Another `endText` in the row is reported and not drawn.
- The axis is a number: `min` (default 0), `max` (default: the largest end), `ticks: [{ value, label }]`. For dates give timestamps (ms) in `start`, `end`, `min`, `max` and the ticks, and write the tick labels and `formatValue` yourself; a `Date` object or an ISO string is not read (it is reported). `formatValue(value)` writes a value in the tooltip and in the accessible name.
- Start and end are numbers or texts that are numbers. `null`, `''`, a boolean or a list is not 0: the record is skipped. Every skipped record, odd `variant`/`tone`, bad `min`/`max`/`width`/tick is reported once with the field name to fix.
- Without `width` the drawing follows the width of its box (never under `labelWidth` + `endRoom` + 80); `width` fixes it. `rowHeight` sizes the rows; a long row name is cut with "…".
- Each row is a focus stop named with its spans ("Test: 40 s to 100 s (failed)") and opens the chart tooltip on hover or focus.
- For a time series with a continuous axis use `TimeSeriesChart`; `Gantt` is for one row per name with spans.

## `HeatGrid`

React-only (not in the YAML registry: its data is an array of records plus header objects). Import `HeatGrid` and the types `HeatGridData`, `HeatGridRecord`, `HeatGridHeader`, `HeatGridHue` from `@wadeck-app/dsl-ui`. Same contract as `Chart`: `undefined` is loading (skeleton), an empty array shows `emptyMessage`.

- A real `<table>`: one record per cell `{ row, column, value, text?, note?, hue?, title? }`, read through `rowKey`, `columnKey`, `valueKey`. The value is always written in the cell (`text` or the value), the shade only helps to scan; a later record for the same row and column replaces the earlier one.
- `rows` and `columns` (`{ key, label?, note?, title?, muted? }`) fix the order and the labels; without them they come from the records in order of first appearance.
- Shade: `hue` (primary, success, warning, danger) mixed into the background from `minShade` (15) at a value just above 0 to 45% at `max` (default: the largest value). 45% is the darkest on which the cell text keeps 4.5:1 in every hue and both themes (a test reads `theme.css`). `hue` and `muted` are decoration: put what they mean in `text`, `note` or the label.
- A cell or header with a `title` is a focus stop and opens the chart tooltip (with its row / column) on hover or focus; the native `title` attribute is not used.
- A value is a number or a text that is a number; anything else is shown empty without a shade. Skipped records, a missing value, an unknown hue, a bad `rows` / `columns` entry, `minShade` or `max` are reported once with the field to fix.

## `Treemap`

React-only (not in the YAML registry: `weight`, `formatValue` and `onRowClick` are functions). Import `Treemap` and the types `TreemapData`, `TreemapRecord` from `@wadeck-app/dsl-ui`. Same contract as `Chart`: `undefined` is loading (skeleton), an empty array shows `emptyMessage`.

- One record per box `{ label, value, color?, title? }`, read through `labelKey` and `valueKey` (a number, or a text that is a number). The area follows `weight(value)` (default `Math.sqrt`); `weight` must return a positive finite number. Boxes keep the order of the records and are not squarified: a skewed list gives long thin boxes.
- A colour (`color` or the next palette colour) tints the box at 35% over the surface; the text stays in the normal ink (a test checks 4.5:1 for every palette colour in both themes).
- Hover or focus opens the chart tooltip: `title`, or the label, the formatted value and its share. Without `onRowClick` the drawing is hidden from a screen reader and a visually hidden list of the same texts is read instead; with it each box is a button (Enter, Space) named with that text, `selected` (a label) sets `aria-pressed`.
- Without `width` the drawing follows the width of its box. At most 200 boxes: the smallest values beyond that are dropped and reported (group them in the data). A record without a positive value, a weight that is not positive, a bad `width`/`height` is reported once with the field to fix.

## `FigureRow` and `SparklineView`

A row of figures that share the full width. Pick it over a row of `StatTile` when a unit must stay beside the value (`120 ms`) or when each figure carries a trend; `StatTile` stays the choice for one boxed metric.

```yaml
$sources:
  stats: { url: GET /api/stats }
$type: FigureRow
items: $sources.stats.figures
```

```yaml
# what $sources.stats.figures holds
- label: Latency
  value: "120"            # string or finite number; formatted by the data owner
  unit: ms                # optional, small, same line as the value
  href: /reports/latency  # optional: the whole cell becomes a link (see below)
  pointsLabel: last 14 builds   # optional: sparkline name becomes "Latency, last 14 builds" (default "Latency, 14 points")
  trend:
    direction: up         # up | down | flat | none; never coloured good or bad
    text: Up 5 ms over the last 14 builds   # tooltip of the arrow and part of the link's accessible name
    points:               # optional sparkline, oldest first
      - { label: Build 13, value: 118, measured: true, text: "Build 13: 118 ms", detail: "-2 ms vs previous" }
      - { label: Build 14, value: null, measured: false }   # a gap: dashed bridge, announced as "no data"
    # spark: [118, 121, null, 120]   # short form: plain values, positions as labels (#1, #2...); points wins
```

- `items` is normally one expression. It is NOT deep-resolved: a `$path` nested inside an item is not evaluated, so a literal `value: "$48,295"` stays text. Put the whole list in a source.
- `value unit` stays on one line and is cut with an ellipsis; the label is cut too. Nothing here knows what a figure measures: the arrow and the tooltip texts are whatever the caller sends.
- `href` follows the `StatTile` rules (absolute app path, `external: true` for `http(s)`/`mailto`, a refused target renders the unlinked form and logs once). The link covers the whole cell; Tab order is label, sparkline, then the link.
- The sparkline is a focusable `slider`, a SIBLING of the link (an interactive element cannot live inside a link). Pointer or touch shows the nearest point in a tooltip that follows the pointer; Left/Right (Up/Down), Home/End move through the points, Escape hides the tooltip, `aria-valuetext` announces `text` and `detail`. A touch tooltip stays until a tap elsewhere or a scroll. The tooltip is a `position: fixed` layer placed above the cell, in the nearest `ThemeScope` (so it follows a nested palette).
- Items it cannot show render an inline `role="alert"` naming the path and the fix, and development builds log one warning. A missing `items` (source not loaded yet) is an empty row, quietly.
- `pointsLabel` (string) words the sparkline's accessible name after the label. Empty or blank means the default (point count); a non-string is ignored with one development warning, the figure still renders. It is not part of the link's name.
- `SparklineView` (`points`, `ariaLabel`) is the same sparkline on its own. Do not put it inside a link or a button.

## `Markdown`

```yaml
- { $type: Markdown, text: $ctx.row.log, maxHeight: 20rem }   # as a DataTable `expansion`: the clicked row is `$ctx.row`
- { $type: Markdown, text: $sources.notes.body, collapsed: true }
```

- Props: `text`, `maxHeight` (CSS value, scrolls inside a keyboard-focusable region), `collapsed` (starts folded to a short preview with a "Show more" toggle, `aria-expanded`), `allowImages`.
- Safe by construction, for untrusted text such as logs or model output: raw HTML is shown as text, never parsed; links open in a new tab with `rel="noopener noreferrer"` and only for `http:`, `https:`, `mailto:` (anything else, including relative paths and `javascript:`/`data:`, keeps the text without an anchor).
- Images are not loaded by default (the request would leak that the page was opened, and any data in the URL): the alt text shows as `[image: alt]`. `allowImages: true` opts in (`loading="lazy"`, no referrer); `javascript:`/`data:` sources never load.
- GFM tables and task lists work (checkboxes are read-only). Fenced code is a monospace block with a "Copy code" button that copies the code exactly; without the clipboard API, or when it rejects, the button shows "Copy failed" and the reason is logged.
- A missing `text` (data not loaded yet) renders nothing; a non-string `text` logs an error and renders nothing.
- `@registryLazy`: generated entries load it in its own chunk, because `react-markdown` + `remark-gfm` weigh about 154 kB minified (48 kB gzip). A static `import { Markdown } from '@wadeck-app/dsl-ui'` bypasses that: the package has no `sideEffects` flag, so use the registry for the lazy chunk.
- Registries generated before this version do not know the node: regenerate `entries.tsx` and restart the dev server fully.

## A button that answers while its request runs

`ActionButton`, `ButtonSave` and `ButtonSubmit` are busy from the click until the request ends, with no code: not clickable, `aria-busy`, and an animation chosen by `loadingStyle`. The animation starts on the click render itself and stays 500 ms, so a fast request does not flash it. The cursor does not change while it waits, and the label and icon stay (no "Saving...").

| `loadingStyle` | Looks like | Button size |
|---|---|---|
| `spinner` | arc drawn over the label | unchanged |
| `sweep` | band of light crosses | unchanged |
| `dots` | label gives way to three waving dots | unchanged |
| `bar` | thin line slides along the bottom edge | unchanged |
| `pulse` | button breathes, a ring ripples out | unchanged |
| `orbit` | a point of light runs around the border | unchanged |
| `fill` | a tint fills from the left, fast then ever slower, never completes | unchanged |
| `ring` | label fades out, a ring spins at the centre | unchanged |

```yaml
- $type: ActionButton
  label: Push test event
  action: pushTest
  loadingStyle: fill
```

Pick the style with the A/B dock: wrap the button in an `AbTest` with one variant per style (the Asset page of the showcase does).

In TSX, `Button` takes `loading` and `loadingStyle`; the state is yours, set before the call and cleared in `finally`:

```tsx
const [pending, setPending] = useState(false);
const run = () => {
	setPending(true);
	void save().finally(() => setPending(false));
};
return <Button loading={pending} loadingStyle="ring" onClick={run}>Save</Button>;
```

Under `prefers-reduced-motion` the moving layers are hidden or frozen; `aria-busy` still says the button waits.

## Loading, refreshing and failed loads

A component must not say "empty" before its data has arrived. No YAML is needed:

| Page state | ctx | `DataTable` / `StatTile` / `Pagination` |
|---|---|---|
| First load pending | `$ctx.$initialLoading` is `true` | `DataTable`: skeleton rows with the table's own columns (header stays, one `role="status"` "Loading...", `aria-busy`). `StatTile`: skeleton. `Pagination`: renders nothing (no "Page NaN"). |
| Refetch (filter, page, poll, `RefreshButton`, action reload) | `$ctx.$refreshing` is `true` | Rows stay. `DataTable` sets `aria-busy` and dims the rows slightly after 300 ms (a fast poll never flashes). |
| Loaded, nothing returned | both `false` | `emptyMessage`. |
| Load failed | `$ctx.$initialLoading` goes `false` | The failure is reported through the notifier (`Could not load the data: <message>`, with `status`); a poll that keeps failing with the same message is reported once. The table then shows its `emptyMessage`: read the notification, not the table. The failure is also in `$ctx.$sourceErrors.<source>`. |

- Defaults come from `@ctxDefault`: `DataTable.loading` and `StatTile.loading` read the ctx entry `$initialLoading`, `DataTable.refreshing` reads `$refreshing`. An explicit `loading:` / `refreshing:` in the YAML wins. `@ctxDefault <key>` names a differently-spelled ctx entry.
- Page state keys start with `$`, and `$name` in an expression reads ctx `name` without it: write `loading: $ctx.$initialLoading`, never `loading: $initialLoading` (that resolves to `undefined`; development logs one warning naming the working form). Same for `$ctx.$refreshing`, `$ctx.$actionPending.<name>`, `$ctx.$actionPendingRows.<name>`.
- `ctx.loading` is `$initialLoading || $refreshing` (a refetch of a source that already answered counts, `reloadSources` actions included); bind it only if you want a skeleton on action reloads.
- `Skeleton` takes `decorative` (no status role, for a parent that announces once) and honours `prefers-reduced-motion`.

### Failed loads: `$ctx.$sourceErrors` and `shouldNotifyLoadFailure`

`$ctx.$sourceErrors` is a map `{ [source]: { message, status? } }` of the sources whose latest load failed; an entry disappears when that source loads again. A failed source is absent from `$sources` (undefined), as before. Always set, whatever the host does with the notification.

`shouldNotifyLoadFailure?: (failure) => boolean` on `GenericPageRunner` lets the host skip the "Could not load the data" notification when the page already shows its own alert. Absent or `true`: notify (unchanged).

| Field | Meaning |
|---|---|
| `source` | Key of the first source that failed in that load; `undefined` if not tied to a source |
| `status` | Numeric HTTP status on the thrown error, else `undefined` |
| `message`, `error` | Text shown in the notification; the error as thrown |
| `trigger` | `'initial'` (the source never answered) or `'poll'` (it answered before: its type's polling, a changed `params` value, `$refresh`, `reloadSources`; the name is historical, the source type owns polling) |

- Asked once per notifiable failure: the same message from a source is asked once until it answers again or the user retries (`$refresh`, `RefreshButton`, `reloadSources`); a retry that fails is asked again.
- A reload started by an action (`reloadSources`) goes through the same path (it is a load failure, not the action's); the action does not wait for it.
- Returning `false` logs (development only) one console message per source naming it and `$ctx.$sourceErrors.<source>`. A callback that throws, returns a non-boolean or is not a function is reported in development and the failure is notified.
- Each failing source is asked separately. A source that never started because a source it reads failed gets its own `$sourceErrors` entry (`not requested: it reads "A", which failed (...)`), stops counting as loading and is not announced again.

```tsx
// Daemon down: the page's DaemonStatus already shows a red alert, so skip the generic one for 503 only.
<GenericPageRunner
  yamlText={pageYaml}
  registry={appRegistry}
  sourceTypes={sourceTypes}
  shouldNotifyLoadFailure={({ status }) => status !== 503}
/>
```

A node reads it as an expression (`message: $ctx.$sourceErrors.jobs.message`) or a custom component as `ctx['$sourceErrors']`.

`RefreshButton` restarts the page's sources through `$refresh`, a promise that settles once they answered (the button waits on it); it does not touch their polling, which their type owns.

```yaml
- $type: HorizontalStack
  items:
    - $type: SearchBar
      urlParam: event
    - $type: RefreshButton
      source: history        # a $sources key; omit it to refresh every source of the page
      label: Refresh         # accessible name and text, default "Refresh"
```

- Disabled and spinning while it runs; the rows stay. A failed refresh (and an unknown `source`, which lists the page's sources) goes through the notifier, every time.
- Outside a `GenericPageRunner` it logs an error and stays disabled. The legacy `onClick` / `loading` props still work.
- Needs dsl-ui and dsl-renderer from the same release; with an older generated registry the button has nothing to call (the error above).

## Dates

One formatter writes every date of dsl-ui: DataTable `datetime | date | time` columns, `DateText`, `RelativeDate`, Chart time axes, `formatDateTime`, and the date and time pickers. Default (no provider): English `en-GB`, day first, 24h clock, the time zone of the computer. The browser language is used only when the settings say `locale: auto`.

```tsx
import { createDateFormatter, DateFormatProvider, parseDateSettings, useDateFormat } from '@wadeck-app/dsl-ui';

const { settings, problems } = parseDateSettings(storedJson);   // problems: one line per wrong field, defaults used for them
const formatter = createDateFormatter(settings);
<DateFormatProvider formatter={formatter}>{app}</DateFormatProvider>   // a new instance with the same `formatter.key` re-renders nothing
const dates = useDateFormat();   // dates.format(v, 'short'|'medium'|'long', 'datetime'|'date'|'time'), .exact(v), .relative(v), .weekdays(), .months(), .intl(options)
```

- Settings (`DateSettings`): `locale` (BCP 47 or `auto`), `preset` (`locale` | `iso`), `hourCycle` (`auto` | `12h` | `24h`), `timeZone` (`local`, `UTC` or an IANA name), `weekStart`, `weekdayStyle`. Storing and editing them is the app's job.
- Values: a `Date`, epoch milliseconds or ISO 8601 text. A value that is not a date is shown as it came and warned once.
- `DateText` node: `value`, `dateStyle` (`short | medium | long`, default `medium`), `part` (`datetime | date | time`), `relative`. Plain text in a `<time>`; the tooltip is the exact timestamp. The prop is `dateStyle`, not `style`: the generated render never reads a prop named `style`. `relative` is computed at render; `RelativeDate` keeps updating.
- `RelativeDate`: labels and tooltip come from the formatter; the `format` (date-fns) prop is ignored and reported in development.
- Pickers: the first calendar column is `formatter.firstDayOfWeek`; `is12Hour` defaults to the clock of the settings. Without `dateFormat` the text field is written by the formatter ("24 Oct 2026") and accepts `yyyy-MM-dd` or exactly that text. An explicit date-fns `dateFormat` still decides text and parsing. A picked day is a calendar day: the settings' time zone never moves it.
- Left as they were: `TimePicker` AM/PM labels and the English button names of the pickers; Chart number ticks (`Intl.NumberFormat` of the browser language).

## `AppShell` current entry (rail look)

Visible change for every `AppShell` consumer, no option: the current entry (`current` set) looks the same in the top bar and the side menu.

- Text `text-content`, fill `bg-muted-bg`, weight 500, and a 3px bar in `--color-primary` on the inner edge: under a tab, on the left of a row.
- Tabs and rows have square corners, current or not. The tab glow is gone. Inactive entries are unchanged.
- The bar follows `--color-primary`, so `useRootAccent` / `AccentScope` colour it per module. Same bar in the `barOnScroll` `shrink` and `icons` states and in the icons-only `resizable` menu.
- `ShellItem.accent` is deprecated and ignored (it only coloured the glow); drop it and set the module colour with `useRootAccent`.
- The tabs overflow list (`moreLabel`) keeps its previous current style.
- With `moreLabel`, a tab is either in the bar or in the list, never both: a tab cut off, even by a few pixels, is listed and not drawn in the bar (it keeps its box, hidden), and the bar shows no scrollbar. The list opens under its own button, right-aligned to it, or from its left edge when that would leave the window. Without `moreLabel` nothing changes: the bar scrolls and shows its scrollbar.

## `AppShell` item badge (`ShellItem.badge`)

A badge after the label of a side-menu row, a top-bar tab and a row of the tabs overflow list. `badge?: number | ShellBadge`; `ShellBadge`, `ShellBadgeTone` and `ShellBadgeIcon` are exported like `ShellItem`.

- A plain number is unchanged: a count in a small muted pill (`0` shown, large values whole, no abbreviation; `undefined`/`null`: nothing). One visual change: on the current row or tab a neutral pill is now `bg-surface text-content ring-border` (it was `text-primary` with a primary edge), because the accent belongs to the bar only.
- Object form `{ count?, tone?, icon?, label? }`:
  - `tone`: `neutral` (default, the muted pill), `info`, `success`, `warning`, `danger` (the semantic `*-bg` / `*-text` tokens, so light and dark work; a faint edge in the ink colour). A toned pill keeps its tone on the current row or tab.
  - `icon`: `info`, `success`, `warning`, `error` replaces the number, no pill; coloured by the tone, which defaults from the icon (`info`, `success`, `warning`, and `danger` for `error`). `count` is not drawn with an icon.
  - `label`: the accessible text and the tooltip ("3 failures"). With an icon and no label it is "Information", "OK", "Warning" or "Error". The link reads "Label, <label or count>", once: the visible mark is `aria-hidden` when a label or an icon carries the words.
  - With neither a valid `count` nor an `icon` there is nothing to show (`{ tone: 'danger' }` alone): nothing is drawn and one development warning says so.
- Invalid values draw nothing for the offending part and warn once in development, one message per item naming it and its `id`: an unknown `tone` falls back to the default tone and still draws the count or icon; an unknown `icon`, an invalid `count`, an empty or non-string `label` and an unknown key are ignored. A string, `NaN`, negative or fractional number, boolean or array as the whole badge draws nothing.
- Look: the label still truncates; the badge never shrinks or wraps. `menuVariant="fit"` counts the pill or icon in the width.
- Icons only (`resizable` menu under 6rem, `barOnScroll: 'icons'` once scrolled): no mark; the text stays in the accessible name and the tooltip becomes "Label (text)", e.g. "Jobs (3 failures)". A custom `renderLink` must forward `title`.

## Stories and Storybook

Every consumer (app, app-module) follows the same conventions, so a story reads the same everywhere.

| Topic | Convention |
|---|---|
| Dependency | `@wadeck-app/dsl-ui` already depends on `storybook`, `@storybook/react`, `@storybook/react-vite` and `@storybook/addon-docs`: add none of them yourself, and no wrapper package or binary. |
| Who runs it | Each consumer writes its own `.storybook/main.ts` and `.storybook/preview.ts` and runs its own `storybook dev`. dsl-view provides no runner. |
| Location | `X.stories.tsx` next to `X.tsx` (`.stories.ts`, `.stories.jsx` and `.stories.mdx` also count). A story in another folder does not count. |
| What to cover | One story per state the component can be in: empty, full, error, loading, each size or variant. A state that only exists with live data (a blocked count, an error) gets a story with fixed props, so it is seen without a live session. |
| Rule | `dsl-renderer/component-has-story` flags every fork of an app-module without a story next to it (a business component needs none: unit tests only). A warning until 2026-12-19T20:20Z, an error from then on; the message is one line per package (count and first three names). |
| Preview | In `.storybook/preview.ts`: import the stylesheet that holds `@wadeck-app/dsl-ui/theme.css` and the Tailwind directives, then `import { themeGlobalTypes, themeInitialGlobals, withTheme } from '@wadeck-app/dsl-ui/storybook-preview'` and `export default { decorators: [withTheme], globalTypes: themeGlobalTypes, initialGlobals: themeInitialGlobals }`. `withTheme` gives the story the dsl-ui `ThemeContext` and the `dark` class, with a light/dark switch in the toolbar. |
| Stories use | The real dsl-ui components and the real props of the component, not a copy of its look. dsl-ui's own `*.stories.tsx` are the reference (for example `IconButton.stories.tsx`). |
| Alias | If the consumer imports through `@/`, mirror its tsconfig `paths` in `viteFinal` of `main.ts` (`resolve.alias`), as `packages/dsl-ui/.storybook/main.ts` does for `@dsl-ui`. |

## Behaviour changes by version

First published version containing the change (`dsl-ui` and `dsl-renderer` share the version number). Regenerate `entries.tsx` and restart the dev server fully after upgrading.

| Version | Change a consumer can notice |
|---|---|
| next | `Tabs` and `PageTabs` that are not controlled (no `value`; no `activeTab` + `onChange`) put the selected tab in the URL (`?tab=<key>`) when the host provides `UrlParamContext`. Give each strip of a page its own `urlParam` (two on one param are reported); `urlState: false` keeps the selection out of the URL. A controlled strip is unchanged. |
| `2026.10.19-113` | Row actions interpolate `{key}` from the row into the URL (percent-encoded); a missing value fails before any request. |
| `2026.10.19-114` | Every action reports through the Notifier; inline banner without a provider. |
| `2026.10.19-122` | `DataTable` columns honour `width`, `truncate`, `nowrap`, `mono`, `muted`, `sortable`, `format`, `badge`; unknown column keys are reported. |
| `2026.10.22-127` | `DataTable` / `StatTile` show skeleton rows while the first load runs (`$initialLoading`), never the empty message. |
| `2026.10.22-128` | `GenericPageRunner` remounts when the page document changes, not only on route params. |
| `2026.10.23-131` | `$actions.<name>.strictParams: true` opts a form action into encoding and the missing-placeholder error. |
| `2026.10.23-135` | `DataTable` action buttons are disabled and busy while their action runs. |
| `2026.10.23-136` | That busy state is per row (`$ctx.$actionPendingRows`). |
| `2026.10.24-137` | Bound form fields no longer remount on re-render (module-level `WithContext` wrappers in `entries.tsx`). |
| `2026.10.24-153` | `href` / `external` on `StatTile` and `Badge`; `DataTable` `type: link` column and column `href`. |
| `2026.10.24-158` | `Tabs` and `PageTabs` expose `tablist` / `tab` / `tabpanel` with arrow, Home and End keys: the tab buttons' role is `tab`, no longer `button` (update `getByRole('button', ...)` selectors). A closed `Drawer` is `inert`; `Drawer` / `Dialog` Escape calls the latest `onClose`. |
| `2026.10.24-161` | `Markdown` node (lazy, no raw HTML, images off by default). |
| `2026.10.24-165` | `DeleteButton` always renders `danger` / `sm`: a node's `variant` / `size` no longer win. A disabled `FieldMultiSelect` ignores keyboard and pill edits. |
| `2026.10.24-168` | `FieldAsyncSelect` shows "Could not load options" and logs the cause on a failed load. |
| `2026.10.24-175` | `Button` defaults to `type="button"`: Cancel and every other action button no longer submits the form it sits in (`ButtonSave` stays `submit`). `Form` ignores a second submit while one is running, keeps edits when `initialData` is re-sent with the same content (polling) unless a save succeeded since (the first re-send after a successful save resets the form to the server data, so an "add" form fed with constant defaults is cleared by the reload; a refused save keeps what was typed), and logs a rejected `onSubmit` instead of leaving an unhandled rejection. |
| `2026.10.24-175` | `FieldAutocomplete` is an ARIA combobox (`role="combobox"` on the input, `listbox` / `option` list; options are no longer `button`s) with ArrowUp/ArrowDown/Enter/Escape. `FieldAsyncSelect` shows the raw `value` until its label is known and takes an optional `loadSelected(value)` to resolve it. `FieldTags` splits on commas (typed or pasted) and says in a live region which tags were refused (duplicate, `maxTags`). `FieldTextarea` gains `placeholder`, `readOnly`, `disabled`, `required`, `error`; `FieldSelect` gains `disabled`; a titled `Section` is a named region. |
| `2026.10.24-195` | `TimePicker` minute arrows move to the neighbouring `minuteStep` grid line (10:10 with step 15: down 10:00, up 10:15; before 09:45 and 10:25); a `minuteStep` that is not a whole number of minutes is reported and 1 is used. `ErrorBoundary` takes `resetKeys` (a caught error clears when a key changes). A persisted `DataTable` filter value containing a comma or `%` is written escaped (`Smith%2C John`) and reads back as one value, not a list; a `$sources` entry reading that `<tableId>_<key>` param sees the escaped text (only `logs.yaml` of wdrive persists filters, with commas-free values). `HorizontalStack` / `VerticalStack` log once an unknown `gap`, `align`, `justify` or `itemSizes` value; the render is unchanged. |
| `2026.10.24-204` | `Drawer`: disabled buttons and hidden inputs are no longer focus stops (Tab wraps at the last enabled control; the initial focus skips a disabled first control). `CronBuilder`: a step outside 1-59 (empty, `0`, `60`, `2.5`) flags the field, shows an alert and disables Apply; an expression such as `*/0` or `*/75` is not expressible, so the wizard opens on its defaults; an off-grid minute (`7 * * * *`) is shown as it is; its label ids are per instance (no more fixed `cron-freq`, `cron-dom`, `cron-minute`). `FieldDateTime`: an invalid `Date` value is shown as empty with a `[FieldDateTime]` warning instead of throwing. `Stepper`: no steps renders nothing with a `[Stepper]` warning; losing steps while on the last one lands on the new last step; a completed step's circle carries screen-reader text "Completed". `InviteTokenWidget`: a clipboard that throws synchronously shows the copy-failed toast. |
| `2026.10.24-208` | `strictParams: true` on a `$brains` entry (`$http.*`, `$ctx.navigate`) or a `$chain`; a `$chain` step `id` no longer replaces the `{id}` of a built-in URL step. `DataTable` selection uses `rowKey` (default `id`) and the row position when a row has no value, and warns about missing or duplicated values; its `page` / `onPageChange` props are removed (they did nothing; authored YAML passing them is now reported). A click on a button, link, field or label inside a clickable `Card` no longer activates the card. `DialogForm` pre-populates the fields from an `initialData` without `id` (create mode); an `id` of `null` is create mode (take `-211` or later: `-208` submits the `{ _ts }` marker that a no-url `openCreate` action stores as the dialog trigger). |
| `2026.10.24-215` | `Drawer` / `Dialog` keep Tab inside while open: Tab or Shift+Tab with focus outside (on `<body>` or in the page behind) pulls focus onto the first or last control; focus inside another overlay (`role="listbox"` / `menu` / `dialog`, Radix popper) is left alone; with nothing focusable, focus rests on the panel (`tabindex="-1"`). `Dialog` ignores disabled buttons and hidden inputs as focus stops, as `Drawer` already did. `Stepper` with `steps` missing or not an array (YAML) renders nothing and warns with the received type instead of crashing. |
| `2026.10.24-217` | `Popover` / `ContextMenu`: closing the panel (Escape, outside click) returns focus to the trigger button, not `<body>`; the trigger button carries `aria-haspopup` (`dialog` / `menu`) and `aria-expanded`, also when the trigger is a component that forwards no props. `Tabs` and `PageTabs` now have stories. |
| `2026.10.24-218` | **BREAKING.** dsl-ui only ships generic components; these moved to the app that needs them (wdrive): `InviteTokenWidget`, `ShownFetchedCounter` (+ `computeShownTotal`), `StatusFilter`, `HttpMethodBadge` / `HttpStatusBadge`, `useVersionPoller`. `DataTable` no longer renders `format: httpMethod` / `httpStatus` (nor `ColumnHelpers.httpMethod` / `httpStatus`) and no longer treats a filter value such as `"4xx"` as a status family (it is an exact match now). New: `registerColumnFormat(name, (value, row) => ReactNode)` registers an app's own column format for YAML, and a filter component registers a non-equality rule with `registerFilterPredicate`. An app still using the removed pieces fails at `entries.tsx` generation (missing import) or shows plain values. |
| `2026.10.24-222` | `DataTable` expansion toggle: the chevron button now has an accessible name (`Expand row` / `Collapse row`, or `expandLabel` / `collapseLabel`), `aria-expanded`, and `aria-controls` pointing at the opened panel. A test that found it by `getAllByRole('button')` still works; one that needs the name can use `getByRole('button', { name: /expand row/i })`. |
| `2026.10.24-225` | `Form` no longer crashes when its `initialData` carries a DOM element or an event (a click handler can pass the clicked button along): such top-level values are dropped before they reach the form state and `onSubmit` (`2026.10.24-223` fixed the crash of the content key, `-225` the leak into the request body). `FieldSelect` shows an empty list while `options: $sources.x` is not loaded yet instead of throwing on `.map`; a non-list value is reported once with the field name (`2026.10.24-224`). |
| `2026.10.24-227` | Generated entries render the DSL nodes held by array-of-object props: a `Stepper` step's `items`, a `Tabs` / `PageTabs` tab's `children`, a `TreeView` / `ContextMenu` item's `icon` may be a list of DSL nodes. Before, the raw YAML objects reached React and the page crashed with "Objects are not valid as a React child". Strings and other non-list values pass through unchanged. Regenerate `entries.tsx` (full dev-server restart) to get it. |
| `2026.10.24-228` | **BREAKING.** `InlineEdit` is removed from `@wadeck-app/dsl-ui` (no repo used it). |
| `2026.10.24-235` | Generated entries check each prop against the component's TypeScript type, so a wrong shape no longer crashes the page: a map where a string is expected is ignored (a number becomes its text), a missing or non-list required list is `[]`, a non-function callback and a non-map record are ignored, `null` counts as absent unless the type accepts it; each case warns once (`[Component.prop] expected ...`). Bound list fields keep only text entries and bound date fields only valid dates. A prop named like a JavaScript keyword (`default`) is now generated. `DatePicker` / `DateRangePicker` fall back to `MMM d, yyyy` and log an error for an unusable `dateFormat` (`YYYY-MM-DD`, empty); `PageHeader.icon` takes an icon name; `SearchBar` falls back to `md` for an unknown `size`; `FieldAutocomplete` and `PageSizeSelect` leave out malformed options. |
| `2026.10.24-236` | In development `DslRenderer` warns once per component, prop and kind of mistake when the RESOLVED value of an authored prop is rejected by the component's schema (`[DslRenderer] Box.gap expects one of "gap-1", "gap-2" but received string`), or when a required prop is not set; rendering never changes. Needs regenerated `entries.tsx` (entries now carry `propSchema` when the library ships `schemas/generated-node-schemas`; full dev-server restart); an entry without it is simply not checked. `null` and expressions that do not resolve yet (a source still loading) are not judged. A number given to a text prop now shows as its text, a text given to a number prop is reported. On wdrive, library, agent-fleet, queue, task, orchestrator and the app-core test modules (84 pages) it reports one defect: `FetchSpinner` without `loading` in wdrive `logs.yaml`. |
| `2026.10.24-239` | URL writes made in the same tick compose (a page writing `date` and `size` on open no longer loses a `live=true` written right after; before, the last write erased the others). In development, `$initialLoading` without `$ctx.` (it reads ctx `initialLoading`, which does not exist) warns once and names `$ctx.$initialLoading`. |
| `2026.10.24-240` | New `ActionButton` node: runs a `$actions` entry from anywhere on a page, with `params` for the url placeholders and `body` for the request body (see "A button outside a table row"). `resultKey` now also stores a url action's response (and `{ error, status }` on failure). A row action on an unknown name now lists the page's actions; an action with neither `url` nor `resultKey` warns once. Regenerate `entries.tsx` (full dev-server restart). |
| `2026.10.24-247` | `FieldTextarea` takes `mono: true` for monospace text. |
| `2026.10.24-245` | **Dev diagnostics now run in the browser under `vite dev`**: `isDevelopment()` guarded on `typeof process`, which no bundler replaces, so it was false in a browser and every dev-only check (unknown `$` directive alert, unknown-key and prop-value warnings) stayed silent; it now reads `process.env.NODE_ENV` directly. Expect new console warnings and `[Type] unknown DSL directive` alerts in dev. Generated entries no longer ship prop schemas (and zod) in production: main chunk of an app using every component was +111 KB raw / +29 KB gzip with the schema check, now +1.6 KB / +54 B over the build without it. This needs both **regenerated `entries.tsx`** (entries from before still import the schemas unconditionally) and the new `sideEffects` fields of `dsl-ui` / `dsl-renderer`; restart the dev server fully. The compiler (`compileDslDocument`, `findUnknownKeys` on a registry with schemas) now reports a literal prop value the component's schema rejects as `invalid-prop-value` (error) and a required prop the node does not set as `missing-required-prop` (warning); `$expressions` are never judged. A generated registry loaded under `NODE_ENV=production` carries no schemas: the compiler says so with an `unchecked-props` warning, run it with `NODE_ENV=development`. |
| `2026.10.24-249` | Expressions take operators (`!`, `==`, `!=`, `&&`, `\|\|`, parentheses); a string that does not parse is read as before, and no page in capability-framework, app-core, queue, task, flow or orchestrator contained an operator string. A `$vars` entry whose value is an expression (`payload: $sources.event.exampleText`) is now seeded when it first resolves and starts undefined (before, it held the expression text as a literal string; no repo declared one). A bound field with no Form, table row or `onChange` around it reads and writes `$vars` through `ctx.$setVar` (before, it showed `''` and dropped edits). `$actions.<name>.requestKey` is a new action key. The generated node schemas accept a `!` expression wherever a `$` one was accepted. Regenerate `entries.tsx` (full dev-server restart) for the bound-field change. |
| `2026.10.24-251` | `notify: false` on a `$actions` entry now silences the success message only: a failure is always shown (with `errorPrefix`), logged and passed to `onActionError`. The `$notify` key of a `$brains` entry is retired: a failed brain is always shown, and the key is ignored with a one-time `console.warn` naming the brain. Before, both hid failures (a failed mutation looked like a successful one). No YAML in capability-framework, app-core, queue, task, flow or orchestrator used either key. No regeneration needed. |
| `2026.10.24-254` | Generated `entries.tsx` references a `<Name>NodeSchema` only when the library's `generated-node-schemas` exports it (`DeleteButton` and `RouterProvider` have none): before, a consumer's production build printed `"DeleteButtonNodeSchema" is not exported by ...` (harmless at runtime, the lookup is guarded). Regenerate `entries.tsx` and restart the dev server fully to silence it. Rollup's `INVALID_ANNOTATION` warnings about zod stay: see Pitfalls. |
| `2026.10.24-253` | `Tooltip` points its single element child at the tooltip text (`aria-describedby`) and also shows on keyboard focus, so a disabled `Button` / `ActionButton` / `ButtonSave` exposes its `disabledReason` as its accessible description (a disabled control cannot take focus, so before it was reachable by mouse hover only). A test locating such a button by `getByRole('button', { name })` is unchanged; one asserting the button has no `aria-describedby` would break (none found). No regeneration needed. |
| `2026.10.25-269` | Dark theme: new token `--color-on-solid` (class `text-on-solid`, white in light, near-black in dark) is the ink of solid `Badge` (primary/success/danger), `Button` danger/success, `Avatar` fallback and selected multi-select options; white on the dark theme's light accent shades was 1.7-2.8:1. An app with its own copy of the palette keeps white (fallback) until it adds the token. Focus-ring offset (`ring-offset-*`) now uses `--color-surface` instead of a literal white (unchanged in light). No regeneration needed. |
| `2026.10.25-276` | Light theme: white ink on solid fills now reaches 4.5:1. `--color-primary` and `--color-primary-solid` are `#2563eb` (hover `#1d4ed8`), `--color-success` and `--color-success-text` are `#15803d`; `--color-primary-solid(-hover)` changed in dark too (white on `#3b82f6` was 3.68:1). The accents are a shade darker everywhere they are used (links, focus rings, `Progress`). An app that declares its own palette instead of importing `theme.css` is unchanged and must copy the values it wants (capability-framework's `dsl-agent-fleet-app`, `dsl-library-app` and `dsl-wdrive-app` and app-core declare `--color-primary-solid` themselves; the first three already use `#2563eb` in light, with `#3b82f6` in dark). |
| `2026.10.25-276` | An unknown value for a styling prop no longer renders the class `undefined`: `Badge` (`variant`, `size`), `Avatar`, `Progress`, `Tag`, `Link`, `Card` (`padding`), `Drawer`, `CheckboxGroup` / `RadioGroup` (`orientation`) and `Button` (`variant`, `size`, `shape`) use their default look and warn once (`[Badge] unknown variant "neutral": using "default" instead. Allowed values: ...`). `Badge` has no `neutral` variant: queue's `event-page.yaml` should use `default`. |
| `2026.10.26-278` | Dev A/B dock: option columns fit their label (no overlap, selected pill as wide as its text), the label column is as wide as the longest label (max 20rem, same for every row, full text in `title`), the dock is as wide as its widest row up to the window, and a **Copy report** button copies the page URL plus one `<id>=<option>` line per visible (not hidden) test; a refused clipboard shows "Copy failed" with the reason and logs `[ab] Could not copy…`. Needs a browser with CSS subgrid (Chrome 117+). |
| `2026.10.26-280` | **A/B dock**: stays in the content area (never under a side menu, centred on it, never wider). Left inset, in order: `insetLeft` prop, CSS variable `--ab-dock-inset-left`, `--app-shell-menu-width`, `0px` (no shell = whole window). Under `AppShell` nothing to configure. **Copy report** is now a round icon button at the bottom right beside the dock (tooltip and accessible name "Copy report" / "Copied" / "Copy failed: reason"), absent while the dock is folded; clipboard text unchanged. **`AppShell`**: top bar and side menu are `sticky` (page scrolls, frame stays; bar `z-30`); the menu has its own scrollbar. It publishes `--app-shell-menu-width` (15rem) and `--app-shell-bar-height` (2.75rem) on `<html>` while mounted. Sticky content must use `top: var(--app-shell-bar-height, 0px)` instead of `top-0` (`BackLink` row does; app-core's `DashboardBar` is `sticky top-0 z-10` and now hides under the bar). A sticky header inside its own scroll box (filling `DataTable`) is unaffected. |
| `2026.10.26-281` | `AppShell` `barOnScroll`: `'steady'` (default, unchanged) \| `'shrink'` (1.5rem, smaller text) \| `'hide'` (slides away scrolling down, back after ~8px up; variable `0px`) \| `'icons'` (2rem, icons or initials, name as `title`). `--app-shell-bar-height` follows the current state. Full again at the top and on keyboard focus inside (hover was removed in -300); the content never moves; no animation under `prefers-reduced-motion`. Unknown value warns once and acts as `steady`. `ShellLinkProps` gained optional `title`: forward it in a custom `renderLink` (icons mode tooltip; the accessible name is kept either way). |
| `2026.10.26-282` | `AppShell` `menuVariant`: `'classic'` (default, unchanged) \| `'compact'` (11rem) \| `'rail'` (3.5rem icons, expands over the content on hover/focus) \| `'toggle'` (button named `menu.label` or key `[` folds it; `localStorage app-shell.menu` = `open`/`folded`) \| `'drawer'` (no column, width `0px`, menu button first in the bar opens a dialog) \| `'accent'`. `--app-shell-menu-width` follows the state (rail/folded 3.5rem). `menu.items` accepts `{ kind: 'separator', id, label? }` (rule, optional caption; leading/trailing/doubled ones dropped silently); `ShellItem` gained optional `kind: 'link'`. Arrow keys/Home/End move between menu links. Unknown value warns once and acts as `classic`. Menu filter field not implemented. |
| `2026.10.26-284` | (variants slim, cards, tiles, flyout, floating, tree, peek removed in -288) **Breaking** `AppShell` `menuVariant` replaced (the 282 values `compact`, `rail`, `toggle`, `drawer`, `accent` are gone: each warns once and acts as `classic`): `'classic'` (15rem, default) | `'slim'` (13rem, text rows, accent line on the right edge) | `'cards'` (18rem, card per entry with the new optional `ShellItem.description`) | `'tiles'` (5rem, icon above label, current = filled tile) | `'flyout'` (3.5rem icons, label flies out on hover/focus, dot on current) | `'floating'` (rounded detached panel, 14rem + 0.75rem margin = variable 15.5rem) | `'tree'` (14rem, guide line + node per entry, separators = group titles) | `'peek'` (15rem, folds to a 1rem sliver via button or `[`, `localStorage app-shell.menu`; hover/focus on the sliver shows the menu over the content). New export `MENU_VARIANT_AB_OPTIONS` (label + one-line hint per value, pass as `useAbTest({ options })`). No drawer variant any more. |
| `2026.10.26-286` | `AppShell` `barOnScroll` now animates (`shrink`, `icons`, `hide`) over 200ms ease-out: padding, gap, text size and icon size with CSS transitions, and `--app-shell-bar-height` itself frame by frame from JS, on `<html>` and the shell root together. The bar height, its margin, the menu and anything that reads the variable stay glued, with no gap. Under `prefers-reduced-motion` everything changes at once. **Behaviour change**: the variable is no longer a step value, it takes intermediate values for 200ms, so a `transition: top` or `height` on an element that reads it chases the value with a lag and opens a gap: remove it (the side menu's was removed). Scrolled `shrink` / `icons` draw `ShellItem.icon` at two thirds of its size (a 24px logo becomes 16px, via `zoom`, whatever size the host gave); initials stay 10px. The icon now sits in a wrapper `<span>` inside the tab link (`firstElementChild` is the wrapper). New Tailwind utility `top-shell-bar` (preset spacing key `shell-bar` = `var(--app-shell-bar-height, 0px)`; also `h-`, `pt-`, `scroll-mt-`): requires the updated `tailwind-preset`. |
| `2026.10.26-288` | **Breaking** `AppShell` `menuVariant` is now only about width; every variant keeps the classic look. Values: `'classic'` (15rem, default) \| `'narrow'` (12rem) \| `'wide'` (19rem) \| `'fluid'` (`clamp(12rem, 16vw, 22rem)`) \| `'fit'` (longest entry, 10rem to 24rem, measured from the DOM before paint and again on entries change, window resize and font load) \| `'resizable'` (starts 15rem, drag handle on the right edge, 10rem to 28rem, Left/Right 1rem, Home/End, double-click resets, kept in `localStorage app-shell.menu-width` as a number of rem; garbage is ignored with a dev warning). **Removed** (each now warns once and acts as `classic`): the 284 variants `slim`, `cards`, `tiles`, `flyout`, `floating`, `tree`, `peek`; `ShellItem.description`; `localStorage app-shell.menu`; the `[` shortcut. New optional prop `resizeLabel` (accessible name of the handle; without it the handle takes `menu.label` and dev warns). `--app-shell-menu-width` follows the live value, also while dragging, with no CSS transition on the variable or the menu width (the old `transition-[width]` is gone). The menu DOM changed: `[data-testid=shell-menu]` is the sticky frame, the scroll box is its child `[data-menu-scroller]`. An entry wider than the menu is cut and its label gets a `title`. `MENU_VARIANT_AB_OPTIONS` has the six values, each hint states its width. |
| `2026.10.25-276` | The file `components/layout/PageHeader.tsx` held `PageSection`, not a second `PageHeader` (the registry has one `PageHeader`, `display/PageHeader`, and one `PageSection`; no YAML changes). It is now `layout/PageSection.tsx`. Generated `entries.tsx` committed before this version deep-imports `dist/components/layout/PageHeader.js`: that path still works as a deprecated wrapper that warns once in development; regenerate `entries.tsx` to import `layout/PageSection.js` (the wrapper will be removed). |
| `2026.10.25-274` | **Generated entries no longer ship `knownKeys` in production** (`entry.knownKeys` is `[]` there, still present so `registryFingerprint` is unchanged): about 1.1 KB gzip saved on an app using every dsl-ui component, nothing changes in development or `test`. Needs a **regenerated `entries.tsx`**. `findUnknownKeys` / `compileDslDocument` now throw on a generated registry loaded under `NODE_ENV=production` (before: key checks still ran, with only an `unchecked-props` warning): run the check with `NODE_ENV=development`. Code reading `entry.knownKeys` in a production build sees `[]`. |
| `2026.10.25-271` | A development build now warns once per page, in the console, when `--color-on-solid` is not defined on `:root` (the white fallback is still applied): add the token from `@wadeck-app/dsl-ui` `theme.css` to your own palette copy. Absent from production bundles. No regeneration needed. |
| `2026.10.25-265` | `DataTable` gains `fill: true` (default `false`, no change without it): see "Filling a dashboard tile". The rows scroll in the tile under a sticky header row; rows never stretch to share the height. |
| `2026.10.25-264` | A `HorizontalStack` with `fill: true` now stretches the wrapper of every `itemSizes` item to the row (`self-stretch flex flex-col min-h-0`), so a `fill` Card / Chart inside takes the tile height whatever `align` is (before: only with `align: items-stretch`). No change without `fill` on the row. No regeneration needed. |
| `2026.10.25-262` | New `fill: true` (default `false`, no change without it) on `VerticalStack`, `HorizontalStack`, `Card`, `Section`, `ScrollArea`, `StatTile` and `Chart` so a widget takes the height of its dashboard tile (see "Filling a dashboard tile"); `Chart` keeps a 64px floor (`height`) under the room it is given. `StatTile` gains `nowrap` (figure and unit on one line, ellipsis, full text as tooltip) and `compact`. |
| `2026.10.25-260` | The inline action banner and dsl-ui's `ToastProvider` stack newest first, fold an identical notification that follows the previous one into `×N` (a success restarts its timer), show five at most and fold the older ones behind a "+N more" / "Show fewer" control. Before, the banner silently dropped everything beyond the three most recent, errors included; a test counting separate identical alerts now sees one alert with `×2`. |
| `2026.10.25-258` | **Authoring-mistake warnings are development-only**: an unknown `gap` / `size` / icon / date format, a malformed column spec or option list, a prop of the wrong shape (`coerceProp`), a missing action spec, `Stepper` / `ActionButton` / `RefreshButton` misuse and similar no longer print in a production console nor ship their message strings in a production bundle (`process.env.NODE_ENV` guard; `test` still reports). Problems from data or the environment at run time keep reporting everywhere (failed loads and actions, clipboard refusal, a rejected `onSubmit`, a stale compiled artifact). A production check that grepped for these messages stops seeing them. No regeneration needed. |
| `2026.10.26-290` | **Dates (see "Dates").** One formatter for every date, English `en-GB` / 24h / local zone by default instead of `en-US` or the browser language: `DataTable` `datetime \| date \| time` cells ("24/10/2026, 18:38" instead of "10/24/26, 6:38 PM"; new column `dateStyle`; every date cell now has the exact timestamp as its tooltip), `formatDateTime`, Chart time ticks and tooltip headings ("24 Oct"), `RelativeDate` ("now" instead of "just now", "7 days ago" instead of "last week", "in 2 hours" instead of "in the future"; tooltip is the ISO timestamp, the date-fns `format` prop is ignored), date pickers ("24 Oct 2026" instead of "Oct 24, 2026", Monday-first calendars, typing accepts `yyyy-MM-dd` or the shown text; day aria-labels "24 October 2026"), `TimePicker` clock from the settings. New `DateText` node, `DateFormatProvider`, `useDateFormat`. A `DataTable` column's `render` / `cellTitle` take a second `ctx` argument. Tests of ours that asserted the old strings found by grep: orchestrator `JobFormOnceMoment.test.tsx` (`'Sep 17, 2026'`, `'Sep 25, 2026'` typed into `FieldDateTime`: now `'17 Sep 2026'`; typing the old text no longer parses). Others only check the column config (`format: datetime`) or use their own formatters (agent-fleet `DateText.ts`, capability-framework `dsl-ui-agent-fleet/formatters.ts`, orchestrator `DaemonStatus`, queue/task none), but their pages change visibly: capability-framework `dsl-agent-fleet-app` and `dsl-wdrive-app` YAML pages, queue and agent-fleet `dsl-views`, task `RelativeDate` nodes, app-core `DashboardBar`, wdrive `FileNavigator` / `VersionHistory` / `ScopeManager` / `KeyManagement` (`formatDateTime`), orchestrator `JobForm`. |
| `2026.10.26-292` | `AppShell` `menuVariant="resizable"` has loose bounds (other variants unchanged). Range: 3.5rem to the smaller of 60% of the window and the window minus 20rem for the content (never under 3.5rem: the minimum wins in a tiny window). `aria-valuemin/max/now` and `--app-shell-menu-width` follow the current limits, also on window resize. Under 6rem the menu shows icons only (initials for an entry with no icon; the label as `title` on the link, so a custom `renderLink` must forward `title`; a separator caption becomes a bare rule keeping its `aria-label`). Between the limits a label or caption too long is cut with an ellipsis (no wrapping) and gets a `title`; the menu scrolls vertically only (`overflow-x-hidden`; separator captions are now cut with an ellipsis in every variant instead of wrapping). `localStorage app-shell.menu-width` stays a plain rem number and is the user's preference: a value outside the current limits is shown held between them and is NOT rewritten (shrink then enlarge the window restores it); it changes only on drag, keys or double-click (reset to 15rem, held between the limits, key removed). Any positive number is accepted; anything else is ignored with a dev warning (the old 10 to 28 range check is gone). Home/End go to the current min/max. `MENU_VARIANT_AB_OPTIONS.resizable.hint` states the new range. |
| `2026.10.26-295` | New `GenericPageRunner` prop `shouldNotifyLoadFailure(failure) => boolean` (see "Failed loads"): `false` skips the "Could not load the data" notification for the first load, poll ticks, URL-param refetches and `$refresh`; absent, behaviour is unchanged. New ctx entry `$ctx.$sourceErrors` (`{ [source]: { message, status? } }`), set for every failed load whatever the host answers, including action `reloadSources` and brain `$reload` failures. Exported types `LoadFailure`, `LoadFailureTrigger`, `ShouldNotifyLoadFailure`, `SourceError`. Needed by orchestrator (page with its own daemon-down alert). No regeneration needed. |
| `2026.10.26-294` | Fix: changing only the "Weekday names" date setting now reaches `DateFormatProvider` readers. `DateFormatter.key` includes `weekdayStyle`; before, the provider kept the old formatter and `weekdays()` (no argument) kept the old style until reload. `DatePicker` / `DateRangePicker` pass their own style and were not affected. |
| `2026.10.27-298` | Fix: `AppShell` showed the page background in the strip above the side menu while the top bar animated (`barOnScroll` `shrink`/`icons`/`hide`), and after a scroll of under 44px. The menu starts where its column does, below the bar's full height, while the bar is shorter. A surface-coloured, inert backdrop (`data-testid="shell-menu-backdrop"`, `aria-hidden`) now spans the column from y=0 behind the bar and the menu, with its width on `--app-shell-menu-width`. No layout, variable or sticky change. |
| `2026.10.27-300` | **Behaviour change** `AppShell` top bar: the pointer no longer changes it. Hovering the bar used to expand a shrunk bar (`shrink`, `icons`) to the full 2.75rem, with bigger text and icons; it now stays as the scroll state says, in every `barOnScroll` mode. Only a keyboard focus expands it (`:focus-visible` on the focused control, so Tab or arrows); a tab focused by a click does not, and a click inside the bar collapses what keyboard focus had expanded. A `hide` bar that is slid away comes back by scrolling up ~8px, at the top of the page or by keyboard focus (hover never could: the bar is out of view). Hosts that relied on hover to read icon-only tabs: the name is the `title` tooltip. `useBarOnScroll(mode, expanded)` keeps its signature; `expanded` now means keyboard focus. |
| `2026.10.31-303` | **Behaviour change** `$sources.<key>.poll` pauses while the tab is hidden (`document.hidden`): no request is sent, and returning to the tab does one immediate reload of the page's sources before the intervals resume. A page opened in a background tab starts polling when first shown. A host that relied on background polling (e.g. to keep a status alive while the tab is hidden) no longer gets it. No regeneration needed. |
| `2026.10.31-305` | New expression `$concat(a, b, ...)` builds a string in a node prop (`to: "$concat('/p/', $route.id)"`); a missing piece makes the whole value `undefined`. `$urlParam.<name>` is now readable in any node prop, not only in `$sources.params`. A literal prop value starting with `$urlParam.` or `$concat(` that was meant as text now resolves (rare). No regeneration needed. |
| `2026.11.6-307` | `HorizontalStack` new `wrap: true` (default `false`, no change without it): children move to the next line whole instead of squeezing, contributed nodes included. **Behaviour change** `Button` and `ButtonLink` labels no longer wrap (`whitespace-nowrap`; `stack`-shape buttons keep wrapping), so a long label in a narrow row overflows instead of growing taller: put the row in a `HorizontalStack` with `wrap: true`. Regenerate `entries.tsx` (and `known-keys.json`, node schemas) to expose `wrap` in YAML. |
| `2026.11.6-309` | No component draws uppercase text any more: side-menu group captions, `CronBuilder` legends, `DateRangePicker` presets heading and the A/B row label keep the case they are written in (`Avatar` monograms stay upper-cased). A/B dock (`AbTest`/`AbExperiments`): larger option cells, never wider than the viewport with sideways-scrolling rows that keep the selected option in view, a spacer at the end of the document, a test nested in a variant (`parentId`) listed above its parent, hints shown on hover and keyboard focus. |
| `2026.11.6-320` | A/B dock (`AbTest`/`AbExperiments`): a row never wraps (one line that scrolls sideways, no 10-column cap), tighter padding and a truncated label (max 6rem) below 640px, and a row scrolled by hand brings the chosen option back into view when the pointer leaves it. The dock still sits beside the side menu, so its width on a phone is the viewport minus the menu. |
| `2026.11.6-318` | `CompactSelect` new prop `defaultValue` (shown while the `urlParam` is absent, URL not written). **Behaviour change** a `CompactSelect` with a `urlParam` whose value is non-empty and matches no option now shows a disabled `Unknown: <value>` option; it used to display the first option while the page kept using that value. An empty value is unchanged. Regenerate `entries.tsx` (and `known-keys.json`, node schemas) to expose `defaultValue` in YAML. |
| `2026.11.6-318` | New `FigureRow` (composite) and `SparklineView` (atomic), see "FigureRow and SparklineView" (figure item has an optional `pointsLabel` for the sparkline's accessible name). Nothing existing changes; run `generate-node-schemas` / `generate-known-keys` and regenerate `entries.tsx` in consuming apps (new `$type`s). |
| `2026.11.6-318` | New nodes `TimeSeriesChart` and `TimeBrush` (see "TimeSeriesChart and TimeBrush"); `Chart` is unchanged. Regenerate `entries.tsx`; they are lazy chunks like `Chart` (recharts). New export `TimeSeriesSyncProvider`. |
| `2026.11.7-326` | `ShellItem` new optional `badge?: number` (a count after the label in the `AppShell` side menu and tabs; see "AppShell item badge"). `CompactSelect` new optional `storageKey` (with `urlParam`): the choice is remembered in `localStorage` and restored into the URL on a later visit, one extra refetch of the sources that read that param (see "Remembering the choice"). Regenerate `entries.tsx` (and `known-keys.json`, node schemas) to expose `storageKey` in YAML. |
| `2026.11.7-330` | **Visible change for every `AppShell` consumer:** the current tab and side-menu row take the "rail" look (`text-content` on `bg-muted-bg`, medium weight, a 3px `--color-primary` bar under the tab or on the left of the row, no glow, no rounded corners). `ShellItem.accent` draws nothing any more (`@deprecated`): the bar follows `--color-primary` (set it with `useRootAccent` or `AccentScope`). A host stylesheet that restyled the current entry from outside can be dropped. See "AppShell current entry (rail look)". |
| `2026.11.7-332` | `CompactSelect` with `urlParam` and NO `placeholder`: a present but empty param (`?name=`) is now read like an absent one (it shows `defaultValue`, and with `storageKey` restores a stored option and keeps the entry), because no option can represent the empty text and the select used to show its first option while the page used its defaults. With a `placeholder` nothing changes. |
| `2026.11.8-334` | `ShellItem.badge` also accepts `{ count?, tone?, icon?, label? }` (`ShellBadge`): an `icon` (info, success, warning, error) replaces the count, `tone` colours the pill (neutral, info, success, warning, danger), `label` is the accessible text and tooltip. A plain number is unchanged. **Visible change:** the pill of the current row or tab is neutral (`bg-surface text-content ring-border`) instead of tinted with the accent. |
| `2026.11.8-336` | A plain count badge on a `ShellItem` (no `label`, no `icon`) has the tooltip "<item label>: <count>" (it was empty). The accessible name is unchanged. |
| `2026.11.14-338` | `ToastProvider`: a long unbreakable word in a message wraps inside the bubble (it pushed the dismiss button out, so the toast could not be closed). |
| `2026.11.14-339` | `ToastProvider`: the dismiss button sits top right, level with the first line, with a larger hit area and full opacity; the message is written in the content ink on every variant (the light error text was 4.41:1) with a 4px accent edge, the icon keeps the variant colour. |
| `2026.11.14-343` | `ToastProvider`: an error toast has no left icon (a red circled cross next to the dismiss button read as a second close control); success and info keep theirs. |
| `2026.11.15-356` | The caption of a side-menu group (`separator` with a `label`) is as large as a link (`text-sm`), semibold and in the content colour; it was `text-xs` and muted, smaller than the links under it. |
| `2026.11.21-359` | `$actions`: `clear: true` (with `resultKey`, no `url`) removes the value stored under `resultKey`, so a `DialogForm` (`visible: $key`) or a Dialog/Drawer opened by a url-less action can be closed: `closeX: { resultKey: key, clear: true }`, wired as `onClose: $closeX` (`onOpenChange` on Dialog and ConfirmDialog). `DialogForm` without `onClose` logs how to wire it (development only). See "Opening and closing a dialog". |
| `2026.11.22-370` | `AppShell` `menuHidden` (boolean, default false = unchanged): no aside, resize handle or backdrop, `--app-shell-menu-width` is `0px` (content, A/B dock and sticky bars take the whole width). Controlled and button-less: the host owns the toggle (e.g. beside the breadcrumb). Showing it again restores the width, a `resizable` one included (the stored value is never touched). Also in this range: `Badge` `onRemove`/`removeLabel`/`title`, `ButtonAction` `form`, opacity modifiers on theme colours, `TimeSeriesChart`/`TimeBrush` `initialWindow`, A/B dock `align` and late `enabled`. |
| `2026.11.27-388` | The generated showcase frames render with the host providers; a frame that needs `urlParam` gets one. |
| `2026.11.27-394` | `Form` holds messages (`messages`, `validate`, a field `error`): an error blocks the submit (Enter included), a warning does not; `ButtonSubmit` and `FormMessages` follow it. `@registryTags` is read on its own line only and a word that is not lowercase kebab-case fails the build. The A/B dock publishes `--floating-bottom-offset`; the floating DataTable batch bar sits above it. |
| `2026.11.27-396` | Every node is wrapped in an error boundary: a component that throws while rendering shows a box `[Type] failed to render: <message>` in its place (production included) and the rest of the page renders. An app boundary above the page no longer sees node-level throws. |
| `2026.11.27-400` | `@requiresOneOf` props (SearchBar: `urlParam` or `value`): the compiler reports `missing-prop-group` instead of a render-time failure. |
| `2026.11.27-401` | `@requiresContextWhen`, `providedContexts` and `HOST_CONTEXTS` (dsl-ui): `missing-host-context` for a prop value the host cannot serve (`PageHeader` `placement: trail`). |
| `2026.11.27-403` | `Button` `loadingStyle` (sweep, dots, bar, pulse, orbit; also on `ButtonSave`, `ButtonSubmit`, `ActionButton`): the wait animation shows after 150 ms, stays 500 ms, keeps the button look and size. A button that only waits no longer takes the muted "off" look. `ConfirmProvider` (dsl-renderer) + `useConfirmDialog` (dsl-ui) replace the native confirm of `$actions.<n>.confirm` when the host mounts them. ActionBar, CardActions, DialogFooter, NavBar, TableRowActions own the size of their buttons (a different `size` is ignored and reported). A padded `Card` body spaces its children. Clicking a row action no longer also triggers the row click. The `DatePicker` calendar stays open when its input is clicked. `Switch` focus is one outline on and off. |
| `2026.11.27-404` | Without `providedContexts` the compiler warns `host-contexts-unchecked` for a node that needs a host context, instead of saying nothing. |
| `2026.11.28-411` | The dock row (`AbTest` of `useRegisterAbTests`) can carry `actions` (buttons after the options, e.g. "Reset scenario"; they never change the choice). `<AbExperiments viewTests={false}>` keeps the `<AbTest>` nodes of views out of the dock and on their `initial` variant while tests registered from code still show (a host that runs the dock only for a scenario picker). A row's options may differ per page: register it from a component that mounts with the page. |
| `2026.11.28-411` | `GenericPageRunner` `scenarioState` opens a page in a chosen state (a `$vars` key replaces the variable's start value; any other name is seeded as an action result, what `visible: $dialog` reads). For a host that shows dev-only scenarios; production does not pass it. Components expose their state as props (`open` + `onOpenChange`, `defaultOpen`): `Collapsible` does. |
| `2026.11.28-414` | A failed `$sources` load notifies with `transient: true`: the page already reads it in `$ctx.$sourceErrors`, so the host should let the notification leave by itself after a few seconds (the inline banner does after 6 s; a host toast maps it to dsl-ui `toast.error(message, { autoDismiss: true })`). Action failures stay without the flag and wait for a click. A source that keeps failing is announced once until it answers again. |
| `2026.11.28-415` | `RadioGroup` options take `description` (muted second line, linked with aria-describedby). New `<NativeControlGuard enabled={...}>` (dsl-ui, dev): warns in the console, once per control, when a native `button`, `input`, `select` or `textarea` has a text/background contrast under 4.5:1 (theme switches included) and names the component to use; it logs whatever `NODE_ENV` is, the host decides with `enabled`. |
| `2026.11.28-416` | Ink of the accent fill: new token `--color-primary-ink` (white in `theme.css`, both themes), read by the primary `Button`, active `ChipButton`, `Stepper` and `TreeView` selection instead of a fixed white. `useRootAccent` / `AccentScope` derive it from the accent colour (white on a dark fill, black on a light one, switch at relative luminance 0.179), so an amber accent no longer gives white-on-amber at 3.19:1. Needs relative colours (Chrome 119+; the existing accent warning now covers it). The fills drawn with `--color-primary` (Badge `primary`, Avatar, selected options of FieldAsyncSelect/FieldMultiSelect) read `--color-on-primary`, derived per theme the same way (from the solid on light, from the lighter tint on dark). Every dsl-ui `Button` carries `data-dsl-button="<variant>"`; `NativeControlGuard` uses it to say the token is at fault instead of advising a dsl-ui component. |
| `2026.11.28-417` | The compiler (and, in development, the console of `GenericPageRunner`) reports `unknown-source-key` and `unresolved-source-placeholder` for `$sources` entries. `NativeControlGuard` reads `color(srgb-linear ...)` (how a browser serialises the accent ink) and, on a dsl-ui `Button`, never advises "use a dsl-ui component". |
| `2026.11.29-422` | `ActionBar.items` and `Dialog.actions` accept only buttons bound to something (tag `action-bar-item`: `ActionButton`, `DialogButton`, `ButtonLink`, `ButtonCancel`, `RefreshButton`, `IconButton`); a plain `ButtonAction` there is `slot-tag-mismatch` (error, or warning with `placement: warning` while a module migrates). Replace it by `ActionButton` (runs a `$actions` entry) or `DialogButton`. Counted before shipping on the views of app-core, queue, machine, project, orchestrator, flow, agent-manager and task: 0 affected. React code (`<DialogFooter>`, `<Dialog actions={...}>` written in TSX) is not checked. |
| `2026.11.29-424` | `ButtonAction` and `ActionButton` take `sizeOverrideReason`: inside a bar that owns the button size (ActionBar, CardActions, DialogFooter, NavBar, TableRowActions) a button keeps its own `size` only when it gives a reason; without one the bar wins and the author is told, as before. `ButtonSubmit` outside a Form is off with the reason "Not inside a Form". |
| `2026.12.11-495` | **Breaking** `TabButton` is removed (nothing in dsl-ui used it and it was taken for a toggle, drawn as a flat label). New `ToggleButton` (on/off, `aria-pressed`, filled when on, outlined when off) and `SegmentedControl` (one choice among 2 to 5, radio semantics); tab strips are `Tabs`. A page using `$type: TabButton` fails the compile with "Unknown component type". |
| `2026.12.11-495` | `DataTable` batch bar is neutral (surface fill and border; was the primary tint). `batchActions[].options` / `moreOptions`: a choice made in the bar, sent as `info.optionId` (TSX) or `option` in the batch body (`{ ids, option }`). |
| `2026.12.11-495` | Tooltips are the dsl-ui `Tooltip`, not the native `title` attribute, on `Badge` (`title`), `ThresholdValue` (`title`) and every button (`title` of `Button`, `ChipButton`, `ActionButton`, `IconButton`), `LiveToggle` and `RefreshButton`. Delay, theme, keyboard focus and screen-reader description are those of `Tooltip`. The remaining native titles (`DateText`, shell badges, table cells and links, chart parts) follow. |
| `2026.12.11-495` | `@wadeck-app/dsl-renderer/violations`: rules `no-styling-in-business`, `fork-contract`, `no-duplicate-of-dsl-ui` for the hand-written components of an app (see "The three layers of an app"). Information first, error later. `uses` (the components a component's render calls) is part of `known-keys.json` and of `generateKnownKeysManifest`. |
| `2026.12.11-495` | New `CompactMultiSelect`: a toolbar filter taking several values (popover of checkboxes, `urlParam` as a comma-separated list, `resetUrlParams`, size `sm`/`md`), accepted in `DataTable.filtersTop`. |
| `2026.12.11-495` | `Button` `loadingStyle` gains `fill` (a tint creeping from the left) and `ring` (label fades, centred ring); on `ActionButton`, `ButtonSave`, `ButtonSubmit` too. |
| `2026.12.11-517` | `hue` (number 0 to 360, an OKLCH hue angle) colours from data: `Progress` (bar or each segment), `Badge` (tint, 1px border, ink; `dashed` for a dashed border) and `VerticalStack` `ruleHue` (2px start rule, needs `indent`). Fixed lightness/chroma per theme keep ink 4.5:1 on its tint and fill/border 3:1 on the page, light and dark (tested every 15 degrees). `hue` wins over `variant` (reported); 360 equals 0, any other out-of-range number wraps modulo 360 (reported), a non-number is ignored (reported). `FieldAutocomplete` takes `showAllOnFocus`, `strict` and (code only) `onInputChange`. All optional, defaults unchanged. |
| `2026.12.9-477` | Every tooltip is the dsl-ui `Tooltip`, never the native `title` (Button and its variants, Badge, ThresholdValue, LiveToggle, RefreshButton, DataTable cells and links, legends, ribbons, badges of the shell). A `title` on a link or DataTable cell now adds an sr-only description to its `textContent`; `no-native-title` fails a new native one. |
| `2026.12.9-477` | `JsonViewer` and the Markdown code fence render `CodeBlock`: a Copy button on every JsonViewer, a bordered `bg-surface-deeper` box (was `bg-muted-bg`), a keyboard-scrollable named region; the fence copy button is named "Copy" / "Copied" (was "Copy code"), a failure shows as an alert and the log line is `[CopyButton] ... could not copy`. |
| `2026.12.9-477` | `DataTable`: a table that scrolls sideways shows a shadow at the edge hiding more columns; in a plain table the `filters` and `filtersTop` bars no longer scroll sideways with the table. New: `badgeIcon`, `badgeTitle`, `minWidth`. |
| `2026.12.9-477` | `Checkbox` has a 24px pointer target and `indeterminate`; `Radio` is drawn by the library (was the browser look); `Text` `truncate`/`maxWidth`; new components `KeyValueList`, `CodeBlock`, `ListRow`/`ListRowGroup`, `HighlightedText`; `Popover` `anchorPoint`. |
| `2026.12.9-477` | `@wadeck-app/dsl-renderer/violations/<rule>` subpaths (`no-styling-in-business`, `fork-contract`, `no-duplicate-of-dsl-ui`) register in `.violations/config.ts` with `true`, no local file. |
| `2026.12.9-478` | Button wait effect: the default `loadingStyle` is `sweep` (was `spinner`), so no button changes size while it waits: `ButtonSave` and `ButtonSubmit` keep their label (`pendingLabel` only shows with `loadingStyle: spinner`). New styles `sparkle`, `shimmer`, `glow`, `stripes`. `ButtonSubmit` takes `size`. |
| `2026.12.9-478` | `Form` messages: an error with `blocks: false` reports the last attempt (a refused PIN) and no longer blocks the submit; `FormMessages` draws it. |
| `2026.12.9-478` | `BulkActionsToolbar` takes only buttons (`@slot tag:button, tag:action-bar-item`, also inline) and has a `floating` pill (`minSelected`, `insetStart`, `reserveVariable`). New `NoticeList`/`NoticeRow`, `VerticalTimeline` status `failed` + `titleContent` + `live`, `HorizontalStack` `columns` (grid tracks) and `data-*`. |
| `2026.12.9-480` | `Text`: `maxWidth` gains `4xs` 96px, `3xs` 128px, `2xs` 160px (table cells); `items` takes child `Text`s after `text` (a sentence of plain words and monospace names, tag `inline-text`); with `truncate` the whole run is cut and the tooltip is its plain text. No change for a `Text` without children. |
| `2026.12.9-485` | `Text` takes `live` (a polite status region, same meaning as `live` on `VerticalTimeline`). Off by default: no change for existing uses. |
| `2026.12.9-487` | New `Icon` (an icon by name). `icon` of `ButtonAction`, `IconButton` and `ButtonLink` takes a name (a YAML name was drawn as text before). `Text`: `size` base/lg, `weight`, `wrap`. `VerticalStack`/`HorizontalStack`: `as`, `role`, `ariaLabel`, `id` (`VerticalStack` forwards `data-*`). `Section`: `level` 2 or 3, `hint`. Icon names `chevron-down`, `chevron-up`, `lock`, `unlock`, `triangle-alert`, `list-checks` join the list. `Checkbox` and `Radio` are registered (they were silently missing from the registry and the manifest): a page can now use `$type: Checkbox`. The entries generator fails the build when `@registryCategory` sits on an exported const. Breaking for a string `icon` on those three buttons: until 485 a string (a text glyph such as `"+"`) was drawn as text; in 487 and 488 any string was taken as an icon name and an unknown one drew the external-link icon (flow-chart zoom buttons). From 491 a string that is not an icon name is drawn as text again and reported once in development; for a glyph pass an element. |
| `2026.12.9-488` | `Progress`: the unfilled track now has a 1px outline in the new token `--color-progress-track` (3:1 against the surface at every level, both themes): a visible change for every `Progress`. `ButtonLink`: `variant: link` (text link for running text, `underline`), router-aware through `AppLink` (a plain anchor outside a router). `ChipButton`: `icon`. `Text`: `data`. `Card`: `ariaLabel`. |
| `2026.12.9-490` | `DataTable` row expansion stays at the start edge of the visible box and as wide as it while the table scrolls sideways (one extra block `div` between the `td` and the content: a consumer selector such as `td > *` could notice it; nothing changes when the table fits). |
| `2026.12.9-494` | `ButtonAction` takes `iconOnly` (needs `icon`): only the icon, in the square geometry of `size`; `label` stays the accessible name (or `ariaLabel`) and the tooltip. Without an icon it shows the label and reports it. Nothing changes for a button that does not set it. |
| `2026.12.11-495` | `Text` takes `tone: warning`. The icon list gains `clock`, `power`, `calendar-clock`, `hand`, `flame`, `layout-grid`, `layout-list`. `Card` with a ribbon: the ribbon row now takes the place of the top padding of the first block (header, else body), so the card is no longer 16px taller than without a ribbon (a `Card` with `padding: md` keeps its height; `sm` is 4px taller and `lg` 8px shorter than the same card without a ribbon, since the row is 16px). `DataTable`: a click on a link, button or field inside a row cell no longer also fires `onRowClick` / `navigateTo` (same rule as a clickable `Card`); a fork that stops propagation to avoid it can go. |
| `2026.12.11-497` | Icon list gains `arrow-down`, `circle-off`, `maximize`, `minimize`, `pause`, `rotate-cw`, `wand`. An unknown icon name now reports the closest names ("Did you mean: plus?") and that names are lowercase with dashes (`Plus`, `Wand2`, `ArrowDown` are not names). The report is a development one: a production build prints nothing, so an unknown name there is drawn as text on a button and absent elsewhere. `generateKnownKeysManifest` throws, instead of returning `{}`, for a folder whose components carry no `@registryCategory`. |
| `2026.12.11-498` | `Dialog` and `Drawer` run on Radix (focus trap, Escape layering, outside press, scroll lock); behaviour kept, a `data-autofocus` element still takes the initial focus. `Section` `boxed`, `Tooltip` `shrinkable`/`capped`, `Icon` `invisible`, `VerticalStack` `align`, `ConfirmDialog` message in a block (a list or paragraphs is valid), `CopyButton` `iconOnly` failure (danger icon, reason in the tooltip, alert for screen readers only). `@wadeck-app/dsl-ui` exports `reportAuthoringMistake`, `reportAuthoringError`, `ICON_NAMES`, `closestIconNames`; `@wadeck-app/dsl-renderer/build/unknownIcons` exports `findUnknownIcons` (static `unknown-icon` check, needs `@iconProp` on the component prop). |
| `2026.12.11-499` | A button that waits (`loading`, `ActionButton` while its action runs) shows its `loadingStyle` effect on the render of the click, with no delay, and keeps it at least 500 ms; its cursor is the progress cursor, not the forbidden one (a button that is off keeps `not-allowed`). `Dialog` and `Drawer`: header and footer bars are compact (`px-4 py-2.5` / `py-3`), the close button is a square icon button. `FieldTags` takes `suggestions` (fuzzy combobox: exact, prefix, word prefix, letters in order, one or two typos; matched letters in bold; last Create/Add row; Enter keeps the typed text; leaving the field keeps it as a tag). `Markdown` `breaks` keeps single newlines, and a refused link shows its address as text after the link text. `NoticeRow` `failureLabel`. |
| `2026.12.11-500` | `ActionButton`, `ButtonSave`, `ButtonSubmit` take `loadingStyle: none` (busy and not clickable, nothing drawn: for a wrapper that draws its own effect). |
| `2026.12.11-501` | Correction of 499, by user verdict: a waiting button keeps the cursor it has at rest (no progress cursor, no forbidden one). `loadingStyle: spinner` no longer changes the size: the arc is drawn over the label, which stays (and the icon of `ActionButton` / `ButtonAction`); `ButtonSave` and `ButtonSubmit` never show "Saving..." (`pendingLabel` is deprecated, ignored). The selection count of the batch bars uses fixed-width digits. dsl-renderer: a component entry whose `knownKeys` is empty (what a production build of a lib leaves) gets one "keys not checked" note instead of every key reported unknown. |
| `2026.12.11-504` | The `actions` footer of `Dialog` wraps its buttons (`flex-wrap`): long buttons go to a second line on a narrow dialog. Put a dialog's buttons in `actions`, never in a sticky bar inside the body with negative margins (the body padding is `px-4`; such a bar adds a horizontal scrollbar). A long list inside a dialog has no `max-h` of its own: the body is the only scroller. |
| `2026.12.11-506` | `Icon` takes `tone` (the names of `Text`) and `spin`; 22 icon names (`arrow-left`, `arrow-up`, `check-check`, `circle-check`, `circle-help`, `folder`, `git-branch`, `git-fork`, `image-off`, `key-round`, `keyboard`, `loader-circle`, `paperclip`, `pin`, `pin-off`, `plug`, `send-horizontal`, `shield-alert`, `shield-check`, `shield-plus`, `user-cog`, `zap`); `Text` takes `tabular`, `reserve` (`8ch` to `16ch`) and `focusable`; `IconButton` takes `pressed` (aria-pressed and a tint). dsl-renderer: `no-styling-in-business` also reads `.ts` files (a table of utility classes or a styling import in a helper), new rule `fork-budget` (forks at most 25% of a package's components, at most 40% of them `@upstream none`, judged from 4 forks); app-core-cli runs every rule of `dslLibRules`, none can be lowered by a module config. |
| `2026.12.11-507` | Five more rules in `dslLibRules`, all errors in `app-core-cli check`/`package`: `fork-native-controls` (native `input`/`select`/`textarea`/`button`/`table`/`dialog` and `title=` in a fork), `fork-draws-something` (a fork whose elements only lay out components), `no-handwritten-css` (over 60 lines outside forks), `no-look-pinning-tests` (`toHaveClass`, `className`, `toHaveStyle` in business tests), `component-size` (business file over 200 code lines, fork over 350). A module cannot lower or turn off any layer rule; the shell refuses a module whose manifest was not checked by app-core-cli 2026.12.11-331 or later or that has findings. |
| `2026.12.11-508` | `Badge` takes `focusable` (a keyboard stop for a badge that has a `title`; reported without one); `Collapsible` takes `expandable: false` (a static row with the same spacing); `Progress` takes `segments` (several parts of one bar, variants add `warning` and `muted`, `value` becomes optional); `CodeBlock` takes `maxLines` ("Show more (N more lines)"); `Badge`, `Banner`, `Notice` and `NoticeRow` write `data-variant` (the variant they are drawn with; `Badge` also `data-tone`) so a test asserts the meaning without a class (`ButtonAction` already has `data-dsl-button`); `FieldSecret` takes `username` (a hidden read-only username input for the password manager, needs `autoComplete` other than `off`); `--color-primary` of a host accent has its OKLCH lightness capped at 0.5 on light, so link text and Badge/Avatar fills stay readable (>= 4.5:1) with an orange, lime or cyan accent. |
| `2026.12.11-509` | `HorizontalStack` `itemSizes` takes `auto` (natural width, never shrinks), `shrink` (natural width, may shrink) and `end` (pushes itself and the next children to the end); `VerticalStack` takes `divided` (a rule between the children) and `indent` (1, 2, 3, 4, 6, 8); `Banner` takes `ariaLabel` and `announce` (`alert` or `status`, over the role of the variant); `CodeBlock` takes `copyLabel` and `tone: danger`; `Text` takes `italic` and tone `info` (also on `Icon`); `DateText` takes `tone`, `size` and `milliseconds`; `ChipButton` takes `tone` (`warning`, `danger`: tints the resting chip, `data-tone`); `ScrollArea` takes `ariaLabel`, `focusable` (keyboard tab stop and region, needs `ariaLabel`), `padding` and `data-*`; 11 icon names (`globe`, `flag`, `bot`, `square`, `circle-dot`, `square-terminal`, `server-cog`, `circle-alert`, `circle-x`, `octagon-alert`, `folder-open`); `NativeControlGuard` reads `oklch()` (the accent text of a host colour); `no-look-pinning-tests` no longer counts `classList.add/remove` (a write is the shell theme input, not a look). |
| `2026.12.11-510` | `HorizontalStack` and `VerticalStack` take `as: span` (an inline row or column, for a stack inside a button or a sentence where a `div` is invalid) and `elementRef` (code only: a ref object or a callback that receives the root element, to measure it or find it when scrolling); a `KeyValueList` item takes `node` (code only) instead of `value`, to show a component such as a `DateText` with its tooltip. |
| `2026.12.11-511` | Wait effect, by user verdict: every `Button` (so `IconButton`, the ActionBar buttons, `ActionButton`, `ButtonSave`, `ButtonSubmit`, `ButtonAction`) shows ONE effect while `loading`: a 2px lit ring with two comets and a soft glow, turning just outside the border (the button keeps its size, label and cursor; reduced motion: a still ring). `loadingStyle` is now `orbit` (default) or `none`; `spinner`, `sweep`, `dots`, `bar`, `pulse`, `fill`, `ring`, `sparkle`, `shimmer`, `glow` and `stripes` are removed. `Dialog` takes `dirty` (+ `discardPrompt`, `keepEditingLabel`, `discardLabel`): Escape, backdrop and the close button ask before discarding. `HorizontalStack`/`VerticalStack` take `padding`, `paddingX`, `paddingY` (sm, md, lg). `Collapsible` shows its title when the registry passes `header: null` (YAML pages never showed it). Icons `chart-gantt`, `message-square-plus`, `folder-input`, `shield-minus`. |
| `2026.12.11-512` | `Progress` takes `from` (the filled part starts there: a span of the total, `value` is its end); `HorizontalStack`/`VerticalStack` take `gapX`/`gapY` (one axis, the values of `gap`), `breakWords` (a long word wraps inside the stack) and `role: note`; `Text` takes `tone: inherit` (the colour around it), `block` and `wrap: fit` (`overflow-wrap: anywhere`: a long word breaks only where it does not fit, `anywhere` is `break-all`). The wait ring turns with the keyframe `dsl-ring-turn` (renamed from `dsl-orbit`: a module stylesheet built with an older dsl-ui keeps a `dsl-orbit` without the centring translate and, loaded last, broke the ring on 511 inside the shell: a module needs a rebuild on 512 to get the ring right). |
| `2026.12.11-514` | `Collapsible` takes `padding` (`none` removes the body padding for rows that bring their own, `sm`); `Text` takes `visuallyHidden` (only assistive technology gets it) and `live: assertive` (an alert); `DataTable` draws the expansion panel row only for a row that passes `expansionCondition` and warns once when a table with expansion has rows without `rowKey`; `Tabs` takes `size: sm` (compact tabs, tighter strip and panel) and `padding` (sm, md, lg: pads the panel; with `fill` the strip stays pinned and only the panel scrolls); `Collapsible` takes `id` (a jump target that keeps clear of the sticky shell bar) and `data-*` on its root. |
| `2026.12.11-515` | `CompactMultiSelect` takes `options[].count` (muted number at the row end, read after the label), `searchable`/`searchLabel` (case-insensitive substring filter, text reset on close), `selectAll`/`selectAllLabel` (acts on the visible rows), `open`/`onOpenChange` (page-controlled list), `label` and `showSelectedCount` (count badge, trigger named "<ariaLabel>, <n> selected"); all optional, defaults unchanged, odd values reported and ignored. |
| `2026.12.11-518` | `ButtonAction`, `ToggleButton` and `Switch` pass `aria-describedby` to the control: a `Tooltip` around them now describes the button or switch for a screen reader (it was dropped). |
| `2026.12.11-519` | New optional props, defaults unchanged: `DataTable` `ariaLabel` (names the `<table>`), `FieldText` `mono` and `width` (`sm`, `md`, `lg`, `full` as a maximum), `Text` `wrap: preserve` (keeps line breaks and spaces, still wraps; contradicts `truncate`), `HorizontalStack` and `VerticalStack` `paddingTop` and `paddingBottom` (a side wins over `paddingY` and `padding` for that side). Icon list gains `history`, `scroll-text`, `ban`. An odd value is reported and ignored. |
| `2026.12.12-582` | `IconButton` takes `count`: a plain number below the icon, inside the button (a rail of icons with their totals); it is not part of the accessible name, nothing is drawn for 0, and it wins over `badge` (both together are reported). |
| `2026.12.12-583` | `RadioGroup` options take `icon` (an icon name drawn before the label, hidden from assistive technology). |
| `2026.12.12-585` | `SearchBar` takes `invalid` (`aria-invalid` and a warning border), `onBlur`, `counter` (a status text such as "3 of 12" inside the field) and `data` (`data-*` attributes on the input, same convention as `ListRow`). `FieldText` takes `onKeyDown`, `onBlur`, `data` (on the input), `ariaDescribedBy`, `invalid` (danger border, no message), `spellCheck`, `autoComplete` and `combobox` (`role="combobox"` with `expanded`, `controls`, `activeDescendant`, `autocomplete`). `ColorPicker` `labels` (with `radio`): each swatch is a bordered row showing the dot, the label and a check when selected. `Banner` takes `overlay`: it floats over the top edge of its positioned parent and takes no room in the flow. `VerticalStack` and `HorizontalStack` `paddingBottom` accepts `reserve`: the room a bar floating at the bottom needs, read from the CSS variable `--dsl-bottom-reserve` (0 when unset). Reported and ignored on another padding. `Checkbox` takes `isolate`: a click or a key press on it (and its label) does not reach an ancestor handler. `ContextMenu` takes `anchorPoint` (`{ x, y }`): the menu opens at that viewport point, `trigger` is then optional. Both together, neither, or a point that is not two finite numbers are reported. |
| `2026.12.12-587` | `RadioGroup` options take `tooltip`: a hint on hover and keyboard focus of the option, also its accessible description, for a choice that shows its title only. |
| `2026.12.12-589` | `HorizontalStack` takes `oneLine`: the children wrap as with `wrap`, the stack is one text line high (`1lh`) and clips what wrapped out, and it may shrink in its parent: a name followed by a folder keeps the name and drops the folder when there is no room. Ignored with `columns`. |
| `2026.12.12-589` | `Tabs` takes `wrap`: the tabs move to a further line when the strip is too narrow, instead of scrolling sideways with no cue. |
| `2026.12.12-591` | `Text` `wrap` `words`, `anywhere` and `fit` now also set `white-space: normal`: a text inside a `ListRow` or a chip (drawn by a button, which sets no-wrap and every child inherits it) wraps again when it asks to. |
| `2026.12.19-594` | `HorizontalStack` takes `hiddenBelow` (`sm`, `md` or `lg`): the stack is hidden below that breakpoint with CSS only (`max-<bp>:hidden`), it stays in the DOM and keeps its children mounted, so a search box inside keeps its focus and text when the width crosses the breakpoint. |
| `2026.12.19-596` | New rule `dsl-renderer/component-has-story` in `dslLibRules` (subpath `@wadeck-app/dsl-renderer/violations/component-has-story`): every component of an app-module, business or fork, has a story file next to it. It blocks in `app-core-cli check` like the other rules, so a module needs stories (and a Storybook that renders them) before it adopts a CLI that bundles this version. |
| `2026.12.19-597` | `IconButton` `badge` is anchored to the corner of the icon, not to the corner of the button: it overlaps the 16px icon by the same 6x7 px on `icon-xs` (22px), `icon-sm`, `icon` and `icon-field`. Before, the same fixed offset covered 52% of the icon on a 22px button and 13.5% on a 36px one (measured on the real page). The badge sticks out about 8px right and 6px above a 22px button: leave that room. |
| next | `pageTypesGenerator` takes `componentTypes(name) => { typeExpr, imports? } | { error }` and emits `type _Bind_<Page>_<n> = Assert<...>` for every prop bound to `$sources.x[.path]`, so the module's `tsc` rejects a wrong binding; expressions are logged as `binding-unchecked`. A page that binds such a prop now FAILS the build when `componentTypes` is not given (or has no answer for the node's `$type`), and when the source is not declared on the page. See "Typed bindings". |
| next | `$actions` and `$queries` entries may be written with `$type` and are then executed by an action type the host registers (`actionTypes` prop and compile option); see "Action and query types". New context key `$ctx.$actionError.<name>` (message of the last failure, for typed and untyped actions). Entries without `$type` are unchanged. |
| next | A brain param that looks like an expression but does not resolve (`id: $route.id`: only `$outputs`, `$sources`, `$vars`, `$brains` do) now warns once in development; it still reaches the brain as text. |
| next | `$sources` entries may be written with `$type` and are then read by a source type the host registers (`sourceTypes` prop and compile option); see "Source types". Entries without `$type` are unchanged. |
| next | `$brains` is deprecated: each brain gets a `deprecated-brain` warning (compiler and development console); nothing is removed. |
| next | `dsl-renderer/component-has-story` is a WARNING until 2026-12-19T20:20Z (`blocking` is false before, undefined after: time based, read when the check runs), then an ERROR in `app-core-cli check` for every module whose CLI bundles this version, including CLIs published before that time. The message is ONE finding per package (count + first three missing stories), not one line per file. A module with components and no stories fails from the deadline: write the stories (and a Storybook that renders them) before then. |
| next | `dsl-renderer/component-has-story` now asks a story of FORKS only (files under `dsl-forks`); business components (`dsl-components`) are no longer flagged, unit tests cover them. Same grace period (warning until 2026-12-19T20:20Z, then error); the message counts forks ("N forks have no story"). |
| next | New rule `dsl-renderer/no-glue-in-business` (subpath `@wadeck-app/dsl-renderer/violations/no-glue-in-business`, in `dslLibRules`): a business component does not load data, poll (`setInterval`) or read the URL itself; the YAML view declares it (`$sources`, `poll`, `$urlParam`) and passes props. A warning until 2026-12-26T00:00Z (the message says so), an error from then on in every CLI that bundles it, with nobody to flip it. |
| next | New rule `dsl-renderer/no-glue-via-helper` (subpath `@wadeck-app/dsl-renderer/violations/no-glue-via-helper`, in `dslLibRules`): closes the loophole of `no-glue-in-business`, which only saw the primitives. A business component that imports a binding reaching `fetch`, `setInterval` or the URL (a module HTTP client, a barrel re-exporting it, a wrapper calling it) is reported at the import line. A warning until 2027-01-09T00:00Z (the message says so), an error from then on in every CLI that bundles it, with nobody to flip it. |
| next | New rule `dsl-renderer/no-css-scope` (subpath `@wadeck-app/dsl-renderer/violations/no-css-scope`, in `dslLibRules`): an app-module must not scope its CSS. Flags Tailwind/PostCSS `important` other than `false` (`tailwind.config.*`, `build-css.*`, `postcss.config.*`) and exported scope wrappers (`Scope`, `*Scope`, `*ScopeFork`, `SCOPE_CLASS`) in `dsl-components` / `dsl-forks`. Its default scope adds the root config globs of a module. A warning until 2027-01-09T00:00Z (the message says so), an error from then on. |
| next | New rules `dsl-renderer/experiment-expiry`, `experiment-active` and `experiment-undeclared` (subpaths `@wadeck-app/dsl-renderer/violations/<kebab-id>`, in `dslLibRules`): throwaway code is a dated experiment, `// @experiment <probe 1d, spike 2d, migration 7d, ab-variant 7d> <YYYY-MM-DD start, UTC> <reason of 20+ characters>`, living to the end of the day start+N. A malformed or expired marker is an error (no grace); an active one is a non blocking info; a workaround comment with no marker (`workaround`, `hack`, `for now`, `temporary`, `quick fix`) is a warning until 2027-01-09T00:00Z, then an error. |
| next | A/B dock (`AbDock`/`AbExperiments`): the hint of an option or action button is now the `Tooltip` card (dark, after the default hover delay, at once on keyboard focus) instead of a grey bubble above the dock, so it looks like the test name's tooltip. No prop changes (the internal `AbRow` is not exported). |
| next | `DataTable` keys each row by its `rowKey` value (default `id`, else the row's `key`, else its position) instead of its position: when a refresh inserts rows above a row between the press and the release of a click, the pressed button stays in its own row and the click no longer acts on the row that took its place. Rows that share a value get the number of the occurrence appended, so React never sees two equal keys. Rows with no value keep their position as before. |
| next | The `NativeControlGuard` low-contrast warning now prints the two colours it measured (`text rgb(r, g, b) on rgb(r, g, b)`), so a warning that does not reproduce (a control read while it changes) can still be diagnosed from the console alone. |
| next | `Badge` takes `loading`: the orbit ring of a loading Button around the badge, no change of size or layout (`aria-busy`, `data-loading="orbit"`, shown at least 500 ms). Asked by machine-owner (per-machine loading chips). |
| next | `Tag` takes `hue` (number 0 to 360, computed colour: tint, border, ink, same as Badge) and `dashed` (dashed border, needs a numeric `hue`). Asked by flow-owner (#205 item 2). |
| next | New `FieldKeyValueList`: a labelled, growing list of key/value rows (controlled: `rows` + `onChange`), an add button, a remove button per row named by `removeLabel(position)` (a function: code only), `keyType` text or number, `disabled`. No validation inside (empty and duplicate keys are kept as typed). Asked by orch-owner (their `KeyValueRowsField`). |
| next | `Badge` `loadingStyle` (`orbit` default, `spinner`): with `spinner` a loader icon turns in place of the badge `icon` (before the label when it has none), same size and layout, `aria-busy`, still icon for reduced motion, no ring; `data-loading` says which. Asked by machine-owner (the user wanted a turning icon on the machine chip, not the ring). |
| next | `ScrollArea` `maxHeight` (`sm` 10rem, `md` 16rem, `lg` 24rem): caps the pane and scrolls the content beyond it; with `fill` it is reported and ignored. `HorizontalStack` `reserveControlHeight`: the row keeps at least the height of a small control (26px). Asked by agent-manager-owner (to retire the StderrTailDisplay and SendHeaderLine forks). |
| next | `SearchBar` takes `bind: <var>` like the Field components: outside a Form and a table row it reads `$vars[bind]` and writes it (typing and its clear button), the native replacement of a setVar brain; an unset variable is an empty box. **Behaviour change**: in a YAML node `value` and `onChange` are no longer keys of `SearchBar` (the bound entry owns them: use `bind`, or `urlParam`); they stay React props. Every bound entry (all Field components too) now logs an error and writes nothing when it is edited without a `bind` key, instead of writing the variable "undefined". Asked by orch-owner. |
| next | URL params: the setter of `useUrlParam` / `useOptionalUrlParam` and `UrlParamService.set(key, value, opts)` accept `null` as the value, which DELETES the key (a cleared filter leaves no `?key=`). **Type change for a custom `UrlParamService` host**: `set` must accept `string \| null` and delete on null (RouterProvider does). Asked by flow-owner. |
| next | `Badge` `size: xs` now follows the shell density: its text is the new preset size `text-2xs` (`--text-xs` minus 1px, same line height as `xs`) instead of a fixed 11px. Needs the updated `tailwind-preset` (or `styles.css`, which carries the class). Asked by agent-manager-owner. |
| next | dsl-renderer: `UnknownComponentProvider` (`render(type, node)`) lets the host draw a node whose `$type` is not registered (element, `null`, or `undefined` for the default alert); the default is unchanged. Asked by app-core-owner (the real state of a module library instead of a fixed sentence). |
| next | New `@wadeck-app/dsl-ui/styles.css`: the compiled Tailwind classes of dsl-ui (no preflight, no tokens, no layer, no important). The SHELL imports it once after `theme.css` (and layers it by tier as it does for its own sheet); an app-module no longer compiles dsl-ui classes (drop the preset and the dsl-ui content globs from its Tailwind step, or the whole `style.css` step when its components carry no `className`). A module with its own classes keeps compiling only those. Decided by the user: the shell owns the theme, dsl-ui the classes, modules no style. |
| next | New `AlertCard` (`tone`, `title`, `meta`, `onClose`, `closeLabel`, `progress` 0 to 1, `progressLabel`, children): ONE notice as a card, no placement and no live-region role (the shell owns the corner, order and aria of the stack). Asked by app-core-owner and orch-owner; replaces the orch fork FloatingNoticeStack once app-core ships its alert stack. |
| next | New `Image` (`src`, `alt`, `height`, `fit`, `enlargeable`) and `ImageGallery` (`label`, `items: [{ src, alt }]`, `thumbnailHeight` default 96): lazy loaded images from a plain URL (it cannot carry a header), a click enlarges to 90vw x 90vh (contain) in a modal with previous / next, counter, arrow keys, Escape; a failed image shows its alt text; an empty `alt` / `src` / `label` is reported. Asked by task-owner (images attached to a task). |
| next | `typeOf` is required on `SourceTypeDescriptor` and `ActionTypeDescriptor` (the grace period ended 2026-12-20T15:40Z): the TypeScript compiler refuses a type without it, and a JavaScript host that leaves it out fails `pageTypesGenerator` naming the entry. The `now` option of `pageTypesGenerator` is removed. |
| next | New subpath `@wadeck-app/dsl-ui/storybook-preview` for the Storybook preview of an app (`app-core-cli storybook`): `withTheme` (decorator: the story renders inside the dsl-ui `ThemeContext` and the `dark` class of `<html>`), `themeGlobalTypes` (toolbar switch light / dark) and `themeInitialGlobals`. Use: `export default { decorators: [withTheme], globalTypes: themeGlobalTypes, initialGlobals: themeInitialGlobals }`. A theme global that is neither `light` nor `dark` throws, naming the two exports to set. |
| next | `storybook`, `@storybook/react`, `@storybook/react-vite` and `@storybook/addon-docs` are now `dependencies` of `@wadeck-app/dsl-ui` (they were devDependencies): installing dsl-ui is enough to have Storybook, an app or app-module adds no Storybook dependency and dsl-view ships no extra binary. Each consumer writes its own `.storybook/main.ts` (stories glob, `@/` alias) and `.storybook/preview.ts` (`withTheme`, see the row above) and runs its own `storybook dev`. |
| next | `$sources.<name>.pollAlone: true`: the poll tick of the other sources no longer reloads that source (it still loads at mount and on a `$urlParam`/`$route` param change, and `refresh(<name>)` reloads it); with its own `poll` it reloads itself alone at its own pace. Without the key every tick still reloads every source, as before. |
| next | Two sources of a page polling at the same pace now share one timer (each tick reloaded every source once per timer, so N sources at 5s fetched each source N times per 5s). Sources at different paces keep one timer each, and a tick still reloads every source except the `pollAlone` ones. |
| next | A source skipped because a `{placeholder}` of its url resolved to empty (no `?session=` yet) logs its "Skipping source" warning once per page, not at every poll tick; the warning comes back if the value reappears and disappears again. |
| next | `$actions.<name>.notifyFailure: false`: no page notification for a failed action, the caller of the named handler shows the rejection itself (default true, a failure stays reported). |
| next | The `NativeControlGuard` does not measure a control while a transition or animation runs on it or on an ancestor (it looks again 200 ms later): a colour read mid-transition was neither the old nor the new one and gave contrast warnings that did not reproduce. |
| next | BEHAVIOUR CHANGE of `poll`: a tick reloads the source that polls and the sources reading its data (`$source.<name>.` in a param), not every source of the page. A source without `poll` is loaded at mount, on a `$urlParam`/`$route` param change, on `refresh(<name>)` and after an action with `reloadSources`, never by another source's tick. A page that relied on a polled source refreshing an unpolled one: give the other source its own `poll`. `pollAlone` (610-614) is now the default and the key is accepted with no effect (remove it). A failed named action handler also always logs `[GenericPageRunner] action "<name>" failed: <message>` in the console, whoever shows the failure. |
| next | `$actions.<name>.concurrent: true`: several calls of a named handler may overlap (reads driven by typing or paging, e.g. a GET with `{q}` in its url). Without it a call made while another runs is still ignored. |
| next | `$actions.<name>.omitUrlParamsFromBody: true`: a form field the url consumed through a `{key}` placeholder is not repeated in the request body (for a route that refuses unknown fields); an empty body is not sent. Default unchanged: the whole form data is the body. |
| next | dsl-ui `usePollTick({ active, intervalMs })`: a counter that goes up every interval while active (hidden tab skipped, catch-up once on return); a business component re-reads from a `$actions` GET handler on each tick, since a timer in a business component is flagged by `no-glue-in-business`. |
| next | `GenericPageRunner` `beforeRequest(spec, { name, urlTemplate, routeParams, searchParams, body }) => { url, body }` (type `ActionRequestHook`): a host shapes the request of a named handler right before the fetcher, and the runner then skips its own placeholder substitution, `strictParams` and `omitUrlParamsFromBody`; a throw fails the action. `hostActionKeys: string[]`: `$actions` keys the host reads from `spec` in that hook, accepted by the runtime unknown-key check and by the `hostActionKeys` option of `findUnknownKeys` / `compileDslDocument` / `compileDslPagesDir` (listed after the built-in keys); other typos are still reported. Both optional: absent, nothing changes. |
| next | Density is a host token set: `text-xs/sm/base` read `--text-xs/-sm/-base` and `--leading-xs/-sm/-base` (unset = Tailwind's values), and the icon button heights are `calc()` on the leading tokens. An app shell sets them on `:root`; a module must not redefine `.text-xs`. See `theming.md`. |
| next | Action and query urls take an optional query value `?name={key?}`: the pair is dropped when the value is absent or empty (the `?` too when none is left); `{key?}` in the path is an error. Same grammar as app-core's `beforeRequest` hook. |
| next | `$queries` (named GET reads, `ctx.<name>` with the read defaults, compiler checks `query-not-get`/`unknown-query-key`) and `useQuery(runner, params, { paceMs })` in `@wadeck-app/dsl-renderer`: loading, last good data, error, latest-wins on the parameters, pace, hidden tab. See "Reads a component drives". |
| next | `CodeBlock` takes `copyPlacement: top | end` (default `top`, the Copy button in its own row above the text): `end` puts it after the text on the same line, for a one-line command. |
| next | `CodeBlock` `copyPlacement` now defaults to `end`: the Copy button sits after the text on the same line, so `CodeBlock`, `JsonViewer` and the Markdown code fence no longer spend a row above the text on it. Nothing to change to adopt it; a consumer that wants the old layout sets `copyPlacement: top`. |
| next | `FieldAutocomplete`, `FieldAsyncSelect` and `FieldTags` (with `suggestions`): a click on the field reopens a closed list even when the field still has the focus (after Escape or a pick), as the chevron or a keystroke does. |
| next | `FieldAsyncSelect`, `FieldMultiSelect` and `FieldTags` (with `suggestions`) get the closing paths of `FieldAutocomplete`: a visible chevron on the field, Escape, a press outside, leaving the field; `FieldMultiSelect` also ends its list with a visible **Done**; in a Dialog or Drawer the lists stay inside its body (they flip above the field or shrink and scroll) and never cover its footer. **Behaviour change**: the initial focus a Dialog or Drawer gives to its first field no longer opens the list of `FieldAutocomplete`, `FieldAsyncSelect` or `FieldTags`; a click, ArrowDown, typing or the chevron opens it (a focus by the user outside a modal still opens it). |
| next | `FieldAutocomplete` has a chevron at the end of the field (a toggle: it shows every option, or closes the list; the focus stays in the input), closes the list when the focus leaves the field (it used to close only on Escape, a press outside or a choice), and its list stays inside the body of the Dialog or Drawer it sits in (it flips above the field or shrinks and scrolls) so it never covers the footer actions. Nothing to change to adopt it. |
| next | `DataTable` takes `notSelectableReasonField` (a row field): the tooltip of a row that cannot be selected is that row's own reason ("Expired", "Answered on another machine"); `notSelectableReason` stays the fallback for rows where the field holds no text. |
| next | The modals (`Dialog`, `Drawer`, `ConfirmDialog`, the image lightbox of `Image`/`ImageGallery`) no longer insert a `<style>` element when they open (Radix locked the scroll through react-remove-scroll, which does): a host with CSP `style-src 'self'` sees no violation. The page scroll is locked through the CSSOM (`overflow: hidden` on the body, the scrollbar width kept as padding); focus trap, aria-hidden on the rest, Escape and outside-press are unchanged. Nothing to change to adopt it. |
| next | `Banner` takes `details` (and `detailsLabel`, default "Show details"): the banner stays one line with its action, an info button opens the explanation under it and closes it again. Use it instead of a hand-made expandable. |
| next | `Chart` takes `error` (the failure text of its source: shown in place of the skeleton, role=alert, so a failed source no longer pulses a skeleton forever) and `emptyMessage` (default "No data"). Form: a `required` field that is empty (FieldText, FieldTextarea, FieldSelect, FieldNumber, FieldDate, FieldDateTime, FieldTime) now reports "<label>: Required" to its Form, so `ButtonSubmit` and `ButtonSave` are off with that reason (and `ButtonSave` is off, with the message, while any blocking message exists). **Behaviour change**: a form with an empty required field can no longer be submitted. Not covered: FieldDateRange, FieldSecret. |
| next | `DataTable` `selectable`: shift + click (or shift + space) on a row checkbox selects the rows between the last clicked row and this one, in the visible (sorted, filtered) order; ctrl/cmd + click toggles that row alone; a plain click toggles one row. New `selectableCondition` (a row field, `!field` allowed; a row where it is false has a disabled checkbox, skipped by the header checkbox and by ranges, and leaves the selection when it turns false) and `notSelectableReason` (its tooltip). Nothing to change to adopt the modifiers; a table without `selectableCondition` behaves as before. Header checkbox: selects every selectable row, clears when all are selected. |
| next | `DataTable` takes `expansionMode: single | multiple` (default `single`, today's accordion): `multiple` keeps every opened row open, each toggle closes only its own row; `expansionCondition` and the stable row key apply in both modes. |
| next | `DataTable` `expansionMode` now defaults to `multiple`: several rows stay expanded at once; `single` (accordion: opening a row closes the open one) only when asked. Values and prop name unchanged; an unknown value is reported and treated as `multiple`. Asked by machine-owner (user feedback). |
| next | dsl-ui fonts are host tokens: `font-sans` reads `--font-sans` (fallback Inter, then the system stack) and `font-mono` reads `--font-mono` (fallback the Tailwind monospace stack). A shell registers its font faces and sets the two variables once on `:root`; a module registers extra families through the shell, not by embedding base64. Nothing changes for an app that sets neither. |
| `2026.12.12-578` | `ColorPicker` option `color` accepts `var(--token, #fallback)` (a `var()` with a colour fallback), not only `var(--token)`: a theme token with a default is a plain colour. |
| `2026.12.12-576` | `ColorPicker` takes `radio` (a radiogroup of small swatches: `role="radio"`, `aria-checked`, one tab stop on the checked one, arrow keys pick and wrap, `data-swatch`), and its options take `color` (`#hex`, `rgb()`, `hsl()` or `var(--token)`, anything else is reported and left grey) and `none` (the no-colour option, a mark instead of a dot). Without `radio` nothing changes. |
| `2026.12.12-574` | `Link` takes `sameTab` (with `external`): the absolute address opens in the current tab, no `target="_blank"` (an endpoint whose response opens a file on the machine without leaving the page). Without `external` it is reported and ignored. |
| `2026.12.12-572` | `Collapsible` takes `wrap` (the parts of a `header` flow onto further lines on a narrow row), `trailing` (a node at the end of the toggle row, outside the toggle: it does not open the body and stays visible on a row with nothing to open) and `tooltip` (on the whole toggle, also its description; reported on a row with nothing to open). |
| `2026.12.12-521` | `ListRow` takes `to` (in-app) or `href` (external) and is then a link with the same look, hover and selected/current looks (`selected` and `current` say `aria-current`; a disabled link row does not navigate and shows `disabledReason`; `to` wins over `href`, a link wins over `onClick`/`onDoubleClick`, both reported); `ListRowGroup` keeps its arrow keys over link rows and takes `bordered` and `divided`. `Card` and `VerticalStack` take `sticky` (under the app shell bar, below overlays); `SplitLayout` `stickyTop` takes `shell-bar`. Defaults unchanged. |
| `2026.12.12-522` | `Progress` `label` is now the accessible name of the progressbar (it was only text next to it); `ListRow` passes `aria-describedby` (a `Tooltip` around a row describes it, button or link row). New spacing token `shell-stack` (`top-shell-stack`, `scroll-mt-shell-stack`): the shell bar PLUS a page sub-bar that publishes `--app-shell-subbar-height` (0px when absent). `Collapsible` `id` (scroll margin), `Card`/`VerticalStack` `sticky` and `SplitLayout` `stickyTop: shell-bar` now use it, so a jump target or a sticky strip clears both bars. The sub-bar itself keeps `top-shell-bar` (it must not count its own height). |
| `2026.12.12-523` | Icon list gains `folder-plus`, `folder-cog`, `message-square-share` and `ellipsis-vertical`. A name outside the list is still reported and drawn as its text: check the names of a module against `ICON_NAMES` (lucide names that look right are not all there). |
| `2026.12.12-524` | `ButtonAction` takes `current` (`page` or `true`): `aria-current` for the button that names where the user is (the last crumb of a path bar). `LogPane` lines take `tone` (a 2px left rule in the tone colour, same names as `Text` tones) and `data` (`data-*` attributes on the line); every line carries `scroll-mt-shell-stack`, so a line scrolled to clears the shell bar and its sub-bar. |
| `2026.12.12-527` | `Text` takes `heading` (1 to 6): the run becomes a heading for assistive technology (`role="heading"`, `aria-level`) and keeps the look of its `size` and `weight`. For a title that is not a `Section` or a `PageHeader` (the name of a session in a header line). |
| `2026.12.12-527` | `Chart` bar series take `href` (one url) or `hrefKey` (row field with the url): each bar becomes a link named by `labelKey` (row field) or "series, x: value", with a hover title of the count; only an app path or `http(s)` is accepted. `baseline: true` keeps the column of a zero value as a 2px line (a zero never empties the chart). Links are plain `<a href>` (full page load). |
| `2026.12.12-562` | `Tabs` tabs take `count` (a badge after the label, read in the name of the tab: "Needs you 3"; 0 is drawn) and `attention` (the badge is solid red). |
| `2026.12.12-567` | `dsl-renderer/fork-budget` is a warning only: the rule declares `blocking: false` (new optional field of `DslLibRule`) and a module check that honours it prints the finding without failing. |
| `2026.12.12-568` | `Link` takes `children` (drawn instead of the label, e.g. a search match marked inside the anchor; `label` stays the plain text of an unusable target) and `size: inherit`. `HorizontalStack` and `VerticalStack` take `aria-describedby` (code only), so a `Tooltip` around a stack describes it. `AppLink` `aria-current` accepts `page` as the shell hands it. |
| `2026.12.12-569` | `BackLink` takes `children` (the names of the parents drawn after the link in its sticky row) and `maxWidth` (the names of `PageContent`: the content follows a centred column, the row keeps the page background and its bleed across the width). |
| `2026.12.12-570` | `VerticalStack` and `HorizontalStack` take `ariaLevel` (with role `treeitem` or `listitem`) and `ariaSelected` (with role `treeitem` or `option`): `aria-level` and `aria-selected` on the item, reported and left out on another role. |
| `2026.12.12-563` | `FieldTextarea` takes `hideLabel`, `bare` (no border, fill or ring), `autoGrow` + `maxRows` (as tall as its text up to maxRows lines, default 8; `rows` ignored), and, code only, `onKeyDown`, `onPaste`, `elementRef`; data attributes go to the textarea. |
| `2026.12.12-564` | `Collapsible` takes `bare` (the toggle row of a dense list: no padding, hover fill, rounding or bold; the text of the page around it) and `marker` (your own node instead of the chevron; `false` draws none and keeps no room). |
| `2026.12.12-561` | `LogPane` takes `ink` (a text tone of the lines, as `Text` tones). `Link` takes `variant: inherit` (the colour of the surrounding line, underlined) and `externalIcon: false` (new tab without the arrow); `BackLink` takes `inline` (the link alone, no sticky row, no margin). `HorizontalStack` takes `minColumn` (rem: a grid of as many equal columns as fit, none narrower; with `columns` it is reported and `columns` wins). `HorizontalStack` and `VerticalStack` take `dimmed` (60% opacity, `data-dimmed="true"`). |
| `2026.12.12-559` | `VerticalStack` and `HorizontalStack` `role` accepts `listbox`, `option` and `tabpanel`; `listbox` and `tabpanel` need an `ariaLabel` (reported without). |
| `2026.12.12-558` | Fix: `VerticalStack` `ruleHue` colours its rule important and on the left side only, so a row inside a `divided` parent keeps its own hue (before, only the first row did: the divider colour of the parent won on the others). |
| `2026.12.12-556` | **Breaking for tests** `Checkbox` is built on `@radix-ui/react-checkbox`: no native `input type="checkbox"` any more (Radix adds a hidden one only inside a form). The element (`ref`, `event.currentTarget`) is an `HTMLButtonElement`: read `aria-checked` (`mixed` when `indeterminate`), not `.checked` / `.indeterminate` (use `toBeChecked()` / `toBePartiallyChecked()`). `onChange` still gets `event.target.checked`, `name` and `value`. `name`, `value`, `form` and `required` submit with a native form. | `Text` takes `tooltip` with `truncate`: a string replaces the text of the tooltip of a cut run, `false` draws none (an outer `Tooltip` owns it, so two do not stack). |
| `2026.12.12-555` | **Breaking for tests** `ToastProvider` is built on `@radix-ui/react-toast`. A toast is an `li` in a region named "Notifications (F8)", no longer `role="alert"` / `role="status"`: query the `listitem`. Radix mounts a hidden announcer (`role="status"`, `aria-live` assertive for an error, polite otherwise) for about a second, so `getByText` on a message can match twice for a moment. DOM order is oldest first (the newest shows on top). New: pause on hover or focus, F8, swipe right or Escape to dismiss. Durations, folding (`×N`), the `error(msg, { autoDismiss })` signature and the look are unchanged. | `VerticalStack` takes `hidden` (`display: none`, the children stay mounted so fields keep their values and focus target). | `VerticalStack` and `HorizontalStack` take `group` (the stack is a hover and focus-within area) and `reveal` (transparent until the pointer is over the nearest `group` or the focus is inside; stays in the layout, the DOM and the tab order). |
| `2026.12.12-554` | `VerticalStack`: `ruleHue` now works without `indent` (the rule sits on the stack itself, a row of a list; before it was reported and ignored), new `tint` (`danger` / `warning` background) and `anchor` (`scroll-mt-shell-stack`). Together with `as: li`: a log row by level. |
| `2026.12.12-553` | `Tabs` is built on `@radix-ui/react-tabs`; props and classes are unchanged. Arrow, Home and End now move the selection on a timeout, not in the same call: a test that presses a key then asserts must `await waitFor(...)`. Tab ids are Radix's, not `useId`-based. |
| `2026.12.12-551` | `Banner` takes `data` (data attributes on the banner, as on `Badge`), so a host or a test finds one banner among several without a wrapper element. |
| `2026.12.12-550` | `Popover` takes `width` (`sm`, `lg`, `viewport`), `maxHeight` (`screen`) and `padded: 'sm'`, so a module no longer sizes the panel with utility classes. |
| `2026.12.12-549` | New code-only `Portal`: draws its children inside a given element (`container`, `null` draws nothing), so a module no longer imports `react-dom` to fill a slot. |
| `2026.12.12-547` | `Tooltip` takes `fill`: the anchor takes the whole row of its parent and shrinks under its content, so a module no longer passes utility classes to size it. |
| `2026.12.12-546` | `VerticalStack` and `HorizontalStack` take `as: header`, for the top band of a page or section. |
| `2026.12.12-544` | New code-only `FormScope`: a native form named by `id` that a submit button outside it (the footer of a `Dialog`) submits by `form="<id>"`; `onSubmit()` runs and the page never reloads. |
| `2026.12.12-542` | New code-only `ButtonFile`: a button that opens the file chooser and calls `onFiles(files)` (`accept`, `multiple`, `iconOnly`, `badge`). |
| `2026.12.12-540` | `HorizontalStack` and `VerticalStack` `role` also takes `img` (needs an `ariaLabel`: the children are read as one image), `tree` (needs an `ariaLabel`) and `treeitem`. |
| `2026.12.12-540` | `RadioGroup` takes `hideLabel`: the label stays the accessible name of the group and is not drawn. |
| `2026.12.12-537` | `Chart` draws its tooltip in a portal at the pointer (an ancestor with overflow hidden no longer cuts it) and each y axis is as wide as its tick labels (it was a fixed 90px). |
| `2026.12.12-534` | The icon list gains `settings-2`, `wrench`, `layers`, `user` and `flag-off`. |
| `2026.12.12-533` | `ChartLegend` entries take `dash` (`dashed` or `dotted`, `line` marker only; another shape reports it) and `colors` (a marker of several colours side by side, replaces `color`). |
| `2026.12.12-531` | `Chart` takes `ariaLabel` (the chart is a `group` with that name), `xLabelKey` (x tick text from a row field; `xAxisKey` stays the unique column id so repeated labels never merge), `tooltipTitleKey` (tooltip heading, default the tick text) and `tooltipNoteKey` (a note line under the values), `showYAxis` (default true), `xTickInterval: 'all'` (every x label drawn) and `yAllowDecimals` (default true; false gives whole-number ticks). |
| `2026.12.12-529` | `Chart` bar links to an app path navigate inside the app (the router, like `ListRow` `to`; ctrl, meta, shift and middle click keep the browser behaviour); an `http(s)` url stays a plain link. Without a router the bar is a plain link. |
| `2026.12.12-527` | The violations rules accept a fork layer in `src/dsl-forks/` (sibling of `src/dsl-components/`) as well as `forks/` under `dsl-components`; new forks go in `src/dsl-forks/`. |
| `2026.12.12-527` | `PageHeader` `size: sm` draws its `subtitle` and `headerActions` on the title line (they were ignored with a warning) and takes `level: 1` to be the one h1 of a page at the small size; `level` on another size is reported and ignored. |
| `2026.12.12-528` | `Card` takes `maxHeight` (`viewport`, `viewport-3/4`, `viewport-1/2`): the card is at most that tall and its body scrolls, header and footer stay in view; with `sticky` the cap is the room under the shell bar and its sub-bar. An unknown value is reported and ignored. |
| `2026.12.11-520` | `Tabs`: a strip wider than its container (a narrow side panel with many tabs) scrolls sideways inside itself instead of clipping the last tab and moving the page around it; the chosen or focused tab is scrolled into view within the strip; the focus ring is drawn inside the tab. |
| `2026.12.11-516` | `FieldTags` takes `addAction` and `removeAction` (page actions run with `actionParams` and `{ tag }` instead of `onChange`: the page owns the list; the field is busy while an action runs and shows a rejected one as an alert); `onAction` and `actionPending` default to the page's. |
| next | BREAKING: the untyped http path is removed. Removed props of `GenericPageRunner`: `fetcher`, `getToken`, `brainRegistry`, `beforeRequest`, `hostActionKeys` (a host reads, authenticates and sends through its `sourceTypes` / `actionTypes`). A `$sources` entry without `$type`, a `$actions` entry without `$type` that has a `url` (string or object) and a `$queries` entry without `$type` are errors (`untyped-source`, `untyped-action-url`, `untyped-query`: a build diagnostic, a development console error, and a failure of that entry at run time: `$ctx.$sourceErrors` for a source, a rejected handler for an action); write `$type: http` / `$type: get` or the host's type. Removed keys: `url`, `poll`, `pollWhen`, `pollAlone`, `cache`, `strictParams`, `omitUrlParamsFromBody` as dsl-renderer keys (they now belong to the host's types); a url-less `$actions` entry (`resultKey`, `clear`: a dialog) stays valid. `$brains` is removed (`$brains`, `$brain`, `$chain`, `$http.*`, `$ctx.*` brains, `deprecated-brain`): a `$brains` key throws at run time and is a `brains-removed` build error; use `bind:` (components tagged @registryBind), `$actions` with `reloadSources`, `$type: navigate`, or a `$sources` entry whose `params` read `$vars`. `$outputs` is gone (`$outputs` node key, `$outputs.*` and `$brains.*` expressions, `$ctx.$outputs`, `$ctx.$publishOutput`). `reloadSources` and the default reload of row and batch actions now restart typed sources (they did nothing for them); `$ctx.loading` is `$initialLoading \|\| $refreshing`. Removed exports: types `Fetcher`, `ActionRequestHook`, `ActionRequestContext`, `HostActionSpec`; `hostActionKeys` option of `findUnknownKeys` / `compileDslDocument`. |
| next | Load failures and refresh: a `$refresh` / `RefreshButton` / `reloadSources` retry that fails with the same message as before is announced again (it was silent); `$refresh` returns a promise that settles once the restarted sources answered (it returned at once); a source that reads a failed source gets its own `$sourceErrors` entry and no longer keeps `$initialLoading` up; a source type whose `subscribe` throws is that source's failure (named, announced once) instead of crashing the page; `LoadFailureTrigger` is `'initial' | 'poll'` (`'params'` and `'refresh'` were never produced); `reloadSources` has a stable identity (the action handlers no longer change at each render); new static error `unknown-reload-source`; `pageTypesGenerator` reports an untyped `$sources` entry with the `untyped-source` message, and its removed `adapter` option throws (a `contracts:` section of `dsl.config.yaml` is warned about, no longer read), `buildPageTypesFile(appRoot, types)` drops its adapter argument. |
| next | A bound field (`bind`) with no `bind` or nothing to write it (outside a Form and a table row, no `$setVar`) is reported once per component type, in development only (it was a `console.error` at every edit, production included): at render when it is bound to nothing (`SearchBar` with neither `urlParam` nor `bind`), when edited, and when `bind` and `urlParam` are both written (`urlParam` wins). The generated entries import `reportBoundEntry` from `@wadeck-app/dsl-renderer`: regenerate `entries.tsx`. |
| next | `CompactSelect` (`urlParam`, without `defaultValue` or `storageKey`) and `CompactMultiSelect` remove the param when the choice is empty instead of writing `?name=`; with a `defaultValue` or `storageKey` the empty choice is still written (it is how the placeholder stays selectable). `AlertCard` `severityLabel`; its root no longer carries `aria-labelledby` (invalid on a role-less element). A host `render` of `UnknownComponentProvider` that throws is logged with the type name and the default alert is drawn. `HorizontalStack` reports `reserveControlHeight` with `columns`/`minColumn` or with `oneLine`. |
| next | `ButtonAction` takes `tooltip` (text): the dsl-ui tooltip of an enabled button, also its description; `disabledReason` takes its place while the button is off; with `iconOnly` it replaces the label as the tooltip text (the label stays the accessible name). An empty or non-text value is reported once in development and ignored. Regenerate `entries.tsx`, `known-keys.json` and node schemas. |
| next | `Popover` and `ContextMenu`: the trigger control gets `aria-controls` pointing at the open panel (only while open; a control that sets its own keeps it). |
| next | `ContextMenu` items take `heading: true`: a non-interactive group name (`label`); the items after it, up to the next heading or separator, sit in a `role="group"` named by it. Not focusable, skipped by the arrow keys. A heading without a text label is reported and not drawn; `onClick`, `icon`, `disabled`, `danger` on a heading are reported once and ignored. `onClick` is now optional in the `ContextMenuItem` type (ignored for headings and separators). Regenerate node schemas (asked by task-owner). |
| next | `Tooltip` mounts its positioning part (Radix) on the first hover or focus instead of at render; same markup, description and behaviour, cheaper on a page with many tooltips. |
| next | `dsl-renderer/fork-draws-something`: a tag variable bound to a heading literal (`const Tag = level === 1 ? 'h1' : 'h2'`, used as `<Tag>`) counts as a drawing element, not a component. Fewer false positives; no new finding. |
| next | Default theme: `--color-muted` is darker in the light theme (`#5f6f85`) and lighter in the dark one (`#a3b1c6`) so muted text keeps 4.5:1 on `--color-muted-bg` (the neutral tone pill) and on the surface; `theme.test.ts` guards it. A shell that overrides the tokens keeps its own values (asked by task-owner). |
| next | `buildPageTypesFile` returns `{ file, problems, unchecked }` and no longer prints (it was `void` and only `console.error`ed); `pageTypesGenerator` / `buildPageTypesFile` take `pages` (absolute view paths, instead of `src/dsl/pages`) and `outFile`. The Vite plugin now FAILS the build on a problem (it only logged and wrote the file; a hot update still only logs) and a missing `src/dsl/pages` without `pages` is a problem, not a skip: set `allowNoPages: true` for an app with no views. |
| next | `ButtonAction` and `ChipButton` take `elementRef` (code only), `popup` (`menu`, `dialog`, `listbox`, `tree`, `grid`: aria-haspopup), `trailingIcon` (`chevron-down`, `chevron-up`, `arrow-up`, `arrow-down`, `arrow-up-down`, drawn after the label, aria-hidden, no aria-sort), `count` (small badge after the label, accessible name "<label>, <count>", nothing for 0) and `data` (`data-*` on the button); `ChipButton` also `ariaExpanded` and `ariaControls`. New icon name `arrow-up-down`. Asked by task-owner. |
| next | `Collapsible` takes `look: plain | panel`: `panel` puts the toggle row and `trailing` in one muted strip (`bg-muted-bg`, bottom border); the body is unchanged. |
| next | `Tabs`: `children` is optional per tab; when no tab has children no panel is rendered and `panelId` is written as `aria-controls` on every tab (the page draws the shared `role="tabpanel"` with `aria-labelledby` itself). Tabs with and without children in one strip are reported. |
| next | `FieldTextarea` takes `maxLength`, `invalid` (aria-invalid and the danger border, no message) and `busy` (aria-busy); `FieldText` and `FieldTextarea` share `look: field | bare | inherit` (`inherit`: no border, fill or ring, the parent's font size, weight and colour, a focus-visible ring only; use it with `hideLabel` to edit a text in place). `FieldTextarea` `bare` still works as the older spelling of `look: bare`; both with different meanings are reported (`look` wins). |
| next | `ChipButton` `tone` takes `neutral`, `info`, `success`, `warning`, `danger`, `primary` (was warning, danger); `look: chip | row` (`row`: no border at rest, border on hover, text left, `trailingIcon` at the far end, no tint: `tone` and `color` are reported and ignored); `ChipButton` and `ButtonAction` take `fullWidth` (w-full on the button and on its tooltip wrapper). New `TextButton` (atomic): a bare button for text that looks like the text around it (inherited font and colour, no padding, wraps, border on hover), with `hoverIcon` (an icon name shown on hover or keyboard focus, room kept), `ariaLabel` (required when the content is not plain text), `fullWidth`, `disabledReason`, `ariaExpanded`, `ariaControls`, `popup`, `data` and `elementRef`. Light `--color-danger` and `--color-danger-text` are now `#b91c1c` (the danger chip tone was 4.41:1 on `--color-danger-bg`, now above 4.5:1; every danger text and fill in the light theme is a little darker). Asked by task-owner. |
| next | `TextButton` takes `label` (the visible text and the accessible name, the way a YAML page writes it: `items` become elements, so plain `children` never matched there and every YAML `TextButton` was reported as unnamed). `children` stays for React; with both, the label is drawn and both are reported. No label and no children is reported. |
| next | `ButtonAction` `ariaExpanded` and `ariaControls` are checked like `ChipButton`'s: a value that is not true/false (a text for `ariaControls`) is reported and nothing is written. `ChipButton` reports an unknown `color` (it drew the default palette silently) and treats an empty `tone` or `color` as none. |
| next | `FieldText` reports an `invalid` that is not true or false (as `FieldTextarea` did) and a `size` given with `look: inherit` (ignored there). `FieldTextarea` `bare` is deprecated: it is reported in development, write `look: bare`; it is removed after 2027-01-19. |
| next | `Text` with `truncate` now always sits in its tooltip wrapper (the tooltip has no content and draws nothing until the text is cut): the wrapper used to appear only once the text measured as cut, which changed the width and could make the measure flip on every render (React error 185). The layout of an uncut truncated text now includes that wrapper (`w-full min-w-0`, or `min-w-0` with `maxWidth`); `tooltip: false` still draws the bare text. Asked by agent-manager-owner. |
| next | `Dialog` takes `phoneFullScreen` (default false: below the sm breakpoint, 640px, the panel is full height and width with square corners and no margin around it; from sm up unchanged) and `alert` (a text in a danger strip, `role="alert"`, pinned between the body and the footer outside the scroll area; empty draws nothing). A value of the wrong type is reported and ignored. New `DialogCancel` (atomic, tags `button dialog-action action-bar-item`, so it fits `Dialog.actions`): a Cancel that asks to close through the discard guard like Escape, the backdrop and the header close button (`dirty`: "Discard changes?", else it closes), off with the close button's reason while `dismissible: false`, reported outside a Dialog. Code: `useDialogRequestClose()` (guard-aware, `{ requestClose, dismissible }`) next to `useDialogClose()` (closes at once). `DialogForm` keeps its own Cancel. Asked by task-owner (replaces the EditorDialog fork). |
| next | The `dsl-renderer/*` rules now declare the severity they really have: `error` for a rule that blocks, `warning` until its date for a rule in a grace period (`component-has-story` is over, `no-glue-in-business` ends 2026-12-26, `no-glue-via-helper`, `no-css-scope` and `experiment-undeclared` 2027-01-09), `fork-budget` stays a warning and `experiment-active` information. `app-core-cli check` is unchanged: it stops on the rule's `blocking` alone, never on this severity, and (app-core-owner, CLI 473, `moduleViolations.ts:181-183`) a module `.violations/config.ts` cannot lower a rule that blocks (the setting is ignored and the check fails naming the file): the sentence above about softening a rule predates this. The standalone `violations` CLI does not run these rules; a repo whose CI only runs `violations check` never sees them: run `app-core-cli check <module dir>`. |
| next | The `Tooltip` card is drawn at `z-[10000]` (was `z-50`): above the A/B dock (`z-[9999]`) and its fold chevron, which used to cut the second line of a wrapped hint. A modal at a z-index above 10000 would now cover a tooltip opened under it. New story `Dev/AbDock` `LongHint` shows the wrapped bubble next to the chevron. Asked by app-core-owner. |
| next | `theme.css` styles every scrollbar: thin (8px) rounded translucent thumb, transparent track, no arrows, thumb always visible (never hidden while idle), colour from `--color-content` so it follows each theme scope. The track stops `--scroll-radius` short of both ends: the radius of the scroll container, which every `rounded-*` utility publishes next to its `border-radius` (Tailwind plugin of `tailwind-preset.js`, so it works for the preset consumers too and under variants like `sm:rounded-lg`). The thumb is flush on a square panel and clear of the corner of a rounded one; a square scroller INSIDE a rounded panel inherits the panel radius (set `[--scroll-radius:0px]` on it to opt out); the inset is half the radius; a ScrollArea that is the only child of a padded Card takes the place of the card padding on every side (header, footer and ribbon included: it reaches their border): it keeps the padding inside, so its thumb sits at the card edge as in `padding: none`; an end that touches a header, footer or ribbon is square (inset 0); `Card` `square: true` gives radius 0; the thumb is always 4px from the edge of its scroller (12px track, 4px thumb); `ColorPicker` `hideLabel` hides the caption but keeps it as the accessible name; a radius from `style` or plain CSS needs `--scroll-radius` set with it. Chromium/Safari get the full look; Firefox gets `scrollbar-width: thin` + `scrollbar-color` (track not inset there). Nothing to configure and no class to add; an app-module defines no scrollbar style. Asked by the coordinator (user feedback, "Fade" look picked). |
| next | New icon name `circle` (plain outline circle, for radio-like indicators; `circle-dot` stays the filled-centre one). `ContextMenu`: the icon wrapper of an item is `inline-flex`, so the icon is centred on the label instead of riding on the top of a 20px line box (a host CSS workaround for it can go). Asked by agent-manager-owner; the misalignment was measured by them in a real browser, I did not reproduce it in a minimal page (jsdom has no layout). |
| next | Typed binding check: the bindings inside an `AbTest` variant (`variants.<name>.view`, node path `$.variants.a.view...`) are now judged like any other (they were skipped silently, a page wrapped in an `AbTest` printed OK with wrong bindings). Any other node the walk cannot reach (inside a plain map or a list of maps, e.g. `columns[].render`, a map slot) is reported as `binding-unchecked` in the build output ("sits inside a plain map or a list of maps the check does not walk"), so no page is skipped without a line. Asked by app-core-owner. |
| next | `ImageGallery`: `urlParam` (name of a URL parameter) keeps the enlarged image in the URL as its 1-based position among the shown images, absent while closed: opening adds a history entry (Back closes it), moving between images and closing replace the current one, a reload or a shared link reopens it. A value that is not a position of a shown image is reported and the gallery stays closed; `urlParam` without the host URL service throws. Each item takes `name` (the file name with its extension): it is the caption of the enlarged image (with the counter when there are several), `alt` stays the image alt and the dialog title; an empty or non-string `name` is reported and ignored. Asked by task-owner. |
| next | The hover fill of a `ghost` button (so `IconButton` and every ghost action) is the new Tailwind colour `hover-overlay`: 10% of `--color-content` over transparent, instead of the opaque `muted-bg`. It stays visible over any surface, over a row's own hover tint (it used to be the same colour as the row) and in dark. Other controls still hover with `muted-bg` (about 18 places, not changed). Asked by agent-manager-owner. |
| next | `FieldSelect` and `CompactSelect` take `busy`: while a request started by the change runs (`busy: $ctx.$actionPending.<action>`), a loader takes the place of the chevron (same slot, nothing moves), the select writes `aria-busy`, keeps its value, is not greyed and ignores a change made meanwhile. Use it instead of `disabled` plus a "Saving..." text. Asked by project-owner (board toolbar "Finished"). |

## Pitfalls

- `@registryCategory` missing -> component silently excluded from registry. (Since 487 the entries generator also fails the build on a `@registryCategory` placed on an exported const such as `export const X = React.forwardRef(...)`: write `export function X`, `ref` is a prop.)
- Responsive pair across module stylesheets: in the real shell several modules load their own stylesheet, each repeating the dsl-ui utilities it uses, and at equal specificity the sheet loaded LAST wins. A base utility plus a breakpoint override (`hidden xl:grid`, `grid-cols-[a] xl:grid-cols-[b]`) can then lose to another module's later base `.hidden` (seen by task on 2026.12.9-264 at 1440 px). Until the shell fixes the order, write responsive layout with `max-xl:` classes only (no base utility plus `xl:` override). dsl-ui follows the same rule itself since 493 (`SplitPane`, `ResizeHandle` placement, `AbDock`; guarded by `responsivePairs.test.ts`): pass `max-lg:hidden` to a `ResizeHandle`, never `hidden lg:block`. Reported to app-core-owner.
- `__baseUrl` not stripped when merging `defineRoutes` results -> TypeScript errors on the merged object.
- YAML files require `?raw` Vite suffix — no plugin needed, just the suffix.
- `dsl.config.yaml` must be adjacent to `vite.config.ts` — `entriesGenerator` auto-discovers it there.
- A URL in `$sources` that doesn't match the contract generates `@ts-expect-error` in `page-types.ts`, failing the TypeScript build.
- `src/generated/` is committed so editors have types without running the dev server; do not gitignore it.
- `compileDslPagesDir`/`compileDslDocument` only catch static DSL errors (`$type`, `$`-directives, `nodeSchema`) — a page can still fail at runtime on `ctxSchema` or a bad `$context.expose`, since those depend on `$sources` data not available at compile time.
- After upgrading `@wadeck-app/dsl-renderer`, restart the dev server process fully. Reported by app-core (not reproduced here): a long-running Vite process keeps the old `entriesGenerator` in memory, and a config-triggered restart rewrites `entries.tsx` in the old format (no `knownKeys`, `allowedChildren` keyed by `children`). Symptom: `unchecked-keys` warnings on built-ins. `entriesGenerator` cannot detect this itself: the stale code is the code that runs.
- Console policy: a warning about something the page AUTHOR must fix (authoring mistake) goes through `devWarn` / `devError` (dsl-renderer) or `reportAuthoringMistake` / `reportAuthoringError` (dsl-ui), which are no-ops in production; a warning about data or the environment at run time uses `console` directly and stays on. Write the message as a template string at the call site (the bundler drops it with the call); do not build it in a variable that stays alive in render, or the string survives in the bundle (`authoringDiagnostics.productionBundle.test.ts` catches that).
- A production `vite build` prints Rollup warnings that are not defects: `INVALID_ANNOTATION` for `zod/v4/core/*.js` (Rollup cannot place zod's `/*#__PURE__*/` comments; it parses zod before dropping it), `MODULE_LEVEL_DIRECTIVE` for `"use client"` in Radix and react-router, and `CIRCULAR_DEPENDENCY`. Measured on a consumer-style build of every dsl-ui component: zod and the node schemas are absent from the output, only the warnings remain when the schemas module is still parsed. Filter them with `build.rollupOptions.onwarn` (`if (['INVALID_ANNOTATION', 'MODULE_LEVEL_DIRECTIVE'].includes(warning.code)) return;`). A `"<X>NodeSchema" is not exported by ...generated-node-schemas` warning is NOT in this list: it means `entries.tsx` was generated before the fix listed in "Behaviour changes by version"; regenerate it and restart the dev server fully.
- Bound form fields (`@registryBind formData onChange`: `FieldText`, `FieldTextarea`, `CheckboxGroup`, `ColorPicker`, ...) remount on every re-render (focus lost, typed text and refs gone) with an `entries.tsx` generated before the fix: the `<Name>WithContext` wrapper was declared inside `render`. Regenerate `entries.tsx` with the fixed `entriesGenerator` and restart the dev server fully; the wrappers are then module-level functions in the generated file.
- A compiled artifact's `registryFingerprint` mismatch only warns, it never blocks rendering — don't rely on it as a build gate; use `compileDslPagesDir`'s `hasErrors` in CI for that.
- Forgetting to wrap the app in `RouterProvider` (`@wadeck-app/dsl-ui`) throws `requires UrlParamContext` and renders blank, the moment any node uses `urlParam: foo` (`Pagination`, `PageSizeSelect`) — not optional once you use one of those.
- A `urlParam: foo` prop only does anything if the component itself calls `useUrlParam`/`useOptionalUrlParam` — passing it to a component that doesn't (most components, before this was introduced) silently resolves to a plain string prop with no wiring. Any page YAML written before this pattern existed (e.g. passing `urlParam:`/`default:` to a component whose props never included them) is stale and should not be copied as a working reference.

## Use instead of raw elements

A host builds its UI from dsl-ui, never from a styled native element: a hand-made control carries none of the theme tokens (a dark-theme button with a border and no text colour was unreadable). Lint: enable `react/no-raw-button`, `react/no-raw-input` and `tailwind/no-button-classname-style-override` from the shared `@wadeck-app/violations-rules` (errors by default on `**/*.tsx`). Runtime: `NativeControlGuard`.

| Instead of | Use |
|---|---|
| `<button>` with text | `ButtonAction` (own handler), `ActionButton` (runs a `$actions` entry), `ButtonSubmit`, `ButtonCancel`, `ButtonLink` |
| `<button>` with an icon | `IconButton` |
| toggle button / chip | `ChipButton`, `Switch` |
| `<input type="text">`, number, date, textarea, select | `FieldText`, `FieldNumber`, `FieldDate`, `FieldTextarea`, `FieldSelect` |
| `<input type="radio">` + label list | `RadioGroup` (`options`, `description` per option, `orientation`) |
| `<input type="checkbox">` | `Checkbox`, `CheckboxGroup` |
| coloured pill / status text | `Badge`, `Tag`, `Text` (tone, mono) |
| hand-made banner | `Notice` (or the notifier for an action result) |
| `<a>` | `ButtonLink` (or `Badge` with `href`) |
