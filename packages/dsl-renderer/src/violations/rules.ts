import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { parseForkBlock } from './forkBlock.js';
import { findForkMarkup, type ForkMarkupKind } from './forkMarkup.js';
import { findGlueInComponent, type GlueKind } from './glueInComponent.js';
import { findImportantInBuildConfig, findScopeWrapper } from './cssScope.js';
import { EXPERIMENT_KINDS, findExperimentFindings, type ExperimentFinding } from './experimentExpiry.js';
import { findGlueViaHelper } from './glueViaHelper.js';
import { codeLines, findLookAssertions, isCompiledStylesheet, MAX_BUSINESS_FILE_LINES, MAX_FORK_FILE_LINES, MAX_HANDWRITTEN_CSS_LINES } from './sourceShape.js';
import { findStylingInComponent } from './stylingInComponent.js';

/**
 * Rules of the `violations` runner about the hand-written components of a DSL app (the `dsl-lib-*` packages and `src/dsl-components` of an app-module).
 * An app has three layers: views (pure YAML), business components (logic and calls to other components, never a look), and forks (components that
 * draw because dsl-ui could not, each one justified and a candidate for upstream). The third layer lives in `src/dsl-forks/` (preferred) or in a `forks/` folder (still accepted, under dsl-components or dsl-lib-*); everything else is business.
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
	// false: the finding is only a warning wherever the rules are enforced (a module check does not stop on it). Unset: it blocks. A rule with a grace period reads it when asked.
	blocking?: false | undefined;
	alwaysActive: boolean;
	check(files: string[], config?: RuleConfig): Promise<Violation[]>;
}

// Shared by the three rules: where the hand-written components of an app live. Tests, stories and generated files are not components of the app.
const DEFAULT_SCOPE = ['**/dsl-lib-*/src/**/*.tsx', '**/app-module-*/src/dsl-components/**/*.tsx', '**/app-module-*/src/dsl-forks/**/*.tsx'];
// no-styling-in-business also reads the .ts files: a table of classes or a style constant in a .ts is a look as much as markup is.
const STYLING_SCOPE = [...DEFAULT_SCOPE, '**/dsl-lib-*/src/**/*.ts', '**/app-module-*/src/dsl-components/**/*.ts', '**/app-module-*/src/dsl-forks/**/*.ts'];
// Tests, stories, declarations, generated files and the build scripts of a module (build/) are not components of the app.
const NOT_A_COMPONENT = /(?:\.test\.tsx?|\.stories\.tsx?|\.d\.ts)$|[\\/]generated[\\/]|[\\/]__tests__[\\/]|[\\/]build[\\/]/;
const isTsx = (file: string) => file.endsWith('.tsx');
const MIN_LACKS_CHARS = 20;

// What a rule that blocks says it is. `app-core-cli check` stops on `blocking` alone (never on this severity), but the standalone violations CLI and anyone reading the rule
// read this: a rule that blocks is an error. A rule in a dated grace is a warning until the date (`graceSeverity`) and never blocks while `blocking` is false.
const SEVERITY: Severity = 'error';
const graceSeverity = (inGrace: boolean): Severity => (inGrace ? 'warning' : SEVERITY);

