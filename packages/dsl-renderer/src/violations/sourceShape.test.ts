import { describe, expect, it } from 'vitest';

import { codeLines, findLookAssertions, isCompiledStylesheet } from './sourceShape.js';

describe('codeLines', () => {
	it('counts code, not blank lines or comments', () => {
		const source = ['// header', '', '/**', ' * doc', ' */', 'export const a = 1;', '/* one line */', 'export const b = 2; // trailing', '/* start', 'still', 'end */', 'export const c = 3;'].join('\n');
		expect(codeLines(source)).toBe(3);
	});

	it('counts the code that follows a block comment end on the same line as zero extra', () => {
		expect(codeLines('/* a */\n')).toBe(0);
	});
});

describe('isCompiledStylesheet', () => {
	it('recognises the custom properties of a compiled Tailwind sheet', () => {
		expect(isCompiledStylesheet('*, ::before { --tw-border-spacing-x: 0; }')).toBe(true);
	});

	it('does not take a hand-written sheet for compiled', () => {
		expect(isCompiledStylesheet(':root { --am-fs-sm: 12px; }\n.row { padding: 4px; }')).toBe(false);
	});
});

describe('findLookAssertions', () => {
	it('lists the lines that pin a class or a style', () => {
		const test = [`expect(button).toHaveClass('px-2');`, `expect(button).not.toHaveClass('hidden');`, `expect(el.className).toContain('x');`, `expect(el).toHaveStyle({ color: 'red' });`, `expect(el).toBeVisible();`].join('\n');
		expect(findLookAssertions(test)).toEqual([1, 2, 3, 4]);
	});

	it('reads a class list as a look, writing to it as the shell theme input is not one', () => {
		expect(findLookAssertions(`expect(el.classList.contains('x')).toBe(true);`)).toEqual([1]);
		expect(findLookAssertions(`document.documentElement.classList.add('dark');\ndocument.documentElement.classList.remove('dark');`)).toEqual([]);
	});

	it('ignores a comment and behaviour assertions', () => {
		expect(findLookAssertions(`// toHaveClass is how we used to do it\nexpect(screen.getByRole('button')).toBeEnabled();`)).toEqual([]);
	});
});

describe('limits', () => {
	it('are the ones the rules message and the reference document', async () => {
		const shape = await import('./sourceShape.js');
		expect([shape.MAX_BUSINESS_FILE_LINES, shape.MAX_FORK_FILE_LINES, shape.MAX_HANDWRITTEN_CSS_LINES]).toEqual([200, 350, 60]);
	});
});
