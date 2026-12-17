/* izyAether v2「纸与墨」· 编辑（按块 / 对比原版 / 恢复 / 历史 / 拖动 / 换封面）
 * 依据：交接说明 §4.2、§5.6、§7；设计源码 V-Editor
 */
(function () {
  'use strict';
  const V2 = window.V2, esc = V2.esc;
  const POOL = V2.COVER_POOL;
  V2.state = V2.state || {};
  function tokHtml(str) {
    return esc(String(str == null ? '' : str)).replace(/\{\{([^{}]+)\}\}/g, function (m, name) {
      return '<span class="tok">' + esc(String(name).trim()) + '</span>';
    });
  }

  /* ══════════ 块解析 ══════════ */
  function splitHeading(text) {
    const s = String(text || '');
    let m = /^(\d+)([.、:：]?\s*)(.*)$/.exec(s);
    if (m && (m[2] || m[3])) return { kind: 'num', tag: m[1], sep: m[2] || ' ', head: m[3] };
    const ci = s.search(/[：:]/);
    if (ci > 0 && ci <= 18 && s.slice(ci + 1).trim()) return { kind: 'colon', tag: s.slice(0, ci), sep: s.charAt(ci), head: s.slice(ci + 1) };
    return { kind: 'plain', tag: s, sep: '', head: '' };
  }
  function headingOf(b) {
    if (!b || b.level <= 0) return '';
    if (b.kind === 'plain') return b.tag || '';
    return (b.tag || '') + (b.sep || ' ') + (b.head || '');
  }
  function blockRaw(b) {
    return (b.level > 0 ? '#'.repeat(b.level) + ' ' + headingOf(b) + '\n' : '') + (b.body || '');
  }
  function serializeBlocks(blocks) {
    return blocks.map(function (b) {
      const body = String(b.body || '').replace(/^\n+|\n+$/g, '');
      return (b.level > 0 ? '#'.repeat(b.level) + ' ' + headingOf(b) + '\n' : '') + body;
    }).join('\n\n');
  }
  function parseBlocks(content) {
    const raw = String(content == null ? '' : content).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const lines = raw.split('\n');
    const heads = [];
    for (let i = 0; i < lines.length; i++) if (/^#{1,6}\s+/.test(lines[i])) heads.push(i);
    const out = [];
    function addBlock(headLine, bodyLines) {
      let level = 0, heading = '', tag = '正文', sep = '', head = '', kind = 'none';
      if (headLine) {
        const mm = /^(#{1,6})\s+(.*)$/.exec(headLine);
        level = mm[1].length; heading = mm[2].trim();
        const info = splitHeading(heading);
        tag = info.tag; sep = info.sep; head = info.head; kind = info.kind;
      }
      out.push({ id: V2.uid('b'), level: level, heading: heading, tag: tag, sep: sep, head: head, kind: kind, body: bodyLines.join('\n') });
    }
    if (!heads.length) {
      if (raw.length === 0) return [];
      addBlock(null, lines);
      return out;
    }
    if (heads[0] > 0) {
      const pre = lines.slice(0, heads[0]);
      if (pre.join('').trim() !== '') addBlock(null, pre);
    }
    for (let k = 0; k < heads.length; k++) {
      const start = heads[k];
      const end = (k + 1 < heads.length) ? heads[k + 1] : lines.length;
      addBlock(lines[start], lines.slice(start + 1, end));
    }
    return out;
  }
  function cloneBlocks(bs) { return JSON.parse(JSON.stringify(bs || [])); }
  function blockChanged(a, b) {
    if (!a || !b) return true;
    return blockRaw(a) !== blockRaw(b);
  }
  function changeInfo(st) {
    let n = st.draft.title !== st.original.title ? 1 : 0;
    const len = Math.max(st.blocks.length, st.origBlocks.length);
    for (let i = 0; i < len; i++) {
      if (i >= st.blocks.length || i >= st.origBlocks.length) { n++; continue; }
      if (blockChanged(st.blocks[i], st.origBlocks[i])) n++;
    }
    return n;
  }
  function isDirty(st) {
    const base = st.baseCard || V2.blankCard();
    return st.draft.title !== (base.title || '') || st.draft.content !== (base.content || '') || st.draft.coverKey !== V2.coverIndex(base);
  }
  function isTextEdited(st) {
    return st.draft.title !== st.original.title || st.draft.content !== st.original.content;
  }

  /* ══════════ 初始化 ══════════ */
  function initEditor(id, from) {
    const existing = V2.state.editor;
    if (existing && existing.active && existing.id === id && existing.from === from) return existing;
    let base = null, isNew = id === 'new';
    if (!isNew) {
      base = V2.cardById(id);
      if (!base) return null;
    } else {
      base = V2.blankCard();
    }
    const original = isNew ? { title: '', content: '' } : V2.originOf(base);
    const origBlocks = parseBlocks(original.content);
    const blocks = parseBlocks(base.content);
    if (!blocks.length) blocks.push({ id: V2.uid('b'), level: 0, heading: '', tag: '正文', sep: '', head: '', kind: 'none', body: '' });
    const draft = {
      title: isNew ? '' : base.title, content: isNew ? '' : base.content,
      coverKey: isNew ? base.coverKey : V2.coverIndex(base),
      type: base.type || 'prompt', category: base.category || '未分类',
      tags: V2.clone(base.tags || []), targetModel: base.targetModel || '通用', note: base.note || '',
      source: base.source || '', sourceUrl: base.sourceUrl || '', srcLabel: base.srcLabel || '',
      originId: base.originId || '', originTitle: base.originTitle || '', originContent: base.originContent || '',
      originSrc: base.originSrc || '', originUrl: base.originUrl || '',
      createdAt: base.createdAt || Date.now(), varValues: V2.clone(base.varValues || {}),
      varDefaults: V2.clone(base.varDefaults || {}), useCount: base.useCount || 0,
      lastUsedAt: base.lastUsedAt || 0, fav: base.fav === true, pinned: base.pinned === true,
      pinnedAt: base.pinnedAt || 0, ghRepo: base.ghRepo || '', importedFrom: base.importedFrom || ''
    };
    const selected = blocks.length > 1 ? blocks[1].id : blocks[0].id;
    const st = {
      active: true, id: isNew ? 'new' : String(base.id), from: from, isNew: isNew,
      baseCard: isNew ? null : V2.clone(base), baseId: isNew ? '' : String(base.id),
      baseBuiltin: !!(base && base.builtin), draft: draft, original: original, blocks: blocks,
      origBlocks: origBlocks, selected: selected, compare: false, undo: [], dragId: null,
      wobble: false, varBlockId: '', focusSel: null
    };
    V2.state.editor = st;
    return st;
  }

  /* ══════════ 视图 ══════════ */
  function diffTokens(a, b) {
    if (a === b) return a ? [{ t: 'eq', s: a }] : [];
    if (!a) return [{ t: 'add', s: b }];
    if (!b) return [{ t: 'del', s: a }];
    const n = a.length, m = b.length;
    if (n * m > 2000000) {
      let i = 0; while (i < n && i < m && a.charAt(i) === b.charAt(i)) i++;
      let j = 0; while (j < n - i && j < m - i && a.charAt(n - 1 - j) === b.charAt(m - 1 - j)) j++;
      const out = [];
      if (i) out.push({ t: 'eq', s: a.slice(0, i) });
      if (n - i - j) out.push({ t: 'del', s: a.slice(i, n - j) });
      if (m - i - j) out.push({ t: 'add', s: b.slice(i, m - j) });
      if (j) out.push({ t: 'eq', s: a.slice(n - j) });
      return out;
    }
    const dp = new Array(n + 1);
    for (let i = 0; i <= n; i++) dp[i] = new Uint16Array(m + 1);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a.charAt(i) === b.charAt(j) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = []; let i = 0, j = 0;
    function push(t, s) { if (!s) return; const last = out[out.length - 1]; if (last && last.t === t) last.s += s; else out.push({ t: t, s: s }); }
    while (i < n && j < m) {
      if (a.charAt(i) === b.charAt(j)) { push('eq', a.charAt(i)); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { push('del', a.charAt(i)); i++; }
      else { push('add', b.charAt(j)); j++; }
    }
    while (i < n) { push('del', a.charAt(i)); i++; }
    while (j < m) { push('add', b.charAt(j)); j++; }
    return out;
  }
  function diffHtml(a, b) {
    return diffTokens(String(a || ''), String(b || '')).map(function (x) {
      if (x.t === 'eq') return esc(x.s);
      if (x.t === 'add') return '<span class="add">' + esc(x.s) + '</span>';
      return '<span class="del">' + esc(x.s) + '</span>';
    }).join('');
  }
  function changeLabel(st) {
    const n = changeInfo(st);
    if (st.compare) return '改了 ' + n + ' 处 · 隐藏对比';
    return n > 0 ? ('改了 ' + n + ' 处 · 对比原版') : '对比原版';
  }
  function blocksHtml(st) {
    let html = '';
    st.blocks.forEach(function (b, i) {
      const black = i < 2;
      if (st.compare) {
        const ob = st.origBlocks[i];
        const sameHead = ob && (headingOf(ob) === headingOf(b));
        const bodyDiff = diffHtml(ob ? ob.body : '', b.body);
        html += '<div class="blk cmp" data-bid="' + esc(b.id) + '">' +
          '<span class="blk-head">' + tagHtmlStatic(b, black) + '</span>' +
          (!sameHead && ob ? '<div class="blk-oldhead">原版：<span class="del">' + esc(headingOf(ob) || '正文') + '</span></div>' : '') +
          '<div class="blk-body cmp-body">' + (bodyDiff || '') + '</div></div>';
        return;
      }
      if (st.selected === b.id) {
        const vnames = V2.parseVars(b.body);
        html += '<div class="blk on' + (st.dragId === b.id ? ' drag-ready' : '') + '" data-bid="' + esc(b.id) + '">' +
          '<span class="blk-head">' + tagInputs(b, black) + '</span>' +
          (vnames.length ? '<span class="blk-vars-row" aria-label="正文里的变量">' + vnames.map(function (v) { return '<span class="tok">' + esc(v) + '</span>'; }).join('') + '</span>' : '') +
          '<textarea class="blk-body-input" rows="2" spellcheck="false" placeholder="在这里写正文…">' + esc(String(b.body).trim()) + '</textarea>' +
          '<span class="ed-tools">' +
          '<button type="button" class="ed-tool primary" data-act="edInsertVar" data-bid="' + esc(b.id) + '">插入变量</button>' +
          '<button type="button" class="ed-tool' + (st.dragId === b.id ? ' on' : '') + '" data-act="edDrag" data-bid="' + esc(b.id) + '">' + (st.dragId === b.id ? '按住拖动' : '拖动排序') + '</button>' +
          '<button type="button" class="ed-tool" data-act="edRestoreBlock" data-bid="' + esc(b.id) + '">恢复原版</button>' +
          '<button type="button" class="ed-tool warn ed-tool-ic" data-act="edDeleteBlock" data-bid="' + esc(b.id) + '" aria-label="删除块">' + V2.icon('trash', 15, 2) + '</button>' +
          '</span></div>';
        return;
      }
      html += '<button type="button" class="blk" data-act="edPick" data-bid="' + esc(b.id) + '">' +
        '<span class="blk-head">' + tagHtmlStatic(b, black) + '</span>' +
        '<span class="blk-body-clip">' + tokHtml(String(b.body).trim().replace(/\*\*|__/g, '')) + '</span></button>';
    });
    if (st.compare) {
      for (let i = st.blocks.length; i < st.origBlocks.length; i++) {
        const ob = st.origBlocks[i]; const black = i < 2;
        html += '<div class="blk cmp removed" data-bid="removed_' + i + '"><span class="blk-head">' + tagHtmlStatic(ob, black) + '</span><div class="blk-body cmp-body"><span class="del">' + esc(String(ob.body).trim()) + '</span></div></div>';
      }
    }
    return html || '<div class="ed-noblk">还没有块，点底部「＋ 块」加一块。</div>';
  }
  function tagHtmlStatic(b, black) {
    if (b.level <= 0) return '<span class="ed-tag plain">正文</span>';
    let s = '<span class="ed-tag' + (black ? ' dark' : '') + '">' + esc(b.tag || '块') + '</span>';
    if (b.kind !== 'plain') s += '<span class="ed-head">' + esc(b.head || '') + '</span>';
    return s;
  }
  function tagInputs(b, black) {
    if (b.level <= 0) return '<span class="ed-tag plain">正文</span>';
    if (b.kind === 'plain') return '<input class="ed-tag-input' + (black ? ' dark' : '') + '" data-field="tag" value="' + esc(b.tag || '') + '" aria-label="块标签">';
    return '<input class="ed-tag-input' + (black ? ' dark' : '') + '" data-field="tag" value="' + esc(b.tag || '') + '" aria-label="块标签">' +
      '<input class="ed-head-input" data-field="head" value="' + esc(b.head || '') + '" placeholder="步骤名" aria-label="块小标题">';
  }
  function rootHtml(st) {
    const coverBg = V2.cardGradient({ id: st.baseId, title: st.draft.title, category: st.draft.category });
    const emoji = POOL[st.draft.coverKey % POOL.length];
    const sourceLine = st.isNew ? '新建的卡' : V2.sourceLine(st.baseCard);
    const n = changeInfo(st);
    const cmpLabel = st.compare ? ('改了 ' + n + ' 处 · 隐藏对比') : (n > 0 ? ('改了 ' + n + ' 处 · 对比原版') : '对比原版');
    return '<div class="screen editor" data-screen="edit">' +
      '<div class="ed-top" id="edTop">' +
      '<button type="button" class="rb g" data-act="edBack" aria-label="返回">' + V2.icon('back', 20, 2.4) + '</button>' +
      '<span class="ed-top-title">编辑</span>' +
      '<button type="button" class="ed-done" data-act="edFinish">完成</button>' +
      '</div>' +
      '<div class="ed-scroll" id="edScroll">' +
      '<div class="ed-cardhead">' +
      '<button type="button" class="ed-cover" data-act="edCover" aria-label="换一个封面" style="background:' + coverBg + '">' +
      '<span class="stk ed-cover-emoji' + (st.wobble ? ' wob' : '') + '">' + (V2.cardStyle() === 'minimal' ? V2.coverGlyph({ title: st.draft.title, category: st.draft.category }) : esc(emoji)) + '</span>' +
      '<span class="ed-cover-btn">↻</span></button>' +
      '<div class="ed-meta">' +
      '<span class="ed-source">' + esc(sourceLine) + '</span>' +
      '<textarea class="ed-title" rows="1" spellcheck="false" aria-label="卡名" placeholder="给这张卡起个名字">' + esc(st.draft.title) + '</textarea>' +
      (!st.isNew ? '<button type="button" class="ed-compare' + (st.compare ? ' on' : '') + '" data-act="edCompare">' + V2.icon('diff', 14, 2.2) + '<span id="edCmpLabel">' + esc(cmpLabel) + '</span></button>' : '') +
      '</div></div>' +
      '<div class="ed-blocks" id="edBlocks">' + blocksHtml(st) + '</div>' +
      '</div>' +
      '<div class="fade-130" aria-hidden="true"></div>' +
      '<div class="ed-bottom g">' +
      '<button type="button" class="ed-tb" data-act="edAddBlock">＋ 块</button>' +
      '<button type="button" class="ed-tb" data-act="edBottomVar">{ } 变量</button>' +
      '<button type="button" class="ed-tb ed-tb-ic" data-act="edUndo" aria-label="撤销">' + V2.icon('undo', 18, 2.2) + '</button>' +
      '<button type="button" class="ed-tb" data-act="edHistory">历史版本</button>' +
      '</div>' +
      '</div>';
  }
  function refreshEditor(st) {
    const host = document.getElementById('screen');
    if (!host) return;
    host.innerHTML = rootHtml(st);
    bindEditor(st);
  }
  function autoGrow(el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.max(1, el.scrollHeight) + 'px';
  }
  function focusBlock(st, bid) {
    const ta = document.querySelector('.blk.on .blk-body-input');
    if (!ta) return;
    if (bid && ta.closest('.blk').dataset.bid !== bid) return;
    try { ta.focus(); } catch (e) { /* ignore */ }
    const sel = st.focusSel;
    st.focusSel = null;
    if (sel && typeof sel.start === 'number') {
      try { ta.setSelectionRange(sel.start, sel.end); } catch (e) { /* ignore */ }
    }
  }

  V2.screens.edit = function (ctx) {
    const id = (ctx && ctx.args && ctx.args[0]) || 'new';
    const from = (ctx && ctx.params && ctx.params.from) || V2.lastSpace();
    const st = initEditor(id, from);
    if (!st) {
      return { html: '<div class="screen"><div class="notfound-box"><div class="stk3 notfound-emoji">🃏</div><b>找不到要编辑的卡</b><span>它可能已被删除。</span><a class="sheet-btn" href="#/library" data-act="space" data-name="library">回卡库</a></div></div>' };
    }
    st.wobble = false;
    return { html: rootHtml(st), bind: function () { bindEditor(st); } };
  };

  function bindEditor(st) {
    const sc = document.getElementById('edScroll');
    const top = document.getElementById('edTop');
    const title = document.querySelector('.ed-title');
    const blocksEl = document.getElementById('edBlocks');
    if (!sc) return;
    if (top) {
      const onSc = function () { top.classList.toggle('scrolled', sc.scrollTop > 4); };
      sc.addEventListener('scroll', onSc, { passive: true }); onSc();
    }
    if (title) {
      autoGrow(title);
      title.addEventListener('focus', function () { st.undoField = 'title'; pushUndo(st); });
      title.addEventListener('input', function () {
        if (st.undoField !== 'title') { st.undoField = 'title'; pushUndo(st); }
        st.draft.title = title.value;
        autoGrow(title);
        updateCmpLabel(st);
      });
    }
    document.querySelectorAll('.blk-body-input').forEach(function (el) {
      autoGrow(el);
      const bid = el.closest('.blk').dataset.bid;
      const ukey = 'body:' + bid;
      el.addEventListener('focus', function () { st.undoField = ukey; pushUndo(st); });
      el.addEventListener('input', function () {
        if (st.undoField !== ukey) { st.undoField = ukey; pushUndo(st); }
        const b = st.blocks.filter(function (x) { return x.id === bid; })[0];
        if (!b) return;
        b.body = el.value;
        st.draft.content = serializeBlocks(st.blocks);
        autoGrow(el);
        updateCmpLabel(st);
      });
    });
    document.querySelectorAll('.blk [data-field]').forEach(function (el) {
      const bid = el.closest('.blk').dataset.bid;
      const hkey = 'head:' + bid + ':' + el.dataset.field;
      el.addEventListener('focus', function () { st.undoField = hkey; pushUndo(st); });
      el.addEventListener('input', function () {
        if (st.undoField !== hkey) { st.undoField = hkey; pushUndo(st); }
        const b = st.blocks.filter(function (x) { return x.id === bid; })[0];
        if (!b) return;
        if (el.dataset.field === 'tag') b.tag = el.value;
        else if (el.dataset.field === 'head') b.head = el.value;
        b.heading = headingOf(b);
        st.draft.content = serializeBlocks(st.blocks);
        updateCmpLabel(st);
      });
    });
    if (st.dragId) {
      let drag = null;
      blocksEl.addEventListener('pointerdown', function (e) {
        if (!st.dragId) return;
        const blk = e.target.closest('.blk');
        if (!blk || blk.dataset.bid !== st.dragId) return;
        if (e.target.closest('.ed-tools')) return;
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        drag = { el: blk, id: st.dragId, y0: e.clientY, pid: e.pointerId, moved: false };
        try { blocksEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        blk.classList.add('dragging');
        pushUndo(st);
      });
      blocksEl.addEventListener('pointermove', function (e) {
        if (!drag) return;
        const dy = e.clientY - drag.y0;
        if (Math.abs(dy) > 4) drag.moved = true;
        drag.el.style.transform = 'translateY(' + dy + 'px)';
        e.preventDefault();
      }, { passive: false });
      function endDrag(e) {
        if (!drag) return;
        const d = drag; drag = null;
        try { blocksEl.releasePointerCapture(d.pid); } catch (err) { /* ignore */ }
        d.el.classList.remove('dragging');
        d.el.style.transform = '';
        if (!d.moved) return;
        const els = Array.prototype.slice.call(blocksEl.querySelectorAll('.blk')).filter(function (x) { return x.dataset.bid && x.dataset.bid.indexOf('removed_') !== 0; });
        const draggedEl = els.filter(function (x) { return x.dataset.bid === d.id; })[0];
        const others = els.filter(function (x) { return x !== draggedEl; });
        let insertAt = others.length;
        for (let i = 0; i < others.length; i++) {
          const r = others[i].getBoundingClientRect();
          if (e.clientY < r.top + r.height / 2) { insertAt = i; break; }
        }
        const rest = st.blocks.filter(function (b) { return b.id !== d.id; });
        const moved = st.blocks.filter(function (b) { return b.id === d.id; })[0];
        if (!moved) return;
        rest.splice(insertAt, 0, moved);
        st.blocks = rest; st.selected = d.id; st.dragId = null;
        st.draft.content = serializeBlocks(st.blocks);
        refreshEditor(st);
      }
      blocksEl.addEventListener('pointerup', endDrag);
      blocksEl.addEventListener('pointercancel', endDrag);
    }
    autoGrow(title);
    if (st.focusSel) setTimeout(function () { focusBlock(st, st.selected); }, 30);
  }
  function updateCmpLabel(st) {
    const el = document.getElementById('edCmpLabel');
    if (el) {
      const n = changeInfo(st);
      el.textContent = st.compare ? ('改了 ' + n + ' 处 · 隐藏对比') : (n > 0 ? ('改了 ' + n + ' 处 · 对比原版') : '对比原版');
    }
  }

  /* ══════════ 撤销 ══════════ */
  function snapshot(st) {
    return JSON.stringify({ title: st.draft.title, coverKey: st.draft.coverKey, blocks: st.blocks, selected: st.selected });
  }
  function pushUndo(st) {
    const snap = snapshot(st);
    if (st.undo.length && st.undo[st.undo.length - 1] === snap) return;
    st.undo.push(snap);
    if (st.undo.length > 30) st.undo.shift();
    const ub = document.querySelector('[data-act="edUndo"]');
    if (ub) ub.disabled = false;
  }

  /* ══════════ 操作 ══════════ */
  V2.actions.edPick = function (el) {
    const st = V2.state.editor; if (!st || !st.active) return;
    if (st.compare) return;
    const id = el.dataset.bid;
    st.selected = st.selected === id ? '' : id;
    st.dragId = null;
    refreshEditor(st);
  };
  V2.actions.edCompare = function () {
    const st = V2.state.editor; if (!st) return;
    st.compare = !st.compare;
    if (st.compare) st.dragId = null;
    refreshEditor(st);
  };
  V2.actions.edCover = function () {
    const st = V2.state.editor; if (!st) return;
    pushUndo(st);
    st.draft.coverKey = (st.draft.coverKey + 1) % POOL.length;
    st.wobble = true;
    refreshEditor(st);
    st.wobble = false;
  };
  V2.actions.edAddBlock = function () {
    const st = V2.state.editor; if (!st) return;
    pushUndo(st);
    const b = { id: V2.uid('b'), level: 1, heading: '新块', tag: '新块', sep: '', head: '', kind: 'plain', body: '' };
    const at = st.blocks.findIndex(function (x) { return x.id === st.selected; });
    if (at >= 0) st.blocks.splice(at + 1, 0, b); else st.blocks.push(b);
    st.selected = b.id; st.dragId = null;
    st.draft.content = serializeBlocks(st.blocks);
    refreshEditor(st);
  };
  V2.actions.edDeleteBlock = function (el) {
    const st = V2.state.editor; if (!st) return;
    const bid = el.dataset.bid || st.selected;
    if (!bid) return;
    pushUndo(st);
    const idx = st.blocks.findIndex(function (x) { return x.id === bid; });
    if (idx < 0) return;
    st.blocks.splice(idx, 1);
    if (!st.blocks.length) st.blocks.push({ id: V2.uid('b'), level: 0, heading: '', tag: '正文', sep: '', head: '', kind: 'none', body: '' });
    st.selected = st.blocks[Math.min(idx, st.blocks.length - 1)].id;
    st.dragId = null;
    st.draft.content = serializeBlocks(st.blocks);
    refreshEditor(st);
  };
  V2.actions.edRestoreBlock = function (el) {
    const st = V2.state.editor; if (!st) return;
    const bid = el.dataset.bid || st.selected;
    const idx = st.blocks.findIndex(function (x) { return x.id === bid; });
    if (idx < 0) return;
    pushUndo(st);
    if (idx < st.origBlocks.length) {
      const ob = st.origBlocks[idx];
      st.blocks[idx] = Object.assign({ id: st.blocks[idx].id }, V2.clone(ob));
      st.selected = st.blocks[idx].id;
    } else {
      st.blocks.splice(idx, 1);
      if (!st.blocks.length) st.blocks.push({ id: V2.uid('b'), level: 0, heading: '', tag: '正文', sep: '', head: '', kind: 'none', body: '' });
      st.selected = st.blocks[Math.min(idx, st.blocks.length - 1)].id;
    }
    st.dragId = null;
    st.draft.content = serializeBlocks(st.blocks);
    refreshEditor(st);
  };
  V2.actions.edDrag = function () {
    const st = V2.state.editor; if (!st) return;
    if (st.compare) { V2.toast('先点「隐藏对比」再拖动'); return; }
    if (!st.selected) { V2.toast('先点选一个块'); return; }
    st.dragId = st.dragId === st.selected ? null : st.selected;
    refreshEditor(st);
    if (st.dragId) V2.toast('按住这一块，拖到新位置');
  };
  V2.actions.edUndo = function () {
    const st = V2.state.editor; if (!st) return;
    if (!st.undo.length) { V2.toast('没有可撤销的操作'); return; }
    const snap = JSON.parse(st.undo.pop());
    st.draft.title = snap.title;
    st.draft.coverKey = snap.coverKey;
    st.blocks = snap.blocks;
    if (snap.selected && st.blocks.some(function (b) { return b.id === snap.selected; })) st.selected = snap.selected;
    st.dragId = null;
    st.draft.content = serializeBlocks(st.blocks);
    refreshEditor(st);
  };
  function joinParent(st) {
    if (st.isNew) {
      const from = st.from || V2.lastSpace();
      return V2.parentRoute(from);
    }
    return 'card/' + encodeURIComponent(st.baseId) + '?from=' + encodeURIComponent(st.from);
  }
  function leaveEditor(st) {
    V2.state.editor = { active: false };
    const target = joinParent(st);
    const p = target.split('/')[0];
    if (p === 'card') V2.go(target);
    else V2.go(target);
  }
  V2.actions.edBack = function () {
    const st = V2.state.editor; if (!st) return;
    if (!isDirty(st)) { leaveEditor(st); return; }
    V2.dialog({
      title: '放弃这张卡的修改？', message: '还没有点「完成」，这次改的标题、正文和封面都不会保存。',
      okText: '放弃', cancelText: '继续编辑', danger: true,
      onOk: function () { leaveEditor(st); }
    });
  };
  V2.actions.edFinish = function () {
    const st = V2.state.editor; if (!st) return;
    if (!String(st.draft.title || '').trim()) {
      V2.toast('卡名不能为空');
      const t = document.querySelector('.ed-title'); if (t) { t.focus(); t.scrollIntoView({ block: 'center' }); }
      return;
    }
    if (!String(st.draft.content || '').trim()) {
      V2.toast('正文不能为空');
      const t = document.querySelector('.blk-body-input'); if (t) { t.focus(); t.scrollIntoView({ block: 'center' }); }
      return;
    }
    if (!isDirty(st)) { leaveEditor(st); return; }
    const now = Date.now();
    const d = st.draft, content = d.content;
    let saved = null;
    try {
      if (st.isNew) {
        const title = d.title.trim();
        const rec = {
          id: V2.uid('p'), title: title, content: content,
          type: d.type, category: d.category || '未分类', tags: V2.clone(d.tags),
          targetModel: d.targetModel || '通用', note: d.note || '',
          source: '', sourceUrl: '', srcLabel: '', builtin: false,
          originId: '', originTitle: title, originContent: content,
          originSrc: '', originUrl: '',
          original: { title: title, content: content, note: d.note || '', category: d.category || '未分类', type: d.type },
          mine: null, version: 1, useCount: 0, lastUsedAt: 0, fav: false,
          createdAt: now, updatedAt: now, varValues: {}, varDefaults: {}, prefsOn: true,
          coverKey: d.coverKey, pinned: false, pinnedAt: 0, importedFrom: ''
        };
        saved = V2.saveMine(rec);
        V2.addHistory(saved, 'new');
      } else if (st.baseBuiltin) {
        const base = st.baseCard;
        const orig = st.original;
        const rec = V2.forkRecord(base, {
          title: d.title, content: content, coverKey: d.coverKey, updatedAt: now, type: d.type,
          category: d.category, tags: V2.clone(d.tags), targetModel: d.targetModel, note: d.note || ''
        });
        rec.originId = st.baseId;
        rec.originTitle = orig.title; rec.originContent = orig.content;
        rec.originSrc = V2.sourceLabel(base); rec.originUrl = base.sourceUrl || '';
        rec.original = { title: orig.title, content: orig.content, note: base.note || '', category: base.category || '未分类', type: base.type || 'prompt' };
        rec.version = 2;
        rec.mine = isTextEdited(st) ? { title: d.title, content: content } : null;
        rec.updatedAt = now;
        saved = V2.saveMine(rec);
        V2.addHistory(Object.assign({}, saved, { title: orig.title, content: orig.content, note: base.note || '' }), 'fork');
        V2.addHistory(saved, 'save');
      } else {
        const base = st.baseCard;
        const list = V2.selfPrompts();
        const rec = list.filter(function (x) { return String(x.id) === String(st.baseId); })[0];
        if (!rec) throw new Error('找不到原记录');
        const textChanged = d.title !== base.title || content !== base.content;
        rec.title = d.title; rec.content = content; rec.coverKey = d.coverKey;
        rec.mine = isTextEdited(st) ? { title: d.title, content: content } : null;
        if (textChanged) rec.version = (Number(base.version) || 1) + 1;
        rec.updatedAt = now;
        saved = V2.saveMine(rec);
        V2.addHistory(saved, 'save');
      }
    } catch (e) {
      V2.toast('保存失败：' + ((e && e.message) || e));
      return;
    }
    if (!saved) { V2.toast('保存失败'); return; }
    const from = st.from || V2.lastSpace();
    V2.state.editor = { active: false };
    V2.toast('已保存');
    V2.go('card/' + encodeURIComponent(saved.id) + '?from=' + encodeURIComponent(from));
  };

  /* ══════════ 历史 ══════════ */
  function kindLabel(k) {
    return ({ save: '保存', fork: '从原版另存', restore: '恢复原版', import: '导入', new: '新建', paste: '导入' })[k] || k || '保存';
  }
  V2.actions.edHistory = function () {
    const st = V2.state.editor; if (!st) return;
    const rows = [];
    if (!st.isNew) {
      rows.push('<button type="button" class="hrow" data-act="edHistoryPick" data-orig="1"><span class="hrow-t">原版</span><span class="hrow-d">' + esc(st.original.title || '原版') + '</span></button>');
    }
    if (!st.isNew) {
      const hist = V2.historyOf(st.baseBuiltin ? st.baseId : st.baseId);
      hist.forEach(function (h) {
        const currentBase = st.baseBuiltin ? st.original : st.original;
        if (h.kind === 'fork' && h.title === currentBase.title && h.content === currentBase.content) return;
        rows.push('<button type="button" class="hrow" data-act="edHistoryPick" data-hid="' + esc(h.id) + '"><span class="hrow-t">' + esc(kindLabel(h.kind)) + ' · ' + V2.dateTime(h.createdAt || 0) + '</span><span class="hrow-d">' + esc(h.title || '') + '</span></button>');
      });
    }
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">历史版本</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">点一条载入编辑区，点「完成」才保存。当前未保存的修改不在列表里。</p>' +
      (rows.length ? '<div class="hlist">' + rows.join('') + '</div>' : '<div class="hempty">还没有保存过的版本</div>') +
      (!st.isNew ? '<div class="sheet-btn-row"><button type="button" class="sheet-btn soft" data-act="edRestoreOriginal">恢复原版（清空我的修改）</button></div>' : '') +
      '</div>';
    V2.sheet(inner, { label: '历史版本' });
  };
  V2.actions.edHistoryPick = function (el) {
    const st = V2.state.editor; if (!st) return;
    pushUndo(st);
    const hid = el.dataset.hid;
    if (el.dataset.orig) {
      const version = st.isNew ? null : (el.dataset.orig ? st.original : null);
      if (!version) return;
      st.draft.title = version.title; st.draft.content = version.content;
      st.blocks = parseBlocks(st.draft.content);
      if (!st.blocks.length) st.blocks.push({ id: V2.uid('b'), level: 0, heading: '', tag: '正文', sep: '', head: '', kind: 'none', body: '' });
      st.selected = st.blocks[0].id;
    } else if (hid) {
      const hist = V2.historyOf(st.baseBuiltin ? st.baseId : st.baseId);
      const h = hist.filter(function (x) { return String(x.id) === String(hid); })[0];
      if (!h) return;
      st.draft.title = h.title; st.draft.content = h.content;
      st.blocks = parseBlocks(st.draft.content);
      if (!st.blocks.length) st.blocks.push({ id: V2.uid('b'), level: 0, heading: '', tag: '正文', sep: '', head: '', kind: 'none', body: '' });
      st.selected = st.blocks[0].id;
    }
    st.dragId = null; st.compare = false;
    V2.closeSheet();
    refreshEditor(st);
  };
  V2.actions.edRestoreOriginal = function () {
    const st = V2.state.editor; if (!st || st.isNew) return;
    pushUndo(st);
    st.draft.title = st.original.title;
    st.draft.content = st.original.content;
    st.blocks = parseBlocks(st.draft.content);
    if (!st.blocks.length) st.blocks.push({ id: V2.uid('b'), level: 0, heading: '', tag: '正文', sep: '', head: '', kind: 'none', body: '' });
    st.selected = st.blocks[0].id;
    st.dragId = null; st.compare = false;
    V2.closeSheet();
    refreshEditor(st);
  };

  /* ══════════ 插入变量 ══════════ */
  function openVarSheet(st) {
    if (!st.selected) { V2.toast('先点选一个块'); return; }
    const b = st.blocks.filter(function (x) { return x.id === st.selected; })[0];
    if (!b) return;
    st.varBlockId = b.id;
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">插入变量</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">变量会插到正文光标处；没有光标就追加到这一块末尾。</p>' +
      '<label class="field-label">变量名</label><input id="edVarName" class="field" type="text" autocomplete="off" placeholder="例如：原文" maxlength="40">' +
      '<div class="sheet-error" id="edVarErr"></div>' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn" data-act="edVarApply">' + V2.icon('plus', 16, 2.4) + '插入</button></div>' +
      '</div>';
    V2.sheet(inner, { label: '插入变量', focus: true });
  }
  V2.actions.edInsertVar = function (el) {
    const st = V2.state.editor; if (!st) return;
    const bid = el.dataset.bid || st.selected;
    if (!bid) { V2.toast('先点选一个块'); return; }
    st.selected = bid;
    openVarSheet(st);
  };
  V2.actions.edBottomVar = function () {
    const st = V2.state.editor; if (!st) return;
    openVarSheet(st);
  };
  V2.actions.edVarApply = function () {
    const st = V2.state.editor; if (!st) return;
    const input = document.getElementById('edVarName');
    const err = document.getElementById('edVarErr');
    const name = input ? input.value.trim() : '';
    if (!name) { if (err) err.textContent = '先给变量起个名'; return; }
    if (/[{}\n\r]/.test(name)) { if (err) err.textContent = '变量名里不能有花括号或换行'; return; }
    const b = st.blocks.filter(function (x) { return x.id === st.varBlockId; })[0];
    if (!b) { V2.closeSheet(); return; }
    pushUndo(st);
    const token = '{{' + name + '}}';
    const ta = document.querySelector('.blk.on .blk-body-input');
    let value = b.body, start = String(b.body).trim().length, end = start;
    if (ta) {
      value = ta.value;
      start = typeof ta.selectionStart === 'number' ? ta.selectionStart : value.length;
      end = typeof ta.selectionEnd === 'number' ? ta.selectionEnd : start;
    }
    b.body = value.slice(0, start) + token + value.slice(end);
    st.draft.content = serializeBlocks(st.blocks);
    st.focusSel = { start: start + token.length, end: start + token.length };
    V2.closeSheet();
    refreshEditor(st);
  };
})();
