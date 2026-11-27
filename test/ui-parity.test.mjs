import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FILES, expected, OUT } from '../scripts/migrate-public.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))

test('ui-parity：public/ 10 件与 prototypes/v0.1 定点移植产物完全一致', () => {
  for (const f of FILES) {
    const pub = readFileSync(join(OUT, f), 'utf8')
    assert.equal(pub, expected(f), `public/${f} 与 prototypes/v0.1 定点移植产物不一致`)
  }
  const protoCss = readFileSync(join(ROOT, 'prototypes/v0.1/style.css'))
  const pubCss = readFileSync(join(OUT, 'style.css'))
  assert.ok(protoCss.equals(pubCss))
})
