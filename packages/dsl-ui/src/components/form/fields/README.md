# form/fields

Field components (text, select, date, tags, secret...), their wrapper and shared look.

- `FieldAsyncSelect.tsx`: select whose options load from a source as the user types.
- `FieldAutocomplete.tsx`: text field with a suggestion list; Enter keeps typed text when none is highlighted.
- `FieldDate.tsx`: TODO describe
- `FieldDateRange.tsx`: TODO describe
- `FieldDateTime.tsx`: TODO describe
- `FieldKeyValueList.tsx`: editable list of key/value pairs under a label.
- `FieldMultiSelect.tsx`: multi-select that stays open to tick several options.
- `FieldNumber.tsx`: number input field.
- `FieldReadOnly.tsx`: read-only value (`wrap` anywhere or words).
- `FieldSecret.tsx`: masked input; its owner can read and wipe the typed text through a handle.
- `FieldSelect.tsx`: native select field with a themed chevron.
- `FieldTags.tsx`: tag input with ranked `suggestions`.
- `FieldText.tsx`: single-line text field (`size`, width vocabulary, `invalid`).
- `FieldTextarea.tsx`: multi-line text field sharing the look of `FieldText`.
- `FieldTime.tsx`: TODO describe
- `FieldWrapper.tsx`: label, description, hint, error and ARIA wiring around a control; `required`.
- `_listParts.tsx`: private parts shared by fields with a suggestion list (chevron, Escape, close behaviour).
- `fieldLook.ts`: class look shared by `FieldText` and `FieldTextarea`.
- `tagSuggestions/`: ranking and hook for the suggestions of `FieldTags`.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
