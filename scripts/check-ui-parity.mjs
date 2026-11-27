#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FILES, expected, OUT } from './migrate-public.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const BYTE_COPY = ['style.css', 'demo-data.js', 'primer-data.js', 'primer.js', 'primer.css', 'page-view.js', 'page-view.css', 'trial-match.js']
const problems = []

for (const f of BYTE_COPY) {
  const proto = readFileSync(join(ROOT, 'prototypes/v0.1', f))
  let pub = null
  try { pub = readFileSync(join(OUT, f)) } catch { problems.push(`public/${f} 缺失`); continue }
  if (!proto.equals(pub)) problems.push(`public/${f} 与原型逐字节不一致`)
}
for (const f of FILES) {
  let pub = ''
  try { pub = readFileSync(join(OUT, f), 'utf8') } catch { problems.push(`public/${f} 缺失`); continue }
  if (pub !== expected(f)) problems.push(`public/${f} 与定点移植产物不一致`)
}
if (problems.length) {
  console.error('✗ ui-parity 不一致：\n  ' + problems.join('\n  '))
  process.exit(1)
}
console.log(`✓ ui-parity：public/ ${FILES.length} 件与 prototypes/v0.1 定点移植一致（${BYTE_COPY.length} 件逐字节、2 件仅白名单替换点）`)
