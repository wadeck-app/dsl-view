// Compiles the showcase views with the registry shipped by dsl-ui and prints every diagnostic.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve('packages/dsl-renderer/dist/build/dslCompiler.js');
const { compileDslDocument } = await import(pathToFileURL(root).href);
const knownKeys = JSON.parse(fs.readFileSync('packages/dsl-ui/src/known-keys.json', 'utf8'));
const dir = 'showcase/app-module-showcase/src/dsl-views';
let problems = 0;
for (const file of ['asset-edit.yaml', 'assets.yaml', 'reservations.yaml']) {
	const yamlText = fs.readFileSync(path.join(dir, file), 'utf8');
	const result = compileDslDocument(yamlText, { knownKeys, placement: 'warning' });
	const diagnostics = result.diagnostics ?? result.artifact?.diagnostics ?? [];
	console.log(file, JSON.stringify(Object.keys(result)), diagnostics.length);
	for (const d of diagnostics) {
		problems++;
		console.log('  ', JSON.stringify(d).slice(0, 300));
	}
}
console.log('problems:', problems);
