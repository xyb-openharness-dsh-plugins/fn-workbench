import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Workbench } from '../dsh/workbench.js'
import { saveMineruToken, resolveMineruToken, importFiles } from '../dsh/mineru.js'

test('MinerU 密钥 0600 落盘、32MB 限制、本机文本抽取与冲突去重闭环', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fn-mineru-'))
  const tokenFile = join(dir, '.secrets', 'mineru-token')
  const saved = saveMineruToken('test-secret-token-1234', { tokenFile })
  assert.equal(saved.saved, true)
  const mode = statSync(tokenFile).mode & 0o777
  assert.equal(mode, 0o600)
  const resolved = resolveMineruToken({ tokenFile, env: {} })
  assert.equal(resolved.source, 'file')
  assert.equal(resolved.token, 'test-secret-token-1234')

  const oversized = importFiles([{ name: 'huge.pdf', size: 33 * 1024 * 1024 }])
  assert.equal(oversized.rejected.length, 1)
  assert.equal(oversized.rejected[0].reason, 'too-large')

  const wb = new Workbench({ root: dir, tokenFile })
  wb.open()
  try {
    const imp = wb.mineruImport({ profileKey: 'fn-a', files: [{ name: 'fn_lab.txt', size: 120 }] })
    assert.equal(imp.ok, true)
    assert.equal(imp.accepted.length, 1)

    const ext = wb.mineruExtractLocal({
      batchRowId: imp.batchRowId,
      name: 'fn_lab.txt',
      text: '2026-11-27\n体温: 38.4 °C\nANC: 0.31 ×10⁹/L\nPCT: 0.92 ng/mL\nCRP: 41.5 mg/L',
    })
    assert.equal(ext.ok, true)
    assert.equal(ext.candidates.length, 4)

    const ids = ext.candidates.map((c) => c.candidateId)
    const v1 = wb.mineruVerify({ profileKey: 'fn-a', acceptIds: ids })
    assert.equal(v1.accepted.length, 4)
    assert.equal(v1.conflicts.length, 0)

    const imp2 = wb.mineruImport({ profileKey: 'fn-a', files: [{ name: 'dup.txt', size: 80 }] })
    const ext2 = wb.mineruExtractLocal({
      batchRowId: imp2.batchRowId,
      name: 'dup.txt',
      text: '2026-11-27\n体温: 38.4 °C',
    })
    const v2 = wb.mineruVerify({ profileKey: 'fn-a', acceptIds: ext2.candidates.map((c) => c.candidateId) })
    assert.equal(v2.accepted.length, 0)
    assert.equal(v2.conflicts.length, 1)
  } finally {
    wb.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
