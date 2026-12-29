# Guiding Principles — dsl-view

## YAML authoring surface
- YAML is the authoring surface; React is an implementation detail hidden from page authors.
- `$type` is the only required key for component resolution; all other props are optional.
- Expression resolution: prop values starting with `$` are resolved at render time against context (`$sources`, `$vars`, `$route`, `$ctx`).

## Antifragile growth
- A new need improves the existing components; it never adds a parallel one. A sort added to a column benefits every table, a copy button added to the code surface benefits every code block, a tooltip fixed in `Button` benefits every button.
- Before writing a component, find the existing ones that do part of it. Extend the closest one; when a genuinely new base is needed, rebuild the siblings on it in the same change (JsonViewer and the Markdown code fence render CodeBlock), so that no two components keep their own copy of the same behaviour.
- The new behaviour reaches existing users by default and without a prop they must learn; a default that changes a look is a visible change, listed in the consumer reference.
- The better of two implementations moves into the shared one (the failure reason of the Markdown copy button moved into CopyButton); the weaker is deleted, not kept as an option.
- A fix lands at the lowest layer that owns the behaviour (Button, Tooltip, Text), not in each caller.

## Component registry
- A prop taking an icon NAME from YAML carries `@iconProp` in its JSDoc (feeds the static `unknown-icon` check); `src/iconProps.manifest.test.ts` pins the list, so a new icon prop is added there on purpose.
- `@registryCategory` JSDoc annotation is required for a component to appear in the registry — missing it causes silent exclusion with no warning (known pitfall).
- Its value must be `atomic`, `composite` or `disposition`. Anything else compiles here and fails as a type error in a *consuming* app's generated registry; layout components use `disposition`, not `layout`. Enforced by `dsl-ui/valid-registry-category`.
- `entriesGenerator` Vite plugin auto-discovers components by scanning for `@registryCategory`; do not manually maintain `src/generated/entries.tsx`.
- A prop typed `(a, b) => ReactNode` is wired from YAML only when it is `(node, ctx: Record<string, unknown>)` (the "render this sub-node" callback, e.g. DataTable `renderNode`); any other callback (LogPane `renderLinePrefix(line, index)`, `format(n)`) is a code-only prop: not a DSL key, left unset by the generated entry.
- Generated files under `src/generated/` are committed so editors have types without running the dev server.
- Stories are excluded from the build config because it emits, so `npm run typecheck:stories` (part of `build`) checks them via `tsconfig.stories.json`. Unchecked, a story can misuse the API it demonstrates — `<Badge>ok</Badge>` compiled silently and rendered nothing, since `Badge` takes a `label`.

## Consumer responsibilities
- An app has three layers: views (pure YAML), business components (logic and calls to components, no markup or styling) and forks (`src/dsl-forks/`, or `forks/` under dsl-components, each justified by `@fork`, a candidate for upstream). The `@wadeck-app/dsl-renderer/violations` rules enforce it; see the consumer reference, "The three layers of an app".
- Consumer wires `react-router-dom` routing; renderer does not set up routes.
- Consumer supplies `sourceTypes` / `actionTypes` to `GenericPageRunner`; the renderer sends no request itself (the untyped `fetcher` path and `$brains` were removed).
- Authentication and tokens belong to the host inside its source and action types; the renderer has no `getToken`.
- Consumer manages the Tailwind pipeline, but `dsl-ui` owns the palette: it ships `theme.css` (the tokens and `color-scheme`) plus `tailwind-preset.js`, and the consumer imports both. It ships no compiled utility CSS.
- `content` must list dsl-ui's sources via the preset's named `dslUiContent` export — Tailwind reads `content` from the top-level config only, so a preset cannot contribute scan paths. Omitting it builds successfully and renders every dsl-ui component unstyled.

- No permanent workaround. A consumer that compensates for a missing generic behaviour (dsl-view) or a missing host capability (app-core) is reporting a defect: fix it at the source, then delete the compensation. Throwaway code is allowed for a quick experiment only.
  Declare it in a comment: `// @experiment <kind> <YYYY-MM-DD start, UTC> <reason of 20+ characters>`. It becomes an error after the end of the day start+N, N being: `probe` 1 day (debug logging), `spike` 2 days (learn whether an approach works), `migration` 7 days (compat code while consumers move to a new API or CLI), `ab-variant` 7 days (UI variants the user compares). Delete it or fix it at the source; a marker is not renewed. Enforced by `dsl-renderer/experiment-expiry` (+ `experiment-active`, `experiment-undeclared`).
