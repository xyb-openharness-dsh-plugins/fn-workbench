import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openStore, closeStore, seedDemoData, readBootstrap, createSubject, deleteSubject, addRecord, listSubjects } from '../lib/db.mjs'

test('SQLite 演示种子播种 + 4 组 12 指标 + 新建/写入/删除闭环', () => {
  const db = openStore(':memory:')
  try {
    const res = seedDemoData(db)
    assert.equal(res.skipped, false)
    assert.equal(res.profiles, 2)

    const boot = readBootstrap(db)
    assert.equal(boot.METRIC_GROUPS.length, 4)
    assert.equal(boot.METRIC_DEFS.length, 12)
    assert.equal(boot.profiles[0].episodes[0].doorToAbxMin, 42)

    const created = createSubject(db, { name: '张敏', ageYears: 52, tag: '乳腺癌化疗粒缺随访', peakTempC: 38.6, ancAtOnset: 0.25, doorToAbxMin: 48 })
    assert.equal(created.ok, true)
    assert.equal(listSubjects(db).length, 3)

    const labRes = addRecord(db, { kind: 'lab', profileKey: created.profileKey, payload: { metricKey: 'TEMP_C', value: 38.6, unit: '°C', date: '2026-11-27' } })
    assert.equal(labRes.ok, true)
    const epRes = addRecord(db, { kind: 'episode', profileKey: created.profileKey, payload: { peakTempC: 38.5, ancAtOnset: 0.2, doorToAbxMin: 45 } })
    assert.equal(epRes.ok, true)
    const trRes = addRecord(db, { kind: 'treatment', profileKey: created.profileKey, payload: { courseKind: 'abx_empiric', title: '头孢吡肟 2g q8h IV', startDate: '2026-11-27' } })
    assert.equal(trRes.ok, true)

    const erHospRes = addRecord(db, {
      kind: 'emergency_hospitals',
      profileKey: created.profileKey,
      payload: { list: [{ id: 'hosp-1', rank: 1, modalityGroup: 'fn_er', name: '市肿瘤医院急诊科', dept: '发热门诊/急诊抢救区', phone: '010-1234', capabilityVerified: true }] },
    })
    assert.equal(erHospRes.ok, true)

    const scoreRes = addRecord(db, {
      kind: 'unified_score',
      profileKey: created.profileKey,
      payload: {
        inputs: { date: '2026-11-30', bodyTempC: 38.6, anc: 0.22, wbc: 0.7, pct: 1.4, sbpMmhg: 112, ecog: 1, ageYears: 52, solidTumorFlag: true, copdFlag: false, dehydrationFlag: false, outpatientFlag: true },
        labsToSave: [{ metricKey: 'TEMP_C', value: 38.6, unit: '°C' }, { metricKey: 'ANC', value: 0.22, unit: '×10⁹/L' }, { metricKey: 'PCT', value: 1.4, unit: 'ng/mL' }],
      },
    })
    assert.equal(scoreRes.ok, true)

    const afterBoot = readBootstrap(db)
    const createdProf = afterBoot.profiles.find((p) => p.id === created.profileKey)
    assert.equal(createdProf.emergencyHospitals.length, 1)
    assert.equal(createdProf.emergencyHospitals[0].modalityGroup, 'fn_er')
    assert.equal(createdProf.scoreInputs.anc, 0.22)
    assert.ok(createdProf.labs.some((l) => l.metricKey === 'PCT' && l.value === 1.4))

    const del = deleteSubject(db, created.profileKey)
    assert.equal(del.ok, true)
    assert.equal(listSubjects(db).length, 2)
  } finally {
    closeStore(db)
  }
})
