# form

Form container, field components, pickers and form buttons.

- `actions/`: Cancel, save and submit buttons of a form.
- `dates/`: Calendar and time pickers, the cron wizard and their date helpers.
- `fields/`: Field components (text, select, date, tags, secret...), their wrapper and shared look.
- `Form.tsx`: form context (`hasChanges`, messages: error blocks submit, warning/info do not).
- `FormMessages.tsx`: shows the form's messages, errors first (alert), warnings and infos as status.
- `FormScope.tsx`: `<form>` element (`id`, `onSubmit`, native submit prevented) so a submit button can sit outside.
- `UnsavedBadge.tsx`: "Unsaved changes" text shown when the form has changes.
- `index.ts`: package barrel of this folder.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`). A move changes the published `dist/components/form/...` path: consumers regenerate their entries on the next dsl-ui bump (import from the package root in hand-written code).
