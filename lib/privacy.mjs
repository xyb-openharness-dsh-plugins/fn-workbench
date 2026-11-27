/**
 * 私密记录三出口隔离（唯一过滤实现 · 小粒护宝 FnPal）：
 * 看板摘要 / 复诊导出 / AI 对话上下文三个出口均调用 filterPublicRecords() 强制排除 is_private=1。
 */
export function filterPublicRecords(rows) {
  return (Array.isArray(rows) ? rows : []).filter((row) => row && !row.private && !row.is_private)
}

export function countPrivateRecords(profile) {
  if (!profile) return 0
  const buckets = [
    profile.feelings,
    profile.labs,
    profile.episodes,
    profile.treatments,
    profile.visitPrep,
    profile.reports,
    profile.docs,
    profile.meds,
  ]
  let count = 0
  for (const list of buckets) {
    for (const item of list || []) {
      if (item && (item.private || item.is_private)) count += 1
    }
  }
  return count
}

export function stripPrivateFromBootstrap(data) {
  const clone = JSON.parse(JSON.stringify(data || {}))
  for (const p of clone.profiles || []) {
    p.privateCount = countPrivateRecords(p)
    p.labs = filterPublicRecords(p.labs)
    p.episodes = filterPublicRecords(p.episodes)
    p.treatments = filterPublicRecords(p.treatments)
    p.visitPrep = filterPublicRecords(p.visitPrep)
    p.feelings = filterPublicRecords(p.feelings)
    p.reports = filterPublicRecords(p.reports)
    p.docs = filterPublicRecords(p.docs)
    p.meds = filterPublicRecords(p.meds)
  }
  return clone
}
