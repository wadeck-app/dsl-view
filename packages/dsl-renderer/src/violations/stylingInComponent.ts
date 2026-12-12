import { ts } from 'ts-morph';

/**
 * What a business component must not contain: styling. A business component is logic plus calls to other components (dsl-ui or other business
 * components) that draw. Markup, classes, styles, stylesheets and styling libraries are all ways of drawing, so all are reported here.
 * Parsed with the TypeScript parser, not matched as text: a generic (`useState<string>`) or a comparison is never taken for an element.
 */

export type StylingKind = 'intrinsic-element' | 'style-attribute' | 'styling-import' | 'utility-classes';

export interface StylingFinding {
	kind: StylingKind;
	line: number;
	message: string;
}

// Attributes that carry a look. Reported on a capitalized component too: `<Badge className="...">` restyles a dsl-ui component from outside.
const STYLE_ATTRIBUTES = new Set(['className', 'class', 'style', 'css', 'sx', 'dangerouslySetInnerHTML']);

// Packages whose only use is to draw or to style: a business component asks a dsl-ui component for it instead.
const STYLING_PACKAGES = ['clsx', 'classnames', 'tailwind-merge', 'class-variance-authority', 'lucide-react', 'framer-motion', 'styled-components', 'react-dom'];
const STYLING_SCOPES = ['@radix-ui/', '@emotion/'];
const STYLESHEET = /\.(css|scss|sass|less)$/;

// One Tailwind utility: optional variants (`hover:`, `md:`), optional minus, then a keyword or a prefix with a value.
const KEYWORD_UTILITY = /^(?:flex|grid|block|inline|inline-flex|inline-block|hidden|contents|absolute|relative|fixed|sticky|truncate|italic|underline|uppercase|lowercase|capitalize|sr-only|border|rounded|shadow|ring|transition|grow|shrink)$/;
const PREFIX_UTILITY =
	/^(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y|w|h|size|min-w|max-w|min-h|max-h|text|bg|border|rounded|font|leading|tracking|shadow|ring|opacity|z|top|left|right|bottom|inset|col-span|row-span|grid-cols|grid-rows|items|justify|self|place-items|overflow|cursor|transition|duration|ease|animate|fill|stroke|outline|divide|order|basis|grow|shrink|flex|object|aspect|whitespace|break|line-clamp|select|pointer-events)-[\w./[\]%#()-]+$/;
const MIN_UTILITY_TOKENS = 3;

function isUtility(token: string): boolean {
	// Drop the variants: `md:hover:bg-surface-2` is `bg-surface-2`.
	const base = token.slice(token.lastIndexOf(':') + 1).replace(/^-/, '');
	return KEYWORD_UTILITY.test(base) || PREFIX_UTILITY.test(base);
}

function looksLikeUtilityClasses(text: string): boolean {
	return text.split(/\s+/).filter(isUtility).length >= MIN_UTILITY_TOKENS;
}

function isStylingImport(specifier: string): boolean {
	return STYLESHEET.test(specifier) || STYLING_PACKAGES.includes(specifier) || STYLING_SCOPES.some((scope) => specifier.startsWith(scope));
}

const isLowercase = (name: string) => name.charAt(0) !== name.charAt(0).toUpperCase();

export function findStylingInComponent(fileName: string, source: string): StylingFinding[] {
	const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
	const findings: StylingFinding[] = [];
	const lineOf = (node: ts.Node) => file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
	const add = (node: ts.Node, kind: StylingKind, message: string) => findings.push({ kind, line: lineOf(node), message });

	const visit = (node: ts.Node): void => {
		if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
			const tag = node.tagName;
			if (ts.isIdentifier(tag) && isLowercase(tag.text)) {
				add(node, 'intrinsic-element', `<${tag.text}> is markup: a business component renders components, never elements. Compose dsl-ui (VerticalStack, HorizontalStack, Card, Text, ...); when none fits, move the file to src/dsl-forks/ with an @fork block.`);
			}
		}
		if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && STYLE_ATTRIBUTES.has(node.name.text)) {
			add(node, 'style-attribute', `\`${node.name.text}\` carries a look: a business component never styles. Use the props of the dsl-ui component; when it lacks one, ask the dsl-view owner or fork the component (src/dsl-forks/ with an @fork block).`);
		}
		if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && isStylingImport(node.moduleSpecifier.text)) {
			add(node, 'styling-import', `import of "${node.moduleSpecifier.text}": stylesheets and drawing/styling libraries belong to dsl-ui, not to a business component. Use the dsl-ui component that draws it.`);
		}
		if (ts.isCallExpression(node)) {
			const callee = node.expression;
			const name = ts.isIdentifier(callee) ? callee.text : ts.isPropertyAccessExpression(callee) ? callee.name.text : '';
			const first = node.arguments[0];
			if (name === 'createElement' && first !== undefined && ts.isStringLiteralLike(first)) {
				add(node, 'intrinsic-element', `createElement('${first.text}') is markup: a business component renders components, never elements.`);
			}
		}
		// A string made of utility classes is a look wherever it ends up (a constant, a helper, a prop).
		if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && !ts.isImportDeclaration(node.parent) && looksLikeUtilityClasses(node.text)) {
			add(node, 'utility-classes', 'this string is a run of utility classes: a business component never styles. Use the props of a dsl-ui component.');
		}
		ts.forEachChild(node, visit);
	};
	visit(file);
	// The classes given to a className are already reported by the attribute: one finding per cause.
	const attributeLines = new Set(findings.filter((f) => f.kind === 'style-attribute').map((f) => f.line));
	return findings.filter((f) => f.kind !== 'utility-classes' || !attributeLines.has(f.line));
}
