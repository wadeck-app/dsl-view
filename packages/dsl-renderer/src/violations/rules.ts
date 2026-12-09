import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { parseForkBlock } from './forkBlock.js';
import { findStylingInComponent } from './stylingInComponent.js';

/**
 * Rules of the `violations` runner about the hand-written components of a DSL app (the `dsl-lib-*` packages and `src/dsl-components` of an app-module).
 * An app has three layers: views (pure YAML), business components (logic and calls to other components, never a look), and forks (components that
 * draw because dsl-ui could not, each one justified and a candidate for upstream). Folder `forks/` is the third layer; everything else is business.
 *
 * Shaped as the runner expects but importing nothing from it (as `@wadeck-app/app-core-sdk/violations` does). A project turns each on with a one-line
 * file in `.violations/rules/`, for example `no-styling-in-business.js`:
 *
 *   export { noStylingInBusiness as rule } from '@wadeck-app/dsl-renderer/violations';
 */

interface Violation {
	file: string;
	line: number;
	message: string;
}

type Severity = 'error' | 'warning' | 'info';

interface RuleConfig {
	// Path of a known-keys.json of dsl-ui to use instead of the one installed next to the checked file (tests, or a pinned copy).
	dslUiKeysFile?: string;
}

interface DslLibRule {
	id: string;
	tags: string;
	defaultScope: string[];
	defaultSeverity: Severity;
	alwaysActive: boolean;
	check(files: string[], config?: RuleConfig): Promise<Violation[]>;
}

// Shared by the three rules: where the hand-written components of an app live. Tests, stories and generated files are not components of the app.
const DEFAULT_SCOPE = ['**/dsl-lib-*/src/**/*.tsx', '**/app-module-*/src/dsl-components/**/*.tsx'];
const NOT_A_COMPONENT = /(?:\.test\.tsx|\.stories\.tsx|\.d\.ts)$|[\\/]generated[\\/]|[\\/]__tests__[\\/]/;
const MIN_LACKS_CHARS = 20;

// Rolled out as information first: the findings of every project are fixed, then each rule moves to error.
const SEVERITY: Severity = 'info';

const isForkFile = (file: string) => file.split(/[\\/]/).includes('forks');
const isComponentFile = (file: string) => !NOT_A_COMPONENT.test(file);

// The component names dsl-ui registers, read from the known-keys.json of the dsl-ui installed for the checked file: the version the app is built with.
const namesCache = new Map<string, Set<string>>();
function dslUiNames(file: string, config: RuleConfig | undefined): Set<string> {
	let keysFile = config?.dslUiKeysFile;
	if (keysFile === undefined) {
		try {
			keysFile = createRequire(path.resolve(file)).resolve('@wadeck-app/dsl-ui/known-keys.json');
		} catch {
			throw new Error(
				`@wadeck-app/dsl-ui/known-keys.json cannot be resolved from ${file}: the dsl-lib rules compare the components of the app with the ones dsl-ui registers. Install @wadeck-app/dsl-ui in the package, or set dslUiKeysFile in the rule config.`,
			);
		}
	}
	let names = namesCache.get(keysFile);
	if (names === undefined) {
		names = new Set(Object.keys(JSON.parse(fs.readFileSync(keysFile, 'utf8')) as Record<string, unknown>));
		namesCache.set(keysFile, names);
	}
	return names;
}

// Components a file exports: `export function Name`, `export const Name =`, `export default function Name`. Lowercase names are hooks and helpers.
function exportedComponents(source: string): Array<{ name: string; line: number }> {
	const found: Array<{ name: string; line: number }> = [];
	const pattern = /^export (?:default )?(?:function|const|class) ([A-Z]\w*)/gm;
	for (const match of source.matchAll(pattern)) {
		found.push({ name: match[1]!, line: source.slice(0, match.index).split('\n').length });
	}
	return found;
}

