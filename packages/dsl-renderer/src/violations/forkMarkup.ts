import { ts } from 'ts-morph';

/**
 * What a fork may not do either. A fork exists because dsl-ui draws nothing like it, so two things give it away:
 * - it uses a native control or a native tooltip (`<input>`, `<select>`, `<button>`, `<table>`, `title=`), which dsl-ui already provides with its
 *   focus, keyboard, theme and tooltip behaviour;
 * - it draws nothing of its own: every element it writes only lays out components (flex, gap, padding, width), which `VerticalStack` and
 *   `HorizontalStack` do.
 * Parsed with the TypeScript parser, like the styling rule.
 */

export type ForkMarkupKind = 'native-control' | 'native-title' | 'layout-only';

export interface ForkMarkupFinding {
	kind: ForkMarkupKind;
	line: number;
	message: string;
}

// Controls dsl-ui has a component for. `<form>`, `<label>`, `<a>` and `<img>` are not listed: no dsl-ui component stands in for every use of them.
const NATIVE_CONTROLS: Record<string, string> = {
	input: 'FieldText, Checkbox, Radio, Switch, FieldNumber... (the Field* and choice components)',
	select: 'CompactSelect, FieldSelect',
	textarea: 'FieldTextarea',
	button: 'ButtonAction, IconButton, ChipButton, ToggleButton',
	table: 'DataTable',
	dialog: 'Dialog, ConfirmDialog',
};

// Utilities that only place things: display, flex and grid, gaps, spacing, sizes, position, overflow. Anything else (colour, border, radius, font, shadow, opacity) draws.
const LAYOUT_UTILITY =
	/^(?:flex|inline-flex|grid|block|inline-block|inline|contents|hidden|relative|absolute|grow|shrink|shrink-0|grow-0|min-w-0|min-h-0|flex-[\w./[\]-]+|gap(?:-[xy])?-[\w./[\]-]+|space-[xy]-[\w./[\]-]+|-?[pm][xytblrse]?-[\w./[\]-]+|items-[\w-]+|justify-[\w-]+|self-[\w-]+|content-[\w-]+|place-[\w-]+|-?(?:w|h|size|min-w|min-h|max-w|max-h|basis|col-span|row-span|grid-cols|grid-rows|order|inset|top|left|right|bottom|z)-[\w./[\]%-]+|overflow(?:-[xy])?-[\w-]+|truncate)$/;

function classTokens(initializer: ts.JsxAttribute['initializer']): string[] | undefined {
	if (initializer === undefined) {
		return [];
	}
	if (ts.isStringLiteral(initializer)) {
		return initializer.text.split(/\s+/).filter(Boolean);
	}
	if (ts.isJsxExpression(initializer) && initializer.expression !== undefined) {
		const expression = initializer.expression;
		if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) {
			return expression.text.split(/\s+/).filter(Boolean);
		}
	}
	// A computed class (a variable, a condition, a template with holes) cannot be judged: it counts as drawing.
	return undefined;
}

const isLayoutOnly = (tokens: string[]): boolean => tokens.every((token) => LAYOUT_UTILITY.test(token.slice(token.lastIndexOf(':') + 1)));
const isLowercase = (name: string) => name.charAt(0) !== name.charAt(0).toUpperCase();

const HEADING = /^h[1-6]$/;

// True when the expression can only ever be a heading tag name: 'h2', 'h1' as const, or a condition whose branches all are.
function isHeadingLiteral(expression: ts.Expression): boolean {
	if (ts.isParenthesizedExpression(expression) || ts.isAsExpression(expression) || ts.isSatisfiesExpression(expression)) {
		return isHeadingLiteral(expression.expression);
	}
	if (ts.isConditionalExpression(expression)) {
		return isHeadingLiteral(expression.whenTrue) && isHeadingLiteral(expression.whenFalse);
	}
	return (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) && HEADING.test(expression.text);
}

/**
 * Names (`const Tag = level === 1 ? 'h1' : 'h2'`) that every declaration in the file binds to a heading literal only: `<Tag>` is a heading, not a
 * component. A name declared elsewhere with anything else is left out, as the scope is not tracked.
 */
function headingTagNames(file: ts.SourceFile): Set<string> {
	const heading = new Set<string>();
	const other = new Set<string>();
	const scan = (node: ts.Node): void => {
		if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
			(node.initializer !== undefined && isHeadingLiteral(node.initializer) ? heading : other).add(node.name.text);
		} else if ((ts.isBindingElement(node) && ts.isIdentifier(node.name)) || (ts.isParameter(node) && ts.isIdentifier(node.name))) {
			other.add(node.name.text);
		}
		ts.forEachChild(node, scan);
	};
	scan(file);
	other.forEach((name) => heading.delete(name));
	return heading;
}

export function findForkMarkup(fileName: string, source: string): ForkMarkupFinding[] {
	const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
	const findings: ForkMarkupFinding[] = [];
	const lineOf = (node: ts.Node) => file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
	let intrinsic = 0;
	let drawing = 0;
	let components = 0;
	let firstElementLine = 0;
	const headingTags = headingTagNames(file);

	const visit = (node: ts.Node): void => {
		if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
			const tag = node.tagName;
			if (ts.isIdentifier(tag) && headingTags.has(tag.text)) {
				// A heading written through a variable tag carries heading semantics: it draws, like a literal <h2>.
				intrinsic += 1;
				drawing += 1;
				firstElementLine = firstElementLine === 0 ? lineOf(node) : firstElementLine;
			} else if (ts.isIdentifier(tag) && isLowercase(tag.text)) {
				intrinsic += 1;
				firstElementLine = firstElementLine === 0 ? lineOf(node) : firstElementLine;
				const replacement = NATIVE_CONTROLS[tag.text];
				if (replacement !== undefined) {
					findings.push({ kind: 'native-control', line: lineOf(node), message: `<${tag.text}> in a fork: dsl-ui has the component (${replacement}), with its focus, keyboard and theme. Use it; if it lacks a prop, ask the dsl-view owner.` });
				}
				const classAttribute = node.attributes.properties.find((p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && ts.isIdentifier(p.name) && p.name.text === 'className');
				const tokens = classAttribute === undefined ? [] : classTokens(classAttribute.initializer);
				// A bare div or span with no class, or with layout classes only, draws nothing; any other element or class draws.
				if (!(['div', 'span'].includes(tag.text) && tokens !== undefined && isLayoutOnly(tokens))) {
					drawing += 1;
				}
			} else if (ts.isIdentifier(tag) || ts.isPropertyAccessExpression(tag)) {
				components += 1;
			}
		}
		if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && node.name.text === 'title') {
			const owner = node.parent.parent;
			const tag = ts.isJsxOpeningElement(owner) || ts.isJsxSelfClosingElement(owner) ? owner.tagName : undefined;
			if (tag !== undefined && ts.isIdentifier(tag) && isLowercase(tag.text)) {
				findings.push({ kind: 'native-title', line: lineOf(node), message: 'title= on an element is the native browser tooltip: mouse only, unstyled, never read on focus. Use the dsl-ui Tooltip (or the `tooltip` prop of the component).' });
			}
		}
		ts.forEachChild(node, visit);
	};
	visit(file);
	if (intrinsic > 0 && drawing === 0 && components > 0) {
		findings.push({
			kind: 'layout-only',
			line: firstElementLine,
			message: 'this fork draws nothing of its own: its elements only lay out components (flex, gap, padding, width). VerticalStack and HorizontalStack (gap, align, justify, wrap, columns) do that: compose them and delete the fork; if a layout prop is missing, ask the dsl-view owner.',
		});
	}
	return findings;
}
