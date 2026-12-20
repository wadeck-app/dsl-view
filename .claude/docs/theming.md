# Theming

Tokens live in `packages/dsl-ui/src/theme.css`, the file consumers import. Components style
themselves from semantic tokens (`bg-surface`, `text-content`, `border-border`, `bg-muted-bg`,
`text-muted`) and never from raw palette classes.

## Two mechanisms, different jobs

| | `ThemeContext` / `useTheme` | `ThemeScope` |
|---|---|---|
| Question it answers | which theme is the app in | what palette is THIS subtree painted in |
| Mechanism | React state | CSS cascade |
| Scope | whole app | one subtree |
| Togglable | yes | no, declarative |

They compose: an app toggles the theme, and a `ThemeScope` inside it opts a region out.

## Compiled classes: `styles.css`

The host shell owns the theme (tokens from `theme.css` plus its palette, density and surface variables); dsl-ui owns the classes that read them. `@wadeck-app/dsl-ui/styles.css` is those classes already compiled (Tailwind components and utilities of every dsl-ui component, tests and stories left out). The shell imports it once, after `theme.css`. An app-module imports and compiles nothing for dsl-ui and defines no style of its own.

- Contains no preflight, no token, no `:root` rule, no `@layer`, no scope and no global `!important`: the base layer, the palette and the cascade layers are the shell's.
- Built by `npm run build` (`build:styles`, config `tailwind.styles.config.js`); `src/styles.test.ts` reads the file and fails when it is missing or carries one of the above.
- Decided by the user; the layering by variant tier is done by the shell at import.

## ThemeScope

```tsx
<ThemeScope theme="dark" surface="panel">…</ThemeScope>
```

Applies the `dark` or `light` class, which carries **both** the `--color-*` palette and
`color-scheme` — see the rule in `theme.css`. Keeping them on one class is the point: setting tokens
without `color-scheme` gives a white scrollbar down a near-black panel.

`surface` paints a background (`page` default, `panel`, `none`), so a scope cannot end up with this
theme's text colour over the surrounding theme's background.

`tokens` takes CSS custom properties for a palette that is neither light nor dark — a terminal, a
code viewer. `LogViewer` in the orchestrator is the reference use.

### Why not a React context

A context would require every component to read it and apply classes itself, which is the same as
adding a `theme` prop to all of them. The cascade means a component opts into nothing, including
markup this library has never heard of. It also reaches what React cannot: `color-scheme` is what
makes the browser paint scrollbars, native select dropdowns, checkboxes and number spinners.

### Why not a prop on every component

`color-scheme` only affects browser-drawn chrome. Fourteen of roughly eighty dsl-ui components draw
any; on the rest the prop would be inert — an option that appears to work and does nothing.
`ScrollArea` keeps a `scheme` prop because a scroll surface is exactly the case where it matters.

## Surface levels (depth)

Level N is the surface darkened by N steps of black: `--color-surface-0` (= `--color-surface`) to `--color-surface-4`, Tailwind `bg-surface-N`. The step is a user setting, `--surface-step` (default 8%, 0 to 24%; readable on every level only up to 10%: past it the step is applied and reported once, because the ink does not flip and the text on the deepest levels may fall under 4.5:1).

- **One attribute.** `<div data-surface-level="2">` paints level 2 and re-points `--color-surface` inside it, so every `bg-surface` component (sticky header, button, footer, input) follows. Levels are absolute and the nearest container wins. Put it below the element that carries the theme class (`html.dark`), never on it.
- **Code blocks** are `bg-surface-deeper`: the level after the container's (level 4 keeps itself); outside any container (a portaled dialog) it is level 1. Never a fixed colour.
- **Muted text.** `--color-muted` inside a level becomes `--color-on-surface-muted-N`: on light it moves toward the content ink by 2.4 x step per level (the grey fails 4.5:1 from level 2 otherwise); dark keeps its muted (gain 0). `bg-muted-bg` inside a level is the content ink at 5% over it, and `bg-bg-secondary` (hover) sits 3% (light) or 50% (dark) of black under it.
- **Setting.** The host sets `--surface-step` on `<html>`: `useRootSurfaceStep(percent)`, or `surfaceStepVariables(percent)` for a `ThemeScope` `tokens`. Out of 0..24 is reported and capped. `surfaceLevels.test.ts` computes content and muted contrast at levels 0 to 4, in both themes, at 8% and 10%.
- `AppShell` uses it: the top bar is level 1 and the side menu level 0, and the current tab or row is `bg-surface-deeper` (one level under its container). A page header or sticky row of the host takes its own level in the host.

