// Fails when a committed generated view differs from what the generator produces now (stale view, or samples.json changed
// without regenerating). Run: node --test scripts/
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildFrame, describeProp, generate, parseInventory, toYaml } from './generate-views.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VIEWS = path.resolve(HERE, '../src/dsl-views/catalog');

test('committed generated views are up to date', async () => {
	const { files } = await generate();
	assert.ok(files.size > 0, 'the generator produced no view');
	for (const [name, content] of files) {
		const file = path.join(VIEWS, name);
		assert.ok(fs.existsSync(file), `${name} is missing: run node .scripts/generate-views.mjs`);
		assert.equal(fs.readFileSync(file, 'utf8'), content, `${name} is stale: run node .scripts/generate-views.mjs`);
	}
});

test('every inventory component has a frame', async () => {
	const rows = parseInventory(fs.readFileSync(path.resolve(HERE, '../../../.claude/docs/inventory.md'), 'utf8'));
	const { files } = await generate();
	const all = [...files.values()].join('\n');
	for (const row of rows) {
		assert.ok(all.includes(`label: ${JSON.stringify(row.name)}`), `${row.name} has no frame in the generated views`);
	}
});

test('toYaml writes nested data', () => {
	assert.equal(toYaml({ a: 1, b: { c: 'x' }, d: [{ e: true }] }), 'a: 1\nb:\n  c: "x"\nd:\n  - e: true');
});

test('describeProp reads enum, boolean and optional wrappers from a node schema', async () => {
	const schemas = await import(`file:///${path.resolve(HERE, '../../dsl-ui/dist/schemas/generated-node-schemas.js').replaceAll(path.sep, '/')}`);
	const shape = schemas.BadgeNodeSchema.shape;
	assert.deepEqual(describeProp(shape.variant), { kind: 'enum', values: ['default', 'primary', 'success', 'warning', 'danger', 'info'], optional: true });
	assert.deepEqual(describeProp(shape.external), { kind: 'boolean', optional: true });
	assert.deepEqual(describeProp(shape.label), { kind: 'string', optional: false });
});

test('a prop listed under emptyChoice starts empty and its select offers an empty option', async () => {
	const schemas = await import(`file:///${path.resolve(HERE, '../../dsl-ui/dist/schemas/generated-node-schemas.js').replaceAll(path.sep, '/')}`);
	const row = { name: 'ChipButton', group: 'controls', category: 'disposition', description: 'x' };
	const samples = { ChipButton: { props: { items: [{ $type: 'Text', text: 'Filter' }] }, emptyChoice: ['tone'] } };
	const { frame, vars } = buildFrame(row, schemas.ChipButtonNodeSchema.shape, samples);
	assert.equal(vars.ChipButton__tone, null);
	const text = JSON.stringify(frame);
	assert.ok(text.includes('"bind":"ChipButton__tone","placeholder":"(none)"'), 'the tone select has no empty option');
	assert.ok(!text.includes('"bind":"ChipButton__look","placeholder"'), 'a prop that is not listed got an empty option');
	// An enum that is not listed keeps its first value.
	assert.equal(vars.ChipButton__look, 'chip');
});

test('a bound component gets a bind variable of its own, a literal bind is kept', async () => {
	const schemas = await import(`file:///${path.resolve(HERE, '../../dsl-ui/dist/schemas/generated-node-schemas.js').replaceAll(path.sep, '/')}`);
	const row = { name: 'FieldText', group: 'form', category: 'atomic', description: 'x' };
	assert.equal(buildFrame(row, schemas.FieldTextNodeSchema.shape, {}).frame.items.find(item => item.$type === 'FieldText').bind, 'FieldText__bound');
	const given = buildFrame(row, schemas.FieldTextNodeSchema.shape, { FieldText: { props: { bind: 'mine' } } });
	assert.equal(given.frame.items.find(item => item.$type === 'FieldText').bind, 'mine');
});

test('omit drops a prop from the node and its controls but not from the props table, and an unknown name fails', async () => {
	const schemas = await import(`file:///${path.resolve(HERE, '../../dsl-ui/dist/schemas/generated-node-schemas.js').replaceAll(path.sep, '/')}`);
	const row = { name: 'VerticalStack', group: 'layout', category: 'disposition', description: 'x' };
	const { frame, vars } = buildFrame(row, schemas.VerticalStackNodeSchema.shape, { VerticalStack: { omit: ['ariaSelected'] } });
	assert.equal('VerticalStack__ariaSelected' in vars, false);
	assert.ok(JSON.stringify(frame).includes('| `ariaSelected` |'), 'the props table lost the prop');
	assert.throws(() => buildFrame(row, schemas.VerticalStackNodeSchema.shape, { VerticalStack: { omit: ['nope'] } }), /omit lists "nope"/);
});
