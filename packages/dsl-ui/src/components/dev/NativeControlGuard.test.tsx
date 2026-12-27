import { act, render } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NativeControlGuard } from './NativeControlGuard.js';
import { contrastRatio, parseCssColor } from '@dsl-ui/utils/colors/contrast.js';

describe('contrast helpers', () => {
	it('parses rgb, rgba and color(srgb) notations', () => {
		expect(parseCssColor('rgb(255, 0, 0)')).toStrictEqual({ r: 255, g: 0, b: 0, a: 1 });
		expect(parseCssColor('rgba(0, 0, 0, 0.5)')).toStrictEqual({ r: 0, g: 0, b: 0, a: 0.5 });
		expect(parseCssColor('rgb(0 128 0 / 50%)')).toStrictEqual({ r: 0, g: 128, b: 0, a: 0.5 });
		expect(parseCssColor('color(srgb 1 1 1)')).toStrictEqual({ r: 255, g: 255, b: 255, a: 1 });
	});

	it('returns null for a notation it cannot read', () => {
		expect(parseCssColor('lab(50 20 -10)')).toBeNull();
		expect(parseCssColor('')).toBeNull();
	});

	it('black on white is 21:1 and the same colour is 1:1', () => {
		expect(contrastRatio({ r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 })).toBeCloseTo(21, 0);
		expect(contrastRatio({ r: 9, g: 9, b: 9, a: 1 }, { r: 9, g: 9, b: 9, a: 1 })).toBeCloseTo(1, 5);
	});
});

describe('NativeControlGuard', () => {
	let warn: { mock: { calls: unknown[][] } };
	beforeEach(() => {
		warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
	});
	afterEach(() => {
		vi.restoreAllMocks();
	});

	const guardWarnings = () => warn.mock.calls.map((c: unknown[]) => String(c[0])).filter((m: string) => m.includes('[NativeControlGuard]'));

	it('warns about a native button whose text is barely readable, naming the control and the fix', () => {
		render(
			<div style={{ backgroundColor: 'rgb(30, 30, 30)' }}>
				<button style={{ backgroundColor: 'transparent', color: 'rgb(70, 70, 70)' }}>Reset</button>
			</div>
		);
		render(<NativeControlGuard enabled />);
		const messages = guardWarnings();
		expect(messages).toHaveLength(1);
		expect(messages[0]).toContain('Reset');
		expect(messages[0]).toMatch(/\d\.\d{2}:1/);
		expect(messages[0]).toContain('ButtonAction');
	});

	it('prints the two colours it measured, so a warning that does not reproduce can still be diagnosed', () => {
		render(
			<div style={{ backgroundColor: 'rgb(30, 30, 30)' }}>
				<button style={{ backgroundColor: 'transparent', color: 'rgb(70, 70, 70)' }}>Reset</button>
			</div>
		);
		render(<NativeControlGuard enabled />);
		expect(guardWarnings()[0]).toContain('text rgb(70, 70, 70) on rgb(30, 30, 30)');
	});

	it('says nothing for a readable control', () => {
		render(
			<div style={{ backgroundColor: 'rgb(255, 255, 255)' }}>
				<button style={{ backgroundColor: 'transparent', color: 'rgb(0, 0, 0)' }}>Save</button>
			</div>
		);
		render(<NativeControlGuard enabled />);
		expect(guardWarnings()).toHaveLength(0);
	});

	it('does nothing unless enabled', () => {
		render(
			<div style={{ backgroundColor: 'rgb(30, 30, 30)' }}>
				<button style={{ backgroundColor: 'transparent', color: 'rgb(70, 70, 70)' }}>Reset</button>
			</div>
		);
		render(<NativeControlGuard />);
		expect(guardWarnings()).toHaveLength(0);
	});

	it('ignores a disabled control (exempt from the contrast rule)', () => {
		render(
			<div style={{ backgroundColor: 'rgb(30, 30, 30)' }}>
				<button disabled style={{ backgroundColor: 'transparent', color: 'rgb(70, 70, 70)' }}>Reset</button>
			</div>
		);
		render(<NativeControlGuard enabled />);
		expect(guardWarnings()).toHaveLength(0);
	});

	it('composites a translucent background over the one behind it', () => {
		render(
			<div style={{ backgroundColor: 'rgb(255, 255, 255)' }}>
				<div style={{ backgroundColor: 'rgba(0, 0, 0, 0.1)' }}>
					<button style={{ backgroundColor: 'transparent', color: 'rgb(120, 120, 120)' }}>Hint</button>
				</div>
			</div>
		);
		render(<NativeControlGuard enabled />);
		expect(guardWarnings()).toHaveLength(1);
	});

	it('checks an input and a select as well, not only buttons', () => {
		render(
			<div style={{ backgroundColor: 'rgb(30, 30, 30)' }}>
				<input aria-label="Name" style={{ backgroundColor: 'transparent', color: 'rgb(60, 60, 60)' }} />
				<select aria-label="Kind" style={{ backgroundColor: 'transparent', color: 'rgb(60, 60, 60)' }} />
			</div>
		);
		render(<NativeControlGuard enabled />);
		expect(guardWarnings()).toHaveLength(2);
	});

	it('warns once per control, and again when a later change makes a readable control unreadable', async () => {
		const { rerender } = render(
			<div style={{ backgroundColor: 'rgb(255, 255, 255)' }}>
				<button style={{ backgroundColor: 'transparent', color: 'rgb(0, 0, 0)' }}>Go</button>
			</div>
		);
		render(<NativeControlGuard enabled />);
		expect(guardWarnings()).toHaveLength(0);

		rerender(
			<div style={{ backgroundColor: 'rgb(255, 255, 255)' }}>
				<button style={{ backgroundColor: 'transparent', color: 'rgb(240, 240, 240)' }}>Go</button>
			</div>
		);
		await act(async () => {
			await new Promise(resolve => setTimeout(resolve, 400));
		});
		expect(guardWarnings()).toHaveLength(1);

		await act(async () => {
			await new Promise(resolve => setTimeout(resolve, 400));
		});
		expect(guardWarnings()).toHaveLength(1);
	});

	it('does not measure a control while a transition or animation runs on it, and measures it once it is over', async () => {
		render(
			<div style={{ backgroundColor: 'rgb(30, 30, 30)' }}>
				<button style={{ backgroundColor: 'transparent', color: 'rgb(70, 70, 70)' }}>Fading</button>
			</div>
		);
		const button = document.querySelector('button')!;
		let running = true;
		// jsdom has no Web Animations: stand in for a colour transition that is still running.
		Object.defineProperty(button, 'getAnimations', { configurable: true, value: () => (running ? [{ playState: 'running' }] : []) });
		render(<NativeControlGuard enabled />);
		expect(guardWarnings()).toHaveLength(0);

		running = false;
		await act(async () => {
			await new Promise(resolve => setTimeout(resolve, 400));
		});
		expect(guardWarnings()).toHaveLength(1);
		expect(guardWarnings()[0]).toContain('Fading');
	});

	it('says so when a colour cannot be read, instead of passing it silently', () => {
		render(
			<div style={{ backgroundColor: 'rgb(255, 255, 255)' }}>
				<button style={{ backgroundColor: 'transparent', color: 'lab(50 20 -10)' }}>Odd</button>
			</div>
		);
		render(<NativeControlGuard enabled />);
		const messages = guardWarnings();
		expect(messages).toHaveLength(1);
		expect(messages[0]).toContain('could not read');
	});
});