## Nesting

Nests to any depth, alternating freely. Custom properties inherit, so a descendant takes its value
from the **nearest** scope above it. Selector specificity never enters into it — that would only
matter if two theme classes landed on the same element.

Verified at four alternating levels, including the native select and the scrollbar at each.
See the `Layout/ThemeScope` stories, `AlternatingFourLevels`.

## Never use `dark:` variants

Forbidden in dsl-ui, enforced by `dsl-ui/no-dark-variant` with no exemptions.

The dark variant is configured as a descendant selector (`&:is(.dark *)`), so it applies under *any*
`.dark` ancestor. A scope re-asserting light inside a dark app flips the tokens and the
`color-scheme` but cannot flip the variant — the component stays dark on a light panel.

Not fixable in the selector: excluding `.light` descendants breaks the mirror case, dark nested
inside light, and CSS cannot express "nearest ancestor wins" for a variant. Tokens get it for free.

## Opacity modifier on a theme colour

`bg-primary/10`, `ring-info-text/30` and `hover:bg-danger/80` work: the preset turns a modified colour into `color-mix(in srgb, var(--color-x) N%, transparent)`. Before the fix they generated no CSS at all (Tailwind 3 cannot add alpha to a plain `var()`), so a consumer app that copied the colour mapping instead of using `tailwind-preset` still has the problem.

## Named hues

For things whose colour *is* their meaning — a tag's identity, an HTTP method, a status family —
where no semantic token applies. Two tokens per hue, a tint and an ink:
`bg-hue-{blue,green,yellow,orange,red,purple,cyan}-bg` and `text-hue-{…}`.

They replaced the `text-blue-600 dark:text-blue-400` pairs in `chipColors`, both HTTP badges and
`ColorPicker`, which were the last things that could not be nested.

Border and hover shades stay literal (`border-blue-400`): they are one value in both themes, so they
need no token. A raw colour class is fine; a raw colour class behind a `dark:` variant is not.

Write hue classes out in full. Tailwind scans source text, so `bg-hue-${hue}-bg` produces no rule
and the element gets an attribute with nothing behind it.

## Ink on solid fills

`text-on-solid` (`--color-on-solid`) is the text on `bg-primary` / `bg-success` / `bg-danger` fills. The preset falls back to white when the token is missing, which is right for light; an app with its own palette copy must add the token, and a dev build warns once per page until it does (`utils/onSolidToken.ts`). The check reads `:root`, so a token defined only on a nested `ThemeScope` still warns.

Contrast is pinned in `theme.test.ts` (>= 4.5:1): white ink on the light accents (`--color-primary`, `--color-primary-solid` and its hover, `--color-success`, `--color-danger`), the dark ink on the dark accents, and the accent used as text on the light surface (`--color-primary`, `--color-success-text`, `--color-danger-text`). The light accents are the Tailwind 600/700 shades (`#2563eb`, `#15803d`), not 500: white on `#3b82f6` was 3.68:1 and on `#16a34a` 3.30:1. A change to an accent token that drops under 4.5:1 fails that test. A host accent (`AccentScope`, `useRootAccent`) keeps its fill as `--color-primary-solid`, but `--color-primary` (text, and the fill of Badge/Avatar) caps its OKLCH lightness at 0.5 on light, so orange, lime or cyan still reach 4.5:1 as text on the page and muted surfaces (computed >= 5.39:1 and >= 4.58:1 for the tested accents). `_Button`'s `hover:bg-success/80` and `hover:bg-danger/80` blend with the page and are not pinned.

