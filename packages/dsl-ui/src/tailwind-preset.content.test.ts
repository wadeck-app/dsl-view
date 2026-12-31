import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { describe, it, expect } from 'vitest';
// @ts-expect-error - plain JS preset, no type declarations
import preset, { dslUiContent } from '../tailwind-preset.js';

// An arbitrary property only this test file names: it reaches the CSS only if Tailwind scanned a test file.
const TEST_ONLY_RULE = '--dsl-content-probe';
// The class under it: [--dsl-content-probe:1]

async function compile(content: string[]): Promise<string> {
	const result = await postcss([tailwindcss({ presets: [preset], content })]).process('@tailwind utilities;', { from: undefined });
	return result.css;
}

describe('dslUiContent', () => {
	it('generates the component classes and nothing from a test, story or testkit file', async () => {
		const css = await compile(dslUiContent);
		expect(css).toContain('.inline-flex');
		expect(css).not.toContain(TEST_ONLY_RULE);
	});

	// agent-fleet derives its own exclusions by rewriting EVERY entry, the negated one included.
	it('still generates the component classes when a consumer rewrites every entry into an exclusion', async () => {
		const rewritten = (dslUiContent as string[]).map((glob) => `!${glob.replace('*.{', '*.test.{')}`);
		const css = await compile([...dslUiContent, ...rewritten]);
		expect(css).toContain('.inline-flex');
		expect(css).not.toContain(TEST_ONLY_RULE);
	});
});
