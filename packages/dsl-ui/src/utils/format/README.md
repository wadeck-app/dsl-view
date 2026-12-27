# utils/format

Text formatting and path/column helpers (pure).

- `durationText.ts`: compact, precise and elapsed duration wording from milliseconds (caller passes `now`).
- `etaText.ts`: "in 3 min" and "+5 min over" wording from a millisecond difference.
- `formatBytes.ts`: bytes to B/KB/MB/GB/TB text.
- `formatDate.ts`: short date and time from the date-format settings.
- `validDateFormat.ts`: checks a date-fns format string and falls back with a report.
- `stripAnsi.ts`: removes terminal escape sequences from a line.
- `templatedPath.ts`: fills `{field}` placeholders from a row.
- `linkTarget.ts`: validates link targets and builds link paths from `{field}` templates.
- `columnMapping.ts`: resolves YAML DataTable column specs to `ColumnHelpers` columns.

Tests sit next to the code.
