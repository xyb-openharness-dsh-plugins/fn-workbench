/**
 * HTTP 层（小粒护宝 FnPal · 发热性中性粒细胞减少 FN · CX-006）：
 * REST API + 静态资源 + 路径穿越拦截 + 运行时令牌注入 + 32MB 413 守卫。
 */
import { readFileSync, existsSync, realpathSync, statSync } from 'node:fs'
import { extname, normalize, relative, resolve, sep } from 'node:path'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
}

export function resolveStatic(root, urlPath) {
  const clean = decodeURIComponent(String(urlPath).split('?')[0].split('#')[0])
  if (clean.includes('\0')) return null
  const rel = normalize(clean).replace(/^([/\\])+/, '')
  if (rel.split(/[/\\]/).includes('..')) return null
  const abs = resolve(root, rel === '' ? 'index.html' : rel)
  const rootReal = realpathSync(root)
  let absReal
  try { absReal = realpathSync(abs) } catch { return null }
  const r = relative(rootReal, absReal)
  if (r === '' || r.startsWith('..' + sep) || r === '..' || r.startsWith(sep)) return null
  try { if (!statSync(absReal).isFile()) return null } catch { return null }
  return absReal
}

export function contentType(file) {
  return MIME[extname(file).toLowerCase()] || 'application/octet-stream'
}

export function injectTokens(text, { apiBase = '', version = '', displayVersion = '', buildDate = '' } = {}) {
  return text
    .replace(/__API_BASE__/g, apiBase)
    .replace(/__VERSION_DISPLAY__/g, displayVersion)
    .replace(/__VERSION__/g, version)
    .replace(/__BUILD_DATE__/g, buildDate)
}

const UI_MOUNTS = ['/fn', '/api/fn', '/api/fn/ui', '/fn/ui']
const SORTED_UI_MOUNTS = [...UI_MOUNTS].sort((a, b) => b.length - a.length)

function stripMount(pathname) {
  let out = pathname
  for (const m of SORTED_UI_MOUNTS) {
    if (out === m) { out = '/'; break }
    if (out.startsWith(m + '/')) { out = out.slice(m.length); break }
  }
  if (out === '/ui') return '/'
  if (out.startsWith('/ui/')) return out.slice(3)
  return out
}

export function checkDataDir(raw) {
  const dir = String(raw || '').trim()
  if (!dir) return { ok: false, reason: '目录为空' }
  if (!isAbsolute(dir)) return { ok: false, reason: '请选择绝对路径' }
  if (/^(\/Users\/[^/]+|\/home\/[^/]+|\/root|[A-Za-z]:\\Users\\[^\\]+)$/i.test(dir)) {
    return { ok: false, reason: '主目录本身不作为资料目录，请在下面建一个专用文件夹' }
  }
  if (/(Desktop|桌面)$/i.test(dir)) return { ok: false, reason: '桌面不作为资料目录' }
  if (/(Downloads?|下载(夹)?)$/i.test(dir)) return { ok: false, reason: '下载根目录不作为资料目录' }
  if (/^(\/tmp|\/private\/tmp|\/var\/folders\/|\/private\/var\/folders\/)/i.test(dir)) {
    return { ok: false, reason: 'tmp 不作为资料目录（会被系统清理）' }
  }
  return { ok: true, dir }
}

function isAbsolute(p) {
  return p.startsWith('/') || /^[A-Za-z]:[\\/]/.test(p)
}

function readJsonBody(req, limitBytes = 64 * 1024) {
  return new Promise((resolveBody) => {
    let raw = ''
    let overflow = false
    req.on('data', (chunk) => {
      if (overflow) return
      const s = typeof chunk === 'string' ? chunk : chunk.toString('utf8')
      if (raw.length + s.length > limitBytes) {
        overflow = true
        raw = ''
      } else {
        raw += s
      }
    })
    req.on('end', () => {
      if (overflow) return resolveBody({ __overflow: true })
      try { resolveBody(JSON.parse(raw || '{}')) } catch { resolveBody({}) }
    })
    req.on('error', () => resolveBody({}))
  })
}

