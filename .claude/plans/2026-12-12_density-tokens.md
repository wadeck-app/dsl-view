# Density, fonts, tints, popup surface, depth: what dsl-ui owns, what the module keeps

Read-only analysis. Module = `agent-manager/packages/app-module-agent-manager/src/dsl-components` (abbr. `M/`). dsl-ui = `dsl-view/packages/dsl-ui` (abbr. `D/`, files under `src/`).

## Decision

- Delete 4 of 5 parts from `M/styles/agents.css` with ZERO dsl-ui change (step 0): (a) variables, (b) font-family, (c) tints, plus the wrapper. Inline custom properties and `font-family` set by `ScopeFork` from TS tables replace the selectors.
- dsl-ui work is only needed for (d) portaled popup surface (no way in today) and, optionally, to make the scale reusable (a, b).
- `@font-face` (38 raw lines, agents.css:115-121, 130-160) cannot be a prop. Either keep it (small) or a generic `registerFont()` using the FontFace API (step 6, optional).
- Premise corrections: there is NO density prop on AppShell for text size (see (a)); `M/style.css` (4121 lines) is generated and gitignored (`agent-manager/.gitignore:16`), only `styles/agents.css` is handwritten; I did not find the `no-handwritten-css` rule source in either repo (grep: only a todo and `build/layerFindings.json` mention it), so how it counts comments and blank lines is unclear.

## (a) Density scale s/m/ml/l

Today in dsl-ui
- No type or icon scale. `D/tailwind-preset.js` has no `fontSize`, no icon spacing keys; its only spacing keys are `shell-bar`, `shell-stack` (preset:52-58 region, `spacing`).
- "Density" in dsl-ui = `TabDensity` of `ShellTabs` (`ShellTabs.tsx:11,30,95,102`), driven by `barOnScroll` (`AppShell.tsx:332`). Unrelated to text size.
- Mechanism that already fits: `ThemeScope` `tokens` writes any custom properties by inline style (`ThemeScope.tsx:24,76`); `surfaceStepVariables()` is the precedent for a helper returning a token object (`components/layout/surfaceStep.ts`). Nesting by shadowing is documented (`theming.md:57-64`).
- Pinned toolbar heights, deliberately independent of the text size: `_Button.tsx:101-110` (xs/sm `leading-4`, icon `h-9`, `1.625rem`, `1.375rem`, field `2.375rem`), ChipButton `:46`, SearchBar `:19`, `theming.md:128-130`.

Hard-coded sizes in dsl-ui production code (grep, excluding tests and stories)
| Pattern | Count |
|---|---|
| `text-xs` / `text-sm` / `text-base` | 102 / 129 / 10 occurrences, in 92 files |
| `text-lg`, `text-xl`, `text-2xl` | 7, 4, 5 |
| `text-[11px]`-style literals | 5 |
| `leading-4` pins | 9 lines |
| `h-4` / `w-4` | 35 / 36 (mostly icons) |
| `h-5` / `w-5`, `h-6` / `w-6` | 9 / 7, 8 / 8 |
| `h-7`, `h-8`, `h-9`, `h-10` | 3, 5, 2, 2 |
| lucide numeric `size={N}` | 19 sites in 10 files (an SVG attribute cannot hold `var()`: needs `className` instead) |
| fixed px `max-w-[..px]`/`min-h-[..px]` | 6 lines (Text.tsx:125-127, _TimeSeriesTooltip.tsx:9, FieldMultiSelect.tsx:10, FieldTags.tsx:10) |

Missing: preset keys that read variables; a scope that sets them; a documented token set.

Smallest generic extension (naming is open, pick before step 1)
- Preset `fontSize.xs|sm|base` = `['var(--density-fs-xs, 0.75rem)', { lineHeight: 'var(--density-lh-xs, 1rem)' }]`, `sm` 0.875rem/1.25rem, `base` 1rem/1.5rem (Tailwind 3 defaults, so no consumer changes). Add `fontSize.code` (`--density-fs-code`) and `lineHeight.prose`.
- Preset `spacing.icon|icon-sm|dot|hit` reading `--density-icon` etc. These are NEW utilities: no consumer uses them, defaults only matter when dsl-ui components adopt them.
- `densityVariables(scale)` helper (like `surfaceStepVariables`) and a `DensityScope` wrapper (`display: contents`, `style` from the helper), beside `ThemeScope.tsx`. Nesting gives the log's smaller steps by shadowing, no `.am-log-font` selector.
- Taking the module's numbers as data: the 4 columns (`M/ui/densityScale.ts:17-22`) live in the module; dsl-ui ships only the mechanism and the defaults.

