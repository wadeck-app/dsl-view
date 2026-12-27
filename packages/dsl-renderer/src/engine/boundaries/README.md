# engine/boundaries

Error and loading boundaries around rendered nodes.

- `LazyBoundary.tsx`: error boundary plus Suspense per lazily loaded component.
- `LazyBoundaryFallback.tsx`: fallback shown while a lazy chunk loads; warns once per mount.
- `NodeErrorBoundary.tsx`: per-node error boundary showing a box naming the failing `$type`.
- `IssueList.tsx`: lists Zod issues in the dev-mode schema alerts.

Tests sit next to the code.