describe('NativeControlGuard on dsl-ui buttons', () => {
	it('does not tell the author to use the component the control already is: it names the variant and the token', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(
			<div style={{ backgroundColor: 'rgb(30, 30, 30)' }}>
				<button data-dsl-button="primary" style={{ backgroundColor: 'rgb(217, 119, 6)', color: 'rgb(255, 255, 255)' }}>Approve all</button>
			</div>
		);
		render(<NativeControlGuard enabled />);
		const messages = warn.mock.calls.map(c => String(c[0])).filter(m => m.includes('[NativeControlGuard]'));
		expect(messages).toHaveLength(1);
		expect(messages[0]).toContain('primary variant of a dsl-ui Button');
		expect(messages[0]).toContain('--color-primary-ink');
		expect(messages[0]).not.toContain('Use ButtonAction');
		vi.restoreAllMocks();
	});
});

describe('contrast helpers: linear colours', () => {
	it('reads color(srgb-linear ...), the form a browser gives for a relative colour', () => {
		expect(parseCssColor('color(srgb-linear 0 0 0)')).toStrictEqual({ r: 0, g: 0, b: 0, a: 1 });
		expect(parseCssColor('color(srgb-linear 1 1 1)')).toStrictEqual({ r: 255, g: 255, b: 255, a: 1 });
		expect(parseCssColor('color(srgb-linear 0.5 0.5 0.5 / 0.5)')).toStrictEqual({ r: 188, g: 188, b: 188, a: 0.5 });
	});
});

describe('NativeControlGuard on an unreadable dsl-ui button colour', () => {
	it('says the colour could not be read without telling the author to use a dsl-ui component', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(
			<div style={{ backgroundColor: 'rgb(255, 255, 255)' }}>
				<button data-dsl-button="primary" style={{ backgroundColor: 'transparent', color: 'lab(50 20 -10)' }}>Odd</button>
			</div>
		);
		render(<NativeControlGuard enabled />);
		const messages = warn.mock.calls.map(c => String(c[0])).filter(m => m.includes('[NativeControlGuard]'));
		expect(messages).toHaveLength(1);
		expect(messages[0]).toContain('could not read');
		expect(messages[0]).toContain('primary variant of a dsl-ui Button');
		expect(messages[0]).not.toContain('Use a dsl-ui component');
		vi.restoreAllMocks();
	});
});
