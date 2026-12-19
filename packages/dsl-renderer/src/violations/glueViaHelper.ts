import path from 'node:path';

import { ts } from 'ts-morph';

import { findGlueInComponent, type GlueKind } from './glueInComponent.js';

/**
 * Glue reached through a helper. `findGlueInComponent` only sees the primitives (`fetch`, `setInterval`, `location`...), so a component that calls a module helper
 * wrapping `fetch` is not reported at all: the helper is. This follows the imports instead of guessing from names:
 *
 * 1. a top-level declaration (function, `const`, class) that holds a primitive is glue, and so is the name it is exported under;
 * 2. a re-export (`export { a } from`, `export { a as b } from`, `export * from`) of a glue export is a glue export, and a declaration that calls a glue binding
 *    (a glue declaration of the same file or a glue import) is glue itself, until nothing changes;
 * 3. every non-type-only named import of a glue export, from a relative specifier the list of files resolves, is a finding at the line of that import.
 *
 * A specifier that is not relative (`@/`, a package) or that the list does not hold is skipped: this is a static view of the files it was given, not a resolver.
 * The file that holds the primitive is not reported here (it is by no-glue-in-business), only the files that import its glue.
 */

export interface GlueOrigin {
	file: string;
	line: number;
	kind: GlueKind;
}

export interface GlueViaHelperFinding {
	file: string;
	line: number;
	binding: string;
	origin: GlueOrigin;
}

interface Decl {
	start: number;
	end: number;
	calls: Set<string>;
}

interface Import {
	local: string;
	imported: string;
	from: string;
	line: number;
}

interface ParsedFile {
	file: string;
	decls: Map<string, Decl>;
	// exported name -> local declaration name
	exportedAs: Map<string, string>;
	reExports: Array<{ exported: string; imported: string; from: string }>;
	stars: string[];
	imports: Import[];
	primitives: Array<{ offset: number; line: number; kind: GlueKind }>;
}

const SOURCE_EXTENSIONS = /\.(?:m?js|jsx)$/;

function makeResolver(files: string[]): (fromFile: string, specifier: string) => string | undefined {
	const known = new Map(files.map((file) => [path.resolve(file), file]));
	return (fromFile, specifier) => {
		if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
			return undefined;
		}
		const target = path.resolve(path.dirname(fromFile), specifier);
		const stripped = target.replace(SOURCE_EXTENSIONS, '');
		const candidates = [target, `${stripped}.ts`, `${stripped}.tsx`, `${target}.ts`, `${target}.tsx`, path.join(target, 'index.ts'), path.join(target, 'index.tsx')];
		for (const candidate of candidates) {
			const found = known.get(candidate);
			if (found !== undefined) {
				return found;
			}
		}
		return undefined;
	};
}

const hasModifier = (node: ts.Node, kind: ts.SyntaxKind): boolean => ts.canHaveModifiers(node) && (ts.getModifiers(node)?.some((modifier) => modifier.kind === kind) ?? false);

function callsIn(node: ts.Node): Set<string> {
	const calls = new Set<string>();
	const visit = (child: ts.Node): void => {
		if (ts.isCallExpression(child) && ts.isIdentifier(child.expression)) {
			calls.add(child.expression.text);
		}
		ts.forEachChild(child, visit);
	};
	visit(node);
	return calls;
}

