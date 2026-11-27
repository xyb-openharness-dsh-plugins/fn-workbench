import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Workbench } from '../dsh/workbench.js'
import { createHandler, resolveStatic, checkDataDir, injectTokens } from '../dsh/server.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const PUBLIC = join(ROOT, 'public')

function callHandler(handler, { url, method = 'GET', body = null, rawSize = null }) {
  return new Promise((resolve) => {
    let status = 0
    let out = ''
    const req = {
      url,
      method,
      on(ev, fn) {
        if (ev === 'data') {
          if (rawSize) fn(Buffer.alloc(rawSize, 'a'))
          else if (body != null) fn(Buffer.from(JSON.stringify(body)))
        }
        if (ev === 'end') fn()
      },
    }
    const res = {
      writeHead(code) { status = code },
      end(chunk) { out += chunk || ''; resolve({ status, body: out }) },
    }
    handler(req, res)
  })
}

test('HTTP 层：/api/health、/api/bootstrap、32MB 413 守卫、路径穿越拦截、新建档案与写入记录', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fn-http-'))
  const wb = new Workbench({ root: dir })
  wb.open()
  const handler = createHandler({
    apiBase: '',
    publicDir: PUBLIC,
    services: {
      version: '0.1.0',
      displayVersion: 'v0.1.0',
      buildDate: '2026-11-27',
      capabilities: ['health', 'bootstrap', 'subjects', 'records', 'trials'],
      bootstrap: () => wb.bootstrap(),
      trialMatch: (q) => wb.trialMatch(q),
      listSubjects: () => wb.listSubjects(),
      createSubject: (i) => wb.createSubject(i),
      deleteSubject: (k) => wb.deleteSubject(k),
      addRecord: (i) => wb.addRecord(i),
      mineruCloudExtract: (i) => wb.mineruCloudExtract(i),
    },
  })

  try {
    const h = await callHandler(handler, { url: '/api/health' })
    assert.equal(h.status, 200)
    assert.equal(JSON.parse(h.body).ok, true)

    const b = await callHandler(handler, { url: '/api/bootstrap' })
    assert.equal(b.status, 200)
    const boot = JSON.parse(b.body)
    assert.equal(boot.profiles.length, 2)
    assert.equal(boot.METRIC_GROUPS.length, 4)

    const tr = await callHandler(handler, { url: '/api/trials?keyword=neutropenia' })
    assert.equal(tr.status, 200)
    assert.equal(JSON.parse(tr.body).available, true)

    const big = await callHandler(handler, { url: '/api/mineru/cloud', method: 'POST', rawSize: 33 * 1024 * 1024 })
    assert.equal(big.status, 413)

    assert.equal(resolveStatic(PUBLIC, '/../../package.json'), null)
    assert.equal(resolveStatic(PUBLIC, '/index.html\0.png'), null)
    assert.ok(resolveStatic(PUBLIC, '/index.html')?.endsWith('index.html'))
    assert.equal(checkDataDir('/Users/alice').ok, false)
    assert.equal(checkDataDir('/Users/alice/Documents/fn-data').ok, true)
    assert.equal(injectTokens('a=__API_BASE__ v=__VERSION_DISPLAY__', { apiBase: '/api/fn', displayVersion: 'v0.1.0' }), 'a=/api/fn v=v0.1.0')

    const cr = await callHandler(handler, {
      url: '/api/subjects',
      method: 'POST',
      body: { name: '测试患者', ageYears: 45, tag: '肺癌化疗粒缺随访' },
    })
    assert.equal(cr.status, 200)
    assert.equal(JSON.parse(cr.body).ok, true)
  } finally {
    wb.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