export function createHandler({ apiBase = '', publicDir, services }) {
  const sendJson = (res, status, body) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    res.end(JSON.stringify(body))
  }

  return async function handle(req, res) {
    let pathname
    try { pathname = new URL(req.url, 'http://localhost').pathname } catch { return sendJson(res, 400, { error: 'Bad request' }) }

    const apiPrefix = apiBase === '' ? '/api' : apiBase + '/api'

    if (pathname === apiPrefix + '/bootstrap' || pathname === apiPrefix + '/health') {
      if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' })
      try {
        if (pathname.endsWith('/health')) {
          return sendJson(res, 200, { ok: true, version: services.version, apiVersion: 'v1', capabilities: services.capabilities })
        }
        return sendJson(res, 200, services.bootstrap())
      } catch (error) {
        return sendJson(res, 500, { error: 'bootstrap failed', detail: String(error.message || error) })
      }
    }

    if (pathname === apiPrefix + '/trials' && services.trialMatch) {
      if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' })
      try {
        const q = new URL(req.url, 'http://localhost').searchParams.get('keyword') || ''
        return sendJson(res, 200, services.trialMatch(q))
      } catch (error) {
        return sendJson(res, 500, { error: 'trials failed', detail: String(error.message || error) })
      }
    }

    if (pathname === apiPrefix + '/root' && services.dataRoot) {
      try {
        if (req.method === 'GET') return sendJson(res, 200, { dir: services.dataRoot() })
        if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })
        const body = await readJsonBody(req)
        const verdict = checkDataDir(body && body.dir)
        if (!verdict.ok) return sendJson(res, 400, { error: verdict.reason, dir: services.dataRoot() })
        return sendJson(res, 200, { dir: services.setDataRoot(body.dir) })
      } catch (error) {
        return sendJson(res, 400, { error: 'root 切换失败', detail: String(error.message || error), dir: services.dataRoot && services.dataRoot() })
      }
    }

    if (pathname === apiPrefix + '/mineru/status' && services.mineruStatus) {
      if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' })
      try { return sendJson(res, 200, services.mineruStatus()) } catch (error) { return sendJson(res, 500, { error: String(error.message || error) }) }
    }
    if (pathname === apiPrefix + '/mineru/token' && services.saveMineruToken) {
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })
      try { return sendJson(res, 200, services.saveMineruToken(await readJsonBody(req))) } catch (error) { return sendJson(res, 400, { error: String(error.message || error) }) }
    }
    if (pathname === apiPrefix + '/mineru/import' && services.mineruImport) {
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })
      try {
        const body = await readJsonBody(req)
        if (body.__overflow) return sendJson(res, 413, { error: '请求体过大' })
        return sendJson(res, 200, services.mineruImport(body))
      } catch (error) { return sendJson(res, 400, { error: String(error.message || error) }) }
    }
    if (pathname === apiPrefix + '/mineru/extract-local' && services.mineruExtractLocal) {
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })
      try {
        const body = await readJsonBody(req, 8 * 1024 * 1024)
        if (body.__overflow) return sendJson(res, 413, { error: '文本过大' })
        return sendJson(res, 200, services.mineruExtractLocal(body))
      } catch (error) { return sendJson(res, 400, { error: String(error.message || error) }) }
    }
    if (pathname === apiPrefix + '/mineru/cloud' && services.mineruCloudExtract) {
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })
      try {
        const body = await readJsonBody(req, 32 * 1024 * 1024)
        if (body.__overflow) return sendJson(res, 413, { error: '文件过大（超过 32MB 上限）' })
        return sendJson(res, 200, await services.mineruCloudExtract(body))
      } catch (error) { return sendJson(res, 500, { error: String(error.message || error), kind: error?.kind ?? null }) }
    }
    if (pathname === apiPrefix + '/mineru/verify' && services.mineruVerify) {
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })
      try {
        const body = await readJsonBody(req)
        if (body.__overflow) return sendJson(res, 413, { error: '请求体过大' })
        return sendJson(res, 200, services.mineruVerify(body))
      } catch (error) { return sendJson(res, 400, { error: String(error.message || error) }) }
    }

    if ((pathname === apiPrefix + '/subjects' || pathname === apiPrefix + '/profiles') && services.createSubject) {
      try {
        if (req.method === 'GET') return sendJson(res, 200, { records: services.listSubjects() })
        if (req.method === 'POST') return sendJson(res, 200, services.createSubject(await readJsonBody(req)))
        if (req.method === 'DELETE') {
          const key = new URL(req.url, 'http://localhost').searchParams.get('profileKey') || ''
          return sendJson(res, 200, services.deleteSubject(key))
        }
        return sendJson(res, 405, { error: 'Method not allowed' })
      } catch (error) { return sendJson(res, 400, { error: '档案操作失败', detail: String(error.message || error) }) }
    }

    if (pathname === apiPrefix + '/hospitals' && services.saveHospital) {
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })
      try {
        const body = await readJsonBody(req)
        if (body.__overflow) return sendJson(res, 413, { error: '请求体过大' })
        return sendJson(res, 200, services.saveHospital(body))
      } catch (error) { return sendJson(res, 400, { error: '就医信息写入失败', detail: String(error.message || error) }) }
    }

    if (pathname === apiPrefix + '/records' && services.addRecord) {
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })
      try {
        return sendJson(res, 200, services.addRecord(await readJsonBody(req)))
      } catch (error) { return sendJson(res, 400, { error: '记录写入失败', detail: String(error.message || error) }) }
    }

    if (pathname.startsWith(apiPrefix + '/')) return sendJson(res, 404, { error: 'Unknown API route' })

    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'Method not allowed' })
    if (!publicDir || !existsSync(publicDir)) { res.writeHead(500); return res.end('public dir missing') }
    const staticPath = stripMount(pathname)
    const file = resolveStatic(publicDir, staticPath === '/' ? '/index.html' : staticPath)
    if (!file) {
      const index = resolveStatic(publicDir, '/index.html')
      if (!index) { res.writeHead(404); return res.end('Not found') }
      res.writeHead(200, { 'content-type': MIME['.html'], 'cache-control': 'no-store' })
      return res.end(injectTokens(readFileSync(index, 'utf8'), { apiBase, version: services.version, displayVersion: services.displayVersion, buildDate: services.buildDate }))
    }
    res.writeHead(200, { 'content-type': contentType(file), 'cache-control': 'no-store' })
    if (req.method === 'HEAD') return res.end()
    const raw = readFileSync(file, 'utf8')
    const injected = /\.(?:html|css|js|mjs)$/.test(file)
      ? injectTokens(raw, { apiBase, version: services.version, displayVersion: services.displayVersion, buildDate: services.buildDate })
      : raw
    res.end(injected)
  }
}

export function serveStandalone({ port, host = '127.0.0.1', handler }) {
  return import('node:http').then(({ createServer }) => new Promise((resolveServer) => {
    const server = createServer(handler)
    server.listen(port, host, () => resolveServer(server))
  }))
}
