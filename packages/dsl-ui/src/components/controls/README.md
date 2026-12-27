# controls

Interactive controls: buttons, toggles, radios, checkboxes, selects, sliders and list rows. Component files live at these paths because consumers' generated entries import `@wadeck-app/dsl-ui/dist/components/controls/<File>.js`, so files here are never moved or renamed.

- `ActionButton.tsx`: button that runs a named `$actions` entry (`action`), like a table row action.
- `ButtonAction.tsx`: general button (`variant`, `size`, `icon`, `loading`); ghost/link/neutral are the quiet looks.
- `ButtonFile.tsx`: button that opens a file chooser (`accept`) and calls `onChange` with the chosen files.
- `Checkbox.tsx`: drawn checkbox (`checked`, `label`), controlled or uncontrolled.
- `CheckboxGroup.tsx`: list of checkboxes bound to a form value (array of selected options).
- `ChipButton.tsx`: chip that is a toggle (`active`) or a label that acts; `tone` tints the resting chip.
- `ColorPicker.tsx`: swatch radio group over color `options`, with an optional "no colour" option.
- `CompactMultiSelect.tsx`: toolbar multi-select popover with option counts; values travel in one URL param.
- `CompactSelect.tsx`: toolbar select; `urlParam` binds the value to a URL search param.
- `CopyButton.tsx`: puts `text` on the clipboard, shows `copiedLabel` on success.
- `DeleteButton.tsx`: danger-styled button, `variant` and `size` fixed.
- `IconButton.tsx`: icon-only button (`icon`, `label`, tooltip, optional `count` badge).
- `ListRow.tsx`: one-line selectable row (dot or icon, name, badge, hint, check); button or link with `to`/`href`.
- `LiveToggle.tsx`: live-refresh toggle, controlled or bound to a URL param.
- `PageSizeSelect.tsx`: page-size select, controlled or bound to a URL param.
- `Radio.tsx`: drawn radio button (themed ring and dot).
- `RadioGroup.tsx`: group of radios with description, icon and hint per option.
- `RefreshButton.tsx`: refresh button bound to a `source`, shows a spinner while it reloads.
- `SegmentedControl.tsx`: single-choice segments (`label`, `icon`, `iconOnly`).
- `Slider.tsx`: range input (`min`, `max`, `step`, `showValue`) bound to a form value.
- `Switch.tsx`: on/off switch drawn with ToggleLeft/ToggleRight icons.
- `TextButton.tsx`: button that looks like surrounding text (`label`; React `children` with `ariaLabel`).
- `ThemePicker.tsx`: theme choice bound to the global ThemeContext and to formData.
- `ToggleButton.tsx`: pressed/unpressed button (`checked`); onChange gets the requested state.
- `_Button.tsx`: private base button: sizing inside bars, `loading` wait effect.
- `_ListRowLink.tsx`: private anchor variant of `ListRow`.
- `_RadioSwatches.tsx`: private swatch and bordered-row renderings for radio groups.
- `_SelectTrailingIcon.tsx`: private chevron-or-loader icon of a select.
- `_compactControl.ts`: private box and chevron classes shared by CompactSelect and CompactMultiSelect.
- `_listRowParts.ts`: private class parts of `ListRow` (geometry, selected, current).
- `buttonContext.ts`: context by which a bar (ActionBar, CardActions...) owns its buttons' size.
- `buttonExtras.tsx`: hint, trailing icon, count and ref handling shared by ButtonAction and ChipButton.
- `buttonLoading.tsx`: the `orbit` wait ring drawn over a loading button (`LOADING_STYLES`).
- `index.ts`: package barrel of this folder.
- `useStoredUrlChoice.ts`: hook persisting a URL-backed choice in localStorage.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
