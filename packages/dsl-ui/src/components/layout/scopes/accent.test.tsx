import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACCENT_VARIABLES, accentVariables } from './accent.js';
import { AccentScope } from './AccentScope.js';
import { useRootAccent } from './useRootAccent.js';

describe('accentVariables', () => {
	const vars = accentVariables('#7c3aed');

	it('redefines only the accent family, never backgrounds or text colors', () => {
		expect(Object.keys(vars)).toEqual([...ACCENT_VARIABLES]);
		expect(Object.keys(vars).every(name => name.startsWith('--color-primary') || name === '--color-on-primary')).toBe(true);
	});

	it('keeps the given color as the solid fill', () => {
		expect(vars['--color-primary-solid']).toBe('#7c3aed');
	});

	it('puts light and dark values in the same declaration with light-dark(), light first', () => {
		for (const name of ['--color-primary', '--color-primary-light'] as const) {
			expect(vars[name], name).toMatch(/^light-dark\(.+, .+\)$/);
		}
		// Text accent: the color with its OKLCH lightness capped at 0.5 on light (a bright host accent stays readable as text), a lighter tint on dark.
		expect(vars['--color-primary']).toBe('light-dark(oklch(from #7c3aed min(l, 0.5) c h), color-mix(in srgb, #7c3aed 60%, white))');
		// The ink on that fill is derived from the capped color, not from the raw one.
		expect(vars['--color-on-primary']).toContain('light-dark(color(from oklch(from #7c3aed min(l, 0.5) c h) srgb-linear');
		// Tinted background: almost white on light, a deep tint on dark.
		expect(vars['--color-primary-light']).toBe('light-dark(color-mix(in srgb, #7c3aed 10%, white), color-mix(in srgb, #7c3aed 28%, #0b1120))');
	});

	it('has a darker hover fill, the same in both themes', () => {
		expect(vars['--color-primary-solid-hover']).toBe('color-mix(in srgb, #7c3aed 85%, black)');
	});

	it('is pure: the same input gives the same output, different colors give different variables', () => {
		expect(accentVariables('#7c3aed')).toEqual(vars);
		expect(accentVariables('#0284c7')).not.toEqual(vars);
	});
});

describe('AccentScope', () => {
	const scope = () => screen.getByTestId('content').parentElement!;

	it('sets the accent variables on a wrapper around its children and takes no part in the layout', () => {
		render(
			<AccentScope color="#0284c7">
				<p data-testid="content">x</p>
			</AccentScope>,
		);
		expect(scope().className).toContain('contents');
		for (const [name, value] of Object.entries(accentVariables('#0284c7'))) {
			expect(scope().style.getPropertyValue(name), name).toBe(value);
		}
	});

	it('sets nothing without a color, and keeps the same wrapper so the children never remount', () => {
		const { rerender } = render(
			<AccentScope color={undefined}>
				<p data-testid="content">x</p>
			</AccentScope>,
		);
		const before = scope();
		for (const name of ACCENT_VARIABLES) {
			expect(before.style.getPropertyValue(name), name).toBe('');
		}

		rerender(
			<AccentScope color="#e11d48">
				<p data-testid="content">x</p>
			</AccentScope>,
		);
		expect(scope()).toBe(before);
		expect(scope().style.getPropertyValue('--color-primary-solid')).toBe('#e11d48');
	});

	it('nests: the inner scope wins inside, the outer one stays around it', () => {
		render(
			<AccentScope color="#0284c7">
				<p data-testid="outer">outer</p>
				<AccentScope color="#e11d48">
					<p data-testid="inner">inner</p>
				</AccentScope>
			</AccentScope>,
		);
		expect(screen.getByTestId('outer').parentElement!.style.getPropertyValue('--color-primary-solid')).toBe('#0284c7');
		expect(screen.getByTestId('inner').parentElement!.style.getPropertyValue('--color-primary-solid')).toBe('#e11d48');
	});
});

