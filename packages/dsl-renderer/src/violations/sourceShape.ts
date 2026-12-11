/**
 * Facts about a file that need no parser: how big a component is, whether a stylesheet is hand written, whether a test pins a look.
 * Kept apart from rules.ts so each is tested alone.
 */

/** Lines of code: blank lines, `//` comments and the lines inside `/* *\/` blocks do not count. */
export function codeLines(source: string): number {
	let inBlock = false;
	let count = 0;
	for (const raw of source.split('\n')) {
		const line = raw.trim();
		if (inBlock) {
			if (line.includes('*/')) {
				inBlock = false;
			}
			continue;
		}
		if (line === '' || line.startsWith('//')) {
			continue;
		}
		if (line.startsWith('/*')) {
			inBlock = !line.includes('*/');
			continue;
		}
		count += 1;
	}
	return count;
}

/** The longest a business component file may be: past it, logic and drawing are mixed in one place (split the model, the hooks and the views). */
export const MAX_BUSINESS_FILE_LINES = 200;
/** A fork draws, so it may be longer; past this it holds several components. */
export const MAX_FORK_FILE_LINES = 350;

/** A compiled Tailwind sheet declares its `--tw-*` custom properties; a hand-written one does not. */
export function isCompiledStylesheet(source: string): boolean {
	return /--tw-[a-z-]+\s*:/.test(source);
}

// What a test reads when it pins how a component looks instead of what it does.
const LOOK_ASSERTIONS = [/\.toHaveClass\(/, /\.not\.toHaveClass\(/, /\.className\b/, /\bclassList\.(contains|value|length)\b/, /\bclassList\)/, /toHaveStyle\(/, /\.style\.[a-zA-Z]+/, /getComputedStyle\(/];

/** Lines of a test that assert a class or a style. */
export function findLookAssertions(source: string): number[] {
	const lines: number[] = [];
	source.split('\n').forEach((line, index) => {
		if (!line.trim().startsWith('//') && LOOK_ASSERTIONS.some((pattern) => pattern.test(line))) {
			lines.push(index + 1);
		}
	});
	return lines;
}

/**
 * The most lines of CSS a package writes by hand outside a fork: the Tailwind entry and a few tokens or font faces. More is a design system of its
 * own (density scales, row tints, popup surfaces), which belongs to dsl-ui tokens or to a documented fork.
 */
export const MAX_HANDWRITTEN_CSS_LINES = 60;
