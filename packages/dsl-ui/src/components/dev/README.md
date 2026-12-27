# components/dev

Development-only tools: A/B experiments with a dock, a native-control guard, a dev flag. Component files live at these paths because consumers' generated entries import `@wadeck-app/dsl-ui/dist/components/dev/<File>.js`, so files here are never moved or renamed.

- `index.ts`: published barrel of the folder.
- `AbTest.tsx`, `AbExperiments.tsx`: an A/B test node and the provider that enables experiments.
- `AbExperimentsDock.tsx`, `AbDock.tsx`, `AbRow.tsx`, `AbCopyReport.tsx`: the floating dock, its rows and the copy-report button.
- `abStore.ts`, `abTypes.ts`, `abOrder.ts`: registered tests, shared types, nesting order.
- `useAbTest.ts`, `useRegisterAbTests.ts`: hooks to run and register tests.
- `usePersistentChoice.ts`, `usePersistentSet.ts`: choices kept in localStorage.
- `NativeControlGuard.tsx`: dev scan for native controls that bypass dsl-ui.
- `isDev.ts`: development flag.
- `reportOnce.ts`: logs a message the first time only.

Tests and stories sit next to the code.
