# registry

Helpers around the component registry (`../ComponentRegistry.ts`).

- `registryHash.ts`: `computeRegistryFingerprint`, an isomorphic registry shape hash used to detect a stale compiled artifact.
- `unknownComponent.tsx`: context and provider letting a host draw a node whose `$type` is not in the registry.

Tests sit next to the code (`registryHash.test.ts` tests `registryHash.ts`).
