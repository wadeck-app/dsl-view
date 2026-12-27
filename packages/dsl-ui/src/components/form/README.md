# form

Form container, field components, pickers and form buttons. Component files live at these paths because consumers' generated entries import `@wadeck-app/dsl-ui/dist/components/form/<File>.js`, so files here are never moved or renamed.

- `ButtonCancel.tsx`: cancel button of a form (`disabledReason` shown in its tooltip).
- `ButtonSave.tsx`: save button; keeps its label and shows the `orbit` wait ring while saving.
- `ButtonSubmit.tsx`: submit button (`variant` primary or danger), same wait effect.
- `CronBuilder.tsx`: cron wizard (frequency, hours, minutes) over a cron `value`; `onChange`, `onClose`.
- `DatePicker.tsx`: calendar for one day, with a predicate to disable dates.
- `DateRangePicker.tsx`: calendar for a start/end range, with a date predicate.
- `FieldAsyncSelect.tsx`: select whose options load from a source as the user types.
- `FieldAutocomplete.tsx`: text field with a suggestion list; Enter keeps typed text when none is highlighted.
- `FieldDate.tsx`, `FieldDateRange.tsx`, `FieldDateTime.tsx`, `FieldTime.tsx`: date, date-range, date+time and time fields built on the pickers (`TimePicker` has a minute `step`).
- `FieldKeyValueList.tsx`: editable list of key/value pairs under a label.
- `FieldMultiSelect.tsx`: multi-select that stays open to tick several options.
- `FieldNumber.tsx`: number input field.
- `FieldReadOnly.tsx`: read-only value (`wrap` anywhere or words).
- `FieldSecret.tsx`: masked input; its owner can read and wipe the typed text through a handle.
- `FieldSelect.tsx`: native select field with a themed chevron.
- `FieldTags.tsx`: tag input with ranked `suggestions`.
- `FieldText.tsx`: single-line text field (`size`, width vocabulary, `invalid`).
- `FieldTextarea.tsx`: multi-line text field sharing the look of `FieldText`.
- `FieldWrapper.tsx`: label, description, hint, error and ARIA wiring around a control; `required`.
- `Form.tsx`: form context (`hasChanges`, messages: error blocks submit, warning/info do not).
- `FormMessages.tsx`: shows the form's messages, errors first (alert), warnings and infos as status.
- `FormScope.tsx`: `<form>` element (`id`, `onSubmit`, native submit prevented) so a submit button can sit outside.
- `TimePicker.tsx`: time-of-day picker (hours, minutes, `step`).
- `UnsavedBadge.tsx`: "Unsaved changes" text shown when the form has changes.
- `_listParts.tsx`: private parts shared by fields with a suggestion list (chevron, Escape, close behaviour).
- `calendarFormat.ts`: writes local calendar days through the date settings, zone independent.
- `calendarUtils.ts`: builds the month grid of a calendar.
- `cron-spec.ts`: cron wizard spec as data and the build/parse of cron expressions.
- `fieldLook.ts`: class look shared by `FieldText` and `FieldTextarea`.
- `index.ts`: package barrel of this folder.
- `timeStep.ts`: validates the minute step of a time grid (invalid becomes 1, reported).
- `tagSuggestions/`: ranking and hook for the suggestions of `FieldTags`.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
