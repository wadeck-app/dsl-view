# build/adapters

Implementations of the `ContractAdapter` interface (`../ContractAdapter.ts`), which resolves a YAML URL against an API contract.

- `ZodContractAdapter.ts`: adapter for contracts built with `defineRoutes()` and Zod; matches URLs by normalized structure.

Tests sit next to the code (`X.test.ts` tests `X.ts`; `ZodContractAdapter.edge.test.ts` covers its edge cases).
