import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { parseForkBlock } from './forkBlock.js';
import { forkContract, noDuplicateOfDslUi, noStylingInBusiness } from './rules.js';

let dir: string;
let config: { dslUiKeysFile: string };

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsl-lib-rules-'));
	const keys = path.join(dir, 'known-keys.json');
	fs.writeFileSync(keys, JSON.stringify({ Badge: {}, Card: {}, Table: {}, Text: {}, SegmentedControl: {} }));
	config = { dslUiKeysFile: keys };
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

function write(rel: string, content: string): string {
	const file = path.join(dir, 'dsl-lib-x', 'src', rel);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, content);
	return file;
}

const VALID_FORK = `/**
 * @fork
 * @upstream KeyValueList
 * @lacks a two-column list of label and value with a mono option, which Table does not do
 * @considered Table, Text
 */
export function KeyValueList() { return <dl />; }
`;

describe('parseForkBlock', () => {
	it('reads the tags, a tag may continue on the next line', () => {
		const block = parseForkBlock(`/**\n * @fork\n * @upstream Foo\n * @lacks first part\n *   second part\n * @considered Table,  Text\n */\nexport const A = 1;`);
		expect(block).toEqual({ line: 1, upstream: 'Foo', lacks: 'first part second part', considered: ['Table', 'Text'] });
	});

	it('is undefined without a @fork tag, and ignores prose that merely mentions it', () => {
		expect(parseForkBlock(`/** a plain block */\nexport const A = 1;`)).toBeUndefined();
		expect(parseForkBlock(`/** this is not a @fork block */\nexport const A = 1;`)).toBeUndefined();
	});
});

describe('no-styling-in-business', () => {
	it('is an error: it blocks (severities of every rule: rules.severity.test.ts)', () => {
		expect(noStylingInBusiness.defaultSeverity).toBe('error');
	});

	it('reports styling in a business file and ignores forks, tests, stories and generated files', async () => {
		const business = write('components/Panel.tsx', `export const Panel = () => <div className="x" />;`);
		const fork = write('forks/Raw.tsx', `export const Raw = () => <div className="x" />;`);
		const test = write('components/Panel.test.tsx', `export const T = () => <div />;`);
		const story = write('components/Panel.stories.tsx', `export const S = () => <div />;`);
		const generated = write('generated/entries.tsx', `export const G = () => <div />;`);
		const violations = await noStylingInBusiness.check([business, fork, test, story, generated]);
		expect(violations.every((v) => v.file === business)).toBe(true);
		expect(violations.map((v) => v.line)).toEqual([1, 1]);
	});
});

describe('fork-contract', () => {
	it('accepts a complete fork', async () => {
		expect(await forkContract.check([write('forks/KeyValueList.tsx', VALID_FORK)], config)).toEqual([]);
	});

	it('asks for the block when a file under forks/ has none', async () => {
		const violations = await forkContract.check([write('forks/Bare.tsx', `export const A = () => <div />;`)], config);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('@fork');
	});

	it('asks for the three tags', async () => {
		const violations = await forkContract.check([write('forks/Thin.tsx', `/**\n * @fork\n */\nexport const A = 1;`)], config);
		expect(violations.map((v) => v.message.split(' ')[1])).toEqual(['needs', 'needs', 'needs']);
		expect(violations.map((v) => v.message).join('\n')).toContain('@upstream');
		expect(violations.map((v) => v.message).join('\n')).toContain('@lacks');
		expect(violations.map((v) => v.message).join('\n')).toContain('@considered');
	});

	it('refuses a short @lacks', async () => {
		const file = write('forks/Short.tsx', `/**\n * @fork\n * @upstream Foo\n * @lacks nothing\n * @considered Table\n */\nexport const A = 1;`);
		const violations = await forkContract.check([file], config);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('@lacks');
	});

	it('refuses an @upstream that already exists in dsl-ui', async () => {
		const file = write('forks/Dup.tsx', VALID_FORK.replace('KeyValueList\n', 'Table\n'));
		const violations = await forkContract.check([file], config);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('already exists in dsl-ui');
	});

	it('accepts `none` for a domain-specific visual', async () => {
		const file = write('forks/Glyph.tsx', VALID_FORK.replace('@upstream KeyValueList', '@upstream none'));
		expect(await forkContract.check([file], config)).toEqual([]);
	});

	it('refuses an @upstream that is not a component name', async () => {
		const file = write('forks/Bad.tsx', VALID_FORK.replace('@upstream KeyValueList', '@upstream key-value-list'));
		expect((await forkContract.check([file], config))[0]!.message).toContain('PascalCase');
	});

	it('refuses a @considered that dsl-ui does not have', async () => {
		const file = write('forks/Made.tsx', VALID_FORK.replace('Table, Text', 'Table, Invented'));
		const violations = await forkContract.check([file], config);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('Invented');
	});

	it('refuses a @fork block outside forks/', async () => {
		const violations = await forkContract.check([write('components/Loose.tsx', VALID_FORK)], config);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('Move the file');
	});

	it('names the way out when dsl-ui cannot be found', async () => {
		const file = write('forks/KeyValueList.tsx', VALID_FORK);
		await expect(forkContract.check([file], {} as never)).rejects.toThrow('known-keys.json cannot be resolved');
	});
});

describe('no-duplicate-of-dsl-ui', () => {
	it('flags an exported component named like a dsl-ui one, in business and in forks', async () => {
		const business = write('components/SegmentedControl.tsx', `export function SegmentedControl() { return null; }`);
		const fork = write('forks/Badge.tsx', `export const Badge = () => null;`);
		const violations = await noDuplicateOfDslUi.check([business, fork], config);
		expect(violations.map((v) => path.basename(v.file))).toEqual(['SegmentedControl.tsx', 'Badge.tsx']);
	});

	it('flags a dsl-ui component renamed with a copy ending, naming the original and the ending', async () => {
		const view = write('components/BadgeView.tsx', `export function BadgeView() { return null; }`);
		const v2 = write('forks/SegmentedControlV2.tsx', `export const SegmentedControlV2 = () => null;`);
		const violations = await noDuplicateOfDslUi.check([view, v2], config);
		expect(violations).toHaveLength(2);
		expect(violations[0]!.message).toContain('BadgeView is dsl-ui\'s Badge with "View" added: use Badge.');
		expect(violations[1]!.message).toContain('SegmentedControlV2 is dsl-ui\'s SegmentedControl with "V2" added: use SegmentedControl.');
	});

	it('does not flag a real name that merely ends like a copy, or a name that is only the ending', async () => {
		const file = write('components/Own.tsx', `export function OwnView() { return null; }\nexport function View() { return null; }\nexport function Page2() { return null; }`);
		expect(await noDuplicateOfDslUi.check([file], config)).toEqual([]);
	});

	it('an exact dsl-ui name is reported once, with the exact-name message', async () => {
		const file = write('components/Badge.tsx', `export function Badge() { return null; }`);
		const violations = await noDuplicateOfDslUi.check([file], config);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('Badge exists in dsl-ui');
	});

	it('ignores hooks, helpers and components that dsl-ui does not have', async () => {
		const file = write('components/Own.tsx', `export function useThing() {}\nexport const helper = 1;\nexport function OwnThing() { return null; }`);
		expect(await noDuplicateOfDslUi.check([file], config)).toEqual([]);
	});
});
