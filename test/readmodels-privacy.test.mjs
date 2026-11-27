import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openStore, closeStore, seedDemoData, addRecord, bootstrapForExit, readDerivedStatus } from '../lib/db.mjs'
import { filterPublicRecords } from '../lib/privacy.mjs'

test('三出口私密隔离：filterPublicRecords 与 bootstrapForExit 强制排除 is_private=1', () => {
  const db = openStore(':memory:')
  try {
    seedDemoData(db)
    addRecord(db, {
      kind: 'lab',
      profileKey: 'fn-a',
      payload: { metricKey: 'TEMP_C', value: 38.9, date: '2026-11-27', private: true, note: '私密测试记录' },
    })
    const exported = bootstrapForExit(db, 'export')
    const fnA = exported.profiles.find((p) => p.id === 'fn-a')
    assert.equal(fnA.feelings.length, 0)
    assert.ok(fnA.privateCount >= 2)
    assert.ok(!fnA.labs.some((l) => l.private || l.note === '私密测试记录'))

    const derived = readDerivedStatus(db, 'fn-a')
    assert.ok(derived.privateCount >= 2)
    assert.equal(filterPublicRecords([{ a: 1 }, { b: 2, is_private: 1 }, { c: 3, private: true }]).length, 1)
  } finally {
    closeStore(db)
  }
})
