import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { componentHasStory, dslLibRules } from './rules.js';

let dir: string;

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsl-lib-story-'));
});
afterEach(() => {
	fs.rmSync(dir, { recursive: true, force: true });
});

function write(rel: string, content = 'export function Thing() { return null; }\n', app = 'app-module-x'): string {
	const file = path.join(dir, app, 'src', rel);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, content);
	return file;
}

describe('dsl-renderer/component-has-story: registration', () => {
	it('is one of the rules app-core-cli runs', () => {
		expect(dslLibRules).toContain(componentHasStory);
		expect(componentHasStory.id).toBe('dsl-renderer/component-has-story');
	});
});

describe('dsl-renderer/component-has-story: what it flags', () => {
	it('reports ONE finding per package with the count and the first names, not one line per fork', async () => {
		const first = write('dsl-forks/CountBadgeFork.tsx');
		const second = write('dsl-forks/detail/RowFork.tsx');
		const third = write('dsl-forks/ThirdFork.tsx');
		const other = write('dsl-forks/OtherFork.tsx', undefined, 'app-module-y');
		const violations = await componentHasStory.check([first, second, third, other]);
		expect(violations).toHaveLength(2);
		const x = violations.find((v) => v.message.includes('app-module-x'))!;
		expect(x.message).toContain('3 forks have no story');
		expect(x.message).toContain('CountBadgeFork.stories.tsx');
		const y = violations.find((v) => v.message.includes('app-module-y'))!;
		expect(y.message).toContain('1 fork has no story');
	});

	it('does not ask a story of a business component: those are covered by unit tests only', async () => {
		const business = write('dsl-components/lists/RowList.tsx');
		expect(await componentHasStory.check([business])).toEqual([]);
	});

	it('accepts a fork that has a story file next to it (tsx, ts or mdx)', async () => {
		const withTsx = write('dsl-forks/A.tsx');
		write('dsl-forks/A.stories.tsx', 'export default {};\n');
		const withMdx = write('dsl-forks/B.tsx');
		write('dsl-forks/B.stories.mdx', '# B\n');
		expect(await componentHasStory.check([withTsx, withMdx])).toEqual([]);
	});

	it('a story in another folder does not count: the story sits next to its fork', async () => {
		const fork = write('dsl-forks/lists/C.tsx');
		write('dsl-forks/other/C.stories.tsx', 'export default {};\n');
		expect(await componentHasStory.check([fork])).toHaveLength(1);
	});

	it('skips what is not a component: tests, stories, generated files, build scripts, hooks and files that export no component', async () => {
		const test = write('dsl-forks/D.test.tsx');
		const story = write('dsl-forks/D.stories.tsx');
		const generated = write('dsl-forks/generated/entries.tsx');
		const build = write('dsl-forks/build/page.tsx');
		const hook = write('dsl-forks/logic/useThing.tsx', 'export function useThing() { return 1; }\n');
		const types = write('dsl-forks/logic/types.tsx', 'export interface Props { a: string }\n');
		expect(await componentHasStory.check([test, story, generated, build, hook, types])).toEqual([]);
	});
});
