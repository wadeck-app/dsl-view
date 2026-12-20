import { describe, expect, it } from 'vitest';

import { resolveParamValue } from './pageRunnerUtils.js';

describe('resolveParamValue', () => {
	it('returns literal string unchanged (no $ prefix)', () => {
		const result = resolveParamValue('hello', {}, {});
		expect(result).toBe('hello');
	});

	it('$ctx.foo resolves from ctx["foo"]', () => {
		const result = resolveParamValue('$ctx.foo', { foo: 'bar' }, {});
		expect(result).toBe('bar');
	});

	it('$ctx.missing returns empty string when key absent', () => {
		const result = resolveParamValue('$ctx.missing', {}, {});
		expect(result).toBe('');
	});

	it('$source.books.title resolves loadedSourceData["books"]["title"]', () => {
		const result = resolveParamValue(
			'$source.books.title',
			{},
			{ books: { title: 'My Book' } }
		);
		expect(result).toBe('My Book');
	});

	it('$source.books.0.id resolves array index books[0].id', () => {
		const result = resolveParamValue(
			'$source.books.0.id',
			{},
			{ books: [{ id: '42' }, { id: '99' }] }
		);
		expect(result).toBe('42');
	});

	it('$source.missing.x returns empty string when source absent', () => {
		const result = resolveParamValue('$source.missing.x', {}, {});
		expect(result).toBe('');
	});

	it('$urlParam.page resolves from searchParams.get("page")', () => {
		const searchParams = new URLSearchParams('page=3');
		const result = resolveParamValue('$urlParam.page', {}, {}, searchParams);
		expect(result).toBe('3');
	});

	it('$urlParam.missing returns empty string when param absent', () => {
		const searchParams = new URLSearchParams();
		const result = resolveParamValue('$urlParam.missing', {}, {}, searchParams);
		expect(result).toBe('');
	});

	it('$route.id resolves from routeParams["id"]', () => {
		const result = resolveParamValue('$route.id', {}, {}, undefined, { id: '7' });
		expect(result).toBe('7');
	});

	it('$vars.currentPath resolves from ctx["$vars"]["currentPath"]', () => {
		const result = resolveParamValue('$vars.currentPath', { '$vars': { currentPath: '/documents' } }, {});
		expect(result).toBe('/documents');
	});

	it('$vars.missing returns empty string when var is absent', () => {
		const result = resolveParamValue('$vars.missing', { '$vars': {} }, {});
		expect(result).toBe('');
	});

	it('$vars.x returns empty string when $vars is absent from ctx', () => {
		const result = resolveParamValue('$vars.x', {}, {});
		expect(result).toBe('');
	});
});
