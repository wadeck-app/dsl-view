# ./selects

Selects, segmented and theme choices.

- `CompactMultiSelect.tsx`: toolbar multi-select popover with option counts; values travel in one URL param.
- `CompactSelect.tsx`: toolbar select; `urlParam` binds the value to a URL search param.
- `PageSizeSelect.tsx`: page-size select, controlled or bound to a URL param.
- `SegmentedControl.tsx`: single-choice segments (`label`, `icon`, `iconOnly`).
- `ThemePicker.tsx`: theme choice bound to the global ThemeContext and to formData.
- `_SelectTrailingIcon.tsx`: private chevron-or-loader icon of a select.
- `_compactControl.ts`: private box and chevron classes shared by CompactSelect and CompactMultiSelect.
- `useStoredUrlChoice.ts`: hook persisting a URL-backed choice in localStorage.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
