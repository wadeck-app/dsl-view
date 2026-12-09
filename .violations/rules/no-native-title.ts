import type { Rule, Violation } from '@wadeck-app/violations-rules'
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

/**
 * A component of dsl-ui must not use the native `title` attribute as a tooltip. Every tooltip is the dsl-ui Tooltip.
 *
 * The native one is unstyled, appears after a fixed browser delay, ignores the theme, is not reachable by keyboard and
 * is read inconsistently by screen readers: two hints in one row (a Badge and a button) looked and behaved differently.
 * A component that explains itself wraps the element in `Tooltip`; a button takes `title` (Button renders the Tooltip for it).
 *
 * Reported: a `title` attribute on a lowercase element (`<span title>`, `<a title>`, `<td title>`), and on the link
 * components that forward it to the element (`AppLink`, `Link`). A `title` prop of a dsl-ui component (Dialog, Card, Badge,
 * Button...) is a prop of that component, not an attribute, and is fine. The `<title>` element of an SVG is not an attribute.
 *
 * Tests and stories are skipped: they pin or demonstrate what a component renders.
 */

// Components that hand their props to a native element: their `title` IS the native attribute.
const FORWARDING_LINKS = new Set(['AppLink', 'Link', 'RouterLink'])

export const rule: Rule = {
  id: 'dsl-ui/no-native-title',
  tags: 'react',
  defaultScope: ['packages/dsl-ui/src/components/**/*.tsx'],
  // Error: every site is converted, a new native title is a regression.
  defaultSeverity: 'error',

  async check(files: string[]): Promise<Violation[]> {
    const violations: Violation[] = []

    for (const file of files) {
      const base = path.basename(file)
      if (base.includes('.stories.') || base.includes('.test.')) {
        continue
      }
      const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)

      const visit = (node: ts.Node): void => {
        if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && node.name.text === 'title') {
          const element = node.parent.parent
          const tag = ts.isJsxOpeningElement(element) || ts.isJsxSelfClosingElement(element) ? element.tagName : undefined
          if (tag !== undefined && ts.isIdentifier(tag)) {
            const isIntrinsic = tag.text.charAt(0) === tag.text.charAt(0).toLowerCase()
            if (isIntrinsic || FORWARDING_LINKS.has(tag.text)) {
              const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
              violations.push({
                file,
                line,
                message: `native title on <${tag.text}>: wrap the element in Tooltip (components/overlay/Tooltip), or give a button its tooltip through \`title\` (Button draws it). Every tooltip is the dsl-ui one.`,
              })
            }
          }
        }
        ts.forEachChild(node, visit)
      }
      visit(source)
    }

    return violations
  },
}
