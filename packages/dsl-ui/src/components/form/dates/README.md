# form/dates

Calendar and time pickers, the cron wizard and their date helpers.

- `CronBuilder.tsx`: cron wizard (frequency, hours, minutes) over a cron `value`; `onChange`, `onClose`.
- `DatePicker.tsx`: calendar for one day, with a predicate to disable dates.
- `DateRangePicker.tsx`: calendar for a start/end range, with a date predicate.
- `TimePicker.tsx`: time-of-day picker (hours, minutes, `step`).
- `calendarFormat.ts`: writes local calendar days through the date settings, zone independent.
- `calendarUtils.ts`: builds the month grid of a calendar.
- `cron-spec.ts`: cron wizard spec as data and the build/parse of cron expressions.
- `timeStep.ts`: validates the minute step of a time grid (invalid becomes 1, reported).

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
