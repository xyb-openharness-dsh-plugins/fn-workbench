/* 32 号 · 整页视图（Full-Page View）经典脚本封装（file:// 与 HTTP 双形态可用）
 * 规范见 docs/32-FULL-PAGE-VIEW.md，验收见 scripts/probe-page-view.mjs。 */
;(function (global) {
  'use strict'

  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

  function createPageView(options) {
    options = options || {}
    var crumbRoot = options.crumbRoot || '主页'
    var root = options.root || document.body
    var routes = new Map()
    var stack = []
    var overlay = null
    var panel = null
    var bodyEl = null
    var titleEl = null
    var crumbEl = null
    var backBtn = null
    var lastFocus = null
    var lastPointerTarget = null
    var syncingHistory = false
    var savedScrollY = 0

    function lockScroll() {
      if (typeof window === 'undefined') return
      savedScrollY = window.scrollY || document.documentElement.scrollTop || 0
      document.documentElement.classList.add('pv-lock')
    }
    function unlockScroll() {
      if (typeof window === 'undefined') return
      document.documentElement.classList.remove('pv-lock')
      if (savedScrollY) { try { window.scrollTo(0, savedScrollY) } catch (e) {} }
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('pointerdown', function (e) { lastPointerTarget = e.target }, true)
    }

    function define(def) { routes.set(def.key, def); return api }
    function defineAll(list) { (list || []).forEach(define); return api }

    function ensureShell() {
      if (overlay) return
      overlay = document.createElement('div')
      overlay.className = 'pv-overlay'
      overlay.hidden = true
      overlay.setAttribute('role', 'dialog')
      overlay.setAttribute('aria-modal', 'true')

      panel = document.createElement('div')
      panel.className = 'pv-panel'
      panel.tabIndex = -1

      var head = document.createElement('div')
      head.className = 'pv-head'

      var actions = document.createElement('div')
      actions.className = 'pv-head-actions'
      backBtn = document.createElement('button')
      backBtn.type = 'button'
      backBtn.className = 'pv-btn'
      backBtn.innerHTML = '← 返回'
      backBtn.addEventListener('click', function () { api.back() })
      var closeBtn = document.createElement('button')
      closeBtn.type = 'button'
      closeBtn.className = 'pv-btn pv-btn-icon'
      closeBtn.innerHTML = '✕'
      closeBtn.setAttribute('aria-label', '关闭并回到' + crumbRoot)
      closeBtn.addEventListener('click', function () { api.close() })
      actions.append(backBtn, closeBtn)

      var headTitle = document.createElement('div')
      headTitle.className = 'pv-head-title'
      crumbEl = document.createElement('span')
      crumbEl.className = 'pv-crumb'
      titleEl = document.createElement('h2')
      titleEl.className = 'pv-title'
      headTitle.append(crumbEl, titleEl)

      head.append(actions, headTitle)
      bodyEl = document.createElement('div')
      bodyEl.className = 'pv-body'
      panel.append(head, bodyEl)
      overlay.append(panel)
      root.append(overlay)

      overlay.addEventListener('keydown', onKeydown)
    }

    function open(keyOrDef, params) {
      var def = typeof keyOrDef === 'string' ? routes.get(keyOrDef) : keyOrDef
      if (!def || typeof def.render !== 'function') {
        console.warn('[page-view] 未注册的页面：', keyOrDef)
        return null
      }
      var top = stack[stack.length - 1]
      if (top && top.key === def.key) return top

      ensureShell()
      if (!stack.length) { lastFocus = pickTrigger(); lockScroll() }

      var entry = {
        key: def.key,
        title: def.title || def.key,
        crumb: def.crumb || def.title || def.key,
        render: def.render,
        params: params || {},
        contentEl: document.createElement('div'),
        scrollTop: 0
      }
      stack.push(entry)

      bodyEl.replaceChildren(entry.contentEl)
      overlay.hidden = false
      paintHead()
      try {
        var node = def.render(entry.contentEl, api, entry.params)
        if (node && node.nodeType === 1) entry.contentEl.append(node)
      } catch (e) {
        entry.contentEl.innerHTML = '<p class="pv-note">这一页没能打开：' + String(e && e.message || e) + '</p>'
      }
      bodyEl.scrollTop = 0

      pushHistory(entry.key)
      requestAnimationFrame(function () {
        var first = panel.querySelector(FOCUSABLE)
        ;(first || panel).focus()
      })
      return entry
    }

    function pickTrigger() {
      var active = document.activeElement
      if (active && active !== document.body && active !== document.documentElement) return active
      var p = lastPointerTarget
      if (p && p.closest) {
        var el = p.closest('button,a,[tabindex],[data-open]')
        if (el) return el
      }
      return active || null
    }

    function back() {
      if (!stack.length) return
      var depth = stack.length
      if (historyUsable()) {
        try { history.back() } catch (e) { applyDepth(depth - 1); return }
        setTimeout(function () { if (stack.length === depth) applyDepth(depth - 1) }, 250)
        return
      }
      applyDepth(depth - 1)
    }

    function close() {
      if (!stack.length) return
      var depth = stack.length
      if (historyUsable()) {
        try { history.go(-depth) } catch (e) { applyDepth(0); return }
        setTimeout(function () { if (stack.length === depth) applyDepth(0) }, 250)
        return
      }
      applyDepth(0)
    }

    function applyDepth(depth) {
      var target = Math.max(0, Math.min(depth | 0, stack.length))
      while (stack.length > target) {
        var top = stack.pop()
        if (bodyEl) top.scrollTop = bodyEl.scrollTop
      }
      if (!stack.length) { teardown(); return }
      var prev = stack[stack.length - 1]
      overlay.hidden = false
      bodyEl.replaceChildren(prev.contentEl)
      paintHead()
      bodyEl.scrollTop = prev.scrollTop || 0
      requestAnimationFrame(function () {
        var first = panel.querySelector(FOCUSABLE)
        ;(first || panel).focus()
      })
    }

    function historyUsable() {
      return typeof history !== 'undefined' && typeof history.pushState === 'function'
    }

    function teardown() {
      if (!overlay) return
      overlay.hidden = true
      bodyEl.replaceChildren()
      unlockScroll()
      try { if (lastFocus && lastFocus.focus) lastFocus.focus() } catch (e) {}
    }

    function paintHead() {
      var top = stack[stack.length - 1]
      titleEl.textContent = top.title || '未命名页'
      crumbEl.textContent = crumbRoot + ' › ' + (top.crumb || top.title)
      backBtn.hidden = false
      panel.setAttribute('aria-label', top.title || '详情')
    }

    function onKeydown(e) {
      if (e.key === 'Escape') {
        e.preventDefault()
        api.back()
        return
      }
      if (e.key !== 'Tab') return
      var list = Array.from(panel.querySelectorAll(FOCUSABLE)).filter(function (el) { return el.offsetParent !== null })
      if (!list.length) return
      var first = list[0], last = list[list.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }

    function pushHistory(key) {
      if (!historyUsable() || syncingHistory) return
      try { history.pushState({ pv: stack.length }, '', '#page=' + encodeURIComponent(key)) } catch (e) {}
    }
    function onPopState(e) {
      var depth = e.state && typeof e.state.pv === 'number' ? e.state.pv : 0
      applyDepth(depth)
    }
    if (typeof window !== 'undefined') window.addEventListener('popstate', onPopState)

    function openFromHash() {
      if (typeof location === 'undefined') return false
      var m = /(?:^#|&)page=([^&]+)/.exec(location.hash || '')
      if (!m) return false
      var key = decodeURIComponent(m[1])
      if (!routes.has(key)) return false
      open(key)
      return true
    }

    var api = {
      define: define, defineAll: defineAll, open: open, back: back, close: close, openFromHash: openFromHash,
      home: function () { return api.close() },
      get depth() { return stack.length },
      get current() { var t = stack[stack.length - 1]; return t ? t.key : null }
    }
    return api
  }

  global.createPageView = createPageView
})(typeof window !== 'undefined' ? window : globalThis)
