# pageRunner

Page lifecycle: loads a YAML page (or a compiled artifact), runs typed sources, queries and actions, holds `$vars` and the page context, and renders the tree through `engine/`.

- `GenericPageRunner.tsx`: the page component; props accept `yamlText` or `compiled`, registry, host types.
- `PageRunner.tsx`: thin wrapper around `GenericPageRunner` with defaults and a dev warning.
- `SuspenseFallbackNotConfiguredWarning.tsx`: warns once when no `suspenseFallback` was given.
- `loadFailureNotice.ts`: decides how a failing source load is reported (initial or later answer).
- `pageRunnerUtils.ts`: action spec normalization, param resolution, `notifySuccess` / `notifyFailure` / `notifyLoadFailure`.
- `useActionHandlers.ts`: builds the `$actions` handlers, runs them and reports the outcome.
- `useQuery.ts`: runner behind a `$queries` entry, with optional polling.
- `useTypedSources.ts`: reads `$sources` entries through the host's source types.
- `useVars.ts`: `$vars` state; expression values are seeded once.

Tests sit next to the code (`X.test.ts` tests `X.ts`). Named exceptions:
- `GenericPageRunner.*.test.tsx`: one facet each of `GenericPageRunner.tsx`.
- `notifyFailure.test.ts`, `plainActionPayload.test.ts`, `pageRunnerUtils.*.test.ts`: functions of `pageRunnerUtils.ts`.