- An app-module has no CSS scope: no Tailwind `important`, no wrapper class, no exported `Scope`. It follows the dsl-ui theme and style; the shell layers each module sheet. Enforced by `dsl-renderer/no-css-scope`.
- PIN, elevation and CSRF belong to app-core (the shell's fetcher and its dialogs). A module or dsl-view never interprets PIN outcomes, retries a CSRF refusal or queues prompts itself; the module shows the fetcher's `error.message`.
- Code in dsl-view stays agnostic of the app-module concept (shell, manifest, CSRF). Only violation rules may name an app-module layout.

## Boundary with the host (app-core)
dsl-view says WHAT a page is; the host says HOW it runs. One owner per concern, no duplicate.

| Concern | Owner | Contract |
|---|---|---|
| Page language: nodes, `$vars`, expressions, `$route`, the `params` values of a source, the order in which dependent sources start | dsl-renderer | the runner resolves `params` from route, query string, `$vars` and other sources' data |
| What a source, an action and a query ARE: request, url grammar, storage, polling, cache, `strictParams`... (decided 2026-12-20, nothing optional in dsl: reuse goes in a library, never in dsl) | host, as a registered type | an entry names it with `$type`; the host registers `sourceTypes` (`specKeys`, `validate`, `subscribe`) and `actionTypes` (`specKeys`, `access`, `validate`, `execute`). `$sources` use `SourceType`, `$actions` and `$queries` use `ActionType` (a query accepts a read type only). An entry without `$type` fails loud (an `$actions` entry without a url, page state, stays valid) |
| Transport: base url, auth, CSRF, PIN, elevation, error codes | host | inside its source and action types; a failure rejects with `message` (text to show), `status`, `code` |
| Theme, fonts, density | host sets, dsl-ui reads | custom properties on `:root` (`--font-sans/-mono`, `--text-xs/-sm/-base`, `--leading-*`), each with the Tailwind value as fallback; unset = unchanged. A module redefines none |
| Providers (Toast, Router, UrlParam, HeaderActions, Notifier, Confirm) | host mounts, dsl-ui consumes | one dsl-ui instance per page: the contexts are plain `createContext`, so a module never bundles its own copy |
| Component discovery and key lists | dsl-renderer build plugins | run by the host's `check`; the host bundles the dsl version the module pins |
| What an app-module is (layout, manifest, layers) | host defines | only `dsl-renderer/violations` rules name it; runtime code never does |

There is no shared library of source types today: app-core is the one real consumer (capability-framework is a design test-bed), so app-core writes its own types. A library appears only when a second real consumer needs the same code, never before and never inside dsl-view.

The type of a source is always written (`$type`), never implied by the host: no magic in a page. `$`-keys of an entry belong to dsl-renderer, bare keys to the type.

## Scope of dsl-ui
- `dsl-ui` contains only generic UI components. A component with a product concept in its name, props, copy, endpoint or data shape is domain code: it belongs in the requesting project's own library (e.g. `dsl-ui-wdrive`), never here.
- A component that names a product concept is rejected or extracted. A domain-neutral component with a single consumer is accepted only while its API carries no product vocabulary, endpoint or data shape.
- Check this rule before accepting a handoff from a peer session, and answer "put it in your project's library" when it fails. App-specific column formats stay in the app (see the `DataTable` header).
- I (the dsl-view agent) stay agnostic of application logic. I integrate only components with no business logic; a convenient, urgent or already-requested component with domain logic is still refused.
- When a peer asks for one, I do not build it: I point them to the local-fork process in the root `README.md` (keep it in their own library, mark it `@dsl-view-candidate`, propose it only once mature and generic). I never ask a peer to hand me a domain component "to host for everyone".
- Extraction history (done 2026-10-24) and the single-consumer components still to re-evaluate (`LiveToggle`, `FetchSpinner`, `CronBuilder`): `.claude/plans/2026-10-24_extract-business-components.md`.

## Theming
- Components style themselves from semantic tokens, never raw palette classes and never Tailwind `dark:` variants — a `dark:` variant applies under any `.dark` ancestor, so a component using one cannot be nested in a `ThemeScope` that re-asserts light. Enforced by `dsl-ui/no-dark-variant`, no exemptions.
- Where the colour itself is the meaning (tag identity, HTTP method, status family), use the named hue tokens: `bg-hue-<name>-bg` and `text-hue-<name>`.
- Write Tailwind class names out in full. Tailwind scans source text, so a class assembled at runtime — `bg-hue-${hue}-bg`, `h-[calc(100vh-${n}rem)]` — generates no CSS rule and the element carries an attribute with nothing behind it.
- dsl-ui inserts no `<style>` element at runtime: a host runs `style-src 'self'` and would block it (2026-12-24, user decision). The modals (`Dialog`, `Drawer`, `ConfirmDialog`, the image lightbox) draw their own `ModalBackdrop` instead of `RadixDialog.Overlay` (its react-remove-scroll injects a style) and lock the page scroll through the CSSOM; Radix keeps the focus trap, aria-hidden, Escape and outside-press. A new dependency that injects styles is refused or wrapped the same way. Enforced: `ModalNoInjectedStyle.test.tsx` (counts `<style>` elements with each modal open).
- `ThemeScope` themes a subtree via the cascade; `ThemeContext`/`useTheme` toggles the app. See `.claude/docs/theming.md`.

## Component geometry / sizing
- `Button`'s `size` prop injects `SIZE_CLASSES` (padding/font-size/dimensions) into the same `className` attribute a caller may also set — two sources of the same CSS property on one element, winner decided by Tailwind's generated CSS order, not intent. A component that supplies its own full geometry via `className` must pass `size="none"` to opt out, the same way `shape="stack"` already opts out via `isStack` (see `ChipButton`, `Tabs.tsx`, `PageTabs.tsx`).
- A composite rendering multiple same-role controls (buttons, chips, search inputs) side by side must give them one shared size source (`ButtonContext`, or matching explicit size props) — one sibling defaulting to a different scale than the others is a regression even if each control is correct in isolation (see `FilterBar`'s `SearchBar`/`ChipButton` fix, and the `Breadcrumb`/`Pagination`/`BulkActionsToolbar` icon-size fix).
- New composite components: add a story to `src/examples/*.stories.tsx` stacking real same-role controls together so size drift is visible in review (see `ToolbarConsistency.stories.tsx`, `SettingsPage.stories.tsx`), and a regression test asserting the resolved `className` doesn't contain a duplicated/conflicting geometry class (see `_Button.test.tsx`, `Tabs.test.tsx`, `PageTabs.test.tsx`, `Breadcrumb.test.tsx`).

## Containers constrain their children
- A container that provides a context (`ActionBar`, `Form`, `Dialog`, `DataTable`...) accepts only the specialized children made for that context (a `FormButton` in a `Form`, an action button in an `ActionBar`), never a generic one. The child reads the container's context, so options and behaviour that depend on the container live on the child, not on the caller.
- The constraint is the container's `@slot tag:x`, matched against the child's `@registryTags` or category, and the compiler blocks a mismatch (`slot-tag-mismatch`). A slot that takes "any component" says so with the three categories (`atomic`, `composite`, `disposition`).
- A new specialized child carries a tag no generic component carries; a generic component must not get that tag to fit a slot. `slotVocabulary.test.ts` fails a slot that allows a tag nothing carries.
- `@registryTags` is one line of lowercase kebab-case words; a description goes on its own line under a blank line. The generator reads the first line only and fails the build on any other word (a description under the tag used to be read word by word as tags, so a child could pass a slot check by accident).
- Two kinds of tag share the namespace and must not be mixed: constraint tags (the ones some `@slot` allows: `button`, `field`, `filter`, `form-specific`...) and search keywords (`kebab`, `palette`...). A constraint tag is named for the role in the container, singular, and is documented where its slot is declared.
- Context names end in `Context` (`DataTableSelectionCtx` is the exception to fix). A component that cannot work without a context says so by reading it, which the generator reports as `requiresContext`.
- Migrating an existing app module: `placement: 'warning'` downgrades the block while it is fixed; it is not a resting state.
- Not yet done everywhere: `ActionBar`, `Form.actions`, `Dialog` actions and `CardActions` still take the generic `button` tag (all buttons share `ButtonContext`, which only carries size and default variant). Tightening them is tracked in the session todos.

## UX guiding principles
- Dialog/form footer buttons: the whole action cluster is right-aligned within the panel (`justify-end`, not left-aligned or centered) — primary action (e.g. "Save") rightmost and visually emphasized, dismissive action (e.g. "Cancel") immediately to its left, unstyled. Material Design's convention, adopted project-wide (`CardActions`, `DialogFooter`). Sources disagree on left-vs-right: Microsoft's Win32 UX Guide puts the primary action left instead, and Nielsen Norman Group takes no universal stance (recommends matching actual platform-usage data). Apple's position is unverified — their HIG site couldn't be fetched (JS SPA).

- No UPPERCASE text: table headers, captions, separators and labels keep their written case (`uppercase` / `text-transform: uppercase` / `font-variant: small-caps` are banned; it reduces readability). Stated explicitly by the user for table headers; applies to every text. Known offenders to fix: `ShellSideMenu` caption, `AbRow`, `Avatar`, `CronBuilder`, `DateRangePicker`. A global violation rule enforces it in every repo (violations-owner).

### Rules the user keeps repeating (2026-12-21)
Each rule says what enforces it today; "review only" means no test or violations rule can judge it, so a change that touches it is checked by reading.
Scope: a rule lives here when it concerns a dsl-ui component or the DSL surface. A rule about one module's screens belongs in that module's own principles file; a rule about host behaviour (a restart or reload of the host never shows a red error on a page: previous content stays, calls are held and retried for a bounded time, then a clear message with an action) belongs to app-core's principles, not here.
- **Every element earns its place.** A badge, icon or label that adds nothing to a decision is removed; one that stays has a tooltip saying what it changes; the same information is never shown twice (two info icons, a tooltip repeating its badge). A tooltip says what the action DOES and changes in one short sentence, never only its name; two look-alike actions (Dismiss vs Deny, trash vs cross) say in their tooltips how they differ. A number or warning that does not concern the decision is never shown (a popup that says "adds 2 commands" and "+100 more" alarms for nothing): a count shown is the count of what changes. Review only.
- **No wall of text.** The user is on the page and knows what he clicked: a dialog, popup, banner or extension popup shows the minimum for the decision (one line of purpose, the one risk, the action); detail sits behind an explicit fold. A dialog for N items lists them one line each, repeats nothing already in its title, and keeps one consequence line. Review only.
- **An overlay the user opens has URL state.** A dialog, popup or viewer reopens on reload, back button and a shared link, so its open state is a URL parameter (`useUrlParam`), never component state alone. Not enforced yet: no rule knows which overlay a user opens; it is checked per page.
- **Hover, active and selected tints derive from the current surface** (`bg-muted-bg`, `bg-bg-secondary`: the tokens follow the surface level; a ghost control uses `hover-overlay`, a veil of the text colour that shows over a row's own hover tint), never a fixed colour, so they stay visible on any row, surface and theme. Density is text size and control height, not colour. Not enforced: Theming forbids raw palette classes but no rule catches them (only `dsl-ui/no-dark-variant` exists), nor a fixed hex in a hover rule.
- **One action, one look.** The same action has the same icon, variant, size and position everywhere on a page; the actions of one column share baseline and size at zoom 100% and 110%. Review only (the shared size source of `ButtonContext` is the part a test can hold).
- **A control that sets a parameter of row actions (a duration, "Allow for") sits next to those actions**, on their side of the toolbar. Review only.
- **An icon matches its action.** A wrong icon is a bug, not a taste. Review only.
- **One meaning per checkbox.** Two kinds of ticks on one row are visibly different and labelled. Review only.
- **A configuration or state the UI expects but finds missing is shown with a warning or error and an action**, never silently. Enforced for the component props (a bad value is reported once, tested per component), not for what a host forgets to give.
- **A file or attachment shows its real name with its extension.** Review only.
- **A control that cannot work is hidden, or greyed out with the cause named in its tooltip** (2026-12-23). Never an action the target will refuse (approve on a set the machine rejects); never a bare disabled control ("this machine is in local policy mode"). A component with a `disabled` state shows the reason the caller gives. A list meant for action does not show a row the user cannot act on: no checkbox on a row that cannot be selected (`DataTable` `selectableCondition` + `notSelectableReason`), no approve button that ends in "nothing to sign" (machine allow flow, 2026-12-23). Any control whose state is not obvious (greyed-out button, unticked box, empty list) says why in plain words, with the fix, never internal jargon (batch, renewal, unknown-domain; 2026-12-24). Review only.
- **A list that opens always shows how to close it** (user, 2026-12-24: "fermer la combobox est pas intuitif"). A suggestion list has a visible chevron toggle on its field, closes on Escape, on a press outside, when the focus leaves the field and after a pick (a multi-pick variant stays open only when it says so, with a visible "Done"), and inside a Dialog or Drawer it stays within the body so it never hides the actions of its dialog. The initial focus a modal gives to its first field never opens a list by itself (`isModalInitialFocus`, set by `focusInitialIn`). Done for `FieldAutocomplete`, `FieldAsyncSelect`, `FieldMultiSelect` (with a visible Done) and `FieldTags` suggestions (shared parts in `_listParts.tsx`); a new field with a list uses them. Enforced: `FieldAutocompleteClose.test.tsx` and `ListFieldsClose.test.tsx` (each closing path, initial focus); the no-cover part is checked in a real browser (stories `InsideADialog`).
- **An error shows its cause and the next step in place** (the row, the banner), never "Failed. See Details." and never a wall of red text; the detail sits behind a toggle (2026-12-23). A banner or error says in plain words what it means and what the user can do, never an internal term as the only message ("stale-base", 2026-12-24). It is actionable alone (2026-12-24): exact paths, a full ready-to-run command with the real values, a link or page when one exists, what is kept or lost; never "move it away" prose. Extends "No wall of text" and the missing-state rule above. Review only.
- **An action is offered only if it can change the outcome** (user, 2026-12-24, Machine page: four "unreachable" lines each with a Retry while the PIN was missing). No "Retry" while the cause is a missing precondition (PIN, login): name the real cause ("locked", not "unreachable") and offer the action that fixes it, once. One notice per cause, not one per item: N items that fail for the same cause share one notice that says how many. Review only: no dsl-ui component can know the cause, so it cannot enforce this; `NoticeRow` and `Banner` carry the single notice and its one action, grouping by cause is the page's job.
- **A notice or banner is ONE short line plus its main action; the explanation (steps, paths, causes) sits behind an info button** (user, 2026-12-24, machine page: an outdated-extension banner showed a 4-step wall of text; the user is often not on the page for it). Use `Banner` with `details` (and `detailsLabel`), never a hand-made expandable. Enforced: `BannerDetails.test.tsx`; whether a notice stays one line is review only.
- **Do literally what the user asked.** A link he asked for is a clickable link that works, not a copy-to-clipboard workaround; if the platform blocks it, make the same clickable item work another way and say so (2026-12-24). Review only.
- **One loading indicator per action, on the control the user triggered** (its busy state: `loading` on the button, `busy` on a select or a field; never a greyed control plus a "Saving..." text, DSL-127). Never a spinner line and an animated button at once (agent-manager batch bypass dialog, 2026-12-24). Review only.
- **Never point the user to a screen or command that does not exist yet or that he cannot use** ("approve with CLI X" while its button is not built, 2026-12-24). Review only.
- **A table with selectable rows handles shift (range) and ctrl/cmd (toggle) clicks on its checkboxes, like Gmail** (user, 2026-12-23): done once in `DataTable` (DSL-111), never a per-module copy. Enforced: `DataTableRangeSelection.test.tsx`.
- **A command shown to the user is exact and copyable** (2026-12-23). The copy button of a one-line command sits at its end (`CodeBlock` `copyPlacement: end`), never on a row of its own: `end` is the default; `top` takes a whole line and is only for a block where that is wanted. Review only (a test can hold the prop on a given page, not judge the text).
- **A spacing derived from a container applies only where the content touches that container.** A scrollbar inset follows the radius (`--scroll-radius`) of the panel whose corner the scroller touches; the inset is half the radius. A lone ScrollArea in a padded `Card` takes the place of the padding on every side, header, footer and ribbon included, so its thumb sits at the card edge as with `padding: none`; the gap between thumb and edge is a constant 4px everywhere (theme.css), never 2, 3 or 4 depending on the case. Padding and radius never add up. Enforced: `CardScrollRadius.test.tsx`; any other container that pads its content needs the same treatment (review only).
- **A showcase example shows exactly what was asked, nothing else.** "A square panel" is a panel with a border and radius 0, not a borderless one; an example that does not show the asked case is a bug, found before the user does. Verify the page in the real shell with the final build, from the user's own list of cases, before saying it is ready.
- **A showcase example shows the property it names.** Every panel is bordered so the distance to its edge can be read, and the example uses the real nesting a consumer writes (a scroller inside a padded Card), not a flattering variant. An example nobody looked at on the real page is not done: say so in the task. Review only.
- **UX-COL-2: green is reserved for prod** (icons, LEDs, badges; user, 2026-12-29). A dev instance is never green, and the colour follows the environment or profile, not how the process was started. Review only: a component cannot know which environment a caller's colour stands for.

Module scope, not enforced here (2026-12-23, user rules; belong in the module/host principles): a command named in a text or tooltip exists and is exact (name, flags, this machine's name filled in); what the server can do (check node/npm, install, build) it does behind a button, and instructions cover only the truly manual steps, each explained, with absolute paths. The user does not type commands for product maintenance (updating an extension, repairing a journal): the page does it, he only does what the browser forces (2026-12-24). An item the user wants (an alias) can be accepted or signed on its own, never shown unticked without a way forward.

## Strong typing
Everything a page binds is typed by the tools dsl-view ships, so a consumer validates it with `tsc`; "unknown" is never a silent outcome.
- A source or action type declares what it returns or sends (`typeOf`); `pageTypesGenerator` writes `<Page>PageSources` and `<Page>PageActions`. A type without `typeOf`, an unknown type or a missing `sourceTypes`/`actionTypes` option fails the build, naming the entry.
- Components only receive inputs, wherever they come from: test mocks use the generated types, so a component is tested without its source.
- Same rule for any new binding mechanism: it ships its typing in the same change, or it is reported as a partial implementation.
- Props bound to `$sources.x[.path]` are asserted against the component's props type (`componentTypes`, supplied by the host) in `page-types.ts`; expressions are logged as `binding-unchecked`.
- Known gap: nothing yet ties the generated types to test mocks. `params` values, `$vars`, `$ctx.<handler>`, `$actions` bindings and props written as expressions are not typed either.

## Build-time safety
- A Tailwind class with a variant is written out in full in the source, never assembled from a prefix constant: Tailwind reads the source text, and `${PREFIX}mx-[...]` compiled to a bare global `mx-[...]` utility without the variant (the Card bleed never applied in the shell, 2026-12-22). A test compiles the source file with Tailwind and checks the rule (`CardScrollRadius.test.tsx`); a test on the rendered class string cannot see this.
- `pageTypesGenerator` Vite plugin types each `$sources` / `$actions` / `$queries` entry through its type's `typeOf` (see Strong typing); a problem fails the TypeScript build, naming the entry.
- `__baseUrl` must be stripped before merging multiple `defineRoutes` results, or TypeScript errors occur.
- YAML files must use the `?raw` Vite import suffix.
- `dsl.config.yaml` must be adjacent to `vite.config.ts`.
- `compileDslDocument`/`compileDslPagesDir` (`@wadeck-app/dsl-renderer/build/dslCompiler`) only replicate the *static* dev-only checks from `DslRenderer.tsx` (unknown `$type`, unknown `$`-directive, `nodeSchema`) — `ctxSchema` and `$context.expose` need runtime `$sources` data and are never checked at compile time; `DslRenderer.tsx`'s dev-only checks still run at render even on compiled content, by design. See `.claude/docs/dsl-renderer-consumer-reference.md#compiled-dsl-artifacts-and-check-dsl-ci`.

## Source authority
- `dsl-view` packages are always authoritative; mirrors in `capability-framework` are for HMR dev only and must not be treated as canonical.
- Published to GitHub Packages (`npm.pkg.github.com`).
- Peer deps: React 19, Vite 6 (build consumers only), react-dom 19.

## From lessons learned

- Call `ToolSearch("select:<toolName>")` before invoking any deferred tool (find-project, write-doc, goldfish, etc.) — calling without the schema fetch produces a silent "NOT YET KNOWN" failure, not an error message (session 5610612a).
- Consumer reference documentation belongs in `.claude/docs/<name>-reference.md`; do not create AGENT.md or root-level README sections for package-scoped guides — the correct location was discovered through iteration and should be decided upfront.
- Do not write files outside the project root — the `cross-home-write` guardrail will block it; when creating any doc or plan file, verify the path is under the project directory before writing.

## State a host must be able to set

A component that keeps state a user can reach (open, selected step, expanded row, current tab) takes it as a prop, controlled (`open` + `onOpenChange`) and, when it has a sensible start, `defaultOpen`-style. A host that shows scenarios (a page opened with a dialog already open) and a screenshot test then set it without clicking. A component with state that only its own clicks can reach cannot be shown in a scenario: treat it as a defect. In a YAML page the state is a `$vars` key or an action `resultKey`; `GenericPageRunner` `scenarioState` seeds both.

## Button conformance

Every button component joins the table of `buttonConformance.test.tsx`: off means disabled AND a described reason, outside its scope it renders without a provider. The last test fails when `known-keys.json` lists a `button`-tagged component without a row. Found by it: `ButtonSubmit` outside a Form stayed disabled with no reason.
