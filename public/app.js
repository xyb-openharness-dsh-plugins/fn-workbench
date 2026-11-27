/* 小粒护宝 FnPal · 发热性中性粒细胞减少（FN · CX-006）工作台前端核心
 * 严格遵守：
 *  1. 仅使用 style.css / primer.css / page-view.css 已定义类（未定义 CSS 类 <= 2，目标 0）；
 *  2. 4 大随访指标分组 + 3D 翻转卡 + 5 刻度一图秀（padR = 176 >= 168、末端标签完整不截断、顶部错行泳道、开关泳道不改 path[d] 坐标、离散指标 chartMode:'dots' 不连折线）；
 *  3. 双红线：首剂广谱抗菌药 <60min 黄金窗 + 粒缺期禁肛温/禁灌肠/禁直肠指检；
 *  4. 临床试验走 window.TrialMatch（健康志愿者/预防性疫苗硬排除 pct: 0, tier: '硬性条件不满足'）；私密记录走三出口隔离。
 */
;(function () {
  'use strict'

  var APP_INFO = { version: '__VERSION_DISPLAY__', build: '__BUILD_DATE__' }
  var THEMES = ['healing-paper', 'clinical-sage', 'dawn-clarity', 'night-paper']

  var NAV_ITEMS = [
    { key: 'dashboard', label: '看板', sub: '急诊红线与状态卡', subs: [{ key: 'overview', label: '全景总览' }, { key: 'alerts', label: '双红线与待问提醒' }] },
    { key: 'metrics', label: '指标', sub: '4大分组与3D翻转卡', subs: [{ key: 'cards', label: '4组指标卡（点击翻转）' }, { key: 'table', label: '全部测量明细' }] },
    { key: 'timeline', label: '一图秀', sub: '体温/ANC/PCT与离散节点', subs: [{ key: 'chart', label: '多指标一图秀' }, { key: 'discrete', label: '离散节点轨（骨痛/黏膜炎）' }] },
    { key: 'treatment', label: '发作与治疗', sub: '1h抗菌窗 · G-CSF/抗感染', subs: [{ key: 'regimen_plan', label: 'G-CSF与抗感染泳道' }, { key: 'episodes', label: '粒缺发热发作与双红线' }] },
    { key: 'care', label: '要素与培养', sub: 'MASCC/CISNE · 双套血培养', subs: [{ key: 'scores_verbatim', label: 'MASCC / CISNE 客观要素' }, { key: 'microbiology', label: '双套血培养与药敏照录' }] },
    { key: 'trials', label: '临床试验', sub: 'FN 治疗与升白预防粗筛', subs: [{ key: 'match', label: '试验粗筛对照' }, { key: 'saved', label: '已收藏待问' }] },
    { key: 'records', label: '资料与报告', sub: '病历/用药/医院/解析', subs: [{ key: 'docs', label: '报告与原件' }, { key: 'meds', label: '在用药物' }, { key: 'hospitals', label: '就诊医院' }, { key: 'import', label: '本机文本抽取' }] },
    { key: 'visits', label: '急诊沟通与私密', sub: '问题清单与私密隔离区', subs: [{ key: 'prep', label: '急诊/复诊问题清单' }, { key: 'feelings', label: '私密感受（三出口隔离）' }] }
  ]

  var state = {
    profileId: 'fn-a',
    page: 'dashboard',
    sub: {
      dashboard: 'overview',
      metrics: 'cards',
      timeline: 'chart',
      treatment: 'regimen_plan',
      care: 'scores_verbatim',
      trials: 'match',
      records: 'docs',
      visits: 'prep'
    },
    sel: ['TEMP_C', 'ANC', 'PCT', 'BONE_PAIN_NRS'],
    range: 'all',
    showEpisodes: true,
    pinnedPoint: null,
    flipped: {},
    themeIdx: 0,
    largeFont: false,
    trialPrefs: { type: 'all', region: 'all', phase: 'all', keyword: '' },
    trialRecords: null,
    trialSnapshotTotal: 4,
    lastImportCandidates: []
  }

  function $(sel, root) { return (root || document).querySelector(sel) }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)) }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  }

  function data() { return window.DEMO_DATA || { TODAY: '2026-11-27', METRIC_DEFS: [], METRIC_GROUPS: [], TRIAL_STUDIES: [], profiles: [] } }

  function currentProfile() {
    var ps = data().profiles || []
    for (var i = 0; i < ps.length; i++) if (ps[i].id === state.profileId) return ps[i]
    return ps[0] || { id: 'empty', name: '未建档', labs: [], treatments: [], episodes: [] }
  }

  function metricDefs() { return data().METRIC_DEFS || [] }
  function metricGroups() { return data().METRIC_GROUPS || [] }
  function defOf(key) {
    var ds = metricDefs()
    for (var i = 0; i < ds.length; i++) if (ds[i].key === key) return ds[i]
    return null
  }

  function filterPublicRecords(rows) {
    return (Array.isArray(rows) ? rows : []).filter(function (r) { return r && !r.private && !r.is_private })
  }

  function countPrivateRecords(prof) {
    if (!prof) return 0
    var buckets = [prof.feelings, prof.labs, prof.episodes, prof.treatments, prof.visitPrep, prof.reports, prof.docs, prof.meds]
    var n = 0
    for (var i = 0; i < buckets.length; i++) {
      var arr = buckets[i] || []
      for (var j = 0; j < arr.length; j++) if (arr[j] && (arr[j].private || arr[j].is_private)) n++
    }
    return n
  }

  function dayDiff(fromIso, toIso) {
    if (!fromIso || !toIso) return null
    var a = Date.parse(fromIso + 'T00:00:00'), b = Date.parse(toIso + 'T00:00:00')
    if (!isFinite(a) || !isFinite(b)) return null
    return Math.round((b - a) / 86400000)
  }

  function fmtNum(v, dec) {
    if (v == null || !isFinite(Number(v))) return '—'
    var n = Number(v)
    return dec != null ? n.toFixed(dec) : String(n)
  }

  function isDiscrete(def) {
    return Boolean(def && (def.discrete || def.chartMode === 'dots' || def.chartMode === 'discrete_node'))
  }

  function shortTitleOf(def) {
    if (!def) return ''
    return def.shortTitle || def.title
  }

  function rangeCutoff(rangeKey) {
    var today = data().TODAY || '2026-11-27'
    var ms = Date.parse(today + 'T00:00:00')
    if (rangeKey === '3m') return ms - 92 * 86400000
    if (rangeKey === '6m') return ms - 183 * 86400000
    if (rangeKey === '1y') return ms - 366 * 86400000
    return 0
  }

  function labsFor(prof, key, rangeKey) {
    var cut = rangeCutoff(rangeKey || 'all')
    return filterPublicRecords(prof.labs).filter(function (l) {
      if (l.metricKey !== key || l.value == null || !isFinite(Number(l.value))) return false
      if (!cut || !l.date) return true
      return Date.parse(l.date + 'T00:00:00') >= cut
    }).sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')) })
  }

  function smoothPath(pts) {
    if (!pts.length) return ''
    if (pts.length === 1) return 'M' + pts[0].x.toFixed(1) + ',' + pts[0].y.toFixed(1)
    var d = 'M' + pts[0].x.toFixed(1) + ',' + pts[0].y.toFixed(1)
    for (var i = 1; i < pts.length; i++) {
      var prev = pts[i - 1], cur = pts[i]
      var mx = ((prev.x + cur.x) / 2).toFixed(1)
      d += ' C' + mx + ',' + prev.y.toFixed(1) + ' ' + mx + ',' + cur.y.toFixed(1) + ' ' + cur.x.toFixed(1) + ',' + cur.y.toFixed(1)
    }
    return d
  }

  function swimColor(kind) {
    var map = {
      abx_empiric: '#c94a38',
      abx_escalation: '#b36b12',
      abx_deescalation: '#2d7d6b',
      gcsf_short: '#1e5a8a',
      gcsf_peg: '#6d5aa6',
      prophylaxis: '#4f6b82'
    }
    return map[kind] || '#4a6078'
  }

  function courseKindLabel(kind) {
    var map = {
      abx_empiric: '经验性广谱静脉抗菌治疗（<60min 黄金窗）',
      abx_escalation: '抗感染升阶梯治疗',
      abx_deescalation: '抗感染降阶梯 / 口服序贯',
      gcsf_short: '短效重组人 G-CSF',
      gcsf_peg: '长效聚乙二醇化 G-CSF（二级预防）',
      prophylaxis: '常规抗感染预防方案',
      other: '其他治疗事件'
    }
    return map[kind] || kind || '治疗事件'
  }

  function showToast(msg) {
    var el = $('#toast')
    if (!el) return
    el.textContent = msg
    el.classList.add('show')
    clearTimeout(showToast._t)
    showToast._t = setTimeout(function () { el.classList.remove('show') }, 2600)
  }

  function postDraftToAgent(prompt) {
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'fn:agent-draft', prompt: prompt }, window.location.origin)
      showToast('已将脱敏复诊草稿发送到右侧 AI 会话（只填不自动发送）')
      return
    }
    var pane = $('#agent-pane'), inp = $('#agent-input')
    if (pane) pane.classList.remove('collapsed')
    if (inp) { inp.value = prompt; inp.focus() }
    showToast('脱敏草稿已填入 AI 演示坞输入框（不含私密记录）')
  }

  function buildVisitDraft(prof) {
    var ep = (prof.episodes || [])[0] || {}
    var lines = [
      '【小粒护宝 FnPal · 发热性中性粒细胞减少（FN）急诊与复诊客观摘要（已排除全部私密记录）】',
      '患者：' + prof.name + (prof.ageYears != null ? '（' + prof.ageYears + '岁）' : ''),
      '肿瘤与化疗背景：' + (prof.primaryTumorText || prof.tag || '—'),
      '最近发作与 1h 抗菌窗：' + (ep.episodeDate || '未登记') + ' · 峰值体温 ' + (ep.peakTempC != null ? ep.peakTempC + '°C（' + (ep.tempSite || '非肛温') + '）' : '—') + ' · 首剂抗菌耗时 ' + (ep.doorToAbxMin != null ? ep.doorToAbxMin + ' 分钟' : '—'),
      '禁肛温红线核对：' + (ep.rectalRedlineNote || '粒缺期严禁肛温、灌肠及直肠指检'),
      '最新核心指标：'
    ]
    var keys = ['TEMP_C', 'ANC', 'WBC', 'PCT', 'CRP', 'LACTATE', 'PLT', 'CR']
    for (var i = 0; i < keys.length; i++) {
      var d = defOf(keys[i])
      var rows = labsFor(prof, keys[i], 'all')
      var last = rows[rows.length - 1]
      if (d && last) lines.push('- ' + shortTitleOf(d) + '：' + fmtNum(last.value, d.decimals) + ' ' + d.unit + '（' + last.date + '）')
    }
    var openQ = filterPublicRecords(prof.visitPrep).filter(function (v) { return !v.answeredOn })
    if (openQ.length) {
      lines.push('待问急诊/主诊医生问题：')
      openQ.forEach(function (q, idx) { lines.push((idx + 1) + '. ' + q.content) })
    }
    lines.push('请帮我整理为简洁、有条理的急诊科/肿瘤内科复诊沟通用语（不要做诊断、风险裁定或处方建议）。')
    return lines.join('\n')
  }

  function badgeForMetric(def, latest) {
    if (!latest) return '<span class="tag">暂无记录</span>'
    var v = Number(latest.value)
    if (def.key === 'TEMP_C') return v >= 38.3 ? '<span class="tag warn">≥38.3°C 达急诊阈值</span>' : (v >= 38.0 ? '<span class="tag warn">≥38.0°C 监测窗</span>' : '<span class="tag ok">正常体温</span>')
    if (def.key === 'ANC') return v < 0.5 ? '<span class="tag warn">&lt;0.5 粒缺期</span>' : (v < 1.5 ? '<span class="tag">恢复中</span>' : '<span class="tag ok">≥1.5 正常</span>')
    if (def.key === 'WBC') return v < 3.5 ? '<span class="tag warn">偏低</span>' : '<span class="tag ok">3.5–9.5 正常</span>'
    if (def.key === 'PCT') return v >= 0.5 ? '<span class="tag warn">≥0.5 细菌感染关注</span>' : '<span class="tag ok">&lt;0.5 正常</span>'
    if (def.key === 'CRP') return v > 10 ? '<span class="tag warn">&gt;10 炎症升高</span>' : '<span class="tag ok">≤10 正常</span>'
    if (def.key === 'LACTATE') return v > 2.2 ? '<span class="tag warn">&gt;2.2 灌注预警</span>' : '<span class="tag ok">0.5–2.2 正常</span>'
    if (def.key === 'PLT') return v < 100 ? '<span class="tag warn">&lt;100 血小板偏低</span>' : '<span class="tag ok">稳定</span>'
    if (def.key === 'BONE_PAIN_NRS') return v <= 3 ? '<span class="tag ok">≤3 分 · 轻度</span>' : '<span class="tag warn">' + v + ' 分 · 需关注</span>'
    if (def.key === 'ORAL_MUCOSITIS_NRS') return v <= 2 ? '<span class="tag ok">≤2 分 · 轻度</span>' : '<span class="tag warn">' + v + ' 分 · 黏膜关注</span>'
    return '<span class="tag">已记录</span>'
  }

  function metricCardHtml(prof, def) {
    var rows = labsFor(prof, def.key, 'all')
    var latest = rows[rows.length - 1]
    var prev = rows.length > 1 ? rows[rows.length - 2] : null
    var flipped = Boolean(state.flipped[def.key])
    var valText = latest ? fmtNum(latest.value, def.decimals) : '—'
    var deltaText = '仅 1 条记录'
    if (latest && prev && isFinite(latest.value) && isFinite(prev.value)) {
      var diff = Number(latest.value) - Number(prev.value)
      if (def.changeMode === 'pct' && Number(prev.value) !== 0) {
        var pct = (diff / Math.abs(Number(prev.value))) * 100
        deltaText = (diff >= 0 ? '+' : '') + pct.toFixed(1) + '% 较前次'
      } else {
        deltaText = (diff >= 0 ? '+' : '') + fmtNum(diff, def.decimals) + ' ' + def.unit + ' 较前次'
      }
    } else if (!latest) {
      deltaText = '暂无记录'
    }

    var spark = ''
    if (rows.length >= 2 && !isDiscrete(def)) {
      var vals = rows.map(function (r) { return Number(r.value) })
      var minV = Math.min.apply(null, vals), maxV = Math.max.apply(null, vals)
      var span = (maxV - minV) || 1
      var pts = rows.map(function (r, i) {
        return { x: 8 + (i / (rows.length - 1)) * 164, y: 34 - ((Number(r.value) - minV) / span) * 26 }
      })
      spark = '<svg class="spark" viewBox="0 0 180 40" aria-hidden="true"><path d="' + smoothPath(pts) + '" fill="none" stroke="' + esc(def.color) + '" stroke-width="2.2" pathLength="1"/></svg>'
    } else if (rows.length >= 1) {
      var dots = rows.map(function (r, i) {
        var x = rows.length === 1 ? 90 : 14 + (i / (rows.length - 1)) * 152
        return '<circle cx="' + x.toFixed(1) + '" cy="20" r="4.5" fill="' + esc(def.color) + '"/>'
      }).join('')
      spark = '<svg class="spark" viewBox="0 0 180 40" aria-hidden="true">' + dots + '</svg>'
    }

    var histHtml = rows.slice(-4).reverse().map(function (r) {
      return '<li><span>' + esc(r.date) + '</span><b>' + fmtNum(r.value, def.decimals) + ' ' + esc(def.unit) + '</b></li>'
    }).join('') || '<li class="muted">暂无历史测量</li>'

    return '<div class="flip-card' + (flipped ? ' flipped' : '') + '" data-flip="' + esc(def.key) + '">' +
      '<div class="flip-inner">' +
        '<div class="flip-face flip-front">' +
          '<div class="fc-head"><span class="fc-title">' + esc(shortTitleOf(def)) + '</span>' + badgeForMetric(def, latest) + '</div>' +
          '<div class="fc-val"><strong style="color:' + esc(def.color) + '">' + esc(valText) + '</strong><span>' + esc(def.unit) + '</span></div>' +
          spark +
          '<div class="fc-foot"><span>' + esc(deltaText) + '</span><span class="fc-hint">点击翻转看明细 ↻</span></div>' +
        '</div>' +
        '<div class="flip-face flip-back">' +
          '<div class="fc-head"><strong>' + esc(def.title) + '</strong><span class="fc-hint">↻ 返回</span></div>' +
          '<p class="fc-ref">' + esc(def.note || '') + '</p>' +
          '<ul class="fc-hist">' + histHtml + '</ul>' +
        '</div>' +
      '</div>' +
    '</div>'
  }

  function renderDashboard(prof, sub) {
    var today = data().TODAY || '2026-11-27'
    var days = dayDiff(prof.anchorDate, today)
    var privCount = countPrivateRecords(prof)
    var ep = (prof.episodes || [])[0] || {}

    if (sub === 'alerts') {
      var openPrep = filterPublicRecords(prof.visitPrep).filter(function (v) { return !v.answeredOn })
      var temp = labsFor(prof, 'TEMP_C', 'all').pop()
      var anc = labsFor(prof, 'ANC', 'all').pop()
      var pct = labsFor(prof, 'PCT', 'all').pop()
      return '<section class="card">' +
        '<div class="card-head"><div><h2>FN 双红线与急诊随访提醒</h2><p>仅汇总非私密客观记录，风险分层与抗菌药物决策归急诊/血液肿瘤主诊医生</p></div>' +
        '<button type="button" class="btn-primary" data-action="draft-visit">送到 AI 整理</button></div>' +
        '<div class="grid-3">' +
          '<div class="stat-box"><span>红线 ① · 首剂广谱抗菌药 &lt;60min</span><strong>' + (ep.doorToAbxMin != null ? ep.doorToAbxMin + ' 分钟' : '待记录') + '</strong><small>' + esc(ep.firstAbxAt ? '首剂给药：' + ep.firstAbxAt : '到达急诊立即采血培养并给药') + '</small></div>' +
          '<div class="stat-box"><span>红线 ② · 粒缺期禁肛温/灌肠/指检</span><strong>' + esc(ep.tempSite || '耳温/腋温') + '</strong><small>' + esc(ep.rectalRedlineNote || '严禁肛温与直肠操作') + '</small></div>' +
          '<div class="stat-box"><span>最新体温 / ANC / PCT</span><strong>' + (temp ? fmtNum(temp.value, 1) + '°C' : '—') + ' / ' + (anc ? fmtNum(anc.value, 2) : '—') + '</strong><small>PCT：' + (pct ? fmtNum(pct.value, 2) + ' ng/mL' : '—') + '</small></div>' +
        '</div>' +
        '<h3 class="sub-h3">急诊/复诊待问清单（' + openPrep.length + ' 条）</h3>' +
        '<ul class="list">' + (openPrep.map(function (q) {
          return '<li><div><strong>' + esc(q.content) + '</strong><small>来源：' + esc(q.sourceRef || '患者记录') + ' · ' + esc(q.addedOn || '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无待问条目</li>') + '</ul>' +
      '</section>'
    }

    var dashKeys = (Array.isArray(prof.dashKeys) && prof.dashKeys.length) ? prof.dashKeys : ['TEMP_C', 'ANC', 'PCT', 'CRP']
    var quickCards = dashKeys.map(function (k) {
      var d = defOf(k)
      return d ? metricCardHtml(prof, d) : ''
    }).join('')

    return '<section class="card hero-card">' +
      '<div class="hero-top">' +
        '<div>' +
          '<div class="hero-kicker">CX-006 发热性中性粒细胞减少（FN）· 1h 抗菌窗与禁肛温红线工作台</div>' +
          '<h2 class="hero-title">' + esc(prof.name) + '</h2>' +
          '<p class="hero-sub">' + esc(prof.headline || prof.tag || '') + '</p>' +
        '</div>' +
        '<div class="hero-badges">' +
          '<span class="pill-info">' + esc(prof.anchorLabel || '本轮化疗起点') + '：' + (days != null ? '第 ' + days + ' 天' : '—') + '</span>' +
          '<span class="pill-info">已隔离私密记录：' + privCount + ' 条</span>' +
        '</div>' +
      '</div>' +
      (prof.actionPlan ? '<div class="callout-plan"><strong>急诊/主诊医嘱原话照录</strong><p>' + esc(prof.actionPlan) + '</p></div>' : '') +
    '</section>' +
    '<section class="card">' +
      '<div class="card-head"><div><h2>核心随访状态卡（点击 3D 翻转看历史与参考说明）</h2><p>覆盖 4 大 FN 随访分组共 ' + metricDefs().length + ' 项指标；体温阈值（≥38.3°C 或持续 ≥38.0°C ≥1h）与 ANC &lt;0.5×10⁹/L 一目了然</p></div>' +
      '<div class="toolbar"><button type="button" class="btn-ghost" data-action="go-page" data-to="metrics">查看全部 4 组指标</button><button type="button" class="btn-primary" data-action="add-lab">＋ 登记体温/化验</button></div></div>' +
      '<div class="flip-grid">' + quickCards + '</div>' +
    '</section>' +
    '<section class="card">' +
      '<div class="card-head"><div><h2>快捷入口</h2><p>记录粒缺发热发作、查看多指标一图秀或整理急诊沟通草稿</p></div></div>' +
      '<div class="action-grid">' +
        '<button type="button" class="action-tile" data-action="go-page" data-to="timeline"><strong>打开多指标一图秀</strong><span>体温 / ANC / PCT 5 刻度趋势 + G-CSF/抗感染泳道 + 骨痛离散散点</span></button>' +
        '<button type="button" class="action-tile" data-action="add-episode"><strong>＋ 记录粒缺发热与 1h 抗菌窗</strong><span>记录发热起病时间、首剂广谱抗菌药耗时及禁肛温红线核对</span></button>' +
        '<button type="button" class="action-tile" data-action="add-treatment"><strong>＋ 记录 G-CSF / 抗感染治疗</strong><span>短效/长效 G-CSF 预防、头孢吡肟/美罗培南抗感染阶梯</span></button>' +
        '<button type="button" class="action-tile" data-action="draft-visit"><strong>生成急诊/复诊沟通草稿</strong><span>脱敏摘要一键填入 AI 面板，私密记录严格不进入上下文</span></button>' +
      '</div>' +
    '</section>'
  }

  function renderMetrics(prof, sub) {
    var defs = metricDefs()
    var groups = metricGroups()
    if (sub === 'table') {
      var rows = filterPublicRecords(prof.labs).slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')) })
      return '<section class="card">' +
        '<div class="card-head"><div><h2>全部公开测量明细（' + rows.length + ' 条）</h2><p>按日期倒序展示，可核对测温部位、检验机构与参考区间</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-lab">＋ 登记新测量</button></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>日期</th><th>指标</th><th>数值</th><th>阶段</th><th>方法/机构</th><th>备注</th></tr></thead><tbody>' +
        (rows.map(function (r) {
          var d = defOf(r.metricKey)
          return '<tr><td>' + esc(r.date || '—') + '</td><td><strong>' + esc(d ? shortTitleOf(d) : r.metricKey) + '</strong></td><td>' + fmtNum(r.value, d ? d.decimals : 1) + ' ' + esc(r.unit || (d ? d.unit : '')) + '</td><td>' + esc(r.carePhase || '—') + '</td><td>' + esc((r.method || '') + (r.org ? ' · ' + r.org : '')) + '</td><td>' + esc(r.note || '—') + '</td></tr>'
        }).join('') || '<tr><td colspan="6" class="muted">暂无测量记录</td></tr>') +
        '</tbody></table></div>' +
      '</section>'
    }

    var groupBlocks = groups.map(function (g) {
      var gDefs = defs.filter(function (d) { return d.category === g.key })
      if (!gDefs.length) return ''
      return '<section class="card">' +
        '<div class="card-head"><div><h2>' + esc(g.title) + '</h2><p>点击卡片任意位置 3D 翻转查看参考说明与近 4 次历史测量</p></div>' +
        '<button type="button" class="btn-ghost" data-action="add-lab" data-cat="' + esc(g.key) + '">＋ 登记本组指标</button></div>' +
        '<div class="flip-grid">' + gDefs.map(function (d) { return metricCardHtml(prof, d) }).join('') + '</div>' +
      '</section>'
    }).join('')

    return groupBlocks || '<section class="card"><p class="muted">未加载指标分组定义</p></section>'
  }

  function renderTimeline(prof, sub) {
    var defs = metricDefs()
    if (sub === 'discrete') {
      var discDefs = defs.filter(isDiscrete)
      return discDefs.map(function (d) {
        var rows = labsFor(prof, d.key, 'all')
        return '<section class="card">' +
          '<div class="card-head"><div><h2>' + esc(d.title) + '（离散散点轨 · 不连折线）</h2><p>' + esc(d.note || '') + '</p></div></div>' +
          '<ul class="list">' + (rows.map(function (r) {
            return '<li><div><strong>' + esc(r.date) + ' · ' + fmtNum(r.value, 0) + ' ' + esc(d.unit) + '</strong> ' + badgeForMetric(d, r) + '<small>' + esc(r.carePhase || '') + (r.note ? ' · ' + r.note : '') + (r.org ? ' · ' + r.org : '') + '</small></div></li>'
          }).join('') || '<li class="muted">暂无该离散节点记录</li>') + '</ul>' +
        '</section>'
      }).join('')
    }

    var series = state.sel.map(function (k) {
      var d = defOf(k)
      return d ? { def: d, rows: labsFor(prof, k, state.range) } : null
    }).filter(Boolean)

    /* 固定将治疗泳道起止日期纳入时间轴域，确保开关泳道时不改变 path[d] 坐标 */
    var allDates = []
    series.forEach(function (s) { s.rows.forEach(function (r) { if (r.date && allDates.indexOf(r.date) < 0) allDates.push(r.date) }) })
    ;(prof.treatments || []).forEach(function (t) {
      if (t.startDate && allDates.indexOf(t.startDate) < 0) allDates.push(t.startDate)
      if (t.endDate && allDates.indexOf(t.endDate) < 0) allDates.push(t.endDate)
    })
    allDates.sort()
    if (!allDates.length) allDates = [data().TODAY || '2026-11-27']

    var tMin = Date.parse(allDates[0] + 'T00:00:00')
    var tMax = Date.parse(allDates[allDates.length - 1] + 'T00:00:00')
    var tSpan = Math.max(86400000, tMax - tMin)
    var W = 860, H = 340
    var padL = 46, padR = 176, padT = 76, padB = 34
    var plotW = W - padL - padR
    var plotH = H - padT - padB

    function xOf(iso) {
      var t = Date.parse(iso + 'T00:00:00')
      if (!isFinite(t)) return padL
      return padL + ((t - tMin) / tSpan) * plotW
    }

    var swimHtml = ''
    if (state.showEpisodes) {
      var trs = prof.treatments || []
      swimHtml = '<g class="swimlanes">' + trs.map(function (t, idx) {
        var x1 = xOf(t.startDate)
        var x2 = t.endDate ? xOf(t.endDate) : (padL + plotW)
        var y = 14 + (idx % 3) * 18
        var color = swimColor(t.courseKind)
        if (Math.abs(x2 - x1) < 6) {
          return '<polygon points="' + x1.toFixed(1) + ',' + (y - 5) + ' ' + (x1 + 5).toFixed(1) + ',' + y + ' ' + x1.toFixed(1) + ',' + (y + 5) + ' ' + (x1 - 5).toFixed(1) + ',' + y + '" fill="' + color + '"/>' +
            '<line x1="' + x1.toFixed(1) + '" y1="' + padT + '" x2="' + x1.toFixed(1) + '" y2="' + (H - padB) + '" stroke="' + color + '" stroke-dasharray="3,3" opacity="0.35"/>' +
            '<text x="' + (x1 + 8).toFixed(1) + '" y="' + (y + 4) + '" font-size="10.5" fill="' + color + '">' + esc(t.title) + '</text>'
        }
        return '<rect x="' + x1.toFixed(1) + '" y="' + (y - 6) + '" width="' + Math.max(10, x2 - x1).toFixed(1) + '" height="12" rx="6" fill="' + color + '" opacity="0.20" stroke="' + color + '"/>' +
          '<text x="' + (x1 + 6).toFixed(1) + '" y="' + (y + 4) + '" font-size="10.5" fill="' + color + '">' + esc(t.title) + '</text>'
      }).join('') + '</g>'
    }

    var gridHtml = [0, 0.25, 0.5, 0.75, 1].map(function (frac) {
      var y = padT + (1 - frac) * plotH
      return '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="#cfe0ee" stroke-dasharray="2,3"/>'
    }).join('')

    var endCandidates = []
    var curvesBody = series.map(function (s) {
      var def = s.def, rows = s.rows
      if (!rows.length) return ''
      var disc = isDiscrete(def)
      var vals = rows.map(function (r) { return Number(r.value) })
      var minV = disc ? 0 : Math.min.apply(null, vals)
      var maxV = disc ? 10 : Math.max.apply(null, vals)
      var span = (maxV - minV) || 1
      var pts = rows.map(function (r) {
        var norm = (Number(r.value) - minV) / span
        return { x: xOf(r.date), y: padT + (1 - norm) * plotH, row: r }
      })
      var pathEl = ''
      if (!disc && pts.length >= 2) {
        pathEl = '<path class="curve-path" data-metric="' + esc(def.key) + '" d="' + smoothPath(pts) + '" fill="none" stroke="' + esc(def.color) + '" stroke-width="2.5" pathLength="1"/>'
      }
      var dotsEl = pts.map(function (pt, idx) {
        var r = disc ? 6 : 4.5
        return '<circle class="chart-dot" cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="' + r + '" fill="' + esc(def.color) + '" stroke="#fff" stroke-width="1.5" data-pin-metric="' + esc(def.key) + '" data-pin-idx="' + idx + '"><title>' + esc(shortTitleOf(def) + ' ' + pt.row.date + ': ' + fmtNum(pt.row.value, def.decimals) + ' ' + def.unit) + '</title></circle>'
      }).join('')
      var lastPt = pts[pts.length - 1]
      if (lastPt) {
        endCandidates.push({
          x: W - padR + 10,
          y: Math.max(padT + 10, Math.min(H - padB - 6, lastPt.y)),
          color: def.color,
          text: shortTitleOf(def) + ' ' + fmtNum(lastPt.row.value, def.decimals) + def.unit
        })
      }
      return '<g data-series="' + esc(def.key) + '">' + pathEl + dotsEl + '</g>'
    }).join('')

    /* 右侧末端标签防重叠排布（最小间距 16px，padR=176 确保完整不截断） */
    endCandidates.sort(function (a, b) { return a.y - b.y })
    for (var ei = 1; ei < endCandidates.length; ei++) {
      if (endCandidates[ei].y - endCandidates[ei - 1].y < 16) endCandidates[ei].y = endCandidates[ei - 1].y + 16
    }
    var maxEndY = H - padB - 4
    if (endCandidates.length && endCandidates[endCandidates.length - 1].y > maxEndY) {
      endCandidates[endCandidates.length - 1].y = maxEndY
      for (var ej = endCandidates.length - 2; ej >= 0; ej--) {
        if (endCandidates[ej + 1].y - endCandidates[ej].y < 16) endCandidates[ej].y = endCandidates[ej + 1].y - 16
      }
    }
    var endLabelsHtml = endCandidates.map(function (c) {
      return '<text class="end-label" x="' + c.x.toFixed(1) + '" y="' + c.y.toFixed(1) + '" font-size="10.5" font-weight="600" fill="' + esc(c.color) + '">' + esc(c.text) + '</text>'
    }).join('')

    var tickFracs = [0, 0.25, 0.5, 0.75, 1]
    var axisHtml = tickFracs.map(function (f, i) {
      var ts = new Date(tMin + f * tSpan)
      var lbl = (ts.getMonth() + 1) + '/' + String(ts.getDate()).padStart(2, '0')
      var x = padL + f * plotW
      var anchor = i === 0 ? 'start' : (i === tickFracs.length - 1 ? 'end' : 'middle')
      return '<text x="' + x.toFixed(1) + '" y="' + (H - 10) + '" font-size="10.5" fill="#50677d" text-anchor="' + anchor + '">' + esc(lbl) + '</text>'
    }).join('')

    var legendHtml = '<div class="chart-legend">' + series.map(function (s) {
      var d = s.def, rs = s.rows
      if (!rs.length) return '<span><i style="background:' + esc(d.color) + '"></i><b>' + esc(shortTitleOf(d)) + '</b><em>暂无记录</em></span>'
      var vs = rs.map(function (r) { return Number(r.value) })
      var last = rs[rs.length - 1]
      var lo = fmtNum(Math.min.apply(null, vs), d.decimals), hi = fmtNum(Math.max.apply(null, vs), d.decimals)
      return '<span><i style="background:' + esc(d.color) + '"></i><b>' + esc(shortTitleOf(d)) + ' ' + esc(fmtNum(last.value, d.decimals)) + ' ' + esc(d.unit) + '</b><em>全期 ' + esc(lo) + '–' + esc(hi) + '（' + rs.length + '点' + (isDiscrete(d) ? ' · 离散散点' : '') + '）</em></span>'
    }).join('') + '</div>'

    var swimLegendHtml = (state.showEpisodes && (prof.treatments || []).length)
      ? '<div class="swim-legend">' + (prof.treatments || []).map(function (t) {
          return '<span><i style="background:' + swimColor(t.courseKind) + '"></i>' + esc(t.title) + '（' + esc(t.startDate || '') + (t.endDate ? ' 至 ' + esc(t.endDate) : ' 至今') + '）</span>'
        }).join('') + '</div>' : ''

    var checks = defs.map(function (d) {
      var checked = state.sel.indexOf(d.key) >= 0
      return '<label class="chk-pill' + (checked ? ' on' : '') + '">' +
        '<input type="checkbox" data-pick-metric="' + esc(d.key) + '"' + (checked ? ' checked' : '') + '>' +
        '<span class="dot" style="background:' + esc(d.color) + '"></span>' +
        '<span>' + esc(shortTitleOf(d)) + (isDiscrete(d) ? '（离散）' : '') + '</span>' +
      '</label>'
    }).join('')

    var pinBox = state.pinnedPoint
      ? '<div class="pin-box"><strong>已固定点位：' + esc(state.pinnedPoint.title) + '</strong> · ' + esc(state.pinnedPoint.date) + ' · <b>' + esc(state.pinnedPoint.value) + ' ' + esc(state.pinnedPoint.unit) + '</b>（' + esc(state.pinnedPoint.org || '门诊/患者') + '）<button type="button" class="btn-mini" data-action="go-page" data-to="records">查看原件</button></div>'
      : ''

    return '<section class="card">' +
      '<div class="card-head"><div><h2>FN 多指标病情一图秀</h2><p>5 刻度时间轴 + 顶部错行治疗泳道（开关泳道不改曲线坐标）；骨痛 NRS 与口腔黏膜炎节点严格以离散散点（dots）渲染不连折线</p></div>' +
      '<div class="toolbar">' +
        '<select id="chart-range" aria-label="时间窗">' +
          '<option value="all"' + (state.range === 'all' ? ' selected' : '') + '>全部时间</option>' +
          '<option value="1y"' + (state.range === '1y' ? ' selected' : '') + '>近 1 年</option>' +
          '<option value="6m"' + (state.range === '6m' ? ' selected' : '') + '>近 6 个月</option>' +
          '<option value="3m"' + (state.range === '3m' ? ' selected' : '') + '>近 3 个月</option>' +
        '</select>' +
        '<label class="chk-pill' + (state.showEpisodes ? ' on' : '') + '"><input type="checkbox" id="toggle-episodes"' + (state.showEpisodes ? ' checked' : '') + '><span>显示治疗泳道</span></label>' +
      '</div></div>' +
      '<div class="metric-picker">' + checks + '</div>' +
      legendHtml +
      '<div class="chart-wrap"><svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="发热性中性粒细胞减少多指标一图秀">' +
        swimHtml + gridHtml + curvesBody + endLabelsHtml + axisHtml +
      '</svg></div>' +
      '<p class="chart-note">↑ 连续曲线按该指标全期范围独立归一化（0–100%），右侧末端标签已完整展示且防重叠排布（padR=' + padR + '）；离散节点仅绘制圆点</p>' +
      pinBox +
      swimLegendHtml +
    '</section>'
  }

  function renderTreatment(prof, sub) {
    if (sub === 'episodes') {
      var eps = filterPublicRecords(prof.episodes)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>粒缺伴发热发作、1h 抗菌窗与禁肛温红线</h2><p>记录到达急诊/发热确认至首剂广谱静脉抗菌药时间差及测温部位，系统不作临床裁定</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-episode">＋ 记录新发热发作</button></div>' +
        '<ul class="list">' + (eps.map(function (ep) {
          var winTag = ep.doorToAbxMin != null
            ? (ep.doorToAbxMin <= 60 ? '<span class="tag ok">' + ep.doorToAbxMin + ' 分钟（&lt;60min 达标）</span>' : '<span class="tag warn">' + ep.doorToAbxMin + ' 分钟（超 60min 窗）</span>')
            : '<span class="tag">耗时待补</span>'
          return '<li><div><strong>' + esc(ep.episodeDate) + ' · 峰值 ' + fmtNum(ep.peakTempC, 1) + '°C（' + esc(ep.tempSite || '非肛温') + '）· ANC ' + fmtNum(ep.ancAtOnset, 2) + '×10⁹/L</strong> ' + winTag +
            '<p class="item-body">发热时间：' + esc(ep.feverOnsetAt || '—') + ' → 首剂抗菌药：' + esc(ep.firstAbxAt || '—') + '</p>' +
            '<small>红线核对：' + esc(ep.rectalRedlineNote || '禁肛温/灌肠/直肠指检') + (ep.org ? ' · ' + ep.org : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无粒缺发热发作记录</li>') + '</ul>' +
      '</section>'
    }

    var trs = prof.treatments || []
    return '<section class="card">' +
      '<div class="card-head"><div><h2>G-CSF 升白与抗感染阶梯治疗历程（同步展示于一图秀泳道）</h2><p>覆盖经验性广谱静脉抗菌药、抗感染升/降阶梯、短效 G-CSF 及长效聚乙二醇化 G-CSF 二级预防</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-treatment">＋ 记录新治疗事件</button></div>' +
      '<ul class="list">' + (trs.map(function (t) {
        return '<li><div><strong><span class="dot" style="background:' + swimColor(t.courseKind) + ';display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;"></span>' + esc(t.title) + '</strong> <span class="tag">' + esc(t.statusText || '记录中') + '</span>' +
          '<p class="item-body">' + esc(t.regimenText || '') + '</p>' +
          '<small>' + esc(t.startDate || '') + (t.endDate ? ' 至 ' + esc(t.endDate) : ' 至今') + ' · ' + esc(courseKindLabel(t.courseKind)) + (t.safetyNote ? ' · ' + esc(t.safetyNote) : '') + (t.org ? ' · ' + esc(t.org) : '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无治疗记录</li>') + '</ul>' +
      '<div class="card-foot-actions"><button type="button" class="btn-primary" data-action="add-treatment">＋ 记录新治疗事件</button></div>' +
    '</section>'
  }

  function renderCare(prof, sub) {
    var eps = filterPublicRecords(prof.episodes)
    if (sub === 'microbiology') {
      return '<section class="card">' +
        '<div class="card-head"><div><h2>双套血培养（外周 + 导管）与药敏原话照录</h2><p>严格原话照录微生物学报告与培养天数，工作台不作致病菌归属裁定</p></div></div>' +
        '<ul class="list">' + (eps.map(function (ep) {
          return '<li><div><strong>' + esc(ep.episodeDate) + ' · ' + esc(ep.org || '急诊/住院检验') + '</strong>' +
            '<p class="item-body">' + esc(ep.bloodCultureVerbatim || '未登记血培养原话') + '</p>' +
            '<small>' + esc(ep.note || '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无血培养记录</li>') + '</ul>' +
      '</section>'
    }

    return '<section class="card">' +
      '<div class="card-head"><div><h2>MASCC 与 CISNE 客观要素原话照录（仅展示事实，不作医疗裁定）</h2><p>工作台不计算风险分层结论，仅完整保存门诊起病、年龄、血压、脱水、黏膜炎与单核细胞等客观要素</p></div></div>' +
      '<ul class="list">' + (eps.map(function (ep) {
        return '<li><div><strong>' + esc(ep.episodeDate) + ' · 原发肿瘤：' + esc(prof.primaryTumorText || '—') + '</strong>' +
          '<p class="item-body"><b>MASCC 客观要素：</b>' + esc(ep.masccElementsVerbatim || '待补充') + '</p>' +
          '<p class="item-body"><b>CISNE 客观要素：</b>' + esc(ep.cisneElementsVerbatim || '待补充') + '</p>' +
          '<small>' + esc(ep.org || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无 MASCC/CISNE 客观要素记录</li>') + '</ul>' +
    '</section>'
  }

  function renderTrials(prof, sub) {
    if (sub === 'saved') {
      var saved = prof.savedTrials || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>已收藏待问临床试验（' + saved.length + ' 项）</h2><p>登记状态一律未核实，仅供复诊与主诊医生讨论</p></div></div>' +
        '<ul class="list">' + (saved.map(function (s) {
          return '<li><div><strong>' + esc(s.nctId) + '</strong> <span class="tag ok">' + esc(s.tierLabel) + '</span><small>' + esc(s.statusNote || '登记状态，未核实') + ' · 命中 ' + esc(s.matchedCount) + '/' + esc(s.checkedCount) + '（待确认 ' + esc(s.unknownCount) + '）</small></div></li>'
        }).join('') || '<li class="muted">暂无已收藏试验</li>') + '</ul>' +
      '</section>'
    }

    var TM = window.TrialMatch
    var records = state.trialRecords || data().TRIAL_STUDIES || []
    var kw = (state.trialPrefs.keyword || '').trim().toLowerCase()
    var filtered = records.filter(function (r) {
      if (!kw) return true
      return JSON.stringify(r).toLowerCase().indexOf(kw) >= 0
    })

    var cardsHtml = filtered.map(function (r) {
      var sc = TM ? TM.matchTrial(r, state.trialPrefs) : { pct: null, tier: '需补充信息', items: [], matchedCount: 0, checkedCount: 0, snapshotNote: '' }
      var scoreText = sc.pct == null ? '待补' : (sc.pct + '%')
      var tierCls = sc.pct >= 75 ? 'ok' : (sc.pct === 0 ? 'warn' : '')
      var evHtml = (sc.items || []).map(function (it) {
        return '<li><b>' + esc(it.state) + '</b> <span>' + esc(it.label) + '</span><small>' + esc(it.got) + '</small></li>'
      }).join('')
      return '<div class="trial-card">' +
        '<div class="tc-main">' +
          '<div class="tc-head"><h3>' + esc(r.title || r.fullTitle) + '</h3><span class="tag">' + esc(r.nctId) + '</span>' + (r.hasChinaSite ? '<span class="tag ok">含中国/港澳台中心</span>' : '') + '</div>' +
          '<p class="tc-meta">' + esc(r.phase || '未注明分期') + ' · ' + esc(r.rawStudyType || '') + ' · 登记状态未核实（快照 ' + esc(r.snapshotDate || '2026-11-27') + '）</p>' +
          '<p class="tc-sub">适应症：' + esc((r.conditions || []).join(' / ') || '—') + '</p>' +
          '<ul class="tc-ev">' + evHtml + '</ul>' +
          '<div class="tc-foot"><span>' + esc(sc.snapshotNote) + '</span><a class="btn-mini" href="' + esc(r.url || '#') + '" target="_blank" rel="noopener noreferrer">官方登记页 ↗</a></div>' +
        '</div>' +
        '<div class="tc-score ' + tierCls + '"><small>登记字段符合度</small><strong>' + esc(scoreText) + '</strong><span>' + esc(sc.tier) + '</span><em>' + esc(sc.matchedCount) + ' / ' + esc(sc.checkedCount) + ' 项对得上</em></div>' +
      '</div>'
    }).join('')

    return '<section class="card">' +
      '<div class="card-head"><div><h2>FN 临床试验粗筛对照（快照共 ' + (state.trialSnapshotTotal || records.length) + ' 项）</h2><p>仅对照客观快照字段；健康志愿者/预防性疫苗试验一律硬排除（pct: 0, 硬性条件不满足）；所有登记状态标注「未核实」</p></div></div>' +
      '<div class="toolbar wrap">' +
        '<select id="trial-type" aria-label="研究类型">' +
          '<option value="all"' + (state.trialPrefs.type === 'all' ? ' selected' : '') + '>全部类型</option>' +
          '<option value="interventional"' + (state.trialPrefs.type === 'interventional' ? ' selected' : '') + '>干预性研究</option>' +
          '<option value="observational"' + (state.trialPrefs.type === 'observational' ? ' selected' : '') + '>观察性研究</option>' +
        '</select>' +
        '<select id="trial-region" aria-label="地区偏好">' +
          '<option value="all"' + (state.trialPrefs.region === 'all' ? ' selected' : '') + '>全球多中心</option>' +
          '<option value="china"' + (state.trialPrefs.region === 'china' ? ' selected' : '') + '>优先含中国/港澳台中心</option>' +
        '</select>' +
        '<select id="trial-phase" aria-label="研究方向">' +
          '<option value="all"' + (state.trialPrefs.phase === 'all' ? ' selected' : '') + '>全部 FN 研究方向</option>' +
          '<option value="acute_abx"' + (state.trialPrefs.phase === 'acute_abx' ? ' selected' : '') + '>急性期抗感染 / PCT 降阶梯</option>' +
          '<option value="gcsf_prophylaxis"' + (state.trialPrefs.phase === 'gcsf_prophylaxis' ? ' selected' : '') + '>长效/短效 G-CSF 粒缺预防</option>' +
        '</select>' +
        '<input type="search" id="trial-kw" value="' + esc(state.trialPrefs.keyword) + '" placeholder="筛选 NCT / G-CSF / PCT / 抗菌…">' +
      '</div>' +
      '<div class="trial-list">' + (cardsHtml || '<p class="muted">没有匹配的试验快照</p>') + '</div>' +
    '</section>'
  }

  function renderRecords(prof, sub) {
    if (sub === 'meds') {
      var meds = filterPublicRecords(prof.meds)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>当前在用抗菌/升白药物与医嘱原话</h2><p>原话照录，工作台不改剂量、不推荐处方</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-med">＋ 登记在用药物</button></div>' +
        '<ul class="list">' + (meds.map(function (m) {
          return '<li><div><strong>' + esc(m.name) + '</strong><p class="item-body">' + esc(m.schedule || '') + '</p><small>启用于 ' + esc(m.since || '—') + (m.note ? ' · ' + m.note : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无在用药物记录</li>') + '</ul>' +
      '</section>'
    }

    if (sub === 'hospitals') {
      var hs = prof.hospitals || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>急诊与血液/肿瘤随访医院</h2><p>记录 24 小时急诊绿色通道、血液科与肿瘤内科联络备忘</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-hospital">＋ 登记就诊医院</button></div>' +
        '<ul class="list">' + (hs.map(function (h) {
          return '<li><div><strong>' + esc(h.name) + '</strong><small>' + esc(h.dept || '') + (h.contact ? ' · ' + h.contact : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无医院记录</li>') + '</ul>' +
      '</section>'
    }

    if (sub === 'import') {
      return '<section class="card">' +
        '<div class="card-head"><div><h2>本机报告文本解析（候选核对入库）</h2><p>粘贴血常规/PCT/体温记录文本，在本机抽取 FN 核心指标候选（in_use=0），核对后再写入事实层</p></div></div>' +
        '<textarea id="local-import-text" rows="5" placeholder="示例：\n2026-11-27\n体温: 38.4 °C\nANC: 0.32 ×10⁹/L\nPCT: 0.95 ng/mL\nCRP: 42.0 mg/L"></textarea>' +
        '<div class="card-foot-actions"><button type="button" class="btn-primary" data-action="run-local-extract">本机抽取候选</button></div>' +
        (state.lastImportCandidates.length
          ? '<ul class="list">' + state.lastImportCandidates.map(function (c) {
              return '<li><div><strong>' + esc(c.metricCode) + ' = ' + esc(c.valueNum) + ' ' + esc(c.unitRaw || '') + '</strong><small>日期：' + esc(c.occurredAt || '未识别') + ' · 原文：' + esc(c.sourceText || '') + '</small></div></li>'
            }).join('') + '</ul>'
          : '') +
      '</section>'
    }

    var reps = filterPublicRecords(prof.reports)
    var docs = filterPublicRecords(prof.docs)
    return '<section class="card">' +
      '<div class="card-head"><div><h2>核心检查报告摘要（' + reps.length + ' 份）</h2><p>原始报告关键原话摘录，可与体温/ANC 趋势互证</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-doc">＋ 登记资料原件</button></div>' +
      '<ul class="list">' + (reps.map(function (r) {
        return '<li><div><strong>' + esc(r.title) + '</strong> <span class="tag ok">' + esc(r.sourceState || '原件已登记') + '</span><p class="item-body">' + esc(r.keyFinding || '') + '</p><small>' + esc(r.reportedOn || '') + ' · ' + esc(r.kind || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无报告摘要</li>') + '</ul>' +
      '<h3 class="sub-h3">已登记原件清单（' + docs.length + ' 件）</h3>' +
      '<ul class="list">' + (docs.map(function (d) {
        return '<li><div><strong>' + esc(d.name) + '</strong> <span class="tag">' + esc(d.state || '已登记') + '</span><small>' + esc(d.docType || '') + ' · ' + esc(d.docDate || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无原件登记</li>') + '</ul>' +
    '</section>'
  }

  function renderVisits(prof, sub) {
    if (sub === 'feelings') {
      var feels = prof.feelings || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>私密感受与照护情绪区（严格三出口隔离）</h2><p>本区记录缺省标记 is_private=1，绝对不会出现在看板摘要、复诊导出或 AI 对话上下文中</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-feeling">＋ 写一条私密记录</button></div>' +
        '<ul class="list">' + (feels.map(function (f) {
          return '<li><div><strong>' + esc(f.topic || '私密随记') + '</strong> <span class="tag warn">🔒 私密隔离</span><p class="item-body">' + esc(f.body || '') + '</p><small>' + esc(f.notedOn || '') + ' · ' + esc(f.author || '患者') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无私密记录</li>') + '</ul>' +
      '</section>'
    }

    var prep = filterPublicRecords(prof.visitPrep)
    return '<section class="card">' +
      '<div class="card-head"><div><h2>急诊与肿瘤科复诊问题清单（' + prep.length + ' 条）</h2><p>勾选并一键整理脱敏草稿，带去急诊分诊或血液/肿瘤门诊</p></div>' +
      '<div class="toolbar"><button type="button" class="btn-ghost" data-action="add-visit-prep">＋ 新增待问问题</button><button type="button" class="btn-primary" data-action="draft-visit">送到 AI 整理</button></div></div>' +
      '<ul class="list">' + (prep.map(function (v) {
        return '<li><div><strong>' + esc(v.content) + '</strong> <span class="tag ' + (v.answeredOn ? 'ok' : '') + '">' + (v.answeredOn ? '已答复' : '待问') + '</span><small>来源：' + esc(v.sourceRef || '患者整理') + ' · ' + esc(v.addedOn || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无复诊问题</li>') + '</ul>' +
    '</section>'
  }

  function openDialog(title, bodyHtml, onSubmit) {
    var dlg = $('#dialog'), t = $('#dialog-title'), b = $('#dialog-body'), form = $('#dialog-form')
    if (!dlg || !form) return
    t.textContent = title
    b.innerHTML = bodyHtml
    form.onsubmit = function (ev) {
      ev.preventDefault()
      var fd = new FormData(form)
      var obj = {}
      fd.forEach(function (v, k) { obj[k] = v })
      onSubmit(obj)
      dlg.close()
    }
    dlg.showModal()
  }

  function persistRecord(kind, payload, localApply) {
    var prof = currentProfile()
    localApply(prof)
    render()
    if (window.FN_LIVE_API) {
      fetch((window.FN_API_BASE || '') + '/api/records', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: kind, profileKey: prof.id, payload: payload })
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status)
        showToast('已写入本机 SQLite 数据库')
      }).catch(function () {
        showToast('已在当前页面更新（离线演示态）')
      })
    } else {
      showToast('已保存至当前演示档案')
    }
  }

  function handleAction(act, el) {
    var prof = currentProfile()
    var today = data().TODAY || '2026-11-27'

    if (act === 'go-page') {
      var to = el.getAttribute('data-to')
      if (to) { state.page = to; render() }
      return
    }
    if (act === 'draft-visit') { postDraftToAgent(buildVisitDraft(prof)); return }

    if (act === 'create-subject') {
      openDialog('新建患者档案',
        '<label class="fld"><span>患者称呼/姓名 *</span><input name="name" required placeholder="如：张敏"></label>' +
        '<label class="fld"><span>年龄（岁）</span><input name="ageYears" type="number" min="0" max="110" placeholder="如：52"></label>' +
        '<label class="fld"><span>原发肿瘤与化疗阶段标签</span><input name="tag" placeholder="如：乳腺癌 AC-T C1D8 粒缺随访"></label>' +
        '<label class="fld"><span>本轮化疗起点日期</span><input name="anchorDate" type="date" value="' + today + '"></label>',
        function (v) {
          var newId = 'fn-' + Date.now().toString(36)
          var newProf = {
            id: newId, name: v.name.trim(), ageYears: v.ageYears ? Number(v.ageYears) : null, isDemo: false,
            tag: v.tag || '新建 FN 随访档案', headline: v.name.trim() + ' 的本机粒缺伴发热随访档案，可陆续录入体温/ANC、1h 抗菌窗与 G-CSF 预防历程。',
            anchorDate: v.anchorDate || today, anchorLabel: '本轮化疗起点', dashKeys: ['TEMP_C', 'ANC', 'PCT', 'CRP'],
            episodes: [], treatments: [], labs: [], meds: [], visitPrep: [], feelings: [], reports: [], docs: [], hospitals: [], savedTrials: []
          }
          data().profiles.push(newProf)
          state.profileId = newId
          render()
          if (window.FN_LIVE_API) {
            fetch((window.FN_API_BASE || '') + '/api/subjects', {
              method: 'POST', headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ profileKey: newId, name: newProf.name, ageYears: newProf.ageYears, tag: newProf.tag, anchorDate: newProf.anchorDate })
            }).then(function () { showToast('新患者档案已持久化至本机 SQLite') }).catch(function () {})
          } else { showToast('已新建患者档案：' + newProf.name) }
        })
      return
    }

    if (act === 'add-lab') {
      var cat = el.getAttribute('data-cat') || ''
      var opts = metricDefs().filter(function (d) { return !cat || d.category === cat }).map(function (d) {
        return '<option value="' + esc(d.key) + '">' + esc(shortTitleOf(d)) + '（' + esc(d.unit) + '）</option>'
      }).join('')
      openDialog('登记体温/化验测量值',
        '<label class="fld"><span>选择指标 *</span><select name="metricKey">' + opts + '</select></label>' +
        '<label class="fld"><span>测量日期 *</span><input name="date" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>测量数值 *</span><input name="value" type="number" step="any" required placeholder="输入客观数值"></label>' +
        '<label class="fld"><span>随访阶段</span><input name="carePhase" placeholder="如：急诊抗菌窗 / G-CSF二级预防期"></label>' +
        '<label class="fld"><span>方法/备注</span><input name="note" placeholder="如：耳温（禁肛温）"></label>',
        function (v) {
          var d = defOf(v.metricKey)
          var rec = { metricKey: v.metricKey, date: v.date || today, value: Number(v.value), unit: d ? d.unit : '', carePhase: v.carePhase || '随访期', method: '手工登记', org: '患者自录', note: v.note || '' }
          persistRecord('lab', rec, function (p) { p.labs = (p.labs || []).concat([rec]) })
        })
      return
    }

    if (act === 'add-episode') {
      openDialog('记录粒缺伴发热发作与 1h 抗菌窗',
        '<label class="fld"><span>发作日期 *</span><input name="episodeDate" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>峰值体温 (°C，严禁肛温) *</span><input name="peakTempC" type="number" step="0.1" required placeholder="如：38.6"></label>' +
        '<label class="fld"><span>测温部位 *</span><select name="tempSite"><option value="耳温（非肛温）">耳温（非肛温）</option><option value="腋温（非肛温）">腋温（非肛温）</option><option value="额温（非肛温）">额温（非肛温）</option></select></label>' +
        '<label class="fld"><span>发作时 ANC (×10⁹/L)</span><input name="ancAtOnset" type="number" step="0.01" placeholder="如：0.25"></label>' +
        '<label class="fld"><span>到达急诊至首剂广谱抗菌药耗时 (分钟)</span><input name="doorToAbxMin" type="number" step="1" placeholder="目标 <60 分钟"></label>' +
        '<label class="fld"><span>双套血培养原话</span><textarea name="bloodCultureVerbatim" rows="2" placeholder="外周+导管血培养时间与回报"></textarea></label>',
        function (v) {
          var rec = {
            episodeDate: v.episodeDate || today,
            peakTempC: Number(v.peakTempC),
            tempSite: v.tempSite || '耳温（非肛温）',
            ancAtOnset: v.ancAtOnset ? Number(v.ancAtOnset) : null,
            doorToAbxMin: v.doorToAbxMin ? Number(v.doorToAbxMin) : null,
            bloodCultureVerbatim: v.bloodCultureVerbatim || '',
            rectalRedlineNote: '已核对：粒缺期严禁肛温、灌肠及直肠指检',
            org: '急诊/患者自录'
          }
          persistRecord('episode', rec, function (p) { p.episodes = [rec].concat(p.episodes || []) })
        })
      return
    }

    if (act === 'add-treatment') {
      openDialog('记录 G-CSF / 抗感染治疗事件（同步显示于一图秀泳道）',
        '<label class="fld"><span>治疗类别 *</span><select name="courseKind">' +
          '<option value="abx_empiric">经验性广谱静脉抗菌药（&lt;60min 黄金窗）</option>' +
          '<option value="abx_escalation">抗感染升阶梯</option>' +
          '<option value="abx_deescalation">抗感染降阶梯</option>' +
          '<option value="gcsf_short">短效重组人 G-CSF</option>' +
          '<option value="gcsf_peg">长效聚乙二醇化 G-CSF（二级预防）</option>' +
          '<option value="prophylaxis">常规预防用药</option>' +
          '<option value="other">其他治疗事件</option>' +
        '</select></label>' +
        '<label class="fld"><span>简短标题（用于泳道展示）*</span><input name="title" required placeholder="如：头孢吡肟 2g q8h IV / 硫培非格司亭 6mg"></label>' +
        '<label class="fld"><span>完整方案原话</span><textarea name="regimenText" rows="2" placeholder="医嘱方案与给药频率原话"></textarea></label>' +
        '<label class="fld"><span>开始日期 *</span><input name="startDate" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>结束日期（进行中可留空）</span><input name="endDate" type="date"></label>' +
        '<label class="fld"><span>耐受备注</span><input name="safetyNote" placeholder="如：骨痛/肾功监测情况"></label>',
        function (v) {
          var rec = { courseKind: v.courseKind, title: v.title.trim(), regimenText: v.regimenText || '', startDate: v.startDate || today, endDate: v.endDate || null, safetyNote: v.safetyNote || '', statusText: v.endDate ? '已完成' : '进行中', org: '自录' }
          persistRecord('treatment', rec, function (p) { p.treatments = (p.treatments || []).concat([rec]) })
        })
      return
    }

    if (act === 'add-visit-prep') {
      openDialog('新增急诊/复诊待问问题',
        '<label class="fld"><span>问题内容 *</span><textarea name="content" rows="3" required placeholder="输入下次急诊或门诊复诊想问医生的问题"></textarea></label>' +
        '<label class="fld"><span>关联来源</span><input name="sourceRef" placeholder="如：1h抗菌窗 / 禁肛温红线 / G-CSF二级预防"></label>',
        function (v) {
          var rec = { kind: 'question', content: v.content.trim(), sourceRef: v.sourceRef || '患者整理', addedOn: today, answeredOn: null, selectedForExport: true }
          persistRecord('visit_prep', rec, function (p) { p.visitPrep = (p.visitPrep || []).concat([rec]) })
        })
      return
    }

    if (act === 'add-feeling') {
      openDialog('写一条私密感受（严格三出口隔离）',
        '<label class="fld"><span>主题</span><input name="topic" placeholder="如：夜间发热焦虑 / 升白骨痛"></label>' +
        '<label class="fld"><span>内容 *</span><textarea name="body" rows="3" required></textarea></label>',
        function (v) {
          var rec = { kind: 'feel', notedOn: today, topic: v.topic || '私密随记', body: v.body.trim(), author: '患者', private: true }
          persistRecord('feeling', rec, function (p) { p.feelings = [rec].concat(p.feelings || []) })
        })
      return
    }

    if (act === 'add-med') {
      openDialog('登记在用药物',
        '<label class="fld"><span>药物名称 *</span><input name="name" required></label>' +
        '<label class="fld"><span>医嘱用法原话</span><input name="schedule" placeholder="如：头孢吡肟 2g q8h IV"></label>' +
        '<label class="fld"><span>备注</span><input name="note"></label>',
        function (v) {
          var rec = { name: v.name.trim(), schedule: v.schedule || '', since: today, note: v.note || '' }
          persistRecord('med', rec, function (p) { p.meds = (p.meds || []).concat([rec]) })
        })
      return
    }

    if (act === 'add-doc') {
      openDialog('登记资料原件',
        '<label class="fld"><span>文件名称 *</span><input name="name" required placeholder="如：2026-11-27_急诊血常规与血培养.pdf"></label>' +
        '<label class="fld"><span>资料类型</span><input name="docType" value="急诊/化验原件"></label>',
        function (v) {
          var rec = { name: v.name.trim(), docType: v.docType || '急诊/化验原件', docDate: today, state: '已登记' }
          persistRecord('doc', rec, function (p) { p.docs = [rec].concat(p.docs || []) })
        })
      return
    }

    if (act === 'add-hospital') {
      openDialog('登记就诊医院',
        '<label class="fld"><span>医院名称 *</span><input name="name" required></label>' +
        '<label class="fld"><span>科室</span><input name="dept" placeholder="如：急诊科 / 肿瘤内科"></label>' +
        '<label class="fld"><span>急诊/联络备忘</span><input name="contact"></label>',
        function (v) {
          var rec = { name: v.name.trim(), dept: v.dept || '', contact: v.contact || '' }
          prof.hospitals = (prof.hospitals || []).concat([rec])
          render()
          if (window.FN_LIVE_API) {
            fetch((window.FN_API_BASE || '') + '/api/hospitals', {
              method: 'POST', headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ profileKey: prof.id, name: rec.name, dept: rec.dept, contact: rec.contact })
            }).catch(function () {})
          }
          showToast('已登记就诊医院')
        })
      return
    }

    if (act === 'run-local-extract') {
      var txt = ($('#local-import-text') && $('#local-import-text').value) || ''
      if (!txt.trim()) { showToast('请先粘贴报告文本'); return }
      var found = []
      var lines = txt.split(/\r?\n/)
      var curDate = today
      lines.forEach(function (line) {
        var dm = line.match(/(\d{4}-\d{2}-\d{2})/)
        if (dm) curDate = dm[1]
        metricDefs().forEach(function (d) {
          var alias = d.key === 'TEMP_C' ? '(?:TEMP_C|体温)' : (d.key + '|' + shortTitleOf(d).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          var m = line.match(new RegExp('(?:' + alias + ')\\s*[:：\\s]\\s*([+-]?\\d+(?:\\.\\d+)?)', 'i'))
          if (m) found.push({ metricCode: d.key, valueNum: Number(m[1]), unitRaw: d.unit, occurredAt: curDate, sourceText: line.trim() })
        })
      })
      state.lastImportCandidates = found
      render()
      showToast(found.length ? '本机抽取 ' + found.length + ' 条候选' : '未识别出 FN 核心指标')
    }
  }

  function render() {
    var prof = currentProfile()
    var sel = $('#profile-select')
    if (sel) {
      sel.innerHTML = (data().profiles || []).map(function (p) {
        return '<option value="' + esc(p.id) + '"' + (p.id === prof.id ? ' selected' : '') + '>' + esc(p.name) + '</option>'
      }).join('')
    }
    var meta = $('#profile-meta')
    if (meta) meta.textContent = prof.tag || ''

    var nav = $('#nav')
    if (nav) {
      nav.innerHTML = NAV_ITEMS.map(function (item) {
        return '<button type="button" class="nav-btn' + (state.page === item.key ? ' active' : '') + '" data-nav="' + item.key + '"><span>' + esc(item.label) + '</span><small>' + esc(item.sub) + '</small></button>'
      }).join('')
    }

    var curNav = NAV_ITEMS[0]
    for (var i = 0; i < NAV_ITEMS.length; i++) if (NAV_ITEMS[i].key === state.page) curNav = NAV_ITEMS[i]
    if ($('#page-title')) $('#page-title').textContent = curNav.label
    if ($('#page-sub')) $('#page-sub').textContent = curNav.sub

    var curSub = state.sub[curNav.key] || curNav.subs[0].key
    var subtabs = $('#subtabs')
    if (subtabs) {
      subtabs.innerHTML = curNav.subs.map(function (s) {
        return '<button type="button" role="tab" class="subtab' + (curSub === s.key ? ' active' : '') + '" aria-selected="' + (curSub === s.key ? 'true' : 'false') + '" data-sub="' + s.key + '">' + esc(s.label) + '</button>'
      }).join('')
    }

    var main = $('#main')
    if (main) {
      if (state.page === 'dashboard') main.innerHTML = renderDashboard(prof, curSub)
      else if (state.page === 'metrics') main.innerHTML = renderMetrics(prof, curSub)
      else if (state.page === 'timeline') main.innerHTML = renderTimeline(prof, curSub)
      else if (state.page === 'treatment') main.innerHTML = renderTreatment(prof, curSub)
      else if (state.page === 'care') main.innerHTML = renderCare(prof, curSub)
      else if (state.page === 'trials') main.innerHTML = renderTrials(prof, curSub)
      else if (state.page === 'records') main.innerHTML = renderRecords(prof, curSub)
      else if (state.page === 'visits') main.innerHTML = renderVisits(prof, curSub)
    }
  }

  function bindEvents() {
    document.addEventListener('click', function (ev) {
      var navBtn = ev.target.closest('[data-nav]')
      if (navBtn) { state.page = navBtn.getAttribute('data-nav'); render(); return }

      var subBtn = ev.target.closest('[data-sub]')
      if (subBtn) { state.sub[state.page] = subBtn.getAttribute('data-sub'); render(); return }

      var flipCard = ev.target.closest('[data-flip]')
      if (flipCard) {
        var k = flipCard.getAttribute('data-flip')
        state.flipped[k] = !state.flipped[k]
        flipCard.classList.toggle('flipped', state.flipped[k])
        return
      }

      var dot = ev.target.closest('[data-pin-metric]')
      if (dot) {
        var mk = dot.getAttribute('data-pin-metric'), idx = Number(dot.getAttribute('data-pin-idx'))
        var def = defOf(mk), rows = labsFor(currentProfile(), mk, state.range)
        if (def && rows[idx]) {
          state.pinnedPoint = { title: shortTitleOf(def), date: rows[idx].date, value: fmtNum(rows[idx].value, def.decimals), unit: def.unit, org: rows[idx].org }
          render()
        }
        return
      }

      var actBtn = ev.target.closest('[data-action]')
      if (actBtn) { handleAction(actBtn.getAttribute('data-action'), actBtn); return }
    })

    document.addEventListener('change', function (ev) {
      var t = ev.target
      if (t.id === 'profile-select') {
        state.profileId = t.value
        var prof = currentProfile()
        state.sel = (prof.dashKeys && prof.dashKeys.length) ? prof.dashKeys.slice() : ['TEMP_C', 'ANC', 'PCT', 'BONE_PAIN_NRS']
        state.pinnedPoint = null
        render()
      } else if (t.id === 'chart-range') {
        state.range = t.value; render()
      } else if (t.id === 'toggle-episodes') {
        state.showEpisodes = t.checked; render()
      } else if (t.hasAttribute('data-pick-metric')) {
        var k = t.getAttribute('data-pick-metric')
        var idx = state.sel.indexOf(k)
        if (t.checked && idx < 0) state.sel.push(k)
        if (!t.checked && idx >= 0) state.sel.splice(idx, 1)
        render()
      } else if (t.id === 'trial-type') { state.trialPrefs.type = t.value; render()
      } else if (t.id === 'trial-region') { state.trialPrefs.region = t.value; render()
      } else if (t.id === 'trial-phase') { state.trialPrefs.phase = t.value; render() }
    })

    document.addEventListener('input', function (ev) {
      if (ev.target.id === 'trial-kw') { state.trialPrefs.keyword = ev.target.value; render() }
    })

    if ($('#btn-theme')) $('#btn-theme').onclick = function () {
      state.themeIdx = (state.themeIdx + 1) % THEMES.length
      document.documentElement.setAttribute('data-theme', THEMES[state.themeIdx])
    }
    if ($('#btn-font')) $('#btn-font').onclick = function () {
      state.largeFont = !state.largeFont
      document.body.classList.toggle('large', state.largeFont)
    }
    if ($('#btn-menu')) $('#btn-menu').onclick = function () {
      var sb = $('#sidebar'); if (sb) sb.classList.toggle('open')
    }
    if ($('#agent-toggle')) $('#agent-toggle').onclick = function () {
      var p = $('#agent-pane'); if (p) p.classList.toggle('collapsed')
    }
    if ($('#btn-agent-close')) $('#btn-agent-close').onclick = function () {
      var p = $('#agent-pane'); if (p) p.classList.add('collapsed')
    }
    if ($('#btn-agent-send')) $('#btn-agent-send').onclick = function () {
      var inp = $('#agent-input'), body = $('#agent-body')
      if (!inp || !body || !inp.value.trim()) return
      var txt = inp.value.trim()
      body.innerHTML += '<div class="agent-msg user">' + esc(txt) + '</div>' +
        '<div class="agent-msg bot">（演示模式）已收到脱敏复诊草稿；在 DSH Desktop 宿主态中，右侧将直接承接原生 AI 对话引擎。</div>'
      inp.value = ''
      body.scrollTop = body.scrollHeight
    }
    if ($('#dialog-close')) $('#dialog-close').onclick = function () { $('#dialog').close() }
    if ($('#dialog-cancel')) $('#dialog-cancel').onclick = function () { $('#dialog').close() }
  }

  window.FN_APP = {
    info: APP_INFO,
    state: state,
    render: render
  }

  document.addEventListener('DOMContentLoaded', function () {
    bindEvents()
    render()
  })
})()


/* ── 开发版/宿主态数据源（scripts/migrate-public.mjs 注入点；原型无此块）── */
;(function () {
  var apiBase = "__API_BASE__"
  if (location.protocol === 'file:') return
  if (window.parent !== window) {
    var dieIds = ['agent-pane', 'agent-splitter', 'agent-toggle']
    for (var i = 0; i < dieIds.length; i++) {
      var dead = document.getElementById(dieIds[i])
      if (dead && dead.parentNode) dead.parentNode.removeChild(dead)
    }
  }
  window.FN_API_BASE = apiBase
  fetch(apiBase + '/api/bootstrap').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status)
    return r.json()
  }).then(function (b) {
    if (!b || !Array.isArray(b.profiles) || !b.profiles.length || b.TODAY == null) throw new Error('bootstrap 形状不符')
    window.FN_LIVE_API = true
    window.DEMO_DATA.TODAY = b.TODAY
    window.DEMO_DATA.profiles = b.profiles
    if (Array.isArray(b.METRIC_DEFS) && b.METRIC_DEFS.length) window.DEMO_DATA.METRIC_DEFS = b.METRIC_DEFS
    if (Array.isArray(b.METRIC_GROUPS) && b.METRIC_GROUPS.length) window.DEMO_DATA.METRIC_GROUPS = b.METRIC_GROUPS
    var app = window.FN_APP
    if (app && app.render) {
      app.state.profileId = b.profiles[0].id
      app.render()
    }
  }).catch(function (e) {
    console.warn('[fnpal] bootstrap 不可用，继续使用演示数据：', String((e && e.message) || e))
  })
  fetch(apiBase + '/api/trials').then(function (r) {
    return r.ok ? r.json() : null
  }).then(function (t) {
    if (t && Array.isArray(t.records) && t.records.length && window.FN_APP) {
      window.FN_APP.state.trialRecords = t.records
      if (t.total) window.FN_APP.state.trialSnapshotTotal = t.total
      if (window.FN_APP.state.page === 'trials') window.FN_APP.render()
    }
  }).catch(function () {})
})()
