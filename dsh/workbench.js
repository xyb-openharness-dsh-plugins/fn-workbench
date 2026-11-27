/**
 * 领域服务（小粒护宝 FnPal · 发热性中性粒细胞减少 FN · CX-006）：
 * 把「安全数据根 → SQLite 持久化 → 演示播种 → 读模型 → MinerU 闭环 → 临床试验查询」封装在一个可测对象里。
 */
import { join, dirname } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  openStore, closeStore, migrate, seedDemoData, hasDemoData,
  readBootstrap, bootstrapForExit, readDerivedStatus,
  listSubjects, createSubject, deleteSubject, addRecord, saveHospital,
} from '../lib/db.mjs'
import {
  resolveMineruToken, saveMineruToken, MINERU_TOKEN_URL, defaultTokenFile,
  importFiles, extractObservationCandidates, extractWithMineru, describeMineruFailure,
} from './mineru.js'
import { DB_FILE, HOME_DIR } from '../lib/identity.js'
import { version, displayVersion, build as buildDate } from '../lib/version.js'

const HERE = dirname(fileURLToPath(import.meta.url))

export class Workbench {
  constructor({ root, seedDemo = true, tokenFile = null } = {}) {
    if (typeof root !== 'string' || root.trim() === '') throw new Error('Workbench 需要 root（用户安全资料目录）')
    this.root = root
    this.dbFile = join(root, DB_FILE)
    this.db = null
    this.seedDemo = seedDemo
    this.tokenFile = tokenFile
  }

  open() {
    if (this.db) return this
    this.db = openStore(this.dbFile)
    this.migrations = migrate(this.db)
    if (!this._rootApplied) {
      this._rootApplied = true
      try {
        const row = this.db.prepare("SELECT value FROM app_setting WHERE key='data_root'").get()
        if (row?.value && row.value !== this.root && existsSync(row.value)) {
          closeStore(this.db)
          this.root = row.value
          this.dbFile = join(this.root, DB_FILE)
          this.db = openStore(this.dbFile)
          this.migrations = migrate(this.db)
        }
      } catch { /* 首次运行忽略 */ }
    }
    this.seeded = this.seedDemo ? seedDemoData(this.db) : { skipped: true, profiles: 0 }
    return this
  }

  get dataRoot() { return this.root }

  setDataRoot(nextRoot) {
    this.open()
    const dir = String(nextRoot || '').trim()
    if (!dir || dir === this.root) return this.root
    const prevRoot = this.root
    const prevFile = this.dbFile
    closeStore(this.db)
    this.db = null
    try {
      this.dbFile = join(dir, DB_FILE)
      this.db = openStore(this.dbFile)
      this.migrations = migrate(this.db)
      this.root = dir
      this.db.prepare("INSERT INTO app_setting(key,value,updated_at) VALUES('data_root',?,datetime('now')) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at").run(dir)
      this.seeded = this.seedDemo ? seedDemoData(this.db) : { skipped: true, profiles: 0 }
      return this.root
    } catch (error) {
      this.root = prevRoot
      this.dbFile = prevFile
      try { this.db = openStore(this.dbFile) } catch { this.db = null }
      throw error
    }
  }

  listSubjects() {
    this.open()
    return listSubjects(this.db)
  }

  createSubject(input) {
    this.open()
    return createSubject(this.db, input)
  }

  deleteSubject(profileKey) {
    this.open()
    return deleteSubject(this.db, profileKey)
  }

  addRecord(input) {
    this.open()
    return addRecord(this.db, input)
  }

  saveHospital(input) {
    this.open()
    return saveHospital(this.db, input)
  }

  mineruStatus() {
    const resolved = resolveMineruToken({ env: process.env, tokenFile: this.tokenFile })
    return {
      tokenUrl: MINERU_TOKEN_URL,
      configured: !!resolved,
      source: resolved?.source ?? null,
      masked: resolved ? '****' + String(resolved.token).slice(-4) : null,
      tokenFile: resolved?.source === 'file' ? (this.tokenFile || defaultTokenFile()) : null,
      note: resolved
        ? (resolved.source === 'file'
          ? '已从本机密钥文件读取（0600）；只显示后 4 位'
          : '来自环境变量 MINERU_TOKEN（兜底来源）；建议在设置页保存到本机密钥文件')
        : '未配置：可在设置页手工填入并保存到本机密钥文件（.gitignore 已忽略）',
    }
  }

  saveMineruToken(input = {}) {
    const token = String(input?.token ?? input ?? '').trim()
    const result = saveMineruToken(token, { tokenFile: this.tokenFile })
    if (!result.saved) return { ok: false, error: result.reason === 'empty-token' ? 'Token 为空，未保存' : 'Token 过长，未保存' }
    const after = resolveMineruToken({ env: process.env, tokenFile: this.tokenFile })
    return {
      ok: true,
      path: result.path,
      masked: after ? '****' + String(after.token).slice(-4) : null,
      note: '已保存到本机密钥文件（0600）；日志与回显只出掩码',
    }
  }

