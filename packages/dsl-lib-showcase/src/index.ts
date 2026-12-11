import { createRegistry } from '@wadeck-app/dsl-renderer';
import type { ComponentRegistryEntry } from '@wadeck-app/dsl-renderer';
import { ProgressActionButtonEntry } from './generated/entries.js';

export { ProgressActionButton, PROGRESS_EFFECTS } from './components/forks/ProgressActionButton.js';
export type { ProgressActionButtonProps, ProgressEffect } from './components/forks/ProgressActionButton.js';

/** The registry entries the library ships. The names are the types the views use, prefixed by the host with the module id (`showcase:ProgressActionButton`). */
export function createShowcaseLibEntries(): ComponentRegistryEntry[] {
  return Object.values(createRegistry([ProgressActionButtonEntry]));
}
