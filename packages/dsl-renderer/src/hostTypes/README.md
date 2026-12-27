# hostTypes

Contracts for the source and action types a host registers (`$type: http`, `$type: get`...). The renderer owns no request code; these files define what a type must tell the build and the runtime. React-free.

- `actionTypes.ts`: `ActionType` / `ActionTypeDescriptor`, engine-owned action keys, `isTypedAction`.
- `sourceTypes.ts`: `SourceType` / `SourceTypeDescriptor`, engine-owned source keys, `isTypedSource`, type expressions.

No tests here: both are exercised through `pageRunner/` and `build/` tests.