Stays in the module: the numbers of s/m/ml/l, `--am-row`, `--am-aside`, `--am-log-max` (already read by the module's own `tailwind.config.ts:53-60`, no CSS needed), the Auto-by-width thresholds and storage (`M/ui/density.ts`, 155 lines), the 'Text size' panel.

## (b) Fonts

Today in dsl-ui
- `fontFamily.sans` fixed to Inter (`tailwind-preset.js`, `fontFamily` key); Inter `@font-face` in `theme.css:24-49`. dsl-ui applies no family to a scope; `ThemeScope` has no font prop.

Missing: a family prop/token, a way to register a font without CSS.

Extension (optional)
- Preset `fontFamily.sans` = `['var(--font-sans, Inter)', 'ui-sans-serif', 'system-ui', 'sans-serif']`, default identical. `fontFamily.log`/`mono` likewise.
- `DensityScope` (or `ThemeScope`) gets `fontFamily?: string`: a log font choice IS data (a string stack), no CSS.
- `registerFont({family, src, weight, style})` via `new FontFace()` + `document.fonts.add`: replaces the 5 `@font-face` blocks. Unclear: CSP and loading-order parity with `font-display: swap` (the module comment says CSP allows only same-origin fonts, agents.css:112-114); verify before committing to it.

Without any dsl-ui change: `ScopeFork` sets `style={{ fontFamily }}` on the wrapper (inherits through `display: contents`); the `.am-log-font .font-mono` override (agents.css:178-181) becomes a `fontFamily.mono: ['var(--am-log-font-mono, ...)']` entry in the module's `tailwind.config.ts` (config, not CSS).

Stays in the module: the family choice, font file names/versions, the `AM` prefix, the backend font route.

## (c) Row tints (`--am-herdr-*`, `--am-muted-tint`, agents.css:11-26)

Today: dsl-ui has hue tokens (`--color-hue-*-bg|text`, `theming.md:81-94`) and `color-mix` opacity (`theming.md:77-79`). Nothing named for "row needs attention".

Missing: nothing generic. These are module semantics over existing tokens.

Delete with no dsl-ui change: the values are CSS expressions, valid as inline custom properties from `ScopeFork` (same mechanism as `ThemeScope tokens`). Unclear: whether the module CSP accepts them (inline style via CSSOM, as `ThemeScope` already does; `style-src 'self'` only forbids style elements per agents.css:224).

Generic candidate, separate decision: `--am-muted-tint` fixes muted text on a tinted surface (claimed 4.34:1 on `bg-muted-bg`, 4.0:1 on dark chips, agents.css:23). If true it is a dsl-ui contrast defect; `theme.test.ts` is where to verify it. Unclear until measured.

## (d) Popup surface for portaled Popover/ContextMenu (agents.css:224-241, `M/ui/popupSurface.ts`)

Today in dsl-ui
- `Popover.tsx:132` hard-codes `z-50 rounded-lg border border-border bg-surface shadow-lg`; `className` is appended (`:136`), so a style can be passed, but the panel is portaled to `body` (`:105`), outside `.agents-scope`, so the module's scoped utilities do not match it.
- `ContextMenu.tsx:35` `panelClass` is a constant; the component has NO `className` prop (grep: no match in `ContextMenu.tsx`).
- Test ids `popover-content` (`Popover.tsx:140`) and `context-menu-content` (`ContextMenu.tsx:121`) are what the module's CSS keys on.

Missing: a surface variant selectable per popup that survives the portal.

Smallest generic extension
- `tone?: 'default' | 'raised'` on `Popover` and `ContextMenu`. `raised` = preset keys `border-popup`, `bg-popup`, `shadow-popup` reading `--popup-border|bg|shadow`, defined in `theme.css` per theme with the module's formulas (`popupSurface.ts:10-12`, `color-mix` of existing tokens). Default tone unchanged, so no consumer changes; opt-in per popup also avoids leaking the look to other modules (what the `:has([data-am-menu])` gating does today).
- Rejected: setting `--popup-*` on `<html>` (precedent `useRootSurfaceStep`) restyles every module's popups.
- Module then deletes agents.css:224-241 and passes `tone="raised"` in `PanelPopover.tsx` and `RowMenu`. `popupSurface.ts` stays only for non-portaled popups (its in-scope classes); unclear whether those can also use a dsl-ui component, not checked.

## (e) Depth levels

Today in dsl-ui: complete. `--color-surface-0..4`, `--color-on-surface-muted-N`, `--color-surface-deeper` (`theme.css:97-107,169-179,218-262`), `[data-surface-level]` rules, preset `surface-N`/`surface-deeper` keys, `SurfaceLevel` component (`SurfaceLevel.tsx:28`, but it adds `flex flex-col gap-3 rounded-lg p-4`, so the module uses the bare attribute, e.g. `ScrollLog.tsx:21`), `AppShell.tsx:318` (top bar = level 1), `theming.md:47-55`.

Missing: only the shell page header second row. agents.css:165-169 re-points a shell element (`html .top-shell-bar:has([data-toolbar])`) because the module does not own it. Whether that element is the documented sub-bar (`--app-shell-subbar-height`, `theming.md:119`) is unclear; if it is, a `surfaceLevel` prop on the sub-bar API replaces the rule. Ask the module owner which component draws it before designing.

## Order (each step one publishable push; CI publishes `latest` per push, so consumers see it in about a minute)

| # | Step | Repo | Risk |
|---|---|---|---|
| 0 | `ScopeFork` sets density/log variables, font-family, tints, `display: contents` inline from TS tables (add line heights to `densityScale.ts`, add a log table); delete agents.css:6-9, 11-105, 123-125, 171-222 (wrapper, tints, scale, log scale). `scopedCss.test.ts` density tests move to assert the TS table | module | Low-medium: inline CSSOM vs CSP unclear; `data-density` attribute can stay for tests. Remaining raw lines about 67 (fonts 38, popup 18, depth 5, leading rule 4, directives 2): still near the cap |
| 0b | Try deleting agents.css:107-110 (leading rule). dsl-ui already pins `leading-4` (`_Button.tsx:101-102`), so with equal specificity it may be redundant. Unclear why it was needed: measure toolbar heights before and after | module | Medium: 2 px height regressions are visual only |
| 1 | Preset `fontSize.xs/sm/base` read vars, defaults = Tailwind. Update `src/tailwind-preset.test.ts`. Add a theming.md section and variables table | dsl-ui | Medium: touches 241 text-size sites in every consumer's CSS (output changes from literal to `var(.., default)`); a consumer that sets its own `fontSize` keeps winning; visual no-op expected, prove with a computed-style test |
| 2 | `densityVariables()` + `DensityScope` (+ inventory.md row in the same change, `CLAUDE.md` rule); module `ScopeFork` becomes a thin use or is dropped (forks need `@upstream`) | dsl-ui, module | Low: additive |
| 3 | `tone="raised"` on Popover and ContextMenu + preset keys + `theme.css` tokens + contrast test; module deletes agents.css:224-241 | dsl-ui, module | Low-medium: default path untouched; both light and dark contrast must be pinned like `theme.test.ts` |
| 4 | Sub-bar surface level (only if the second row is the sub-bar) | dsl-ui | Unclear |
| 5 | Preset `fontFamily.sans/mono` read vars; `DensityScope fontFamily` | dsl-ui | Low |
| 6 | Optional `registerFont()`; module deletes the 5 `@font-face` | dsl-ui, module | Medium: CSP/swap behaviour unverified |
| 7 | Optional: dsl-ui components adopt `h-icon-sm` etc. (35+36 `h-4`/`w-4`, 19 lucide sites) | dsl-ui | High, and not required: the module's own icons use its own `h-am-*` classes (module grep: 5 `h-am-icon-sm`), and dsl-ui toolbar heights are pinned on purpose. Do not start without a consumer asking |

## Stays module-specific

Scale numbers and Auto thresholds, storage key, the panel, `--am-row|aside|log-max`, herdr tint formulas, font files and the family choice (as prop/token data, never CSS), the `data-toolbar` marker.

## Side effects to check

- `M/ui/popupSurface.ts` constants duplicate the `(d)` formulas in two places (TS, CSS) today; step 3 makes dsl-ui the third unless the module's in-scope popups migrate too.
- Any other module scoping `.text-xs` the same way (shell loads every module's sheet, `Scope.tsx` doc) would conflict with step 1 only if it also redefines `fontSize` in its own config: unclear, not searched.
