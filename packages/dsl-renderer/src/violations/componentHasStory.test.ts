import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { componentHasStory, dslLibRules } from './rules.js';

let dir: string;

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsl-lib-story-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

function write(rel: string, content = 'export function Thing() { return null; }\n'): string {
	const file = path.join(dir, 'app-module-x', 'src', rel);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, content);
	return file;
}

describe('dsl-renderer/component-has-story', () => {
	it('is one of the rules app-core-cli runs, as a warning until the app-modules have their stories (then it blocks: todo #260)', () => {
		expect(dslLibRules).toContain(componentHasStory);
		expect(componentHasStory.id).toBe('dsl-renderer/component-has-story');
		expect(componentHasStory.blocking).toBe(false);
	});

	it('flags a component, business or fork, that has no story next to it', async () => {
		const business = write('dsl-components/lists/RowList.tsx');
		const fork = write('dsl-forks/CountBadgeFork.tsx');
		const violations = await componentHasStory.check([business, fork]);
		expect(violations.map((v) => v.file).sort()).toEqual([business, fork].sort());
		expect(violations[0]!.message).toContain('RowList.stories.tsx');
	});

	it('accepts a component that has a story file next to it (tsx, ts or mdx)', async () => {
		const withTsx = write('dsl-components/lists/A.tsx');
		write('dsl-components/lists/A.stories.tsx', 'export default {};\n');
		const withMdx = write('dsl-forks/B.tsx');
		write('dsl-forks/B.stories.mdx', '# B\n');
		expect(await componentHasStory.check([withTsx, withMdx])).toEqual([]);
	});

	it('a story in another folder does not count: the story sits next to its component', async () => {
		const component = write('dsl-components/lists/C.tsx');
		write('dsl-components/other/C.stories.tsx', 'export default {};\n');
		expect(await componentHasStory.check([component])).toHaveLength(1);
	});

	it('skips what is not a component: tests, stories, generated files, build scripts, hooks and files that export no component', async () => {
		const test = write('dsl-components/lists/D.test.tsx');
		const story = write('dsl-components/lists/D.stories.tsx');
		const generated = write('dsl-components/generated/entries.tsx');
		const build = write('dsl-components/build/page.tsx');
		const hook = write('dsl-components/logic/useThing.tsx', 'export function useThing() { return 1; }\n');
		const types = write('dsl-components/logic/types.tsx', 'export interface Props { a: string }\n');
		expect(await componentHasStory.check([test, story, generated, build, hook, types])).toEqual([]);
	});
});
