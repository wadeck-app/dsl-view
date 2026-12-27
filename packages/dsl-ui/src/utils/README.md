# utils

Pure helpers and small hooks shared by dsl-ui components: formatting, class maps, authoring diagnostics, DOM helpers.

- `chipColors.ts`: class maps for the chip hues (active, inactive, tint).
- `hueColors.ts`: OKLCH hue values and the `--hue-*` inline style for a given hue.
- `toneClasses.ts`: the single list of text tones and their classes, shared by Text and Icon.
- `contrast.ts`: parses CSS colors, composites them and computes the contrast ratio.
- `onSolidToken.ts`: warns (dev only) when the on-solid color token is missing.
- `columnMapping.ts`: resolves YAML DataTable column specs to `ColumnHelpers` columns.
- `contentKey.ts`: never-throwing content key to tell real data changes from new identical objects; `plainFormData`.
- `dataAttributes.ts`: builds `data-*` attributes from a map, with a validating variant for DSL input.
- `devDiagnostics.ts`: reports authoring mistakes once, in development and test builds only.
- `warnUnknownChoice.ts`: warns once on a value outside the allowed set; `classFor` maps a choice to its class.
- `usableOptions.ts`: drops `{ value, label }` entries a component cannot show and reports the count.
- `validDateFormat.ts`: checks a date-fns format string and falls back with a report.
- `durationText.ts`: compact, precise and elapsed duration wording from milliseconds (pure, caller passes `now`).
- `etaText.ts`: "in 3 min" and "+5 min over" wording from a millisecond difference.
- `formatBytes.ts`: bytes to B/KB/MB/GB/TB text.
- `formatDate.ts`: short date and time from the date-format settings.
- `errors.ts`: text of any thrown value.
- `fillClasses.ts`: classes for elements that fill their parent; `joinClasses`.
- `stackDimmed.ts`, `stackGap.ts`, `stackPadding.ts`, `stackReveal.ts`, `stackSemantics.ts`: the shared props of VerticalStack and HorizontalStack (dim, per-axis gap, padding, hover reveal, element, role and ids).
- `stickyShellBar.ts`: classes that stick an element under the app shell bar.
- `focusTrap.ts`: focusable selector, initial focus and Tab trapping for modals.
- `nestedInteractive.ts`: whether a click landed on an interactive element inside a clickable container.
- `linkTarget.ts`: validates link targets and builds link paths from `{field}` templates.
- `templatedPath.ts`: fills `{field}` placeholders from a row.
- `resolveIcon.ts`: looks up a Lucide icon by name, `undefined` if unknown.
- `storageSubscription.ts`: cross-instance and cross-tab followers of one localStorage key.
- `stripAnsi.ts`: removes terminal escape sequences from a line.
- `useOverflowsY.ts`: hook, true while content is taller than its box.
- `useScrollEdges.ts`: hook, which edges of a scroll box hide more content.

Tests sit next to the code.
