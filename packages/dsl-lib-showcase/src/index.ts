import type { ComponentRegistryEntry } from '@wadeck-app/dsl-renderer';

/** The registry entries the library ships: none, the module components live in app-module-showcase/src/dsl-components and the views use dsl-ui otherwise. The host would prefix the names with the module id. */
export function createShowcaseLibEntries(): ComponentRegistryEntry[] {
  return [];
}
