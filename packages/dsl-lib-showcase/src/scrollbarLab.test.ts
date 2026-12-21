// @experiment ab-variant 2026-12-21 test of the throwaway scrollbar lab (pure logic), removed with it once a variant is picked
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_VARIANT, SCROLLBAR_VARIANTS, STORAGE_KEY, readVariant, variantClass, wrapperAttributes, writeVariant } from './scrollbarLab.ts';

const fakeStorage = (initial: Record<string, string> = {}) => {
	const data = new Map(Object.entries(initial));
	return {
		getItem: (key: string) => data.get(key) ?? null,
		setItem: (key: string, value: string) => void data.set(key, value),
		data,
	};
};

test('five variants with distinct ids, a name and a label', () => {
	assert.equal(SCROLLBAR_VARIANTS.length, 5);
	assert.deepEqual(SCROLLBAR_VARIANTS.map(v => v.id), ['1', '2', '3', '4', '5']);
	assert.equal(new Set(SCROLLBAR_VARIANTS.map(v => v.name)).size, 5);
	for (const v of SCROLLBAR_VARIANTS) {
		assert.ok(v.label.length > 0 && v.name.length > 0);
	}
});

test('nothing stored: the default variant', () => {
	assert.equal(readVariant(fakeStorage()), DEFAULT_VARIANT);
});

test('a stored known variant is read back after a write', () => {
	const storage = fakeStorage();
	writeVariant(storage, '4');
	assert.equal(storage.data.get(STORAGE_KEY), '4');
	assert.equal(readVariant(storage), '4');
});

test('an unknown stored value falls back to the default and warns, naming the value', t => {
	const warn = t.mock.method(console, 'warn', () => undefined);
	assert.equal(readVariant(fakeStorage({ [STORAGE_KEY]: '9' })), DEFAULT_VARIANT);
	assert.equal(warn.mock.callCount(), 1);
	assert.match(String(warn.mock.calls[0]?.arguments[0]), /"9"/);
});

test('no storage at all: the default, no warning', t => {
	const warn = t.mock.method(console, 'warn', () => undefined);
	assert.equal(readVariant(undefined), DEFAULT_VARIANT);
	assert.equal(warn.mock.callCount(), 0);
});

test('a storage that throws is reported, the default is used', t => {
	const warn = t.mock.method(console, 'warn', () => undefined);
	const broken = { getItem: () => { throw new Error('denied'); } };
	assert.equal(readVariant(broken), DEFAULT_VARIANT);
	assert.match(String(warn.mock.calls[0]?.arguments[0]), /denied/);
});

test('writing an unknown variant throws and stores nothing', () => {
	const storage = fakeStorage();
	// @ts-expect-error an id outside the list on purpose
	assert.throws(() => writeVariant(storage, '7'), /"7"/);
	assert.equal(storage.data.size, 0);
});

test('class and wrapper attribute carry the variant, scoped by the sblab prefix', () => {
	assert.equal(variantClass('2'), 'sblab sblab--2');
	assert.deepEqual(wrapperAttributes('5'), { 'data-sblab-variant': '5' });
});

test('the style.css shipped by the module is the one the lab stylesheet source produces', async () => {
	const { readFileSync } = await import('node:fs');
	const { SCROLLBAR_LAB_CSS } = await import('./scrollbarLabCss.ts');
	const shipped = readFileSync(new URL('../../app-module-showcase/src/dsl-components/style.css', import.meta.url), 'utf8');
	assert.ok(shipped.includes(SCROLLBAR_LAB_CSS), 'style.css is stale: regenerate it from scrollbarLabCss.ts');
	// The CSP forbids an inline style: the lab must not rely on a <style> element.
	assert.ok(!readFileSync(new URL('./forks/ScrollbarLab.tsx', import.meta.url), 'utf8').includes('<style'));
});