  mineruImport({ profileKey, files } = {}) {
    this.open()
    const key = String(profileKey || '').trim()
    if (!key) throw new Error('缺少 profileKey')
    if (!this.db.prepare('SELECT 1 FROM subjects WHERE profile_key = ?').get(key)) throw new Error('档案不存在：' + key)
    const list = Array.isArray(files) ? files : []
    const result = importFiles(list)
    const info = this.db.prepare('INSERT INTO import_batches (profile_key, imported_on, source_desc, status) VALUES (?,?,?,?)')
      .run(key, new Date().toISOString().slice(0, 10), `文件 ${list.length} 个（收 ${result.accepted.length} 拒 ${result.rejected.length}）`, result.accepted.length ? 'pending' : 'failed')
    return { ok: true, batchRowId: Number(info.lastInsertRowid), accepted: result.accepted, rejected: result.rejected }
  }

  mineruStoreCandidates(batchRowId, cands, channel) {
    const ins = this.db.prepare('INSERT INTO import_candidates (batch_id, target_table, payload, in_use, is_private) VALUES (?,?,?,0,0)')
    const out = []
    for (const c of cands) {
      const payload = { ...c.payload, channel, confidence: c.confidence, sourceLocator: c.sourceLocator }
      const info = ins.run(batchRowId, 'lab_results', JSON.stringify(payload))
      out.push({ candidateId: Number(info.lastInsertRowid), ...payload })
    }
    return out
  }

  mineruExtractLocal({ batchRowId, name, text, dateHint } = {}) {
    this.open()
    if (!batchRowId) throw new Error('缺少批次（先导入登记）')
    const source = String(text || '')
    if (!source.trim()) throw new Error('文本为空，不抽取')
    const cands = extractObservationCandidates(source, dateHint ?? null)
    const stored = this.mineruStoreCandidates(batchRowId, cands, 'local:' + String(name || ''))
    this.db.prepare("UPDATE import_batches SET status = ? WHERE id = ? AND status = 'pending'").run(stored.length ? 'partial' : 'failed', batchRowId)
    return { ok: true, candidates: stored, note: stored.length ? '本机抽取完成：候选进入待核对队列（in_use=0）' : '本机抽取 0 条（未检出 FN 核心随访指标）' }
  }

  async mineruCloudExtract({ batchRowId, profileKey, name, bytesB64, dateHint } = {}) {
    this.open()
    if (!batchRowId) throw new Error('缺少批次（先导入登记）')
    const fileName = String(name || 'report.pdf')
    const ext = fileName.slice(fileName.lastIndexOf('.')).toLowerCase()
    const tokenInfo = resolveMineruToken({ env: process.env, tokenFile: this.tokenFile })
    if (!tokenInfo) {
      const e = new Error('没有可用的 MinerU Token：请先在设置页保存 Token')
      e.kind = 'NO_TOKEN'
      throw e
    }
    const bytes = Buffer.from(String(bytesB64 || ''), 'base64')
    let markdown = ''
    try {
      const res = await extractWithMineru(bytes, ext, { token: tokenInfo.token, fetchImpl: globalThis.fetch })
      markdown = typeof res === 'string' ? res : String(res?.markdown || '')
    } catch (error) {
      error.kind = error.kind ?? (describeMineruFailure(error)?.kind ?? null)
      throw error
    }
    const cands = extractObservationCandidates(markdown, dateHint ?? null)
    const stored = this.mineruStoreCandidates(batchRowId, cands, 'mineru-cloud:' + fileName)
    this.db.prepare("UPDATE import_batches SET status = ? WHERE id = ? AND status = 'pending'").run(stored.length ? 'partial' : 'failed', batchRowId)
    this.db.prepare('INSERT INTO documents (profile_key, name, doc_type, doc_date, state, is_private, created_on) VALUES (?,?,?,?,?,0,?)')
      .run(String(profileKey || ''), fileName, '报告原件（云解析）', dateHint ?? null, '解析完成', new Date().toISOString().slice(0, 10))
    return { ok: true, candidates: stored, markdownBytes: Buffer.byteLength(markdown) }
  }

