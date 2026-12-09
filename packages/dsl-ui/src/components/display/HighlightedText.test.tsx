import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HighlightedText, findMatchRanges } from './HighlightedText.js';

describe('findMatchRanges', () => {
	it('returns every literal occurrence as [start, end) pairs', () => {
		expect(findMatchRanges('abcabc', 'bc')).toEqual([
			[1, 3],
			[4, 6],
		]);
	});

	it('is case-insensitive by default and case-sensitive on request', () => {
		expect(findMatchRanges('Error error ERROR', 'error')).toHaveLength(3);
		expect(findMatchRanges('Error error ERROR', 'error', true)).toEqual([[6, 11]]);
	});

	it('returns nothing for an empty query', () => {
		expect(findMatchRanges('abc', '')).toEqual([]);
	});

	it('keeps the matches non-overlapping, left to right', () => {
		expect(findMatchRanges('aaaa', 'aa')).toEqual([
			[0, 2],
			[2, 4],
		]);
	});

	it('treats regex syntax in the query as literal text and never throws', () => {
		expect(() => findMatchRanges('x a.*( y', 'a.*(')).not.toThrow();
		expect(findMatchRanges('x a.*( y', 'a.*(')).toEqual([[2, 6]]);
		expect(findMatchRanges('abc', '.')).toEqual([]);
		expect(findMatchRanges('[a]', '[')).toEqual([[0, 1]]);
	});

	it('gives the same result when called twice with the same query (no shared regex state)', () => {
		expect(findMatchRanges('abab', 'ab')).toEqual(findMatchRanges('abab', 'ab'));
	});
});

describe('HighlightedText', () => {
	it('wraps every occurrence in a mark and keeps the text identical', () => {
		const { container } = render(<HighlightedText text="one two one" query="one" />);
		const marks = container.querySelectorAll('mark');
		expect(marks).toHaveLength(2);
		expect(marks[0].textContent).toBe('one');
		expect(container.textContent).toBe('one two one');
	});

	it('shows the text unchanged, without mark, for an empty query', () => {
		const { container } = render(<HighlightedText text="one two" query="" />);
		expect(container.querySelector('mark')).toBeNull();
		expect(container.textContent).toBe('one two');
	});

	it('shows the text unchanged for a whitespace-only query', () => {
		const { container } = render(<HighlightedText text="one two" query="  " />);
		expect(container.querySelector('mark')).toBeNull();
		expect(container.textContent).toBe('one two');
	});

	it('shows the text unchanged when query is missing', () => {
		const { container } = render(<HighlightedText text="one two" />);
		expect(container.querySelector('mark')).toBeNull();
	});

	it('honours caseSensitive', () => {
		const insensitive = render(<HighlightedText text="Foo foo" query="foo" />);
		expect(insensitive.container.querySelectorAll('mark')).toHaveLength(2);
		const sensitive = render(<HighlightedText text="Foo foo" query="foo" caseSensitive />);
		expect(sensitive.container.querySelectorAll('mark')).toHaveLength(1);
	});

	it('does not throw on a query that is a broken regex', () => {
		const { container } = render(<HighlightedText text="x a.*( y" query="a.*(" />);
		expect(container.querySelectorAll('mark')).toHaveLength(1);
		expect(container.textContent).toBe('x a.*( y');
	});

	it('marks the active match with data-active and a stronger look, the others plain', () => {
		const { container } = render(<HighlightedText text="a b a b a" query="a" activeMatch={1} />);
		const marks = Array.from(container.querySelectorAll('mark'));
		expect(marks).toHaveLength(3);
		expect(marks.map(m => m.getAttribute('data-active'))).toEqual([null, 'true', null]);
		expect(marks[1].getAttribute('aria-current')).toBe('true');
		expect(marks[1].className).not.toBe(marks[0].className);
	});

	it('draws no active match when the index is out of range', () => {
		const { container } = render(<HighlightedText text="a a" query="a" activeMatch={5} />);
		expect(container.querySelector('[data-active]')).toBeNull();
	});

	it('styles marks with tokens only: no raw palette class, no dark variant, no uppercase', () => {
		const { container } = render(<HighlightedText text="a a" query="a" activeMatch={0} />);
		for (const mark of Array.from(container.querySelectorAll('mark'))) {
			expect(mark.className).not.toMatch(/dark:|uppercase|(?:red|blue|green|yellow|gray|slate)-\d/);
		}
	});

	it('never builds HTML from the text', () => {
		const { container } = render(<HighlightedText text="<b>x</b>" query="x" />);
		expect(container.querySelector('b')).toBeNull();
		expect(container.textContent).toBe('<b>x</b>');
	});
});