function parseFile(file: string, source: string, resolve: (fromFile: string, specifier: string) => string | undefined): ParsedFile {
	const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
	const lineOf = (node: ts.Node) => sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
	const parsed: ParsedFile = {
		file,
		decls: new Map(),
		exportedAs: new Map(),
		reExports: [],
		stars: [],
		imports: [],
		primitives: findGlueInComponent(file, source).map((finding) => ({ offset: finding.offset, line: finding.line, kind: finding.kind })),
	};
	const declare = (name: string, node: ts.Node, exported: boolean): void => {
		parsed.decls.set(name, { start: node.getStart(sourceFile), end: node.getEnd(), calls: callsIn(node) });
		if (exported) {
			parsed.exportedAs.set(name, name);
		}
	};
	for (const statement of sourceFile.statements) {
		const exported = hasModifier(statement, ts.SyntaxKind.ExportKeyword);
		if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) && statement.name !== undefined) {
			declare(statement.name.text, statement, exported);
		} else if (ts.isVariableStatement(statement)) {
			for (const declaration of statement.declarationList.declarations) {
				if (ts.isIdentifier(declaration.name) && declaration.initializer !== undefined) {
					declare(declaration.name.text, declaration, exported);
				}
			}
		} else if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
			const bindings = statement.importClause?.namedBindings;
			const from = resolve(file, statement.moduleSpecifier.text);
			if (from === undefined || statement.importClause?.isTypeOnly || bindings === undefined || !ts.isNamedImports(bindings)) {
				continue;
			}
			for (const element of bindings.elements) {
				if (!element.isTypeOnly) {
					parsed.imports.push({ local: element.name.text, imported: (element.propertyName ?? element.name).text, from, line: lineOf(element) });
				}
			}
		} else if (ts.isExportDeclaration(statement) && !statement.isTypeOnly) {
			const from = statement.moduleSpecifier !== undefined && ts.isStringLiteral(statement.moduleSpecifier) ? resolve(file, statement.moduleSpecifier.text) : undefined;
			if (statement.moduleSpecifier !== undefined && from === undefined) {
				continue;
			}
			if (statement.exportClause === undefined) {
				if (from !== undefined) {
					parsed.stars.push(from);
				}
			} else if (ts.isNamedExports(statement.exportClause)) {
				for (const element of statement.exportClause.elements) {
					if (element.isTypeOnly) {
						continue;
					}
					const imported = (element.propertyName ?? element.name).text;
					if (from === undefined) {
						parsed.exportedAs.set(element.name.text, imported);
					} else {
						parsed.reExports.push({ exported: element.name.text, imported, from });
					}
				}
			}
		}
	}
	return parsed;
}

/** Every import of a glue export in `files` (the business files of one check), at the line of the imported name. */
export function findGlueViaHelper(files: Array<{ file: string; source: string }>): GlueViaHelperFinding[] {
	const resolve = makeResolver(files.map((entry) => entry.file));
	const parsedFiles = files.map((entry) => parseFile(entry.file, entry.source, resolve));
	// file -> exported name -> where the primitive it reaches is
	const glueExports = new Map<string, Map<string, GlueOrigin>>(parsedFiles.map((parsed) => [parsed.file, new Map()]));
	const glueLocals = new Map<string, Map<string, GlueOrigin>>(parsedFiles.map((parsed) => [parsed.file, new Map()]));

	let changed = true;
	while (changed) {
		changed = false;
		for (const parsed of parsedFiles) {
			const locals = glueLocals.get(parsed.file)!;
			const exports = glueExports.get(parsed.file)!;
			const setExport = (name: string, origin: GlueOrigin) => {
				if (!exports.has(name)) {
					exports.set(name, origin);
					changed = true;
				}
			};
			for (const [name, decl] of parsed.decls) {
				if (locals.has(name)) {
					continue;
				}
				const primitive = parsed.primitives.find((candidate) => candidate.offset >= decl.start && candidate.offset < decl.end);
				let origin: GlueOrigin | undefined = primitive === undefined ? undefined : { file: parsed.file, line: primitive.line, kind: primitive.kind };
				for (const call of decl.calls) {
					if (origin !== undefined) {
						break;
					}
					const imported = parsed.imports.find((candidate) => candidate.local === call);
					origin = locals.get(call) ?? (imported === undefined ? undefined : glueExports.get(imported.from)?.get(imported.imported));
				}
				if (origin !== undefined) {
					locals.set(name, origin);
					changed = true;
				}
			}
			for (const [exported, local] of parsed.exportedAs) {
				const origin = locals.get(local);
				if (origin !== undefined) {
					setExport(exported, origin);
				}
			}
			for (const reExport of parsed.reExports) {
				const origin = glueExports.get(reExport.from)?.get(reExport.imported);
				if (origin !== undefined) {
					setExport(reExport.exported, origin);
				}
			}
			for (const from of parsed.stars) {
				for (const [name, origin] of glueExports.get(from) ?? []) {
					if (name !== 'default') {
						setExport(name, origin);
					}
				}
			}
		}
	}

	const findings: GlueViaHelperFinding[] = [];
	for (const parsed of parsedFiles) {
		for (const entry of parsed.imports) {
			const origin = entry.from === parsed.file ? undefined : glueExports.get(entry.from)?.get(entry.imported);
			if (origin !== undefined) {
				findings.push({ file: parsed.file, line: entry.line, binding: entry.imported, origin });
			}
		}
	}
	return findings;
}
