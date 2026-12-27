# utils/diagnostics

Authoring-mistake reporting.

- `devDiagnostics.ts`: reports authoring mistakes once, in development and test builds only.
- `warnUnknownChoice.ts`: warns once on a value outside the allowed set; `classFor` maps a choice to its class.
- `usableOptions.ts`: drops `{ value, label }` entries a component cannot show and reports the count.

Tests sit next to the code.
