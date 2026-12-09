import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { rule } from './no-native-title.js'

let dir: string

function write(name: string, content: string): string {
  const full = path.join(dir, name)
  fs.writeFileSync(full, content)
  return full
}

before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'violations-title-'))
})

after(() => {
  fs.rmSync(dir, { recursive: true, force: true })
})

describe('dsl-ui/no-native-title', () => {
  it('has the expected id', () => {
    assert.equal(rule.id, 'dsl-ui/no-native-title')
  })

  it('reports a title attribute on a lowercase element, with its line', async () => {
    const file = write('A.tsx', `export const A = () => (\n  <span title="More">x</span>\n)\n`)
    const violations = await rule.check([file], {})
    assert.equal(violations.length, 1)
    assert.equal(violations[0]!.line, 2)
    assert.match(violations[0]!.message, /<span>/)
  })

  it('reports a title attribute on the link components that forward it', async () => {
    const file = write('B.tsx', `export const B = () => <AppLink href="/x" title="Open">x</AppLink>\n`)
    assert.equal((await rule.check([file], {})).length, 1)
  })

  it('accepts the title prop of a dsl-ui component', async () => {
    const file = write('C.tsx', `export const C = () => <><Dialog title="T" /><Badge label="x" title="More" /><Button title="Go" /></>\n`)
    assert.deepEqual(await rule.check([file], {}), [])
  })

  it('accepts the title element of an svg', async () => {
    const file = write('D.tsx', `export const D = () => <svg><title>Name</title></svg>\n`)
    assert.deepEqual(await rule.check([file], {}), [])
  })

  it('skips tests and stories', async () => {
    const test = write('E.test.tsx', `export const E = () => <span title="x" />\n`)
    const story = write('E.stories.tsx', `export const E = () => <span title="x" />\n`)
    assert.deepEqual(await rule.check([test, story], {}), [])
  })
})
