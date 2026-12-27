import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ICON_NAMES, closestIconNames, iconByName, iconComponentByName } from './icons/iconByName.js';
import { renderIconProp } from './icons/renderIconProp.js';

// An unknown icon name used to be reported with the whole list only, and in a production shell nothing at all: orch-owner's "Plus", "X" and
// "Wand2" showed as words in button labels. The report now names the closest icons, the vocabulary is lowercase and the names it lacked exist.
afterEach(() => {
	vi.restoreAllMocks();
});

describe('closestIconNames', () => {
	it('finds the lowercase name of a differently written one', () => {
		expect(closestIconNames('Plus')).toEqual(['plus']);
		expect(closestIconNames('X')).toEqual(['x']);
		expect(closestIconNames('ArrowDown')).toEqual(['arrow-down']);
		expect(closestIconNames('RotateCw')).toEqual(['rotate-cw']);
	});

	it('finds names that share a word or are one typo away', () => {
		expect(closestIconNames('wand2')).toContain('wand');
		expect(closestIconNames('chevron-dwn')).toContain('chevron-down');
		expect(closestIconNames('trash-2')).toContain('trash');
	});

	it('proposes nothing for a name that resembles none, never more than three', () => {
		expect(closestIconNames('zzzzzzzz')).toEqual([]);
		expect(closestIconNames('chevron').length).toBeLessThanOrEqual(3);
	});
});

describe('unknown icon reports name the closest icons', () => {
	it('renderIconProp (buttons)', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderIconProp('Plus', 'ButtonAction "Add"');
		expect(String(error.mock.calls[0][0])).toContain('Did you mean: plus');
	});

	it('iconByName', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<>{iconByName('Plus', 'Badge')}</>);
		expect(String(error.mock.calls[0][0])).toContain('Did you mean: plus');
	});

	it('iconComponentByName', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		iconComponentByName('Plus', 'Section.icon');
		expect(String(error.mock.calls[0][0])).toContain('Did you mean: plus');
	});

	it('says that the names are lowercase', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderIconProp('Wand2', 'ButtonAction "Cron"');
		expect(String(error.mock.calls[0][0])).toMatch(/lowercase/);
	});
});

describe('the names the orchestrator log page asked for', () => {
	it.each(['arrow-down', 'pause', 'circle-off', 'maximize', 'minimize', 'rotate-cw', 'wand'])('%s exists', name => {
		expect(ICON_NAMES).toContain(name);
	});
});