describe('useRootAccent', () => {
	const root = () => document.documentElement.style;
	const names = () => ACCENT_VARIABLES.map(n => root().getPropertyValue(n));

	afterEach(() => {
		for (const n of ACCENT_VARIABLES) {
			root().removeProperty(n);
		}
	});

	function Probe({ color }: { color: string | undefined }) {
		useRootAccent(color);
		return null;
	}

	it('sets the six variables on <html> while mounted and removes them on unmount', () => {
		const { unmount } = render(<Probe color="#0284c7" />);
		expect(names()).toEqual(Object.values(accentVariables('#0284c7')));
		unmount();
		expect(names()).toEqual(['', '', '', '', '', '']);
	});

	it('replaces the accent when the color changes, leaving nothing of the previous one', () => {
		const { rerender } = render(<Probe color="#0284c7" />);
		rerender(<Probe color="#e11d48" />);
		expect(names()).toEqual(Object.values(accentVariables('#e11d48')));
	});

	it('sets nothing without a color', () => {
		const { rerender } = render(<Probe color="#0284c7" />);
		rerender(<Probe color={undefined} />);
		expect(names()).toEqual(['', '', '', '', '', '']);
	});

	it('does not touch the stylesheet: no <style> is injected', () => {
		const before = document.head.querySelectorAll('style').length;
		render(<Probe color="#0284c7" />);
		expect(document.head.querySelectorAll('style').length).toBe(before);
	});
});

describe('warnIfAccentUnsupported', () => {
	beforeEach(() => {
		vi.resetModules();
	});
	afterEach(() => {
		vi.unstubAllEnvs();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	const load = async () => (await import('./accent.js')).warnIfAccentUnsupported;

	it('warns once, naming the browser floor, when development and the browser lacks light-dark()/color-mix()', async () => {
		vi.stubEnv('NODE_ENV', 'development');
		vi.stubGlobal('CSS', { supports: () => false });
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const warnIfAccentUnsupported = await load();
		warnIfAccentUnsupported();
		warnIfAccentUnsupported();
		expect(warn).toHaveBeenCalledTimes(1);
		expect(warn.mock.calls[0]![0]).toMatch(/^\[accent\].*Chrome 123.*Safari 17\.5.*Firefox 120/);
	});

	it.each([
		['light-dark()', (value: string) => !value.startsWith('light-dark')],
		['color-mix()', (value: string) => !value.startsWith('color-mix')],
	])('warns when the browser supports only one of the two features (no %s)', async (_missing, supports) => {
		vi.stubEnv('NODE_ENV', 'development');
		vi.stubGlobal('CSS', { supports: (_property: string, value: string) => supports(value) });
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		(await load())();
		expect(warn).toHaveBeenCalledTimes(1);
	});

	it('stays silent when the browser supports both features', async () => {
		vi.stubEnv('NODE_ENV', 'development');
		vi.stubGlobal('CSS', { supports: () => true });
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		(await load())();
		expect(warn).not.toHaveBeenCalled();
	});

	it('stays silent outside development', async () => {
		vi.stubGlobal('CSS', { supports: () => false });
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		(await load())();
		expect(warn).not.toHaveBeenCalled();
	});

	it('stays silent where support cannot be detected (no CSS.supports)', async () => {
		vi.stubEnv('NODE_ENV', 'development');
		vi.stubGlobal('CSS', undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		(await load())();
		expect(warn).not.toHaveBeenCalled();
	});
});

describe('accentVariables ink', () => {
	it('derives the ink of the solid fill from the fill itself: white on a dark accent, black on a light one', () => {
		const ink = accentVariables('#d97706')['--color-primary-ink'];
		expect(ink).toBe('color(from #d97706 srgb-linear clamp(0, calc((0.179 - (0.2126 * r + 0.7152 * g + 0.0722 * b)) * 1000), 1) clamp(0, calc((0.179 - (0.2126 * r + 0.7152 * g + 0.0722 * b)) * 1000), 1) clamp(0, calc((0.179 - (0.2126 * r + 0.7152 * g + 0.0722 * b)) * 1000), 1))');
		expect(accentVariables('#2563eb')['--color-primary-ink']).toContain('from #2563eb');
	});
});

describe('accentVariables ink on the text accent fill', () => {
	it('derives --color-on-primary per theme: from the capped color on light, from the lighter tint on dark', () => {
		const ink = accentVariables('#d97706')['--color-on-primary'];
		expect(ink).toMatch(/^light-dark\(color\(from oklch\(from #d97706 min\(l, 0.5\) c h\) srgb-linear .+\), color\(from color-mix\(in srgb, #d97706 60%, white\) srgb-linear .+\)\)$/);
	});
});
