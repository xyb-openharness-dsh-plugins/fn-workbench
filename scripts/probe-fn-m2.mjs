#!/usr/bin/env node
/**
 * FN 工作台 M2 + M6 全量路由与视觉探针（8/8 路由 + 390px 0 溢出 + 3D 翻转 >=750ms + 一图秀泳道不变坐标 + 截图墙）
 */
import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 8136
const SHOTS_DIR = join(ROOT, 'docs/shots')
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' }

function serve() {
  return new Promise((res) => {
    const server = createServer(async (req, rsp) => {
      const path = decodeURIComponent((req.url || '/').split('?')[0])
      if (path === '/favicon.ico') { rsp.writeHead(204).end(); return }
      const file = join(ROOT, normalize(path).replace(/^([/\\])+/, ''))
      if (!file.startsWith(ROOT)) { rsp.writeHead(403).end(); return }
      try {
        const body = await readFile(file)
        rsp.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' }).end(body)
      } catch { rsp.writeHead(404).end('not found') }
    })
    server.listen(PORT, '127.0.0.1', () => res(server))
  })
}

function findChrome() {
  const cands = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'].filter(Boolean)
  return cands.find((p) => existsSync(p)) || null
}

async function main() {
  const chrome = findChrome()
  if (!chrome) { console.error('找不到 Chrome'); process.exit(2) }
  const require = createRequire('/Users/qinxiaoqiang/.workbuddy/binaries/node/workspace/')
  const puppeteer = require('puppeteer-core')
  await mkdir(SHOTS_DIR, { recursive: true })
  const server = await serve()
  const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox'] })

  const results = []
  const check = (id, ok, detail = '') => {
    results.push({ id, ok: !!ok, detail })
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}${detail ? ' — ' + detail : ''}`)
  }

  try {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 })
    await page.goto(`http://127.0.0.1:${PORT}/prototypes/v0.1/index.html`, { waitUntil: 'networkidle0' })
    await page.waitForSelector('.nav-btn')

    const routes = ['dashboard', 'metrics', 'timeline', 'treatment', 'care', 'trials', 'records', 'visits']
    for (const r of routes) {
      await page.click(`[data-nav="${r}"]`)
      await new Promise((res) => setTimeout(res, 120))
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      const hasMain = await page.evaluate(() => (document.getElementById('main')?.innerText || '').trim().length > 20)
      check(`route/${r}`, !overflow && hasMain, overflow ? '横向溢出' : '渲染正常且无溢出')
    }

    // 01: Dashboard overview screenshot
    await page.click('[data-nav="dashboard"]')
    await new Promise((res) => setTimeout(res, 200))
    await page.screenshot({ path: join(SHOTS_DIR, '01-dashboard-overview.png'), fullPage: false })

    // 02: Metrics 3D flip card (>= 750ms wait)
    await page.click('[data-nav="metrics"]')
    await new Promise((res) => setTimeout(res, 150))
    await page.click('.flip-card[data-flip="TEMP_C"]')
    await new Promise((res) => setTimeout(res, 800))
    const flippedOk = await page.evaluate(() => {
      const card = document.querySelector('.flip-card[data-flip="TEMP_C"]')
      const front = card?.querySelector('.flip-front')
      const back = card?.querySelector('.flip-back')
      const fStyle = front ? getComputedStyle(front).backfaceVisibility : ''
      const bStyle = back ? getComputedStyle(back).backfaceVisibility : ''
      return Boolean(card?.classList.contains('flipped')) && fStyle === 'hidden' && bStyle === 'hidden'
    })
    check('metrics/3d-flip', flippedOk, '3D 翻转 >=750ms 且显式 backface-visibility: hidden')
    await page.screenshot({ path: join(SHOTS_DIR, '02-metrics-cards-flip.png'), fullPage: false })

    // 03: Timeline chart (swimlane toggle preserves path[d], discrete dots no path, end labels)
    await page.click('[data-nav="timeline"]')
    await new Promise((res) => setTimeout(res, 200))
    const beforePaths = await page.evaluate(() => [...document.querySelectorAll('path.curve-path')].map((p) => p.getAttribute('d')))
    const hasDiscreteDots = await page.evaluate(() => {
      const g = document.querySelector('g[data-series="BONE_PAIN_NRS"]')
      return Boolean(g && g.querySelectorAll('circle.chart-dot').length >= 1 && g.querySelectorAll('path.curve-path').length === 0)
    })
    await page.click('#toggle-episodes')
    await new Promise((res) => setTimeout(res, 150))
    const afterPaths = await page.evaluate(() => [...document.querySelectorAll('path.curve-path')].map((p) => p.getAttribute('d')))
    await page.click('#toggle-episodes')
    await new Promise((res) => setTimeout(res, 200))
    check('timeline/swimlane-invariant', beforePaths.length >= 2 && JSON.stringify(beforePaths) === JSON.stringify(afterPaths), `开关泳道 path[d] 坐标完全不变 (${beforePaths.length} 条)`)
    check('timeline/discrete-dots', hasDiscreteDots, '离散指标 BONE_PAIN_NRS 仅绘制圆点不连折线')
    await page.screenshot({ path: join(SHOTS_DIR, '03-timeline-chart.png'), fullPage: false })

    // Trials check: healthy volunteer hard exclusion
    await page.click('[data-nav="trials"]')
    await new Promise((res) => setTimeout(res, 150))
    const hvText = await page.evaluate(() => document.getElementById('main')?.innerText || '')
    check('trials/healthy-volunteer-exclude', hvText.includes('硬性条件不满足') && hvText.includes('0%'), '健康志愿者硬排除 pct: 0, 硬性条件不满足')

    // 04: Mobile 390x844
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
    await page.click('[data-nav="dashboard"]')
    await new Promise((res) => setTimeout(res, 200))
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    check('mobile/390px', !mobileOverflow, mobileOverflow ? '390px 横向溢出' : '390px 零溢出')
    await page.screenshot({ path: join(SHOTS_DIR, '04-mobile-390.png'), fullPage: false })

    check('console/zero-errors', errors.length === 0, errors.length ? errors.join('; ') : '0 JS/Console 错误')
  } finally {
    await browser.close()
    server.close()
  }

  const fails = results.filter((r) => !r.ok)
  console.log(`\n${fails.length ? 'FAIL' : 'PASS'}  probe-fn-m2: ${results.length - fails.length}/${results.length}`)
  process.exit(fails.length ? 1 : 0)
}

main().catch((e) => { console.error(e); process.exit(1) })
