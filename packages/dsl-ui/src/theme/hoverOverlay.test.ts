import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// @ts-expect-error - plain JS preset, no type declarations
import preset from '../../tailwind-preset.js';

// DSL-95: the hover fill of a ghost button was `muted-bg`, the same colour as the hover tint of a row, so it vanished on a hovered row.
// The fill must be a translucent veil of the current text colour, which stays visible over any surface, tint and theme.
const css = readFileSync(resolve(__dirname, '../theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('hover-overlay colour', () => {
	it('is a Tailwind colour that reads the token', () => {
		const raw = preset.theme.extend.colors as Record<string, () => string>;
		// Each colour is a function (opacity modifier support); called with no modifier it gives the plain value.
		expect(raw['hover-overlay']?.()).toBe('var(--color-hover-overlay)');
	});

	it('the token is a translucent mix of --color-content, declared on every element (not frozen on a theme scope)', () => {
		const match = /(?:^|\n)\*\s*\{([^}]*--color-hover-overlay:[^}]*)\}/.exec(css);
		expect(match, 'no `* { --color-hover-overlay: ... }` rule in theme.css').not.toBeNull();
		expect(match![1]).toMatch(/--color-hover-overlay:\s*color-mix\(in srgb, var\(--color-content\) (\d+)%, transparent\)/);
	});

	it('is strong enough to read over a hovered row (at least 8%) and not a block of colour (at most 20%)', () => {
		const percent = Number(/--color-hover-overlay:\s*color-mix\(in srgb, var\(--color-content\) (\d+)%/.exec(css)?.[1]);
		expect(percent).toBeGreaterThanOrEqual(8);
		expect(percent).toBeLessThanOrEqual(20);
	});
});
