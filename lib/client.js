/* 由 scripts/build-client.mjs 从 src/client.js 生成，勿手改。 */
/* 面板参数来自 lib/layout.js，版本来自 lib/version.js（VERSION 派生）。 */
window.__ModuleLoader__.load({
  id: "@xyb-community/fn-workbench",
  factory(require) {
    const React = require('react')
    /* 注入点：与 lib/layout.js 同源，客户端不许另写一份 0.65 */
    const __PANEL_LAYOUT__ = {"customFrame":true,"businessSide":"left","businessWidth":0.65,"businessWidthMin":0.55,"businessWidthMax":0.7}
    /* 会话面板参数（默认/最小/最大/步进）同源于 lib/layout.js */
    const __AGENT_PANE__ = {"default":0.35,"min":0.25,"max":0.45,"step":0.02,"hideable":true,"resizable":true}
    const __VERSION__ = "0.2.0"

    /**
     * DSH Desktop 客户端外壳（小粒护宝 FnPal · 发热性中性粒细胞减少工作台 · CX-006）。
     * 业务界面由 public/ 同源提供并载入 iframe；右侧承接 DSH 原生 AI 会话面板（customFrame: true），
     * 草稿只填入不自动发送，私密记录在业务侧三出口过滤。
     */
    const UI_ENTRY = '/fn/'
    const HEALTH_URL = '/api/fn/api/health'
    const DATA_ROOT_URL = '/api/fn/api/root'

    const HOME_EXACT = /^(\/Users\/[^/]+|\/home\/[^/]+|\/root|[A-Za-z]:\\Users\\[^\\]+)$/i
    const FORBIDDEN_DIR = /((Desktop|桌面)$|(Downloads?|下载(夹)?)$|^(\/tmp|\/private\/tmp|\/var\/folders\/|\/private\/var\/folders\/))/i
    const isForbiddenDir = (dir) => HOME_EXACT.test(dir) || FORBIDDEN_DIR.test(dir)

    const META = {
      title: '小粒护宝 FnPal · 发热性中性粒细胞减少工作台',
      panelTitle: '小粒护宝 FnPal · 发热性中性粒细胞减少工作台',
      icon: '粒',
      repository: 'https://github.com/xyb-openharness-dsh-plugins/fn-workbench',
      description: '面向发热性中性粒细胞减少（FN · CX-006 · 小粒护宝 FnPal）患者及照护者的本机优先工作台：发热阈值（单次 ≥38.3°C 或持续 ≥38.0°C ≥1h）与 ANC <0.5×10⁹/L 核对、首剂广谱抗菌药 <60min 黄金窗与禁肛温/灌肠/直肠指检双红线、体温/ANC/WBC/PCT/CRP/Lactate 一图秀（含离散骨痛节点）、G-CSF 二级预防与抗感染阶梯泳道、MASCC/CISNE 客观要素原话照录及临床试验粗筛。',
      audience: '接受肿瘤化疗或血液病治疗出现粒缺伴发热（FN）的患者及照护者',
      requirements: '本机数据整理；仅回顾不解读，不做诊断、不判风险分层、不推荐用药。',
      author: '小粒护宝社区贡献者',
    }

    const CLIENT_NAME = 'fn-workbench'
    const INJECT = ['desktopWorkbenches', 'sessions']

    const LOAD_GRACE_MS = 8000
    const NO_SESSION_CAPABILITY_NOTE = '当前 Desktop 版本不支持从面板调起会话；请从左侧会话列表新建会话'

    const AGENT = __AGENT_PANE__
    const AGENT_DEFAULT = Number(AGENT.default)
    const AGENT_MIN = Number(AGENT.min)
    const AGENT_MAX = Number(AGENT.max)
    const AGENT_STEP = Number(AGENT.step || 0.02)
    const NARROW_BELOW = 760
    const DRAWER_MAX = 520
    const WIDTH_KEY = 'fn.agent-pane.v1'
    const DRAFT_KEY = 'fn.agent-drafts.v1'

    const clampWidth = (value) => {
      const n = Number(value)
      if (!Number.isFinite(n)) return AGENT_DEFAULT
      return Math.min(AGENT_MAX, Math.max(AGENT_MIN, n))
    }
    const snapWidth = (value) => clampWidth(Math.round(value / AGENT_STEP) * AGENT_STEP)
    const round4 = (n) => Math.round(n * 10000) / 10000

    function loadWidth() {
      try {
        const saved = JSON.parse(localStorage.getItem(WIDTH_KEY) || 'null')
        return clampWidth(saved?.width)
      } catch { return AGENT_DEFAULT }
    }
    function saveWidth(width) {
      try { localStorage.setItem(WIDTH_KEY, JSON.stringify({ width: round4(width) })) } catch {}
    }

    const SPLITTER_BRAND = '#1e5a8a'
    const rootStyle = {
      display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0,
      position: 'relative', width: '100%', maxWidth: '100%', boxSizing: 'border-box',
      background: '#f5f8fc', font: '12.5px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif',
      color: '#162433',
    }
    const headerStyle = {
      display: 'flex', alignItems: 'center', gap: 8, padding: '6px 14px',
      paddingInlineStart: 'calc(14px + var(--dsh-frame-leading-clearance, 0px))',
      borderBottom: '1px solid #cfe0ee', background: '#fff', flex: '0 0 auto', flexWrap: 'wrap',
    }
    const hintStyle = {
      flex: '1 1 auto', minWidth: 120, marginInlineStart: 8, color: '#50677d', fontSize: 11.5,
      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
    }
    const bodyStyle = { position: 'relative', display: 'flex', flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' }
    const businessStyle = { flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }
    const frameStyle = { flex: '1 1 auto', width: '100%', minHeight: 0, border: 0, display: 'block', background: '#f5f8fc' }
    const paneStyle = {
      display: 'flex', flexDirection: 'column', flex: '0 0 auto', minWidth: 0, minHeight: 0,
      borderLeft: '1px solid #cfe0ee', background: '#fff', overflow: 'hidden',
    }
    const drawerStyle = {
      position: 'absolute', top: 0, right: 0, bottom: 0, zIndex: 3,
      boxShadow: '-8px 0 24px rgba(22, 36, 51, 0.18)',
    }
    const splitterStyle = {
      position: 'absolute', top: 0, bottom: 0, width: 1, marginRight: -0.5,
      zIndex: 2, background: '#cfe0ee', cursor: 'col-resize', touchAction: 'none',
      transition: 'background .15s ease, box-shadow .15s ease',
    }
    const splitterHoverStyle = { ...splitterStyle, background: SPLITTER_BRAND, boxShadow: '0 0 6px rgba(30, 90, 138, 0.5)' }
    const splitterDragStyle = { ...splitterHoverStyle, boxShadow: '0 0 10px rgba(30, 90, 138, 0.8)' }
    const splitterHitStyle = { position: 'absolute', top: 0, bottom: 0, left: -5, width: 11, background: 'transparent', cursor: 'col-resize' }
    const splitterGripStyle = {
      position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
      width: 14, height: 22, borderRadius: 4, background: SPLITTER_BRAND, color: '#fff',
      fontSize: 11, lineHeight: '22px', textAlign: 'center', opacity: 0.95, pointerEvents: 'none', userSelect: 'none',
    }
    const dragShieldStyle = { position: 'absolute', inset: 0, zIndex: 4, cursor: 'col-resize', background: 'transparent', touchAction: 'none' }
    const buttonStyle = {
      minHeight: 30, border: 0, borderRadius: 999, padding: '5px 12px', whiteSpace: 'nowrap',
      background: '#1e5a8a', color: '#fff', font: 'inherit', fontWeight: 600, cursor: 'pointer',
    }
    const ghostStyle = { ...buttonStyle, background: 'transparent', color: '#16456b', border: '1px solid #a8c5dc' }
    const padStyle = { display: 'flex', flexDirection: 'column', gap: 8, justifyContent: 'center', padding: 20, color: '#50677d', fontSize: 12.5, lineHeight: 1.75 }
    const loadingStyle = { position: 'absolute', inset: '38px 0 0', display: 'grid', placeItems: 'center', color: '#50677d', font: '13px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif' }

    function buildPanel(React, layout, host) {
      const h = React.createElement
      const { useState, useEffect, useRef } = React
      const service = host?.desktopWorkbenches?.service || host?.desktopWorkbenches

      function currentSession() {
        if (typeof service?.currentSession === 'function') return service.currentSession() || null
        const snapshot = host?.sessions?.list?.getSnapshot?.()
        return snapshot?.current || Object.keys(snapshot?.byId || {}).find((id) =>
          (snapshot.byId[id]?.retainedBy?.mainView ?? 0) > 0) || null
      }
      function workbenchOwnsSession(sessionId) {
        if (!sessionId) return false
        return typeof service?.ownsSession === 'function' ? Boolean(service.ownsSession(sessionId)) : false
      }
      function ownedSession() {
        const id = currentSession()
        return workbenchOwnsSession(id) ? id : null
      }

      function appendDraft(sessionId, prompt) {
        if (!sessionId || ownedSession() !== sessionId) throw new Error('会话已切换，请回到本工作台再操作')
        const scoped = host.sessions.scope?.(sessionId)
        const conversation = scoped?.get?.('conversation')
        if (!conversation) throw new Error('对话输入不可用')
        const input = conversation.input.for(scoped)
        const snapshot = input.state.getSnapshot()
        if (snapshot.occurrences?.length || (snapshot.phase && snapshot.phase !== 'plain')) {
          throw new Error('当前草稿含引用或正在提交，请先在原生会话里处理')
        }
        const current = snapshot.draft || ''
        input.setDraft(current.trim() ? `${current}\n\n${prompt}` : prompt)
      }

      let pendingDraft = null
      try {
        const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null')
        if (saved?.sessionId && saved?.prompt) pendingDraft = saved
      } catch {}
      function rememberDraft(entry) {
        pendingDraft = entry
        try {
          if (entry) localStorage.setItem(DRAFT_KEY, JSON.stringify(entry))
          else localStorage.removeItem(DRAFT_KEY)
        } catch {}
      }
      function flushDraft() {
        if (!pendingDraft) return false
        try {
          appendDraft(pendingDraft.sessionId, pendingDraft.prompt)
          rememberDraft(null)
          return true
        } catch { return false }
      }

      function onboardingPrompt() {
        return [
          '你正在协助我使用「小粒护宝 FnPal · 发热性中性粒细胞减少工作台」。它只整理本机公开记录，不做诊断、不判风险分层、不推荐用药。',
          '里面是我自己记录的发热阈值与 ANC、首剂广谱抗菌药 1 小时黄金窗、禁肛温/灌肠/直肠指检红线核对、MASCC/CISNE 客观要素、双套血培养及 G-CSF 二级预防历程。',
          '请帮我把公开记录整理成急诊科或肿瘤内科复诊沟通用语；没有记录的内容请写“没有”，严禁推测或复述私密记录。',
        ].join('\n')
      }

      return function Panel({ conversation }) {
        const [phase, setPhase] = useState('loading')
        const [version, setVersion] = useState('')
        const [detail, setDetail] = useState('')
        const [attempt, setAttempt] = useState(0)
        const [width, setWidth] = useState(loadWidth)
        const [paneOpen, setPaneOpen] = useState(true)
        const [connecting, setConnecting] = useState(false)
        const [narrow, setNarrow] = useState(false)
        const [dragging, setDragging] = useState(false)
        const [hovering, setHovering] = useState(false)
        const [note, setNote] = useState('')
        const [dataDir, setDataDir] = useState('')
        const [dirNote, setDirNote] = useState('')

        const timer = useRef(null)
        const shellRef = useRef(null)
        const dragHostRef = useRef(null)
        const frameRef = useRef(null)
        const creatingRef = useRef(false)

        const [sessionTick, setSessionTick] = useState(0)
        const activeSession = (() => { try { const id = service?.currentSession?.(); return id && service?.ownsSession?.(id) ? id : null } catch { return null } })()
        void sessionTick
        const hasConversation = Boolean(activeSession)
        const canOpenSession = typeof service?.newSession === 'function'

        useEffect(() => {
          setPhase('loading'); setDetail('')
          const controller = new AbortController()
          fetch(HEALTH_URL, { signal: controller.signal, credentials: 'same-origin' })
            .then(async (response) => {
              if (!response.ok) throw new Error(`服务连接失败 (${response.status})`)
              return response.json()
            })
            .then((health) => { if (!controller.signal.aborted) setVersion(health.version || '') })
            .catch((failure) => {
              if (controller.signal.aborted) return
              setDetail(failure.message)
              setPhase('broken')
            })
          timer.current = setTimeout(() => {
            setPhase((current) => (current === 'loading' ? 'broken' : current))
            setDetail((d) => d || '页面加载超时')
          }, LOAD_GRACE_MS)
          return () => { controller.abort(); clearTimeout(timer.current) }
        }, [attempt])

        useEffect(() => {
          const interval = setInterval(() => { if (flushDraft()) setNote('草稿已填入会话，按回车发送') }, 500)
          const unsubscribe = service?.subscribe?.(() => { setNote(''); setSessionTick((n) => n + 1) })
          return () => { clearInterval(interval); unsubscribe?.() }
        }, [])

        useEffect(() => {
          const node = shellRef.current
          if (!node || typeof ResizeObserver !== 'function') return undefined
          const observer = new ResizeObserver((entries) => {
            const w = entries[0]?.contentRect?.width ?? 0
            setNarrow(w > 0 && w < NARROW_BELOW)
          })
          observer.observe(node)
          return () => observer.disconnect()
        }, [])

        const applyWidth = (next) => {
          const snapped = round4(snapWidth(next))
          setWidth(snapped)
          saveWidth(snapped)
        }

        const stopDrag = () => { dragHostRef.current = null; setDragging(false) }

        useEffect(() => {
          if (!dragging) return undefined
          const onMove = (event) => {
            const rect = dragHostRef.current?.getBoundingClientRect?.()
            if (!rect?.width) return
            applyWidth((rect.right - event.clientX) / rect.width)
          }
          document.addEventListener('pointermove', onMove)
          document.addEventListener('pointerup', stopDrag)
          document.addEventListener('pointercancel', stopDrag)
          return () => {
            document.removeEventListener('pointermove', onMove)
            document.removeEventListener('pointerup', stopDrag)
            document.removeEventListener('pointercancel', stopDrag)
          }
        }, [dragging])

        const onSplitterPointerDown = (event) => {
          event.preventDefault()
          try { event.currentTarget.setPointerCapture(event.pointerId) } catch {}
          dragHostRef.current = shellRef.current
          setDragging(true)
        }

        const onSplitterKeyDown = (event) => {
          const delta = { ArrowLeft: AGENT_STEP, ArrowRight: -AGENT_STEP }[event.key]
          if (delta !== undefined) { event.preventDefault(); applyWidth(width + delta); return }
          if (event.key === 'Home') { event.preventDefault(); applyWidth(AGENT_MAX); return }
          if (event.key === 'End') { event.preventDefault(); applyWidth(AGENT_MIN) }
        }

        async function openAgent(prompt = null) {
          setNote('')
          if (!canOpenSession) { setNote(NO_SESSION_CAPABILITY_NOTE); return }
          const existing = ownedSession()
          if (existing) {
            setPaneOpen(true)
            if (prompt) {
              rememberDraft({ sessionId: existing, prompt })
              setNote(flushDraft() ? '已填入会话草稿，按回车发送' : '会话输入框还没就绪；内容已暂存')
            }
            return
          }
          if (creatingRef.current) return
          creatingRef.current = true
          setConnecting(true)
          try {
            let workspaceId
            try { workspaceId = service?.defaultWorkspace?.()?.workspaceId } catch { workspaceId = undefined }
            const id = await service.newSession(workspaceId)
            if (!id) {
              setNote('已取消资料目录选择，没有创建会话。可以再次点击「AI 对话」重试。')
              return
            }
            setPaneOpen(true)
            rememberDraft({ sessionId: id, prompt: prompt || onboardingPrompt() })
            setNote(flushDraft()
              ? '会话已就绪：草稿已填入右侧输入框，按回车发送'
              : '会话已就绪；输入框就绪后草稿会自动填入')
          } catch (error) {
            setNote(`没能调起会话：${error?.message ?? error}。可以再次点击重试。`)
          } finally {
            creatingRef.current = false
            setConnecting(false)
          }
        }

        function onAgentClick() {
          if (!hasConversation) { void openAgent(); return }
          setPaneOpen((open) => !open)
          setNote('')
        }

        async function deliverContext(prompt) {
          const id = ownedSession()
          if (id) {
            setPaneOpen(true)
            rememberDraft({ sessionId: id, prompt })
            setNote(flushDraft() ? '已填入会话草稿，按回车发送' : '会话输入框还没就绪；内容已暂存')
            return
          }
          await openAgent(prompt)
        }

        const deliverRef = useRef(null)
        deliverRef.current = deliverContext
        useEffect(() => {
          function onMessage(event) {
            const data = event.data
            if (!data || typeof data !== 'object') return
            if (!frameRef.current || event.source !== frameRef.current.contentWindow) return
            if (event.origin !== window.location.origin) return
            if (data.type === 'fn:open-external' && typeof data.url === 'string' && /^https:\/\//.test(data.url)) {
              try { window.open(data.url, '_blank', 'noopener,noreferrer') } catch {}
              return
            }
            if (data.type === 'fn:agent-open' || data.type === 'agent-open') { void openAgent(); return }
            if (data.type !== 'fn:agent-draft' && data.type !== 'agent-draft') return
            const prompt = typeof (data.prompt || data.text) === 'string' ? String(data.prompt || data.text).trim() : ''
            if (prompt) void deliverRef.current?.(prompt.slice(0, 8000))
          }
          window.addEventListener('message', onMessage)
          return () => window.removeEventListener('message', onMessage)
        }, [])

        useEffect(() => {
          let alive = true
          fetch(DATA_ROOT_URL, { credentials: 'same-origin' })
            .then((r) => (r.ok ? r.json() : null))
            .then((info) => { if (alive && info && info.dir) setDataDir(info.dir) })
            .catch(() => {})
          return () => { alive = false }
        }, [])

        async function pickDataDir() {
          const ui = host && host.uiWorkspace
          if (!ui || typeof ui.pickDirectory !== 'function') {
            setDirNote('当前 Desktop 没有提供目录选择能力，数据仍写在默认位置（服务端 config.root）。')
            return
          }
          let dir = ''
          try { dir = await ui.pickDirectory() } catch (error) {
            setDirNote('没能打开目录选择器：' + ((error && error.message) || error))
            return
          }
          if (!dir) { setDirNote('已取消选择目录；当前资料目录没有更改。'); return }
          if (isForbiddenDir(dir)) {
            setDirNote('这个位置不能当资料目录（主目录本身 / 桌面 / 下载根目录 / tmp）。请在里面新建专用文件夹再选。')
            return
          }
          try {
            const rsp = await fetch(DATA_ROOT_URL, {
              method: 'POST', credentials: 'same-origin',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ dir }),
            })
            const body = await rsp.json().catch(() => ({}))
            if (!rsp.ok) { setDirNote(body.error || '目录切换失败'); return }
            setDataDir(body.dir || dir)
            setDirNote('资料目录已切换到：' + (body.dir || dir))
          } catch (error) {
            setDirNote('目录切换失败：' + ((error && error.message) || error))
          }
        }

        const agentLabel = !canOpenSession
          ? 'AI 对话暂不可用'
          : connecting ? '正在连接…'
            : !hasConversation ? 'AI 对话'
              : paneOpen ? '收起 AI 对话' : '打开 AI 对话'
        const shownNote = note || dirNote || (canOpenSession ? '' : NO_SESSION_CAPABILITY_NOTE)

        if (phase === 'broken') {
          return h('main', {
            style: { flex: 1, display: 'flex', flexDirection: 'column', gap: 12, justifyContent: 'center', alignItems: 'center', padding: 28, textAlign: 'center', color: '#162433' },
          },
            h('strong', { style: { fontSize: 17 } }, `小粒护宝工作台没能打开${version ? `（v${version}）` : ''}`),
            h('p', { role: 'status', style: { margin: 0, maxWidth: 520, color: '#50677d' } }, detail || '页面没有加载成功。'),
            h('button', { type: 'button', onClick: () => { setAttempt((n) => n + 1) }, style: buttonStyle }, '重新加载'))
        }

        const percent = Math.round(width * 100)
        const paneVisible = paneOpen && (hasConversation || connecting)

        return h('main', { style: rootStyle },
          h('header', { style: headerStyle },
            h('span', null, `${META.icon} ${META.panelTitle}`),
            h('span', { 'aria-hidden': true }, '·'),
            h('span', { 'aria-live': 'polite' }, version ? `v${version}` : '连接中'),
            h('span', { style: hintStyle, title: shownNote || '界面由 public/ 提供，与原型同源' }, shownNote || '本机数据 · 私密三出口隔离'),
            h('button', {
              type: 'button', style: ghostStyle, onClick: pickDataDir,
              'aria-label': dataDir ? `配置目录：当前 ${dataDir}` : '配置资料目录',
            }, dataDir ? '配置目录 · 已设' : '配置目录'),
            h('button', {
              type: 'button', style: buttonStyle, onClick: onAgentClick,
              disabled: connecting || (!hasConversation && !canOpenSession),
              'aria-label': `AI 对话：${agentLabel}`,
            }, agentLabel),
            hasConversation && paneOpen && h('button', {
              type: 'button', style: ghostStyle, onClick: () => setPaneOpen(false),
              'aria-label': '收起 AI 对话面板',
            }, '×')),
          h('div', { ref: shellRef, style: bodyStyle },
            h('div', { style: businessStyle },
              h('iframe', {
                key: attempt, ref: frameRef, src: UI_ENTRY, title: META.title,
                sandbox: 'allow-scripts allow-same-origin allow-forms allow-downloads allow-popups allow-popups-to-escape-sandbox',
                style: frameStyle,
                onLoad: () => { clearTimeout(timer.current); setPhase('ready') },
              })),
            !narrow && paneVisible && h('div', {
              role: 'separator', 'aria-orientation': 'vertical', 'aria-label': '调整 AI 对话面板宽度',
              'aria-valuemin': Math.round(AGENT_MIN * 100), 'aria-valuemax': Math.round(AGENT_MAX * 100), 'aria-valuenow': percent,
              tabIndex: 0,
              style: { ...(dragging ? splitterDragStyle : hovering ? splitterHoverStyle : splitterStyle), right: `${percent}%` },
              onPointerDown: onSplitterPointerDown,
              onPointerEnter: () => setHovering(true),
              onPointerLeave: () => setHovering(false),
              onKeyDown: onSplitterKeyDown,
            },
              h('span', { style: splitterHitStyle, 'aria-hidden': 'true' }),
              (hovering || dragging) ? h('span', { style: splitterGripStyle, 'aria-hidden': 'true' }, '⠿') : null),
            h('aside', {
              style: { ...paneStyle, ...(narrow ? drawerStyle : null), width: narrow ? `min(92%, ${DRAWER_MAX}px)` : `${percent}%`, display: paneVisible ? 'flex' : 'none' },
              'aria-label': 'AI 对话',
              'aria-hidden': paneVisible ? undefined : 'true',
            }, conversation ?? h('div', { style: padStyle },
              h('b', null, 'AI 对话还没开始'),
              h('span', null, '点顶栏「AI 对话」调起 DSH 原生会话后，它会固定出现在这一侧。'))),
            dragging && !narrow && h('div', { 'aria-hidden': 'true', style: dragShieldStyle })),
          phase === 'loading' ? h('div', { style: loadingStyle }, '正在打开小粒护宝工作台…') : null)
      }
    }

    function apply(ctx) {
      const layout = __PANEL_LAYOUT__
      const Panel = buildPanel(React, layout, ctx)
      ctx.effect(() => ctx.desktopWorkbenches.register({
        title: META.title,
        panelTitle: META.panelTitle,
        icon: META.icon,
        repository: META.repository,
        description: META.description,
        audience: META.audience,
        requirements: META.requirements,
        initialization: 'empty',
        embedded: true,
        version: __VERSION__,
        author: META.author,
        layout: { businessSide: layout.businessSide, businessWidth: layout.businessWidth },
        customFrame: layout.customFrame,
      }, Panel))
    }


    return { apply, inject: INJECT }
  }
})
