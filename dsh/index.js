/**
 * DSH Desktop 插件服务端入口（发热性中性粒细胞减少 FN · 小粒护宝 FnPal · CX-006）。
 */
import Schema from '@deepseek-ai/schemastery'
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Workbench } from './workbench.js'
import { createHandler } from './server.js'
import { PLUGIN_ID, API_PREFIX } from '../lib/identity.js'
import { version, displayVersion, build as buildDate } from '../lib/version.js'

export { Workbench } from './workbench.js'
export { createHandler, resolveStatic, checkDataDir } from './server.js'
export { readBootstrap, readDerivedStatus, bootstrapForExit } from './readmodels.js'
export { openStore, closeStore, migrate } from './store.js'
export { seedDemoData } from './demo.js'
export { PLUGIN_ID, API_PREFIX, HOME_DIR, DB_FILE, UI_ENTRY } from '../lib/identity.js'
export { PANEL, AGENT_PANE, assertPanelConfig } from '../lib/layout.js'
export { guardStartupApiBase, validateApiBase, buildApiUrl, detectForm } from '../lib/api-base.js'

export const name = PLUGIN_ID
export const inject = ['webServer', 'connection']

const HERE = dirname(fileURLToPath(import.meta.url))
export const PUBLIC_DIR = join(HERE, '..', 'public')
export const API_BASE_HOSTED = `/api/${API_PREFIX}`

export function createHostHandler(ctx, workbench) {
  const services = {
    version, displayVersion, buildDate,
    capabilities: ['bootstrap', 'health', 'data-root', 'subjects', 'records', 'trials'],
    bootstrap: () => workbench.bootstrap(),
    trialMatch: (keyword) => workbench.trialMatch(keyword),
    dataRoot: () => workbench.dataRoot,
    setDataRoot: (dir) => workbench.setDataRoot(dir),
    mineruStatus: () => workbench.mineruStatus(),
    saveMineruToken: (input) => workbench.saveMineruToken(input),
    mineruImport: (input) => workbench.mineruImport(input),
    mineruExtractLocal: (input) => workbench.mineruExtractLocal(input),
    mineruCloudExtract: (input) => workbench.mineruCloudExtract(input),
    mineruVerify: (input) => workbench.mineruVerify(input),
    saveHospital: (input) => workbench.saveHospital(input),
    listSubjects: () => workbench.listSubjects(),
    createSubject: (input) => workbench.createSubject(input),
    deleteSubject: (key) => workbench.deleteSubject(key),
    addRecord: (input) => workbench.addRecord(input),
  }
  const inner = createHandler({ apiBase: API_BASE_HOSTED, publicDir: PUBLIC_DIR, services })
  return (req, res) => {
    if (ctx) {
      const send = (status, body) => {
        res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(JSON.stringify(body))
      }
      if (typeof ctx.connection?.requestRejection !== 'function') return send(503, { error: 'connection authentication capability unavailable' })
      const rejection = ctx.connection.requestRejection(req)
      if (rejection !== undefined) return send(rejection, { error: 'Authentication required' })
    }
    return inner(req, res)
  }
}

export function apply(ctx, config = {}) {
  if (!ctx.webServer?.register) throw new Error('Desktop webServer.register is unavailable')
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `/api/${API_PREFIX}/health`,
    handler(req, res) {
      const send = (status, body) => {
        res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(JSON.stringify(body))
      }
      if (typeof ctx.connection?.requestRejection !== 'function') return send(503, { error: 'connection authentication capability unavailable' })
      const rejection = ctx.connection.requestRejection(req)
      if (rejection !== undefined) return send(rejection, { error: 'Authentication required' })
      if (req.method !== 'GET') return send(405, { error: 'Method not allowed' })
      send(200, { ok: true, version: manifestVersion(), apiVersion: 'v1', capabilities: ['health'], rootConfigured: Boolean(config?.root) })
    },
  }), `${API_PREFIX} health`)

  const root = config?.root
  if (typeof root !== 'string' || root.trim() === '') {
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact',
      path: `${API_BASE_HOSTED}/health`,
      handler(req, res) {
        res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(JSON.stringify({ error: 'root 未配置', detail: 'cordis.patch.yml 需要 config.root: !!js dshHomePath(...)' }))
      },
    }), `${API_PREFIX} health (unconfigured)`)
    return
  }

  const workbench = new Workbench({ root })
  workbench.open()
  ctx.effect(() => workbench.close(), `${API_PREFIX} store close`)
  const handler = createHostHandler(ctx, workbench)
  ctx.effect(() => ctx.webServer.register({ kind: 'prefix', path: API_BASE_HOSTED, handler }), `${API_PREFIX} routes`)
  ctx.effect(() => ctx.webServer.register({ kind: 'prefix', path: '/' + API_PREFIX, handler }), `${API_PREFIX} ui`)
}

let _manifestVersion = null
function manifestVersion() {
  if (_manifestVersion == null) {
    try { _manifestVersion = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version } catch { _manifestVersion = '' }
  }
  return _manifestVersion
}

export function uiReady() {
  return existsSync(join(PUBLIC_DIR, 'index.html'))
}

export const Config = Schema.object({
  root: Schema.string().required(),
})