  mineruVerify({ profileKey, acceptIds } = {}) {
    this.open()
    const key = String(profileKey || '').trim()
    if (!key) throw new Error('缺少 profileKey')
    const ids = (Array.isArray(acceptIds) ? acceptIds : []).map(Number).filter(Number.isFinite)
    if (!ids.length) return { ok: true, accepted: [], conflicts: [], rejected: [], note: '未选择任何候选' }
    const titleByKey = {}
    for (const row of this.db.prepare('SELECT key, title FROM metric_defs').all()) titleByKey[row.key] = row.title
    const accepted = []
    const conflicts = []
    const rejected = []
    const markUsed = this.db.prepare('UPDATE import_candidates SET in_use = 1, review_note = ? WHERE id = ? AND in_use = 0')
    const conflictIns = this.db.prepare('INSERT INTO import_conflicts (batch_id, candidate_id, conflict_kind, detail, resolved_on) VALUES (?,?,?,?,NULL)')
    for (const id of ids) {
      const row = this.db.prepare('SELECT * FROM import_candidates WHERE id = ? AND in_use = 0').get(id)
      if (!row) { rejected.push({ candidateId: id, reason: '候选不存在或已核对' }); continue }
      const payload = JSON.parse(row.payload)
      const title = titleByKey[payload.metricCode]
      if (!title) { rejected.push({ candidateId: id, reason: '未知指标代码：' + payload.metricCode }); continue }
      const dup = this.db.prepare('SELECT id FROM lab_results WHERE profile_key = ? AND metric_key = ? AND measured_on = ? AND value = ?')
        .get(key, payload.metricCode, payload.occurredAt ?? null, payload.valueNum)
      if (dup) {
        conflictIns.run(row.batch_id, id, 'duplicate', `同指标同日同值已存在（lab_results#${dup.id}）`)
        markUsed.run('重复：未重复入库，进冲突清单', id)
        conflicts.push({ candidateId: id, kind: 'duplicate', detail: payload })
        continue
      }
      const rec = this.addRecord({
        kind: 'lab',
        profileKey: key,
        payload: {
          metricKey: payload.metricCode,
          metric: title,
          date: payload.occurredAt ?? new Date().toISOString().slice(0, 10),
          value: payload.valueNum,
          unit: payload.unitRaw ?? null,
          method: '文档解析（' + String(payload.channel || 'local') + '）',
          org: '患者自录（解析候选核对）',
        },
      })
      if (rec?.ok) {
        markUsed.run('已核对入库 → lab#' + rec.id, id)
        accepted.push({ candidateId: id, recordId: rec.id, metric: title })
      } else {
        rejected.push({ candidateId: id, reason: '写入失败' })
      }
    }
    const pending = this.db.prepare('SELECT COUNT(*) AS n FROM import_candidates WHERE in_use = 0').get().n
    if (!pending) this.db.prepare("UPDATE import_batches SET status = 'done' WHERE status = 'partial'").run()
    return { ok: true, accepted, conflicts, rejected, note: `已入库 ${accepted.length} 条${conflicts.length ? '；重复 ' + conflicts.length + ' 条进冲突清单' : ''}` }
  }

  close() {
    if (this.db) { closeStore(this.db); this.db = null }
  }

  get stats() {
    if (!this.db) return null
    return {
      profiles: Number(this.db.prepare('SELECT COUNT(*) c FROM subjects').get().c),
      metrics: Number(this.db.prepare('SELECT COUNT(*) c FROM metric_defs').get().c),
      labs: Number(this.db.prepare('SELECT COUNT(*) c FROM lab_results').get().c),
      episodes: Number(this.db.prepare('SELECT COUNT(*) c FROM fn_episodes').get().c),
      hasDemo: hasDemoData(this.db),
    }
  }

  bootstrap() {
    this.open()
    return readBootstrap(this.db)
  }

  bootstrapForExit(exit = 'export') {
    this.open()
    return bootstrapForExit(this.db, exit)
  }

  derivedStatus(profileKey, today) {
    this.open()
    return readDerivedStatus(this.db, profileKey, today)
  }

  status() {
    return {
      version, displayVersion, buildDate,
      homeDir: HOME_DIR,
      dbFile: DB_FILE,
      root: this.root,
      capabilities: ['bootstrap', 'health', 'data-root', 'subjects', 'records', 'trials'],
      stats: this.stats,
      seeded: this.seeded ?? null,
      migrations: this.migrations ?? null,
    }
  }

  reloadDemo(force = false) {
    this.open()
    return seedDemoData(this.db, { force })
  }

  get hasData() {
    this.open()
    return hasDemoData(this.db)
  }

  trialMatch(keyword) {
    const jsonlPath = join(HERE, '..', 'research', 'fn', 'trials-2026.jsonl')
    if (existsSync(jsonlPath)) {
      const lines = readFileSync(jsonlPath, 'utf8').split(/\r?\n/).filter(Boolean)
      const all = lines.map((l) => {
        const obj = JSON.parse(l)
        const nct = (obj.registryNumbers || []).find((r) => r.registry === 'NCT')?.value || obj.recordId?.replace(/^ctv:/, '') || ''
        return {
          ...obj,
          nctId: nct,
          rawStudyType: obj.studyType,
          url: obj.sourceUrl,
          hasChinaSite: Boolean(obj.hasChinaSite),
          healthyVolunteers: Boolean(obj.healthyVolunteers),
        }
      })
      const kw = String(keyword || '').trim().toLowerCase()
      const hits = kw ? all.filter((t) => JSON.stringify(t).toLowerCase().includes(kw)) : all
      return {
        available: true,
        snapshotDate: '2026-11-27',
        total: all.length,
        returned: Math.min(60, hits.length),
        records: hits.slice(0, 60),
        honestyNote: '登记状态一律「未核实」；是否可入组需人工核对官方登记页的入排条件；未结构化项标为待确认，快照会过期。',
      }
    }
    return { available: false, reason: 'research/fn/trials-2026.jsonl 不可用', records: [] }
  }
}

export { readBootstrap, seedDemoData, openStore, closeStore }
