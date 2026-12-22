import fs from 'node:fs';

/**
 * Writes `content` to `file` only when the file does not already hold exactly it. A generated file rewritten with identical content still changes its
 * mtime: Vite then invalidates the module and a page open in the browser reloads for nothing (app-core-owner, entries.tsx on every build and dev start).
 * @returns `true` when the file was written.
 */
export function writeIfChanged(file: string, content: string): boolean {
	if (fs.existsSync(file) && fs.readFileSync(file, 'utf-8') === content) {
		return false;
	}
	fs.writeFileSync(file, content, 'utf-8');
	return true;
}
