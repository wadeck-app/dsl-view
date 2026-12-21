// Writes src/generated/known-keys.json (what `app-core-cli check` reads to judge the views that use the components of this library) from the registry metadata.
// Run: node scripts/generate-known-keys.ts
import { mkdirSync, writeFileSync } from 'node:fs';

import { LAB_ENTRY_META } from '../src/scrollbarLab.ts';

const keys = { [LAB_ENTRY_META.name]: { knownKeys: LAB_ENTRY_META.knownKeys, category: LAB_ENTRY_META.category, tags: LAB_ENTRY_META.tags } };
const out = new URL('../src/generated/known-keys.json', import.meta.url);
mkdirSync(new URL('../src/generated/', import.meta.url), { recursive: true });
writeFileSync(out, `${JSON.stringify(keys, null, 2)}\n`);
console.log(`written ${out.pathname}`);
