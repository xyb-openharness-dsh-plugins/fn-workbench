/* CX-006 · 发热性中性粒细胞减少（FN）临床试验粗筛纯函数（小粒护宝 FnPal · 仅展示层计算）
 * 红线约束：
 *   1. 判据只来自快照真实字段（title/conditions/studyType/overallStatus/hasChinaSite/healthyVolunteers）；未结构化项标 '?' 不进已对照分母；
 *   2. 可对照项不足 2 条不出百分数（pct = null，归入「需补充信息」）；
 *   3. 待确认（'?'）按 0 符合计，不进已对照分母；
 *   4. 受试人群红线：健康人群 / 预防性疫苗试验一律判「硬性条件不满足」（pct: 0, tier: '硬性条件不满足'）；
 *   5. 符合度 pct 只在展示层计算，不称"入选资格"或"疗效预测"；
 *   6. 登记状态一律标注「未核实，以官方登记页与主诊医生为准 · 快照 2026-11-27」。
 */
;(function (global) {
  'use strict'

  var RELEVANT = /febrile\s+neutropeni|neutropenic\s+fever|neutropeni|granulocytopeni|g-?csf|filgrastim|pegfilgrastim|eflapegrastim|粒缺|中性粒细胞减少/i

  function items(facts, prefs) {
    var out = []
    var title = String((facts && (facts.fullTitle || facts.title)) || '')
    var conds = Array.isArray(facts && facts.conditions) ? facts.conditions.join(' / ') : String((facts && facts.conditions) || '')
    var haystack = title + ' ' + conds
    var rawType = String((facts && (facts.rawStudyType || facts.studyType)) || '')
    var status = String((facts && (facts.overallStatus || facts.status)) || '')
    var hasChina = Boolean(facts && facts.hasChinaSite)
    var prefType = prefs && prefs.type ? String(prefs.type) : 'all'
    var prefRegion = prefs && prefs.region ? String(prefs.region) : 'all'
    var prefPhase = prefs && prefs.phase ? String(prefs.phase) : 'all'

    /* ① 疾病相关性（硬性条件） */
    var relOk = Boolean(facts && facts.isFnSpecific) || RELEVANT.test(haystack)
    out.push({
      state: relOk ? '✓' : '✕',
      label: '与本台疾病相关（发热性中性粒细胞减少 FN / 化疗后粒缺预防）',
      hard: true,
      got: '题目「' + (title.length > 48 ? title.slice(0, 48) + '…' : title) + '」',
      req: '登记题目或适应症字段包含 Febrile Neutropenia / Neutropenic Fever / G-CSF 相关词条'
    })

    /* ①b 受试人群红线：健康人群 / 预防性疫苗试验不是 FN 患者治疗/预防试验 */
    var healthyPop = Boolean(facts && facts.healthyVolunteers) ||
      /healthy\s+(volunteer|participant|female|male|adult|child|subject|women|men)s?|健康(人群|志愿者|受试者)/i.test(haystack + ' ' + title)
    var prophVaccine = /vaccin|疫苗/i.test(haystack + ' ' + title) &&
      /immunogenicity|prophylactic|preventive|phase\s*1\s*healthy|免疫原性|预防性/i.test(haystack + ' ' + title) &&
      !/febrile\s+neutropeni|neutropenic\s+fever|chemotherapy/i.test(title)
    if (healthyPop || prophVaccine) {
      out.push({
        state: '✕',
        label: '受试人群为肿瘤化疗/FN 患者（非健康人群 / 预防性疫苗试验）',
        hard: true,
        got: '题目/入排字段提示：接受健康志愿者或属于预防性疫苗研究',
        req: '本台只对照 FN 治疗或肿瘤化疗粒缺预防研究；健康志愿者或预防性疫苗试验不适用肿瘤患者'
      })
    }

    /* ② 研究类型偏好 */
    if (prefType !== 'all') {
      var wantInterv = prefType === 'interventional'
      var isInterv = /INTERVENTIONAL|干预|介入/i.test(rawType)
      var isObs = /OBSERVATIONAL|观察/i.test(rawType)
      var typeKnown = isInterv || isObs
      out.push({
        state: !typeKnown ? '?' : ((wantInterv && isInterv) || (!wantInterv && isObs) ? '✓' : '✕'),
        label: '研究类型与偏好一致',
        hard: false,
        got: rawType ? '快照字段 studyType：「' + rawType + '」' : '快照未填 studyType（待核原登记页）',
        req: '建档偏好：' + (wantInterv ? '干预性研究（INTERVENTIONAL）' : '观察性研究（OBSERVATIONAL）')
      })
    } else if (rawType) {
      out.push({
        state: /INTERVENTIONAL|OBSERVATIONAL|干预|观察/i.test(rawType) ? '✓' : '?',
        label: '已登记明确研究类型',
        hard: false,
        got: '快照字段 studyType：「' + rawType + '」',
        req: '登记库具备明确研究类型字段'
      })
    }

    /* ③ 地区/中国中心偏好 */
    if (prefRegion === 'china') {
      out.push({
        state: hasChina ? '✓' : '✕',
        label: '登记信息含中国/港澳台研究中心',
        hard: false,
        got: hasChina ? '快照地区字段含中国/港澳台中心（待核实地开组状态）' : '快照地区字段未见中国中心',
        req: '建档偏好：优先查看含中国/港澳台中心的登记研究'
      })
    }

    /* ④ 临床阶段偏好（急性期抗感染 vs G-CSF 二级预防） */
    if (prefPhase === 'acute_abx') {
      var mAbx = /antibiotic|antimicrobial|cefepime|piperacillin|meropenem|empiric|sepsis|procalcitonin|抗菌|抗感染|降钙素原/i.test(haystack)
      out.push({
        state: mAbx ? '✓' : '?',
        label: '登记词条涉及急性期抗感染或脓毒症生物标志物',
        hard: false,
        got: mAbx ? '标题/适应症含抗菌药物、降钙素原或急性期抗感染词条' : '快照摘要未结构化标注急性期抗感染，标为待确认',
        req: '档案关注 FN 急性期经验性抗感染或生物标志物管理，以方案原文为准'
      })
    } else if (prefPhase === 'gcsf_prophylaxis') {
      var mGcsf = /g-?csf|filgrastim|pegfilgrastim|eflapegrastim|margetuximab|mecapegfilgrastim|telpegfilgrastim|集落刺激|升白|预防/i.test(haystack)
      out.push({
        state: mGcsf ? '✓' : '?',
        label: '登记词条涉及长效/短效 G-CSF 粒缺预防',
        hard: false,
        got: mGcsf ? '标题/适应症含 G-CSF / Pegfilgrastim / 长效升白相关词条' : '快照摘要未结构化标注 G-CSF 预防，标为待确认',
        req: '档案关注化疗后 G-CSF 二级预防，以方案原文为准'
      })
    }

    /* ⑤ 招募状态字段 */
    var recOk = /RECRUITING|ENROLLING_BY_INVITATION|NOT_YET_RECRUITING|招募/i.test(status)
    var recClosed = /COMPLETED|TERMINATED|WITHDRAWN|SUSPENDED|完成|终止/i.test(status)
    out.push({
      state: recOk ? '✓' : (recClosed ? '✕' : '?'),
      label: '登记状态为在招/即将招募（未核实实际开组）',
      hard: false,
      got: status ? '快照状态字段：「' + status + '」（未核实，以官方登记页为准）' : '快照缺失招募状态（标为待确认，需核方案原文）',
      req: 'RECRUITING 或 NOT_YET_RECRUITING'
    })

    return out
  }

  function matchTrial(facts, prefs) {
    var list = items(facts, prefs)
    var hardFailed = list.some(function (x) { return x.hard && x.state === '✕' })
    var known = list.filter(function (x) { return x.state === '✓' || x.state === '✕' })
    var matched = known.filter(function (x) { return x.state === '✓' })
    var unknown = list.filter(function (x) { return x.state === '?' })
    var checkedCount = known.length
    var matchedCount = matched.length
    var unknownCount = unknown.length

    var pct = null
    var tier = '需补充信息'
    if (hardFailed) {
      pct = 0
      tier = '硬性条件不满足'
    } else if (checkedCount < 2) {
      pct = null
      tier = '需补充信息'
    } else {
      pct = Math.round((matchedCount / checkedCount) * 100)
      tier = pct >= 80 ? '字段都对得上' : '部分对得上'
    }

    return {
      pct: pct,
      tier: tier,
      matchedCount: matchedCount,
      checkedCount: checkedCount,
      unknownCount: unknownCount,
      items: list,
      snapshotNote: '登记字段符合度仅供核对，这不是入组资格，也不代表效果；登记状态未核实，以官方登记页与主诊医生为准（快照 2026-11-27）。'
    }
  }

  function matchAll(studies, prefs) {
    return (studies || []).map(function (s) {
      var res = matchTrial(s, prefs)
      return Object.assign({}, s, { match: res })
    })
  }

  global.TrialMatch = { items: items, matchTrial: matchTrial, matchAll: matchAll }
})(typeof window !== 'undefined' ? window : globalThis)
