// Discovery reads syntax only. A type-checker query there (ts-morph's `isExported()` on a declaration without the `export` keyword)
// rebuilds the whole TypeScript program after each added file, which made generation take minutes and more than 1 GB.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Node } from 'ts-morph';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { generateKnownKeysManifest } from './entriesGenerator.js';

let dir: string;
afterEach(() => {
	vi.restoreAllMocks();
	fs.rmSync(dir, { recursive: true, force: true });
});

describe('discovery', () => {
	it('finds separately exported components without asking the type checker for a symbol', () => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'registry-syntax-only-'));
		fs.writeFileSync(
			path.join(dir, 'Listed.tsx'),
			`function helper() { return null }
const internal = 1;
/**
 * @registryCategory atomic
 */
function Listed() { return helper() }
export { Listed };
`
		);
		fs.writeFileSync(
			path.join(dir, 'Assigned.tsx'),
			`/**
 * @registryCategory atomic
 */
function Assigned() { return null }
export default Assigned;
`
		);
		const getSymbol = vi.spyOn(Node.prototype, 'getSymbol');

		const manifest = generateKnownKeysManifest([dir]);

		expect(Object.keys(manifest).sort()).toEqual(['Assigned', 'Listed']);
		expect(getSymbol).not.toHaveBeenCalled();
	});
});
