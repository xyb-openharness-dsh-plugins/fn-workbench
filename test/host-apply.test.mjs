import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Workbench } from '../dsh/workbench.js'
import { createHandler } from '../dsh/server.js'
import { PLUGIN_ID, API_PREFIX, UI_ENTRY } from '../lib/identity.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))

test('dsh/index.js 静态契约：导出 name/inject/apply/Config 且含 UI 前缀挂载', () => {
  const src = readFileSync(join(ROOT, 'dsh/index.js'), 'utf8')
  assert.match(src, /export const name = PLUGIN_ID/)
  assert.match(src, /export const inject = \['webServer', 'connection'\]/)
  assert.match(src, /export function apply\(ctx/)
  assert.match(src, /export const Config = Schema\.object/)
  assert.match(src, /config\?\.root/)
  assert.match(src, /path:\s*'\/'\s*\+\s*API_PREFIX/)
})

test('identity 常量与 cordis.patch.yml 保持一致（fn-main / fn）', () => {
  assert.equal(PLUGIN_ID, 'fn-main')
  assert.equal(API_PREFIX, 'fn')
  assert.equal(UI_ENTRY, 'index.html')
  const patch = readFileSync(join(ROOT, 'cordis.patch.yml'), 'utf8')
  assert.match(patch, /id:\s*fn-main/)
  assert.match(patch, /dshHomePath\('fn'\)/)
})

test('托管前缀 /api/fn 下 API 与 UI 路由正常响应', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fn-host-'))
  const wb = new Workbench({ root: dir })
  wb.open()
  const handler = createHandler({
    apiBase: `/api/${API_PREFIX}`,
    publicDir: join(ROOT, 'public'),
    services: {
      version: '0.1.0',
      displayVersion: 'v0.1.0',
      buildDate: '2026-11-27',
      capabilities: ['health', 'bootstrap'],
      bootstrap: () => wb.bootstrap(),
    },
  })

  const invoke = (url) => new Promise((resolve) => {
    let status = 0
    let body = ''
    const req = { url, method: 'GET', on() {} }
    const res = {
      writeHead(code) { status = code },
      end(chunk) { body += chunk || ''; resolve({ status, body }) },
    }
    handler(req, res)
  })

  try {
    const h = await invoke('/api/fn/api/health')
    assert.equal(h.status, 200)
    assert.equal(JSON.parse(h.body).ok, true)

    const ui = await invoke('/fn/')
    assert.equal(ui.status, 200)
    assert.match(ui.body, /小粒护宝 FnPal/)
    assert.ok(!ui.body.includes('__VERSION_DISPLAY__'))
  } finally {
    wb.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
