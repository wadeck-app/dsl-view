import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Tooltip } from './Tooltip.js';

afterEach(() => {
	vi.restoreAllMocks();
});

describe('Tooltip shrinkable', () => {
	it('keeps the plain anchor by default', () => {
		const { container } = render(<Tooltip content="x"><span>text</span></Tooltip>);
		expect((container.firstElementChild as HTMLElement).className).toBe('inline-flex');
	});

	it('lets the anchor shrink under its content so a cut text gets its ellipsis', () => {
		const { container } = render(<Tooltip content="x" shrinkable><span className="truncate">text</span></Tooltip>);
		expect((container.firstElementChild as HTMLElement).className).toBe('inline-flex min-w-0');
	});

	it('fills the row of its parent with `fill`, shrinkable so a cut text keeps its ellipsis', () => {
		const { container } = render(<Tooltip content="x" fill><span className="truncate">text</span></Tooltip>);
		expect((container.firstElementChild as HTMLElement).className).toBe('inline-flex !flex flex-[1_1_100%] min-w-0 max-w-full');
	});

	it('caps the shrinking anchor at 22rem with `capped`', () => {
		const { container } = render(<Tooltip content="x" shrinkable capped><span>text</span></Tooltip>);
		expect((container.firstElementChild as HTMLElement).className).toBe('inline-flex min-w-0 max-w-[22rem]');
	});

	it('reports `capped` without `shrinkable` and ignores it', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { container } = render(<Tooltip content="x" capped><span>text</span></Tooltip>);
		expect((container.firstElementChild as HTMLElement).className).toBe('inline-flex');
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('capped needs shrinkable'));
	});

	it('keeps the className of a module after the shrinking classes', () => {
		const { container } = render(<Tooltip content="x" shrinkable className="mod"><span>text</span></Tooltip>);
		expect((container.firstElementChild as HTMLElement).className).toBe('inline-flex min-w-0 mod');
	});
});