## Performance

A static scope costs one style resolution. Nesting is free — variables shadow.

The one real cost: changing a custom property invalidates computed style for the whole subtree, so
keep the `tokens` object's **values** stable. Rebuilding an equal object is fine, since React writes
only changed style properties. Declare the palette at module scope.

Cheaper than the context alternative, which re-renders every consumer on a theme change.

## App shell variables

`AppShell` publishes two layout variables on `<html>` while mounted (plus on its own root). Both are lengths and follow the shell's current state; props: `barOnScroll`, `menuVariant` (see the component doc).

| Variable | Value | Use |
|---|---|---|
| `--app-shell-bar-height` | 2.75rem; 1.5rem / 2rem / 0px per `barOnScroll` state, reached by a 200ms ease-out (intermediate values on the way; at once under `prefers-reduced-motion`) | `top` of anything sticky under the bar: Tailwind `top-shell-bar` (preset), or `top: var(--app-shell-bar-height, 0px)`. Never add a CSS `transition` on a property that reads it: it would lag behind the variable and open a gap |
| `--app-shell-subbar-height` | Published by a page sub-bar that sticks under the shell bar (breadcrumb + tabs); absent means 0px | Add it to the bar height for what must clear BOTH: Tailwind `top-shell-stack` / `scroll-mt-shell-stack`. The sub-bar itself sticks with `top-shell-bar`. |
| `--app-shell-menu-width` | 15rem; per `menuVariant`: 12rem, 19rem, `clamp(12rem, 16vw, 22rem)`, the measured width of the longest entry (10rem to 24rem) or the dragged width (`resizable`: 3.5rem to 60% of the window, never leaving 20rem for the content; the limits and the shown value follow the window, the stored preference does not). Follows the live value while dragging and on window resize; no CSS transition on it | left inset of floating tools (the A/B dock). Never add a CSS `transition` on a property that reads it |

The bar's size depends on the scroll state and on keyboard focus (`:focus-visible`) inside it, never on the pointer: hovering or clicking a tab does not zoom a shrunk bar.

The menu column also has a backdrop (`data-testid="shell-menu-backdrop"`, `aria-hidden`, `pointer-events-none`): `surface` colour and right border, from the top of the shell down, width `--app-shell-menu-width`, painted below the bar and the menu. It fills the strip between a bar shorter than 2.75rem (animating, or scrolled under 44px) and the menu, which starts at its column's top.

The bar height is written frame by frame from JS (`useBarHeight`), not animated by CSS: a plain custom property cannot transition, and `@property` would give each element declaring it its own clock.

## Control heights under a density scope

A host that redefines `.text-xs` (font size and line height) must not change control heights: the toolbar scale (Button xs 22px, sm 26px, SearchBar sm, ChipButton, RefreshButton, CompactSelect sm) pins `leading-4`, so only the font size follows the host. If the host's rule is more specific than `.leading-4` (a scoped selector), it still wins: pin the line height there too, and measure.

## Density

The host (the app shell, once for the whole app, never per module) sets `--text-xs`, `--text-sm`, `--text-base` and `--leading-xs`, `--leading-sm`, `--leading-base` on `:root`; `text-xs/sm/base` read them, with Tailwind's own values as fallback (unset = unchanged). Text buttons follow through their line height; the fixed icon heights (`icon`, `icon-field`, `icon-sm`, `icon-xs`) are `calc()` on `--leading-sm`/`--leading-xs`, so they stay the height of the text button beside them. Paddings and gaps do not scale. Do not redefine `.text-xs` in a module: set the tokens.

## Fonts

`font-sans` reads `--font-sans` and `font-mono` reads `--font-mono`; unset, sans is Inter (shipped by `theme.css`) then the system stack, mono is the Tailwind monospace stack. The host sets both once on `:root`. There is no per-module value: portals render under `document.body`, outside any module container.
