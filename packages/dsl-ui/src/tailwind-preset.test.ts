import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it, expect } from 'vitest';
// @ts-expect-error - plain JS preset, no type declarations
import preset, { dslUiContent } from '../tailwind-preset.js';

const themeCss = fs.readFileSync(path.resolve(__dirname, 'theme.css'), 'utf8')
	.replace(/\/\*[\s\S]*?\*\//g, '');

/** Token names declared by theme.css, without the --color- prefix. */
const declaredTokens = new Set(
	[...themeCss.matchAll(/--color-([\w-]+)\s*:/g)].map(m => m[1]!)
);

// Each colour is a function (it adds the opacity modifier); called without one it returns the plain `var(...)`.
const colors: Record<string, string> = Object.fromEntries(
	Object.entries(preset.theme.extend.colors as Record<string, (options?: object) => string>).map(([name, resolve]) => [name, resolve({})])
);

/** Token each colour maps to, e.g. bg-secondary -> bg-secondary. */
function mappedToken(value: string): string | null {
	return /var\(--color-([\w-]+)[,)]/.exec(value)?.[1] ?? null;
}

describe('tailwind-preset', () => {
	// The drift this pins: theme.css declared --color-warning and --color-bg while
	// the old config mapped neither, so `text-warning` and `bg-bg` silently did not
	// exist and each app added its own mapping.
	it('exposes a class for every token theme.css declares', () => {
		const mapped = new Set(Object.values(colors).map(mappedToken));
		const unmapped = [...declaredTokens].filter(t => !mapped.has(t));
		expect(unmapped).toEqual([]);
	});

	it('maps no class onto a token theme.css does not declare', () => {
		const dangling = Object.entries(colors)
			.map(([name, value]) => [name, mappedToken(value)] as const)
			.filter(([, token]) => token !== null && !declaredTokens.has(token))
			.map(([name, token]) => `${name} -> --color-${token}`);
		expect(dangling).toEqual([]);
	});

	it('routes every colour through a variable rather than a literal', () => {
		const literals = Object.entries(colors)
			.filter(([, value]) => !value.startsWith('var(--color-'))
			.map(([name]) => name);
		expect(literals).toEqual([]);
	});

	// Consumers switch dark mode either way, so the preset must accept both.
	it('accepts both dark-mode selectors', () => {
		const variants: string[] = preset.darkMode.flat(Infinity);
		expect(variants.some(v => v.includes('.dark'))).toBe(true);
		expect(variants.some(v => v.includes('[data-theme="dark"]'))).toBe(true);
	});

	// Tailwind reads `content` from the top-level config only; resolveConfig never
	// looks at a preset's. Declaring it here promised scan paths that were silently
	// discarded, so a consumer got none of dsl-ui's classes and every dsl-ui
	// component rendered unstyled while the build reported success.
	it('declares no content, which Tailwind would ignore anyway', () => {
		expect(preset.content).toBeUndefined();
	});

	it('exports the scan paths separately, for consumers to spread', () => {
		expect(dslUiContent).toHaveLength(2);
		expect(path.isAbsolute(dslUiContent[0]!)).toBe(true);
		expect(dslUiContent[1]!.startsWith('!')).toBe(true);
	});

	// fast-glob reads a backslash as an escape rather than a separator, so a
	// path.join'd Windows path matches nothing.
	it('uses forward slashes, which is all fast-glob accepts as a separator', () => {
		expect(dslUiContent[0]).not.toContain('\\');
	});

	// The point of the glob is that it finds files. An absolute path that resolves
	// nowhere would still satisfy every assertion above.
	it('resolves to this package\'s component files', () => {
		const srcDir = dslUiContent[0]!.replace(/\/\*\*.*$/, '');
		expect(fs.existsSync(srcDir)).toBe(true);
		const tsx = fs.readdirSync(srcDir, { recursive: true })
			.filter(f => String(f).endsWith('.tsx'));
		expect(tsx.length).toBeGreaterThan(50);
	});
});

// Tailwind's default ring offset is a literal #fff. Every `ring-offset-*` focus ring (Button, Badge link, Switch,
// Slider, RadioGroup) drew a white 1px halo around a focused control on a dark surface. A token follows the theme;
// in light it resolves to #ffffff, exactly what the default was.
describe('tailwind-preset ring offset', () => {
	it('paints the focus-ring offset with the surface token, not the literal white default', () => {
		expect(preset.theme.extend.ringOffsetColor.DEFAULT).toBe('var(--color-surface)');
	});
});

// An app that kept its own copy of the palette has no --color-on-solid; without a fallback `text-on-solid` would
// resolve to nothing and inherit the page ink, unreadable on a solid badge. The fallback is the old hard-coded white.
describe('tailwind-preset on-solid ink', () => {
	it('falls back to white for a palette that predates --color-on-solid', () => {
		expect(colors['on-solid']).toBe('var(--color-on-solid, #ffffff)');
	});
});

// Hosts stick their own bars under the shell's top bar. The variable has a fallback for pages with no shell, which is
// easy to forget when written by hand (`top-[var(--app-shell-bar-height)]` is invalid CSS without a shell).
describe('tailwind-preset shell-bar spacing', () => {
	const compile = async (classes: string): Promise<string> => {
		const { default: postcss } = await import('postcss');
		const { default: tailwindcss } = await import('tailwindcss');
		const result = await postcss([
			tailwindcss({ presets: [preset], content: [{ raw: classes, extension: 'html' }], corePlugins: { preflight: false } }),
		]).process('@tailwind utilities;', { from: undefined });
		return result.css;
	};

	it('maps `shell-bar` onto the published variable with the 0px fallback', () => {
		expect(preset.theme.extend.spacing).toStrictEqual({
			'shell-bar': 'var(--app-shell-bar-height, 0px)',
			'shell-stack': 'calc(var(--app-shell-bar-height, 0px) + var(--app-shell-subbar-height, 0px))',
		});
	});

	it('does not shadow a key Tailwind already defines in its default spacing scale', async () => {
		const { default: resolveConfig } = await import('tailwindcss/resolveConfig');
		const { default: defaultConfig } = await import('tailwindcss/defaultConfig');
		const defaults = (resolveConfig(defaultConfig as never).theme as unknown as { spacing: Record<string, string> }).spacing;
		expect(Object.keys(defaults)).not.toContain('shell-bar');
	});

	// `shell-stack` is what sticks under the shell bar AND a sticky sub-bar of the page (the sub-bar publishes its height); `shell-bar` stays for the sub-bar itself.
	it('generates `top-shell-stack`: the shell bar plus the sub-bar, each 0px when absent', async () => {
		const css = await compile('top-shell-stack scroll-mt-shell-stack');
		expect(css).toMatch(/top:\s*calc\(var\(--app-shell-bar-height, 0px\) \+ var\(--app-shell-subbar-height, 0px\)\)/);
		expect(css).toMatch(/scroll-margin-top:\s*calc\(var\(--app-shell-bar-height, 0px\) \+ var\(--app-shell-subbar-height, 0px\)\)/);
	});

	it('generates `top-shell-bar` and the other spacing utilities', async () => {
		const css = await compile('top-shell-bar h-shell-bar scroll-mt-shell-bar');
		expect(css).toContain('.top-shell-bar');
		expect(css).toMatch(/top:\s*var\(--app-shell-bar-height, 0px\)/);
		expect(css).toMatch(/height:\s*var\(--app-shell-bar-height, 0px\)/);
		expect(css).toMatch(/scroll-margin-top:\s*var\(--app-shell-bar-height, 0px\)/);
	});
});

// Theme colours are plain var() values; Tailwind 3 cannot give those an opacity modifier, so `bg-primary/10`,
// `ring-info-text/30` and `hover:bg-danger/80` generated NO css and the element silently lost its tint/ring/hover.
describe('tailwind-preset opacity modifier', () => {
	const compile = async (classes: string): Promise<string> => {
		const { default: postcss } = await import('postcss');
		const { default: tailwindcss } = await import('tailwindcss');
		const result = await postcss([
			tailwindcss({ presets: [preset], content: [{ raw: classes, extension: 'html' }], corePlugins: { preflight: false } }),
		]).process('@tailwind utilities;', { from: undefined });
		return result.css;
	};

	it('tints a theme colour: bg-primary/10', async () => {
		const css = await compile('bg-primary/10');
		expect(css).toMatch(/background-color:\s*color-mix\(in srgb,\s*var\(--color-primary\)\s*calc\(0\.1 \* 100%\),\s*transparent\)/);
	});

	it('works for ring, border and hover variants too', async () => {
		const css = await compile('ring-info-text/30 border-warning-text/20 hover:bg-danger/80');
		expect(css).toContain('color-mix(in srgb, var(--color-info-text)');
		expect(css).toContain('color-mix(in srgb, var(--color-warning-text)');
		expect(css).toMatch(/\.hover\\:bg-danger\\\/80:hover/);
	});

	it('leaves a plain class (no modifier) exactly as before', async () => {
		const css = await compile('bg-primary border-danger');
		expect(css).toMatch(/background-color:\s*var\(--color-primary\)/);
		expect(css).toMatch(/border-color:\s*var\(--color-danger\)/);
		expect(css).not.toContain('color-mix');
	});

	it('keeps the on-solid fallback with a modifier', async () => {
		expect(await compile('text-on-solid/50')).toContain('var(--color-on-solid, #ffffff)');
	});
});

describe('tailwind-preset font families', () => {
	const families = (preset as unknown as { theme: { extend: { fontFamily: Record<string, string[]> } } }).theme.extend.fontFamily;

	it('reads the body font family from its CSS variable, with Inter then the system stack as the fallback', () => {
		expect(families['sans']).toEqual(['var(--font-sans, Inter)', 'ui-sans-serif', 'system-ui', 'sans-serif']);
	});

	it('reads the mono family from --font-mono, with the Tailwind monospace stack as the fallback', () => {
		expect(families['mono']).toEqual([
			'var(--font-mono, ui-monospace)',
			'ui-monospace',
			'SFMono-Regular',
			'Menlo',
			'Monaco',
			'Consolas',
			'"Liberation Mono"',
			'"Courier New"',
			'monospace',
		]);
	});
});

describe('tailwind-preset density tokens', () => {
	const compile = async (classes: string): Promise<string> => {
		const { default: postcss } = await import('postcss');
		const { default: tailwindcss } = await import('tailwindcss');
		const result = await postcss([
			tailwindcss({ presets: [preset], content: [{ raw: classes, extension: 'html' }], corePlugins: { preflight: false } }),
		]).process('@tailwind utilities;', { from: undefined });
		return result.css;
	};

	it.each([
		['text-xs', '--text-xs, 0.75rem', '--leading-xs, 1rem'],
		['text-sm', '--text-sm, 0.875rem', '--leading-sm, 1.25rem'],
		['text-base', '--text-base, 1rem', '--leading-base, 1.5rem'],
	])('%s reads the host size and line height, falling back to Tailwind values', async (cls, size, leading) => {
		const css = await compile(cls);
		expect(css).toContain(`var(${size})`);
		expect(css).toContain(`var(${leading})`);
	});

	it('text-2xs is one pixel under the host xs size and keeps its line height', async () => {
		const css = await compile('text-2xs');
		expect(css).toContain('calc(var(--text-xs, 0.75rem) - 0.0625rem)');
		expect(css).toContain('var(--leading-xs, 1rem)');
	});

	it('compiles an icon height written on the leading token to a valid calc()', async () => {
		const css = await compile('h-[calc(var(--leading-xs,1rem)+0.375rem)]');
		expect(css).toContain('height: calc(var(--leading-xs,1rem) + 0.375rem)');
	});

	it('keeps an explicit leading class winning over the token line height', async () => {
		const css = await compile('text-xs leading-4');
		expect(css).toContain('leading-4');
	});
});
