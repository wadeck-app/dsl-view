import { ts } from 'ts-morph';

/**
 * How an app-module scopes its CSS, read from the syntax tree (never matched as text, so a comment or a string that says "important" is not a finding):
 *
 * 1. `findImportantInBuildConfig`: an object-literal property named `important` (identifier, string or computed string key, or a shorthand) whose value is not the
 *    literal `false`. Tailwind's `important: '.some-scope'` (or `true`) turns every utility into a scoped or forced rule.
 * 2. `findScopeWrapper`: a declaration EXPORTED by the file whose name is `Scope`, ends with `Scope` or `ScopeFork` (a component name, so it starts with an upper-case
 *    letter), or is `SCOPE_CLASS`. Imports and re-exports declare nothing and are never reported; a declaration that is not exported is not either.
 */

export interface CssScopeFinding {
	line: number;
	name: string;
}

const parse = (file: string, source: string): ts.SourceFile => ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
const lineOf = (sourceFile: ts.SourceFile, node: ts.Node): number => sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;

const propertyKey = (name: ts.PropertyName): string | undefined => {
	if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNoSubstitutionTemplateLiteral(name)) {
		return name.text;
	}
	if (ts.isComputedPropertyName(name) && (ts.isStringLiteral(name.expression) || ts.isNoSubstitutionTemplateLiteral(name.expression))) {
		return name.expression.text;
	}
	return undefined;
};

export function findImportantInBuildConfig(file: string, source: string): CssScopeFinding[] {
	const sourceFile = parse(file, source);
	const findings: CssScopeFinding[] = [];
	const visit = (node: ts.Node): void => {
		if (ts.isPropertyAssignment(node) && propertyKey(node.name) === 'important' && node.initializer.kind !== ts.SyntaxKind.FalseKeyword) {
			findings.push({ line: lineOf(sourceFile, node), name: 'important' });
		} else if (ts.isShorthandPropertyAssignment(node) && node.name.text === 'important') {
			findings.push({ line: lineOf(sourceFile, node), name: 'important' });
		}
		ts.forEachChild(node, visit);
	};
	visit(sourceFile);
	return findings;
}

export const isScopeName = (name: string): boolean => name === 'SCOPE_CLASS' || (/^[A-Z]/.test(name) && /Scope(?:Fork)?$/.test(name));

const isExported = (node: ts.Node): boolean => ts.canHaveModifiers(node) && (ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ?? false);

export function findScopeWrapper(file: string, source: string): CssScopeFinding[] {
	const sourceFile = parse(file, source);
	const findings: CssScopeFinding[] = [];
	const report = (node: ts.Node, name: string): void => {
		if (isScopeName(name)) {
			findings.push({ line: lineOf(sourceFile, node), name });
		}
	};
	for (const statement of sourceFile.statements) {
		if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) && statement.name !== undefined && isExported(statement)) {
			report(statement, statement.name.text);
		} else if (ts.isVariableStatement(statement) && isExported(statement)) {
			for (const declaration of statement.declarationList.declarations) {
				if (ts.isIdentifier(declaration.name)) {
					report(declaration, declaration.name.text);
				}
			}
		} else if (ts.isExportDeclaration(statement) && statement.moduleSpecifier === undefined && statement.exportClause !== undefined && ts.isNamedExports(statement.exportClause) && !statement.isTypeOnly) {
			// `export { Local as Exported }`: the exported name decides, the line is the specifier.
			for (const element of statement.exportClause.elements) {
				if (!element.isTypeOnly) {
					report(element, element.name.text);
				}
			}
		}
	}
	return findings;
}
