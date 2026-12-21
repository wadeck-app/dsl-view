// Writes src/dsl-components/known-keys.json: the YAML keys, category and dependency tree of the business components, read from their
// `@registryCategory` JSDoc and `<Name>Props` interface. `app-core-cli check` reads it to judge `showcase:<Component>` nodes in the views.
// Run: node .scripts/generate-known-keys.mjs (needs `npm run build` of dsl-renderer). `--check` fails when the committed file is stale.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { generateKnownKeysManifest } from '@wadeck-app/dsl-renderer/build/entriesGenerator';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const COMPONENTS_DIR = path.resolve(HERE, '../src/dsl-components');
const OUT = path.join(COMPONENTS_DIR, 'known-keys.json');

export function renderManifest() {
	return `${JSON.stringify(generateKnownKeysManifest([COMPONENTS_DIR]), null, 2)}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const fresh = renderManifest();
	if (process.argv.includes('--check')) {
		if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== fresh) {
			console.error(`generate-known-keys: ${OUT} is stale or missing. Run: node .scripts/generate-known-keys.mjs`);
			process.exit(1);
		}
	} else {
		fs.writeFileSync(OUT, fresh);
		console.log(`written ${OUT}`);
	}
}
