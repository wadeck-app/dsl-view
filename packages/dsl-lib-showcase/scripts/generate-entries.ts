/**
 * Generates src/generated/entries.tsx and src/generated/known-keys.json: one registry entry per dsl-ui component
 * and per component of this package (src/components).
 *
 *   npm run entries --workspace=packages/dsl-lib-showcase
 *
 * Same generator as dsl-lib-machine (dsl-renderer's buildEntriesFile), with the readdir order pinned to byte order
 * so the file is the same on every OS. Both files are committed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildEntriesFile, generateKnownKeysManifest } from '@wadeck-app/dsl-renderer/build/entriesGenerator';
import { COMPONENTS_DIR, LIB_ENTRIES, LIB_KNOWN_KEYS, PACKAGE_DIR } from '../src/paths.ts';

interface WatchDir {
  pkg: string;
  absDir: string;
}

function componentsDir(pkg: string, dir: string): WatchDir {
  if (!fs.existsSync(dir)) {
    throw new Error(`generate-entries: ${pkg} has no components directory at ${dir}. Run "npm install" at the repository root so dsl-ui is linked, and check src/components exists in this package.`);
  }
  return { pkg, absDir: dir };
}

/**
 * The components folder of dsl-ui as seen from node_modules, found by walking up from this package and NOT resolved to its real path:
 * in this monorepo node_modules/@wadeck-app/dsl-ui is a symlink, and its real path (packages/dsl-ui/src) would make the generator write
 * relative imports into dsl-ui's source (which only builds with dsl-ui's own @dsl-ui alias) instead of '@wadeck-app/dsl-ui/dist/...'.
 */
function findDslUiComponents(): string {
  for (let dir = PACKAGE_DIR; ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, 'node_modules', '@wadeck-app', 'dsl-ui', 'src', 'components');
    if (fs.existsSync(candidate)) return candidate;
    if (path.dirname(dir) === dir) {
      throw new Error(`generate-entries: @wadeck-app/dsl-ui not found in any node_modules above ${PACKAGE_DIR}. Run "npm install" at the repository root.`);
    }
  }
}

/** dsl-ui first, then this package: the order dsl-renderer's own vite plugin uses. */
function resolveWatchDirs(): WatchDir[] {
  const dslUi = findDslUiComponents();
  return [componentsDir('dsl-ui', dslUi), componentsDir('dsl-lib-showcase', COMPONENTS_DIR)];
}

/** Runs the generator with fs.readdirSync answering in byte order (the generator never sorts; Windows lists case-insensitively). */
function withByteOrderListing<T>(run: () => T): T {
  const real = fs.readdirSync;
  fs.readdirSync = ((...args: Parameters<typeof fs.readdirSync>) => {
    const result = (real as (...a: unknown[]) => unknown).apply(fs, args);
    return Array.isArray(result) && result.every((entry) => typeof entry === 'string')
      ? [...result].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
      : result;
  }) as typeof fs.readdirSync;
  try {
    return run();
  } finally {
    fs.readdirSync = real;
  }
}

/** The content of src/generated/entries.tsx, nothing written. */
export function generateEntries(): string {
  return withByteOrderListing(() => buildEntriesFile(PACKAGE_DIR, resolveWatchDirs(), undefined, { usePackageImports: true }));
}

/** The content of src/generated/known-keys.json, nothing written: only this package's own components (dsl-ui has its own file). */
export function generateKnownKeys(): string {
  return `${JSON.stringify(withByteOrderListing(() => generateKnownKeysManifest([COMPONENTS_DIR])), null, 2)}\n`;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  fs.mkdirSync(path.dirname(LIB_ENTRIES), { recursive: true });
  fs.writeFileSync(LIB_ENTRIES, generateEntries(), 'utf8');
  process.stdout.write(`generated ${path.relative(process.cwd(), LIB_ENTRIES)}\n`);
  fs.writeFileSync(LIB_KNOWN_KEYS, generateKnownKeys(), 'utf8');
  process.stdout.write(`generated ${path.relative(process.cwd(), LIB_KNOWN_KEYS)}\n`);
}