export const noStylingInBusiness: DslLibRule = {
	id: 'dsl-renderer/no-styling-in-business',
	tags: 'react',
	defaultScope: DEFAULT_SCOPE,
	defaultSeverity: SEVERITY,
	alwaysActive: true,
	async check(files) {
		const violations: Violation[] = [];
		for (const file of files) {
			if (isForkFile(file) || !isComponentFile(file)) {
				continue;
			}
			for (const finding of findStylingInComponent(file, fs.readFileSync(file, 'utf8'))) {
				violations.push({ file, line: finding.line, message: finding.message });
			}
		}
		return violations;
	},
};

export const forkContract: DslLibRule = {
	id: 'dsl-renderer/fork-contract',
	tags: 'react',
	defaultScope: DEFAULT_SCOPE,
	defaultSeverity: SEVERITY,
	alwaysActive: true,
	async check(files, config) {
		const violations: Violation[] = [];
		for (const file of files) {
			if (!isComponentFile(file)) {
				continue;
			}
			const source = fs.readFileSync(file, 'utf8');
			const block = parseForkBlock(source);
			const at = (line: number, message: string) => violations.push({ file, line, message });
			if (!isForkFile(file)) {
				if (block !== undefined) {
					at(block.line, '@fork outside forks/: a fork lives in a forks/ folder so that it is found and counted. Move the file there.');
				}
				continue;
			}
			if (block === undefined) {
				at(1, 'a file under forks/ starts with a doc block marked @fork, with @upstream, @lacks and @considered: it says why dsl-ui could not do this. If dsl-ui does it, delete the file and use it.');
				continue;
			}
			const names = dslUiNames(file, config);
			if (block.upstream === undefined) {
				at(block.line, '@fork needs @upstream: the generic name this component would get in dsl-ui, or `none` for a domain-specific visual.');
			} else if (block.upstream !== 'none' && !/^[A-Z]\w*$/.test(block.upstream)) {
				at(block.line, `@upstream "${block.upstream}" is neither a PascalCase component name nor \`none\`.`);
			} else if (names.has(block.upstream)) {
				at(block.line, `@upstream ${block.upstream} already exists in dsl-ui: use it. If it lacks a prop, say which in a message to the dsl-view owner instead of forking.`);
			}
			if (block.lacks === undefined || block.lacks.length < MIN_LACKS_CHARS) {
				at(block.line, `@fork needs @lacks of at least ${MIN_LACKS_CHARS} characters: what no dsl-ui component does (a sentence a reviewer can check).`);
			}
			if (block.considered.length === 0) {
				at(block.line, '@fork needs @considered: the dsl-ui components looked at before writing this one (comma separated). Read .claude/docs/inventory.md of @wadeck-app/dsl-view first.');
			}
			for (const name of block.considered) {
				if (!names.has(name)) {
					at(block.line, `@considered ${name} is not a dsl-ui component (a typo, or something you invented): name the ones you really looked at.`);
				}
			}
		}
		return violations;
	},
};

export const noDuplicateOfDslUi: DslLibRule = {
	id: 'dsl-renderer/no-duplicate-of-dsl-ui',
	tags: 'react',
	defaultScope: DEFAULT_SCOPE,
	defaultSeverity: SEVERITY,
	alwaysActive: true,
	async check(files, config) {
		const violations: Violation[] = [];
		for (const file of files) {
			if (!isComponentFile(file)) {
				continue;
			}
			const names = dslUiNames(file, config);
			for (const { name, line } of exportedComponents(fs.readFileSync(file, 'utf8'))) {
				if (names.has(name)) {
					violations.push({ file, line, message: `${name} exists in dsl-ui: use it. If it lacks something, ask the dsl-view owner; if you must keep your own, give it another name and an @fork block.` });
				}
			}
		}
		return violations;
	},
};

export const dslLibRules = [noStylingInBusiness, forkContract, noDuplicateOfDslUi];
