import type { Rule, Violation } from '@wadeck-app/violations-rules'
import fs from 'node:fs'
import path from 'node:path'

/**
 * A component annotated for the registry must be re-exported by its folder barrel.
 *
 * Checkbox and Radio both carried the annotation, so both were meant to be public, but the
 * controls barrel listed only CheckboxGroup and RadioGroup. A consumer needing a plain
 * checkbox could not import one and put a raw input in its place instead - and that is the
 * shape of most "the app hand-rolled it" findings: not a preference, a component that could
 * not be reached.
 *
 * A test in the package asserts the same thing at the package entry. This rule catches it at
 * the file that introduced it, and reports the exact barrel line to add.
 *
 * The barrel is the nearest index.ts at or above the component's folder, so a category folder may group its
 * components in subfolders (controls/buttons/ActionButton.tsx is listed as './buttons/ActionButton.js' in controls/index.ts).
 *
 * Files prefixed with _ are internal building blocks by convention and are skipped.
 */

// The tag at the start of a doc line, followed by a category. Prose that merely mentions it (as
// PageHeader.tsx does, to say it carries none) is not an annotation.
const TAG_LINE = new RegExp(String.raw`^[ \t]*\*[ \t]*${['@registry', 'Category'].join('')}[ \t]+\w`, 'm')

/** Names a component file exports, covering both declaration forms. */
function exportedComponents(src: string): string[] {
  return [
    ...[...src.matchAll(/^export function (\w+)/gm)].map(m => m[1]!),
    ...[...src.matchAll(/^export const (\w+)\s*[:=]/gm)].map(m => m[1]!),
  ]
}

/** The index.ts next to the file, else the nearest one above it; the file's own folder when there is none. */
function nearestBarrel(file: string): string {
  const own = path.join(path.dirname(file), 'index.ts')
  let dir = path.dirname(file)
  while (path.basename(path.dirname(dir)) !== 'components' && path.dirname(dir) !== dir) {
    if (fs.existsSync(path.join(dir, 'index.ts'))) {
      return path.join(dir, 'index.ts')
    }
    dir = path.dirname(dir)
  }
  return fs.existsSync(path.join(dir, 'index.ts')) ? path.join(dir, 'index.ts') : own
}

export const rule: Rule = {
  id: 'dsl-ui/no-unexported-component',
  tags: 'ts',
  defaultScope: ['packages/dsl-ui/src/components/**/*.tsx'],
  defaultSeverity: 'error',

  async check(files: string[]): Promise<Violation[]> {
    const violations: Violation[] = []

    for (const file of files) {
      const base = path.basename(file)
      if (base.includes('.test.') || base.includes('.stories.') || base.startsWith('_')) {
        continue
      }

      let src: string
      try {
        src = fs.readFileSync(file, 'utf8')
      } catch {
        continue
      }
      if (!TAG_LINE.test(src)) {
        continue
      }

      const barrel = nearestBarrel(file)
      let barrelSrc: string
      try {
        barrelSrc = fs.readFileSync(barrel, 'utf8')
      } catch {
        // A folder holding an annotated component with no barrel cannot be re-exported at all.
        violations.push({
          file,
          line: 1,
          message: `${base} is annotated for the registry but ${path.relative(process.cwd(), barrel)} does not exist, so nothing can import it.`,
        })
        continue
      }

      const stem = path.relative(path.dirname(barrel), file).split(path.sep).join('/').replace(/\.tsx$/, '')
      // Built by concatenation: `violations test` rewrites a quoted './<x>.js' literal as an import
      // specifier even inside a template string, which turned this into a file:// URL.
      const specifier = '.' + '/' + stem + '.js'
      // The barrel convention is `export * from './Name.js'`.
      const reExported = barrelSrc.includes(`'${specifier}'`)
      if (!reExported) {
        const names = exportedComponents(src)
        const named = names.length > 0 ? names.join(', ') : stem
        violations.push({
          file,
          line: 1,
          message: `${named} is annotated for the registry but not re-exported: add "export * from '${specifier}';" to ${path.basename(path.dirname(barrel))}/index.ts, or consumers cannot import it.`,
        })
      }
    }

    return violations
  },
}