// A fork lives in `src/dsl-forks/` (preferred) or in a `forks/` folder (the older place, still accepted).
const FORK_FOLDERS = ['forks', 'dsl-forks'];
export const isForkFile = (file: string) => file.split(/[\\/]/).some((segment) => FORK_FOLDERS.includes(segment));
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
	defaultScope: STYLING_SCOPE,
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
			// A .ts file in a fork folder is a helper of a fork (a table of classes, a hook): only the .tsx files are forks.
			if (!isComponentFile(file) || !isTsx(file)) {
				continue;
			}
			const source = fs.readFileSync(file, 'utf8');
			const block = parseForkBlock(source);
			const at = (line: number, message: string) => violations.push({ file, line, message });
			if (!isForkFile(file)) {
				if (block !== undefined) {
					at(block.line, '@fork outside a fork folder: a fork lives in src/dsl-forks/ (preferred) or in a forks/ folder so that it is found and counted. Move the file to src/dsl-forks/.');
				}
				continue;
			}
			if (block === undefined) {
				at(1, 'a file in src/dsl-forks/ (or a forks/ folder) starts with a doc block marked @fork, with @upstream, @lacks and @considered: it says why dsl-ui could not do this. If dsl-ui does it, delete the file and use it.');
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

// A copy of a dsl-ui component renamed with one of these endings (BadgeView, ButtonV2) is still a copy. The list is short on purpose: a longer one would flag
// real components (a "ListRowGroup" is dsl-ui's own); add an ending when a real copy slips through. Decided by dsl-owner (decisions.md, D-name-suffix).
const COPY_SUFFIXES = ['View', 'Wrapper', 'Container', 'Base', 'Custom', 'Component', 'New', 'V2', '2'] as const;

function suffixCopyOf(name: string, dslUi: ReadonlySet<string>): { original: string; suffix: string } | undefined {
	for (const suffix of COPY_SUFFIXES) {
		const original = name.slice(0, name.length - suffix.length);
		if (name.endsWith(suffix) && original !== '' && dslUi.has(original)) {
			return { original, suffix };
		}
	}
	return undefined;
}

export const noDuplicateOfDslUi: DslLibRule = {
	id: 'dsl-renderer/no-duplicate-of-dsl-ui',
	tags: 'react',
	defaultScope: DEFAULT_SCOPE,
	defaultSeverity: SEVERITY,
	alwaysActive: true,
	async check(files, config) {
		const violations: Violation[] = [];
		for (const file of files) {
			if (!isComponentFile(file) || !isTsx(file)) {
				continue;
			}
			const names = dslUiNames(file, config);
			for (const { name, line } of exportedComponents(fs.readFileSync(file, 'utf8'))) {
				if (names.has(name)) {
					violations.push({ file, line, message: `${name} exists in dsl-ui: use it. If it lacks something, ask the dsl-view owner; if you must keep your own, give it another name and an @fork block.` });
					continue;
				}
				const copy = suffixCopyOf(name, names);
				if (copy !== undefined) {
					violations.push({ file, line, message: `${name} is dsl-ui's ${copy.original} with "${copy.suffix}" added: use ${copy.original}. If it lacks something, ask the dsl-view owner; if it is a real fork, name it for what it does (not after ${copy.original}) and give it an @fork block.` });
				}
			}
		}
		return violations;
	},
};

// Where a package of components starts: `.../dsl-lib-x/src`, or the `src` folder of an app-module (the one holding `dsl-components` or `dsl-forks`).
// The forks of one package are counted against its components, wherever they live.
const PACKAGE_ROOT = /^(.*?[\\/](?:dsl-lib-[^\\/]+[\\/]src|src(?=[\\/](?:dsl-components|dsl-forks))))[\\/]/;
// A package that forks a quarter of its components, or whose forks are mostly "nothing like it upstream", is re-implementing dsl-ui behind a justification.
export const MAX_FORK_SHARE = 0.25;
export const MAX_UPSTREAM_NONE_SHARE = 0.4;
// Below this many forks a share says nothing: one fork of three components is not a drift.
export const MIN_FORKS_TO_JUDGE = 4;

export const forkBudget: DslLibRule = {
	id: 'dsl-renderer/fork-budget',
	tags: 'react',
	defaultScope: DEFAULT_SCOPE,
	// The user's decision (2026-12-12): the share of forks warns, it never stops a module.
	defaultSeverity: 'warning',
	blocking: false,
	alwaysActive: true,
	async check(files) {
		const packages = new Map<string, { components: number; forks: Array<{ file: string; none: boolean }> }>();
		for (const file of files) {
			const root = PACKAGE_ROOT.exec(file)?.[1];
			if (root === undefined || !isComponentFile(file) || !isTsx(file)) {
				continue;
			}
			const source = fs.readFileSync(file, 'utf8');
			if (exportedComponents(source).length === 0) {
				continue;
			}
			const entry = packages.get(root) ?? { components: 0, forks: [] };
			entry.components += 1;
			if (isForkFile(file)) {
				entry.forks.push({ file, none: parseForkBlock(source)?.upstream === 'none' });
			}
			packages.set(root, entry);
		}
		const violations: Violation[] = [];
		for (const [root, { components, forks }] of packages) {
			if (forks.length < MIN_FORKS_TO_JUDGE) {
				continue;
			}
			const first = forks[0]!.file;
			const share = forks.length / components;
			if (share > MAX_FORK_SHARE) {
				violations.push({
					file: first,
					line: 1,
					message: `${root}: ${forks.length} of ${components} components are forks (${Math.round(share * 100)}%, the limit is ${MAX_FORK_SHARE * 100}%). A fork is the exception: compose dsl-ui, or ask the dsl-view owner for the missing prop, then delete the fork.`,
				});
			}
			const none = forks.filter((fork) => fork.none).length;
			if (none / forks.length > MAX_UPSTREAM_NONE_SHARE) {
				violations.push({
					file: first,
					line: 1,
					message: `${root}: ${none} of ${forks.length} forks say \`@upstream none\` (more than ${MAX_UPSTREAM_NONE_SHARE * 100}%). \`none\` is for a visual that is only about your domain; a generic need (a list, a picker, a panel) gets the generic name it would have in dsl-ui.`,
				});
			}
		}
		return violations;
	},
};

// A fork may use what dsl-ui has no component for, nothing else: the native controls and the native tooltip are dsl-ui's job.
function forkMarkupRule(id: string, kinds: ForkMarkupKind[]): DslLibRule {
	return {
		id,
		tags: 'react',
		defaultScope: DEFAULT_SCOPE,
		defaultSeverity: SEVERITY,
		alwaysActive: true,
		async check(files) {
			const violations: Violation[] = [];
			for (const file of files) {
				if (!isForkFile(file) || !isComponentFile(file) || !isTsx(file)) {
					continue;
				}
				for (const finding of findForkMarkup(file, fs.readFileSync(file, 'utf8'))) {
					if (kinds.includes(finding.kind)) {
						violations.push({ file, line: finding.line, message: finding.message });
					}
				}
			}
			return violations;
		},
	};
}

export const forkNativeControls = forkMarkupRule('dsl-renderer/fork-native-controls', ['native-control', 'native-title']);
export const forkDrawsSomething = forkMarkupRule('dsl-renderer/fork-draws-something', ['layout-only']);

const STYLESHEET_SCOPE = ['**/dsl-lib-*/src/**/*.css', '**/app-module-*/src/dsl-components/**/*.css', '**/app-module-*/src/dsl-forks/**/*.css'];
const TEST_SCOPE = ['**/dsl-lib-*/src/**/*.test.ts', '**/dsl-lib-*/src/**/*.test.tsx', '**/app-module-*/src/dsl-components/**/*.test.ts', '**/app-module-*/src/dsl-components/**/*.test.tsx', '**/app-module-*/src/dsl-forks/**/*.test.ts', '**/app-module-*/src/dsl-forks/**/*.test.tsx'];
const isGeneratedPath = (file: string) => file.split(/[\\/]/).includes('generated');

// The hand-written sheets of a package are the Tailwind entry and a few tokens: a design system of its own belongs to dsl-ui or to a fork.
export const noHandwrittenCss: DslLibRule = {
	id: 'dsl-renderer/no-handwritten-css',
	tags: 'react',
	defaultScope: STYLESHEET_SCOPE,
	defaultSeverity: SEVERITY,
	alwaysActive: true,
	async check(files) {
		const violations: Violation[] = [];
		for (const file of files) {
			if (!file.endsWith('.css') || isForkFile(file) || isGeneratedPath(file)) {
				continue;
			}
			const source = fs.readFileSync(file, 'utf8');
			const lines = codeLines(source);
			if (!isCompiledStylesheet(source) && lines > MAX_HANDWRITTEN_CSS_LINES) {
				violations.push({
					file,
					line: 1,
					message: `${lines} lines of hand-written CSS (the limit is ${MAX_HANDWRITTEN_CSS_LINES}, outside src/dsl-forks/): densities, fonts, row tints and popup surfaces are the design system's. Ask the dsl-view owner for the token or the prop, or move the drawing to a documented fork in src/dsl-forks/.`,
				});
			}
		}
		return violations;
	},
};

// A test of a business component says what it does; a class it reads is how it looks, which dsl-ui decides and tests.
export const noLookPinningTests: DslLibRule = {
	id: 'dsl-renderer/no-look-pinning-tests',
	tags: 'react',
	defaultScope: TEST_SCOPE,
	defaultSeverity: SEVERITY,
	alwaysActive: true,
	async check(files) {
		const violations: Violation[] = [];
		for (const file of files) {
			if (!/\.test\.tsx?$/.test(file) || isForkFile(file) || isGeneratedPath(file)) {
				continue;
			}
			for (const line of findLookAssertions(fs.readFileSync(file, 'utf8'))) {
				violations.push({ file, line, message: 'this assertion pins a class or a style: a business component is tested by what it does (role, text, state, data-*). The look belongs to dsl-ui, which tests it.' });
			}
		}
		return violations;
	},
};

// A big component file mixes the model, the hooks and the views: split them, then the views usually turn into dsl-ui calls.
export const componentSize: DslLibRule = {
	id: 'dsl-renderer/component-size',
	tags: 'react',
	defaultScope: DEFAULT_SCOPE,
	defaultSeverity: SEVERITY,
	alwaysActive: true,
	async check(files) {
		const violations: Violation[] = [];
		for (const file of files) {
			if (!isComponentFile(file) || !isTsx(file)) {
				continue;
			}
			const lines = codeLines(fs.readFileSync(file, 'utf8'));
			const limit = isForkFile(file) ? MAX_FORK_FILE_LINES : MAX_BUSINESS_FILE_LINES;
			if (lines > limit) {
				violations.push({
					file,
					line: 1,
					message: `${lines} lines of code (the limit is ${limit}${isForkFile(file) ? ', a fork' : ', a business component'}): split the pure model, the hooks and the views into their own files; a view that only calls dsl-ui is short.`,
				});
			}
		}
		return violations;
	},
};

// Every FORK has at least one story next to it: a way to see it in each of its states without a live session (a count badge on a 22px and a 36px button is
// measured in a story, not by waiting for a session that has a blocked count). Business components are not asked for one: unit tests cover them (user decision
// 2026-12-19). A WARNING during a grace period (user decision 2026-12-19: 4 hours), then an ERROR like the other rules, with no one to remember to flip it.
// The app runs its own Storybook, which dsl-ui provides as a dependency.
const STORY_EXTENSIONS = ['.stories.tsx', '.stories.ts', '.stories.jsx', '.stories.mdx'];
// FIXME(2026-12-19): remove the grace period once the deadline has passed and the app-modules have their stories: drop STORY_GRACE_UNTIL, inStoryGrace,
// the `blocking` getter, the "warning until" suffix of the message and the grace tests of componentHasStory.test.ts, so the rule is a plain blocking rule.
/** The end of the grace period of component-has-story: from this instant the rule blocks (ISO 8601, UTC). */
export const STORY_GRACE_UNTIL = '2026-12-19T20:20:00Z';
const inStoryGrace = (): boolean => Date.now() < Date.parse(STORY_GRACE_UNTIL);
export const componentHasStory: DslLibRule = {
	id: 'dsl-renderer/component-has-story',
	tags: 'react',
	defaultScope: DEFAULT_SCOPE,
	get defaultSeverity() {
		return graceSeverity(inStoryGrace());
	},
	get blocking() {
		return inStoryGrace() ? false : undefined;
	},
	alwaysActive: true,
	async check(files) {
		// One finding per package, not one per file: an app that has no story yet would print hundreds of lines. The first file carries it, the message counts the rest.
		const missingByPackage = new Map<string, Array<{ file: string; line: number; name: string }>>();
		for (const file of files) {
			if (!isForkFile(file) || !isComponentFile(file) || !isTsx(file)) {
				continue;
			}
			const components = exportedComponents(fs.readFileSync(file, 'utf8'));
			if (components.length === 0) {
				continue;
			}
			const stem = file.slice(0, -'.tsx'.length);
			if (STORY_EXTENSIONS.some((extension) => fs.existsSync(stem + extension))) {
				continue;
			}
			const root = file.split(/[\\/]src[\\/]/)[0] ?? file;
			const missing = missingByPackage.get(root) ?? [];
			missing.push({ file, line: components[0]!.line, name: path.basename(stem) });
			missingByPackage.set(root, missing);
		}
		const violations: Violation[] = [];
		for (const [root, missing] of missingByPackage) {
			const first = missing[0]!;
			const shown = missing.slice(0, 3).map((entry) => `${entry.name}.stories.tsx`).join(', ');
			violations.push({
				file: first.file,
				line: first.line,
				message: `${root}: ${missing.length} fork${missing.length === 1 ? ' has' : 's have'} no story (first: ${shown}). Add \`<Fork>.stories.tsx\` next to each, with one story per state it can be in (empty, full, error, each size), so it is seen and measured without a live session.${inStoryGrace() ? ` This is a warning until ${STORY_GRACE_UNTIL}, then an error.` : ''}`,
			});
		}
		return violations;
	},
};

// A business component does not load data, poll or read the URL itself: a page declares that in its YAML view (`$sources`, `poll`, `$urlParam`) and passes the
// result as props, so every page says where its data comes from and a component only shows or computes with it. A WARNING during a grace period (a week:
// moving the loading into the views is a real change, not a mechanical one), then an ERROR with no one to remember to flip it.
// FIXME(2026-12-19): once the grace period has passed and the app-modules load their data from the YAML views, drop GLUE_GRACE_UNTIL, inGlueGrace, the `blocking`
// getter, the "warning until" suffix and the grace tests of noGlueInBusiness.test.ts, so the rule is a plain blocking rule.
/** The end of the grace period of no-glue-in-business: from this instant the rule blocks (ISO 8601, UTC). */
export const GLUE_GRACE_UNTIL = '2026-12-26T00:00:00Z';
const TEST_SETUP = /(?:^|[\\/])(?:test-setup|vitest\.setup|setupTests)\.tsx?$/;
const inGlueGrace = (): boolean => Date.now() < Date.parse(GLUE_GRACE_UNTIL);
export const noGlueInBusiness: DslLibRule = {
	id: 'dsl-renderer/no-glue-in-business',
	tags: 'react',
	defaultScope: STYLING_SCOPE,
	get defaultSeverity() {
		return graceSeverity(inGlueGrace());
	},
	get blocking() {
		return inGlueGrace() ? false : undefined;
	},
	alwaysActive: true,
	async check(files) {
		const violations: Violation[] = [];
		for (const file of files) {
			// The setup of the tests (a fake shell with a fetcher) is test code, whatever the name of the folder it sits in.
			if (isForkFile(file) || !isComponentFile(file) || TEST_SETUP.test(file)) {
				continue;
			}
			for (const finding of findGlueInComponent(file, fs.readFileSync(file, 'utf8'))) {
				violations.push({ file, line: finding.line, message: `${finding.message}${inGlueGrace() ? ` This is a warning until ${GLUE_GRACE_UNTIL}, then an error.` : ''}` });
			}
		}
		return violations;
	},
};

// no-glue-in-business only sees the primitives, so a component that calls a module helper wrapping `fetch` (an HTTP client imported by dozens of components, or through a
// barrel that re-exports it) went unreported: the loophole was the wrapper. This one follows the imports and reports, at the import line, a named import of a binding that
// reaches a primitive. Same scope and exclusions; the file that holds the primitive stays reported by no-glue-in-business only. Warning during a grace period, then an error.
// FIXME(2027-01-09): once the grace period has passed and the app-modules no longer import a helper that loads data, drop GLUE_VIA_HELPER_GRACE_UNTIL, inGlueViaHelperGrace,
// the `blocking` getter, the "warning until" suffix and the grace tests of noGlueViaHelper.test.ts, so the rule is a plain blocking rule.
/** The end of the grace period of no-glue-via-helper: from this instant the rule blocks (ISO 8601, UTC). */
export const GLUE_VIA_HELPER_GRACE_UNTIL = '2027-01-09T00:00:00Z';
const inGlueViaHelperGrace = (): boolean => Date.now() < Date.parse(GLUE_VIA_HELPER_GRACE_UNTIL);
const GLUE_KIND_TEXT: Record<GlueKind, string> = { network: 'the network (fetch, XMLHttpRequest, WebSocket...)', polling: 'polling (setInterval)', url: 'the URL (location, history, useSearchParams)' };
export const noGlueViaHelper: DslLibRule = {
	id: 'dsl-renderer/no-glue-via-helper',
	tags: 'react',
	defaultScope: STYLING_SCOPE,
	get defaultSeverity() {
		return graceSeverity(inGlueViaHelperGrace());
	},
	get blocking() {
		return inGlueViaHelperGrace() ? false : undefined;
	},
	alwaysActive: true,
	async check(files) {
		const sources = files
			.filter((file) => !isForkFile(file) && isComponentFile(file) && !TEST_SETUP.test(file))
			.map((file) => ({ file, source: fs.readFileSync(file, 'utf8') }));
		return findGlueViaHelper(sources).map((finding) => {
			const reached = `${path.relative(path.dirname(finding.file), finding.origin.file).split(path.sep).join('/')}:${finding.origin.line}`;
			return {
				file: finding.file,
				line: finding.line,
				message: `\`${finding.binding}\` reaches ${GLUE_KIND_TEXT[finding.origin.kind]} at ${reached}: importing it makes this business component load data, poll or read the URL itself. Declare the request as a \`$sources\` entry or an action of the YAML view and pass the result or the action runner as a prop; the module HTTP client must not be imported by a business component.${inGlueViaHelperGrace() ? ` This is a warning until ${GLUE_VIA_HELPER_GRACE_UNTIL}, then an error.` : ''}`,
			};
		});
	},
};

// An app-module does not scope its CSS: the app follows the dsl-ui theme and style. No `important: '.some-scope'` in its Tailwind/PostCSS build, no wrapper component whose
// purpose is a scope class. If two stylesheets collide, that is a platform issue to report to dsl-owner, not something a module fixes by scoping. A WARNING during a grace
// period (moving off a scope is a real change), then an ERROR with no one to remember to flip it.
// FIXME(2027-01-09): once the grace period has passed and the app-modules no longer scope their CSS, drop CSS_SCOPE_GRACE_UNTIL, inCssScopeGrace, the `blocking` getter,
// the "warning until" suffix and the grace tests of noCssScope.test.ts, so the rule is a plain blocking rule.
/** The end of the grace period of no-css-scope: from this instant the rule blocks (ISO 8601, UTC). */
export const CSS_SCOPE_GRACE_UNTIL = '2027-01-09T00:00:00Z';
const inCssScopeGrace = (): boolean => Date.now() < Date.parse(CSS_SCOPE_GRACE_UNTIL);
// The build files of a module: a root `tailwind.config.*`, a `build-css.*` or `postcss.config.*` anywhere (dsl-components/build/ included, which the component rules skip).
const CSS_BUILD_FILE = /(?:^|[\\/])(?:tailwind\.config|build-css|postcss\.config)\.(?:[cm]?[jt]s)$/;
const NOT_A_BUILD_FILE = /(?:\.test\.[cm]?[jt]s|\.d\.ts)$|[\\/](?:node_modules|dist|dist-module|generated|__tests__)[\\/]/;
const isCssBuildFile = (file: string) => CSS_BUILD_FILE.test(file) && !NOT_A_BUILD_FILE.test(file);
// The framework passes the files that match defaultScope: the root-level config files of a module are not under src/, so their globs are added here.
const CSS_SCOPE_DEFAULT_SCOPE = [...STYLING_SCOPE, '**/app-module-*/tailwind.config.*', '**/app-module-*/**/build-css.*', '**/app-module-*/postcss.config.*'];
const cssScopeGraceSuffix = (): string => (inCssScopeGrace() ? ` This is a warning until ${CSS_SCOPE_GRACE_UNTIL}, then an error.` : '');
export const noCssScope: DslLibRule = {
	id: 'dsl-renderer/no-css-scope',
	tags: 'react',
	defaultScope: CSS_SCOPE_DEFAULT_SCOPE,
	get defaultSeverity() {
		return graceSeverity(inCssScopeGrace());
	},
	get blocking() {
		return inCssScopeGrace() ? false : undefined;
	},
	alwaysActive: true,
	async check(files) {
		const violations: Violation[] = [];
		for (const file of files) {
			if (isCssBuildFile(file)) {
				for (const finding of findImportantInBuildConfig(file, fs.readFileSync(file, 'utf8'))) {
					violations.push({
						file,
						line: finding.line,
						message: `A module must not scope or force-important its CSS (\`important\` is set here): the app follows the dsl-ui theme and style. Remove it, or set it to \`false\`. If two stylesheets collide, report it to dsl-owner (a platform issue), do not scope.${cssScopeGraceSuffix()}`,
					});
				}
			} else if (isComponentFile(file) && !NOT_A_BUILD_FILE.test(file) && /\.tsx?$/.test(file)) {
				for (const finding of findScopeWrapper(file, fs.readFileSync(file, 'utf8'))) {
					violations.push({
						file,
						line: finding.line,
						message: `\`${finding.name}\` is a CSS scope declared by the module: no scope wrapper in a module, the page is already drawn by the shell and styled by dsl-ui. Remove it (and the \`important\` of the Tailwind build) and render the content directly; if a style collides, report it to dsl-owner.${cssScopeGraceSuffix()}`,
					});
				}
			}
		}
		return violations;
	},
};

// Throwaway code is allowed for a quick experiment only, and the exception is DATED (see experimentExpiry.ts). The runner gives a rule ONE severity (a finding has no
// severity of its own), so the three outcomes are three rules: `experiment-expiry` (expired or malformed marker: an error, no grace), `experiment-active` (a marker not
// yet expired: always a non blocking info) and `experiment-undeclared` (a workaround comment with no marker: a warning during a grace period, then an error).
// FIXME(2027-01-09): once the grace period has passed and the app-modules declare or fix their workarounds, drop EXPERIMENT_UNDECLARED_GRACE_UNTIL, inExperimentUndeclaredGrace,
// the `blocking` getter, the "warning until" suffix and the grace tests of experimentExpiry.test.ts, so experiment-undeclared is a plain blocking rule.
/** The end of the grace period of experiment-undeclared: from this instant the rule blocks (ISO 8601, UTC). */
export const EXPERIMENT_UNDECLARED_GRACE_UNTIL = '2027-01-09T00:00:00Z';
const inExperimentUndeclaredGrace = (): boolean => Date.now() < Date.parse(EXPERIMENT_UNDECLARED_GRACE_UNTIL);
const NOT_A_SOURCE = /(?:\.test\.[cm]?[jt]sx?|\.generated\.[^\\/]+|\.d\.ts)$|[\\/](?:node_modules|dist|dist-module|generated|__tests__)[\\/]/;
const EXPERIMENT_KIND_LIST = Object.entries(EXPERIMENT_KINDS).map(([kind, { days }]) => `${kind} ${days}d`).join(', ');
const EXPERIMENT_SYNTAX = '// @experiment <kind> <YYYY-MM-DD start, UTC> <reason of 20 characters or more>';
const experimentFindings = (files: string[], kinds: ExperimentFinding['kind'][], message: (finding: ExperimentFinding, file: string) => string): Violation[] => {
	const now = Date.now();
	const violations: Violation[] = [];
	for (const file of files) {
		if (NOT_A_SOURCE.test(file) || !/\.[cm]?[jt]sx?$/.test(file)) {
			continue;
		}
		for (const finding of findExperimentFindings(file, fs.readFileSync(file, 'utf8'), now)) {
			if (kinds.includes(finding.kind)) {
				violations.push({ file, line: finding.line, message: message(finding, file) });
			}
		}
	}
	return violations;
};
export const experimentExpiry: DslLibRule = {
	id: 'dsl-renderer/experiment-expiry',
	tags: 'react',
	defaultScope: STYLING_SCOPE,
	defaultSeverity: SEVERITY,
	alwaysActive: true,
	async check(files) {
		return experimentFindings(files, ['malformed', 'expired'], (finding, file) =>
			finding.kind === 'malformed'
				? `Malformed experiment marker at ${file}:${finding.line}: ${finding.problem}. Write \`${EXPERIMENT_SYNTAX}\` (kinds: ${EXPERIMENT_KIND_LIST}), or delete the throwaway code.`
				: `The ${finding.experiment} experiment at ${file}:${finding.line} expired at ${finding.expiresAt} (${finding.reason}). Delete the experiment, or implement the fix at the source (a dsl-view feature or an app-core capability, reported to dsl-owner); a marker is not renewed.`,
		);
	},
};
export const experimentActive: DslLibRule = {
	id: 'dsl-renderer/experiment-active',
	tags: 'react',
	defaultScope: STYLING_SCOPE,
	defaultSeverity: 'info',
	blocking: false,
	alwaysActive: true,
	async check(files) {
		return experimentFindings(files, ['active'], (finding, file) => `Active ${finding.experiment} experiment at ${file}:${finding.line} (${finding.reason}), an error from ${finding.expiresAt}. Before then remove the code, or fix it for real at the source.`);
	},
};
export const experimentUndeclared: DslLibRule = {
	id: 'dsl-renderer/experiment-undeclared',
	tags: 'react',
	defaultScope: STYLING_SCOPE,
	get defaultSeverity() {
		return graceSeverity(inExperimentUndeclaredGrace());
	},
	get blocking() {
		return inExperimentUndeclaredGrace() ? false : undefined;
	},
	alwaysActive: true,
	async check(files) {
		return experimentFindings(files, ['undeclared'], () => `This comment describes a workaround without declaring it: declare it with \`${EXPERIMENT_SYNTAX}\` (a quick experiment only, kinds: ${EXPERIMENT_KIND_LIST}), or fix it at the source (a dsl-view feature or an app-core capability).${inExperimentUndeclaredGrace() ? ` This is a warning until ${EXPERIMENT_UNDECLARED_GRACE_UNTIL}, then an error.` : ''}`);
	},
};

export const dslLibRules = [noStylingInBusiness, forkContract, noDuplicateOfDslUi, forkBudget, forkNativeControls, forkDrawsSomething, noHandwrittenCss, noLookPinningTests, componentSize, componentHasStory, noGlueInBusiness, noGlueViaHelper, noCssScope, experimentExpiry, experimentActive, experimentUndeclared];
