/* izyAether v2「纸与墨」· 桌面 / 卡库 / 合集翻阅
 * 依据：交接说明 §4.2、§5.1、§5.2、§5.4；设计源码 V-Home/V-Library/V-Flow
 */
(function () {
  'use strict';
  const V2 = window.V2, esc = V2.esc;
  V2.state = V2.state || {};
  V2.state.home = V2.state.home || { ang: 0, vel: 0, dragging: false, results: [], query: '' };
  V2.state.library = V2.state.library || { filter: 'all', query: '', view: [], fanCur: null, slantOff: null, layout: 0, select: false, sel: {} };
  V2.state.collection = V2.state.collection || { curCat: '', i: 0 };

  /* ══════════ 桌面：螺旋卡（用户 2026-12-17：参考螺旋上升的照片卡） ══════════ */
  const HELIX = { n: 20, step: 45, dy: 21.3, r: 138, tilt: -9, idle: -0.006 };  /* 用户 2026-12-17：对比 12/16/20/24 后定 20 张（每圈 8 张，2.5 圈） */
  function ringCardHtml(card, i) {
    const bg = V2.cardGradient(card, i);
    const y = (i - (HELIX.n - 1) / 2) * HELIX.dy;
    return '<a class="rc" href="#/card/' + encodeURIComponent(card.id) + '?from=home" data-act="openCard" data-id="' + esc(card.id) + '" data-from="home" data-k="' + i + '" aria-label="' + esc(card.title) + '" style="transform:rotateY(' + (i * HELIX.step) + 'deg) translateY(' + y.toFixed(1) + 'px) translateZ(' + HELIX.r + 'px)">' +
      '<span class="fc" style="background:' + bg + '">' + (card.pinned ? '<span class="rc-pin" aria-label="已置顶">' + V2.icon('pin', 9, 2.4) + '</span>' : '') + '<span class="stk ring-emoji">' + V2.coverGlyph(card) + '</span><span class="ring-name">' + esc(card.title) + '</span></span>' +
      '<span class="fc bk" aria-hidden="true" style="background:' + bg + '"><span class="ring-emoji bk">' + V2.coverGlyph(card) + '</span></span>' +
      '</a>';
  }
  function ribbonCardHtml(card) {
    const bg = V2.cardGradient(card);
    return '<a class="ribbon-card" href="#/card/' + encodeURIComponent(card.id) + '?from=home" data-act="openCard" data-id="' + esc(card.id) + '" data-from="home" style="background:' + bg + '">' +
      '<span class="stk ring-emoji">' + V2.coverGlyph(card) + '</span><span class="ring-name">' + esc(card.title) + '</span></a>';
  }
  function ringHtml() {
    const ring = V2.homeRing(HELIX.n);
    if (!ring.length) return '<div class="home-empty">卡库里还没有卡。点右下角 ＋ 新建或导入。</div>';
    if (V2.depthLevel() === 0) {
      return '<div class="home-ribbon hscroll" aria-label="常用卡">' + ring.map(ribbonCardHtml).join('') + '</div>';
    }
    return '<div class="ring-scene helix"><div class="ring-outer" id="ringOuter" style="transform:rotateX(' + HELIX.tilt + 'deg) rotateY(' + (V2.state.home.ang || 0) + 'deg)">' +
      '<div class="ring-spin" id="ringSpin">' + ring.map(ringCardHtml).join('') + '</div></div></div>';
  }
  V2.screens.home = function () {
    V2.state.home.query = '';
    const ring = V2.homeRing();
    const depth = V2.depthLevel();
    const html = '<div class="screen dark home" data-screen="home">' +
      '<div class="home-glow" aria-hidden="true"></div>' +
      V2.topBar('home') +
      (depth === 0 ? '' : '<div class="ring-wrap" id="ringWrap" aria-label="常用卡环">' + ringHtml() + '</div>') +
      (depth === 0 ? '<div class="ring-wrap flat" id="ringWrap">' + ringHtml() + '</div>' : '') +
      '<div class="home-bottom">' +
      '<label class="g home-search"><span class="home-search-ic">' + V2.icon('search', 20, 2) + '</span>' +
      '<input id="homeSearch" data-input="homeSearch" aria-label="搜索或下指令" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder=""></label>' +
      '<a class="home-plus" href="#/import" data-act="openImport" aria-label="新建或导入">' + V2.icon('plus', 24, 2.4) + '</a>' +
      '</div>' +
      '<div class="home-suggest" id="homeSuggest" hidden></div>' +
      '</div>';
    return { html: html, bind: bindHome };
  };
  function homeState() {
    V2.state.home = V2.state.home || { ang: 0, vel: 0, dragging: false, results: [], query: '' };
    return V2.state.home;
  }
  function updateRingAngle(deg) {
    const s = homeState();
    s.ang = deg;
    const outer = document.getElementById('ringOuter');
    if (outer) outer.style.transform = 'rotateX(' + HELIX.tilt + 'deg) rotateY(' + deg + 'deg)';
    /* 景深：转到背面的卡渐暗，像照片沉进黑暗里 */
    const faces = s._faces || [];
    for (let k = 0; k < faces.length; k++) {
      const c = Math.cos((faces[k].a + deg) * Math.PI / 180);
      const t = Math.pow((c + 1) / 2, 1.2);            /* 1 = 正对，0 = 最远 */
      const blur = Math.round((1 - t) * 6) / 2;          /* 0–3px，按 0.5 取整，少改样式 */
      const bri = (0.55 + 0.45 * t).toFixed(2);
      const key = blur + '|' + bri;
      if (faces[k].key !== key) {
        faces[k].key = key;
        faces[k].el.style.filter = (blur ? 'blur(' + blur + 'px) ' : '') + 'brightness(' + bri + ')';
        faces[k].el.style.opacity = (0.55 + 0.45 * t).toFixed(2);
      }
    }
  }
  function bindHome() {
    const wrap = document.getElementById('ringWrap');
    if (!wrap) return;
    const depth = V2.depthLevel();
    const s = homeState();
    if (depth === 0) return;
    const outer = document.getElementById('ringOuter');
    if (!outer) return;
    if (s._raf) { cancelAnimationFrame(s._raf); s._raf = 0; }
    s._faces = [];
    wrap.querySelectorAll('.rc').forEach(function (rc) {
      const a = Number(rc.dataset.k) * HELIX.step;
      rc.querySelectorAll('.fc').forEach(function (fc) { s._faces.push({ el: fc, a: a }); });
    });
    const IDLE = V2.reduced() ? 0 : HELIX.idle;
    let drag = false, moved = false, startX = 0, startAng = 0, lastX = 0, lastT = 0, vel = 0, pid = null;
    function stopRaf() { if (s._raf) { cancelAnimationFrame(s._raf); s._raf = 0; } }
    function apply(ang) {
      const v = ((ang % 360) + 360) % 360;
      updateRingAngle(v);
    }
    /* 一直转（慢慢自转 + 拖动后的惯性），拖动时由手指接管 */
    function tick(t) {
      if (!document.body.contains(outer)) { s._raf = 0; return; }
      const dt = Math.max(1, Math.min(50, t - lastT));
      lastT = t;
      if (!drag) {
        s.ang += vel * dt + IDLE * dt;
        vel *= Math.pow(0.95, dt / 16.6667);
        if (Math.abs(vel) < 0.0008) vel = 0;
        apply(s.ang);
      }
      s._raf = requestAnimationFrame(tick);
    }
    function startInertia(v) {
      if (V2.reduced() || !v) { s.vel = 0; vel = 0; return; }
      vel = V2.clamp(v, -0.35, 0.35);
      s.vel = vel;
    }
    apply(s.ang || 0);
    lastT = performance.now(); s._raf = requestAnimationFrame(tick);
    wrap.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      if (!e.target.closest('.rc')) return;
      drag = true; moved = false; startX = e.clientX; startAng = s.ang; lastX = e.clientX; lastT = e.timeStamp; vel = 0;
      pid = e.pointerId;
      try { wrap.setPointerCapture(pid); } catch (err) { /* ignore */ }
      wrap.classList.add('grabbing');
    });
    wrap.addEventListener('pointermove', function (e) {
      if (!drag) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) moved = true;
      const dt = Math.max(1, e.timeStamp - lastT);
      const d = e.clientX - lastX;
      if (dt > 0) vel = 0.8 * vel + 0.2 * ((d * 0.5) / dt);
      lastX = e.clientX; lastT = e.timeStamp;
      if (moved) {
        e.preventDefault();
        s.dragging = true;
        apply(startAng + dx * 0.5);
      }
    }, { passive: false });
    function up(e) {
      if (!drag) return;
      drag = false; s.dragging = false;
      wrap.classList.remove('grabbing');
      try { if (pid !== null) wrap.releasePointerCapture(pid); } catch (err) { /* ignore */ }
      if (moved) {
        V2.suppressClick(360);
        startInertia(vel);
      } else {
        s.vel = 0;
      }
      pid = null;
    }
    wrap.addEventListener('pointerup', up);
    wrap.addEventListener('pointercancel', function () { if (drag) { drag = false; s.dragging = false; wrap.classList.remove('grabbing'); s.vel = 0; } });
    wrap.addEventListener('pointerleave', function (e) { if (drag && e.buttons === 0) up(e); });
    /* 搜索框：输入即推荐；Enter 打开最像的一张 */
    const input = document.getElementById('homeSearch');
    if (input) {
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          const list = s.results || [];
          if (list.length) {
            V2.go('card/' + encodeURIComponent(list[0].id) + '?from=home');
          } else if (input.value.trim()) {
            V2.suppressClick(0);
            V2.toast('没有找到相近的卡');
          }
        } else if (e.key === 'Escape') {
          input.value = ''; s.query = ''; paintSuggest('');
        }
      });
    }
    paintSuggest(input ? input.value : '');
  }
  function paintSuggest(q) {
    const panel = document.getElementById('homeSuggest');
    if (!panel) return;
    const s = homeState();
    q = String(q || '').trim();
    s.query = q;
    if (!q) { panel.hidden = true; panel.innerHTML = ''; s.results = []; return; }
    const list = V2.recommend(q, V2.allPrompts());
    s.results = list;
    panel.hidden = false;
    if (!list.length) {
      panel.innerHTML = '<div class="hs-empty">没找到相近的卡。换个说法，或直接去卡库搜「标题 / 正文 / 变量」。</div>';
      return;
    }
    panel.innerHTML = '<div class="hs-head">最像的 ' + list.length + ' 张</div>' + list.slice(0, 5).map(function (p) {
      return '<button type="button" class="hs-row" data-act="openCard" data-id="' + esc(p.id) + '" data-from="home">' +
        '<span class="hs-emoji">' + V2.coverGlyph(p, true) + '</span>' +
        '<span class="hs-main"><b>' + esc(p.title) + '</b><i>' + esc(V2.typeLabelCn(p) + ' · ' + (p.category || '未分类')) + '</i></span>' +
        '<span class="hs-go">' + V2.icon('chev', 14, 2.2) + '</span></button>';
    }).join('');
  }
  V2.inputs.homeSearch = function (el) { paintSuggest(el.value); };

  /* ══════════ 卡库 ══════════ */
  function libState() {
    V2.state.library = V2.state.library || { filter: 'all', query: '', view: [], fanCur: null, slantOff: null, layout: 0, select: false, sel: {} };
    if (!V2.state.library.sel || typeof V2.state.library.sel !== 'object') V2.state.library.sel = {};
    return V2.state.library;
  }
  function libCats() {
    const all = V2.allPrompts();
    const counts = {}, order = [];
    all.forEach(function (p) {
      const c = p.category || '未分类';
      if (!(c in counts)) { counts[c] = 0; order.push(c); }
      counts[c]++;
    });
    V2.customCats().forEach(function (c) { if (!(c in counts)) { counts[c] = 0; order.push(c); } });
    return { order: order, counts: counts };
  }
  V2.libViewList = function () {
    const st = libState();
    let base = V2.allPrompts();
    if (st.filter === 'updated') base = V2.ghUpdateInfo().cards;
    else if (st.filter === 'fav') base = base.filter(function (p) { return p.fav === true; });
    else if (st.filter === 'prompt') base = base.filter(function (p) { return p.type !== 'skill'; });
    else if (st.filter === 'skill') base = base.filter(function (p) { return p.type === 'skill'; });
    if (st.cat) base = base.filter(function (p) { return (p.category || '未分类') === st.cat; });
    return V2.searchList(base, st.query);
  };
  function libCardHtml(p, index) {
    const bg = V2.cardGradient(p, index);
    const st = libState();
    const on = !!(st.select && st.sel[String(p.id)]);
    return '<button type="button" class="lib-card' + (on ? ' is-sel' : '') + '" data-act="openCard" data-id="' + esc(p.id) + '" data-from="library" aria-pressed="' + (on ? 'true' : 'false') + '" style="background:' + bg + '">' +
      (p.type === 'skill' ? '<span class="lib-kind">SKILL</span>' : '') +
      (p.fav ? '<span class="lib-fav" aria-label="已收藏">★</span>' : '') +
      '<span class="lib-emoji stk">' + V2.coverGlyph(p) + '</span>' +
      '<span class="lib-title">' + esc(p.title) + '</span>' +
      '<span class="lib-check" aria-hidden="true">' + V2.icon('check', 14, 2.8) + '</span>' +
      '</button>';
  }
  function libCardsHtml(view) {
    if (!view.length) {
      return '<div class="lib-empty"><b>没有符合条件的卡</b><span>试试别的关键词，或回到「全部」。</span></div>';
    }
    return view.map(libCardHtml).join('');
  }
  function libChipHtml(st, cats, updN) {
    const all = V2.allPrompts();
    let html = '<button type="button" class="chip' + (st.filter === 'all' ? ' on' : '') + '" data-act="libFilter" data-filter="all">全部 <span class="chip-n">' + all.length + '</span></button>';
    const favN = all.filter(function (p) { return p.fav === true; }).length;
    const promptN = all.filter(function (p) { return p.type !== 'skill'; }).length;
    const skillN = all.filter(function (p) { return p.type === 'skill'; }).length;
    if (favN || st.filter === 'fav') html += '<button type="button" class="chip' + (st.filter === 'fav' ? ' on' : '') + '" data-act="libFilter" data-filter="fav">收藏 <span class="chip-n">' + favN + '</span></button>';
    html += '<button type="button" class="chip' + (st.filter === 'prompt' ? ' on' : '') + '" data-act="libFilter" data-filter="prompt">Prompt <span class="chip-n">' + promptN + '</span></button>';
    html += '<button type="button" class="chip' + (st.filter === 'skill' ? ' on' : '') + '" data-act="libFilter" data-filter="skill">Skill <span class="chip-n">' + skillN + '</span></button>';
    if (updN || st.filter === 'updated') html += '<button type="button" class="chip' + (st.filter === 'updated' ? ' on' : '') + '" data-act="libFilter" data-filter="updated">有更新 <span class="chip-n">' + updN + '</span></button>';
    return html;
  }
  /* 分类：单独一行，原地筛选（和「全部 / 收藏 / Prompt / Skill」叠加）；选中后可「翻阅」进合集 */
  function libCatRowHtml(st, cats) {
    let html = '<button type="button" class="chip cat' + (!st.cat ? ' on' : '') + '" data-act="libCat" data-cat="">所有分类</button>';
    cats.order.forEach(function (c) {
      html += '<button type="button" class="chip cat' + (st.cat === c ? ' on' : '') + '" data-act="libCat" data-cat="' + esc(c) + '">' + esc(c) + ' <span class="chip-n">' + (cats.counts[c] || 0) + '</span></button>';
    });
    if (st.cat) html += '<button type="button" class="chip cat flip" data-act="openCollection" data-cat="' + esc(st.cat) + '">翻阅 ›</button>';
    return html;
  }
  V2.actions.libCat = function (el) {
    const st = libState();
    st.cat = el.dataset.cat || '';
    st.fanCur = null; st.slantOff = null; st.hallCur = null; st.hallCol = null;
    V2.render();
  };
  V2.screens.library = function (ctx) {
    const st = libState();
    if (ctx && ctx.params && typeof ctx.params.q === 'string') {
      st.query = ctx.params.q;
      st.fanCur = null; st.slantOff = null;
    }
    st.layout = V2.libLayout();
    st.view = V2.libViewList();
    const cups = libCats();
    const updN = V2.ghUpdateInfo().cardCount;
    const selMode = !!st.select;
    const selN = selMode ? Object.keys(st.sel || {}).filter(function (k) { return st.sel[k]; }).length : 0;
    const filterHtml = selMode
      ? '<div class="lib-chips hscroll" aria-label="多选"><button type="button" class="chip" data-act="libSelectCancel">取消</button>' +
        '<button type="button" class="chip" id="libSelectAll" data-act="libSelectAll">' +
        (st.view.length > 0 && st.view.every(function (p) { return st.sel[String(p.id)]; }) ? '全不选' : '全选') + '</button>' +
        '<button type="button" class="chip' + (selN ? ' on' : '') + '" id="libSelectExport" data-act="libSelectExport"' + (selN ? '' : ' disabled') + '>导出组包</button></div>' +
        '<div class="lib-filter-r"><span class="lib-count" id="libCount">已选 <b id="libSelCount">' + selN + '</b> / ' + st.view.length + '</span></div>'
      : '<div class="lib-chips hscroll" aria-label="筛选">' + libChipHtml(st, cups, updN) + '</div>' +
        '<div class="lib-filter-r">' +
        '<button type="button" class="lib-ib" id="libModeBtn" data-act="libMode" data-m="' + (st.layout === 3 ? 0 : 3) + '" aria-label="' + (st.layout === 3 ? '切到网格' : '切到展厅') + '">' + V2.icon(st.layout === 3 ? 'grid' : 'hall', 17, 2) + '</button>' +
        '<button type="button" class="lib-ib" data-act="libSelect" aria-label="多选">' + V2.icon('checkCircle', 18, 2) + '</button></div>';
    const html = '<div class="screen library' + (selMode ? ' selmode' : '') + (st.layout === 3 ? ' is-hall' : '') + '" data-screen="library">' +
      V2.topBar('library') +
      '<div class="lib-filter">' + filterHtml + '</div>' +
      (selMode ? '' : '<div class="lib-cats hscroll" aria-label="分类">' + libCatRowHtml(st, cups) + '</div>') +
      '<div class="lib-area" id="libArea"><div class="lib-inner" id="libInner">' + libCardsHtml(st.view) + '</div>' +
      '<div class="hall-feature" id="hallFeature" hidden></div></div>' +
      '<div class="fade-bottom" aria-hidden="true"></div>' +
      '<div class="lib-bottom">' +
      '<label class="g searchbar"><span class="searchbar-ic">' + V2.icon('search', 20, 2) + '</span>' +
      '<input id="libSearch" data-input="libSearch" aria-label="在卡库里搜索" autocomplete="off" spellcheck="false" placeholder="搜标题、正文、变量" value="' + esc(st.query || '') + '"></label>' +
      '<a class="lib-plus" href="#/import" data-act="openImport" aria-label="新建或导入">' + V2.icon('plus', 24, 2.4) + '</a>' +
      '</div>' +
      '</div>';
    return { html: html, bind: bindLibrary };
  };
  function initCursors() {
    const st = libState();
    const n = st.view.length;
    if (st.fanCur === null || st.fanCur === undefined) st.fanCur = n > 12 ? 5.5 : (n - 1) / 2;
    if (st.slantOff === null || st.slantOff === undefined) st.slantOff = 0;
  }
  function clampCursors() {
    const st = libState();
    const n = st.view.length;
    const fanMin = n > 12 ? 5.5 : (n - 1) / 2;
    const fanMax = n > 12 ? Math.max(5.5, n - 6.5) : (n - 1) / 2;
    st.fanCur = V2.clamp(Number(st.fanCur), fanMin, fanMax);
    st.slantOff = V2.clamp(Number(st.slantOff), 0, Math.max(0, n - 12));
  }
  function applyLibLayout(animate) {
    const st = libState();
    const area = document.getElementById('libArea');
    const inner = document.getElementById('libInner');
    if (!area || !inner) return;
    const cards = Array.prototype.slice.call(inner.querySelectorAll('.lib-card'));
    const mode = st.layout;
    area.classList.toggle('mode-grid', mode === 0);
    area.classList.toggle('mode-hall', mode === 3);
    area.classList.toggle('mode-3d', mode !== 0);
    /* 景深一直开着（网格的卡都在 z=0，看起来不变）；切换时就不会突然跳一下 */
    area.style.perspective = (mode === 0 || mode === 3) ? '560px' : '900px';
    area.style.perspectiveOrigin = '50% 30%';
    area.style.overflowY = mode === 0 ? 'auto' : 'hidden';
    inner.style.position = mode === 0 ? 'relative' : 'absolute';
    inner.style.inset = mode === 0 ? '' : '0';
    inner.style.height = mode === 0 ? (Math.max(1, Math.ceil(Math.max(1, cards.length) / 3)) * 146 + 96) + 'px' : '100%';
    if (mode === 0) {
      area.scrollTop = 0;
      cards.forEach(function (el, i) {
        const col = i % 3, row = Math.floor(i / 3);
        el.style.width = '112px'; el.style.height = '138px'; el.style.setProperty('--fs', '44px');
        el.style.transform = 'translate3d(' + (16 + col * 121) + 'px,' + (row * 146 - (st._gridShift || 0)) + 'px,0) rotateY(0deg) scale(1)';
        el.style.zIndex = '1'; el.style.opacity = '1'; el.style.visibility = 'visible'; el.style.pointerEvents = 'auto';
      });
    } else if (mode === 1) {
      const off = st.slantOff || 0;
      cards.forEach(function (el, i) {
        const j = i - off;
        const on = j >= -0.5 && j < 11.5;
        el.style.width = '150px'; el.style.height = '196px'; el.style.setProperty('--fs', '62px');
        const x = -20 + j * 36, y = 290 - j * 26, z = -j * 30;
        el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,' + z + 'px) rotateY(-38deg) rotateX(6deg)';
        el.style.zIndex = String(20 - Math.floor(j));
        el.style.opacity = on ? '1' : '0';
        el.style.visibility = on ? 'visible' : 'hidden';
        el.style.pointerEvents = on ? 'auto' : 'none';
      });
    } else if (mode === 3) {
      /* 展厅：从里面看一面弧形照片墙，三行；前面浮一张放大的卡（图二的感觉） */
      const n = cards.length;
      const maxCol = Math.max(0, Math.ceil(n / 3) - 1);
      /* 第一次进展厅从第 3 列开始，左右两边都有墙 */
      if (st.hallCur === undefined || st.hallCur === null) st.hallCur = Math.min(n - 1, Math.min(2, maxCol) * 3);
      st.hallCur = V2.clamp(Math.round(Number(st.hallCur) || 0), 0, Math.max(0, n - 1));
      if (typeof st.hallCol !== 'number' || !isFinite(st.hallCol)) st.hallCol = Math.floor(st.hallCur / 3);
      st.hallCol = V2.clamp(st.hallCol, 0, maxCol);
      /* 弯得更深（用户 2026-12-17：展厅不够立体，后面弯曲幅度大一点）：半径小、每列角度大，两边的墙明显朝人包过来；越靠边越暗 */
      const R = 240, Z0 = 300, STEP = 26;
      cards.forEach(function (el, i) {
        const col = Math.floor(i / 3), row = i % 3;
        const a = (col - st.hallCol) * STEP;
        const on = Math.abs(a) <= 80;
        const rad = a * Math.PI / 180;
        const x = 195 - 50 + R * Math.sin(rad), z = -Z0 + R * (1 - Math.cos(rad)), y = -40 + row * 142;
        /* 尺寸和网格一样（112×138），只用 scale 缩小：切换时只动 transform，不重新排版 */
        el.style.width = '112px'; el.style.height = '138px'; el.style.setProperty('--fs', '44px');
        el.style.transform = 'translate3d(' + (x - 6).toFixed(1) + 'px,' + (y - 2) + 'px,' + z.toFixed(1) + 'px) rotateY(' + (-a).toFixed(1) + 'deg) scale(.9)';
        el.style.zIndex = String(10 - Math.abs(Math.round(a / STEP)));
        el.style.setProperty('--hdim', on ? (Math.min(1, Math.abs(a) / 80) * .5).toFixed(2) : '0');
        el.style.opacity = on ? (i === st.hallCur ? '1' : '.9') : '0';
        el.style.visibility = on ? 'visible' : 'hidden';
        el.style.pointerEvents = on ? 'auto' : 'none';
        el.classList.toggle('hall-on', i === st.hallCur);
      });
      paintHallFeature();
    } else {
      const cur = st.fanCur || 0;
      cards.forEach(function (el, i) {
        const d = i - cur;
        const on = Math.abs(d) <= 5.5;
        el.style.width = '140px'; el.style.height = '188px'; el.style.setProperty('--fs', '60px');
        const a = d * 12, r = 520;
        const x = 195 - 70 + Math.sin(a * Math.PI / 180) * r;
        const y = r - Math.cos(a * Math.PI / 180) * r + 150;
        el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + a.toFixed(1) + 'deg)';
        el.style.zIndex = String(20 - Math.abs(Math.round(d)));
        el.style.opacity = on ? '1' : '0';
        el.style.visibility = on ? 'visible' : 'hidden';
        el.style.pointerEvents = on ? 'auto' : 'none';
      });
    }
    if (mode !== 3) {
      const hf = document.getElementById('hallFeature');
      if (hf) hf.hidden = true;
      cards.forEach(function (el) { el.classList.remove('hall-on'); el.style.removeProperty('--hdim'); });
    }
    if (inner.querySelector('.lib-empty')) {
      inner.style.height = mode === 0 ? '580px' : '100%';
    }
  }
  V2.libApplyLayout = applyLibLayout;
  function paintHallFeature() {
    const st = libState();
    const hf = document.getElementById('hallFeature');
    if (!hf) return;
    const p = st.view[st.hallCur];
    if (!p) { hf.hidden = true; return; }
    hf.hidden = false;
    if (hf.dataset.id === String(p.id)) return;
    hf.dataset.id = String(p.id);
    hf.innerHTML = '<button type="button" class="hf-card" data-act="openCard" data-id="' + esc(p.id) + '" data-from="library" style="background:' + V2.cardGradient(p, st.hallCur) + '">' +
      '<span class="hf-kind">' + esc(V2.typeLabel(p)) + ' · ' + esc(p.category || '未分类') + '</span>' +
      '<span class="hf-glass"><b class="hf-title">' + esc(p.title) + '</b>' +
      (p.note ? '<span class="hf-note">' + esc(p.note) + '</span>' : '') +
      '<span class="hf-open">打开这张 ›</span></span></button>';
    hf.classList.remove('hf-in'); void hf.offsetWidth; hf.classList.add('hf-in');
  }
  /* 把第 id 张请到展厅前面；已经在前面就返回 false（交给打开） */
  V2.hallFeature = function (id) {
    const st = libState();
    const i = st.view.findIndex(function (p) { return String(p.id) === String(id); });
    if (i < 0 || i === st.hallCur) return false;
    st.hallCur = i; st.hallCol = Math.floor(i / 3);
    applyLibLayout(true);
    return true;
  };
  function paintLib(resetCursors) {
    const st = libState();
    st.view = V2.libViewList();
    if (resetCursors) { st.fanCur = null; st.slantOff = null; st.hallCur = null; st.hallCol = null; }
    const inner = document.getElementById('libInner');
    if (!inner) return;
    inner.innerHTML = libCardsHtml(st.view);
    const cnt = document.getElementById('libCount');
    if (cnt) {
      if (st.select) {
        cnt.innerHTML = '已选 <b id="libSelCount">' + Object.keys(st.sel || {}).filter(function (k) { return st.sel[k]; }).length + '</b> / ' + st.view.length;
      } else cnt.textContent = st.view.length + ' 张';
    }
    if (st.select) syncLibSelDom();
    initCursors(); clampCursors();
    const area = document.getElementById('libArea');
    if (area) area.scrollTop = 0;
    if (area) area.classList.add('no-anim');
    applyLibLayout(false);
    if (area) requestAnimationFrame(function () { requestAnimationFrame(function () { area.classList.remove('no-anim'); }); });
  }
  V2.libPaint = paintLib;
  V2.inputs.libSearch = function (el) {
    const st = libState();
    st.query = el.value;
    paintLib(true);
  };
  V2.actions.libFilter = function (el) {
    const st = libState();
    const f = el.dataset.filter || 'all';
    st.filter = f;
    st.fanCur = null; st.slantOff = null; st.hallCur = null; st.hallCol = null;
    V2.render();
  };
  function selectedLibIds() {
    const st = libState();
    return Object.keys(st.sel || {}).filter(function (k) { return st.sel[k]; });
  }
  function syncLibSelDom() {
    const st = libState();
    const lib = document.querySelector('.library');
    if (!lib) return;
    lib.querySelectorAll('.lib-card').forEach(function (el) {
      const on = !!(st.select && st.sel[String(el.dataset.id)]);
      el.classList.toggle('is-sel', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const n = selectedLibIds().length;
    const cnt = document.getElementById('libSelCount');
    if (cnt) cnt.textContent = String(n);
    const exp = document.getElementById('libSelectExport');
    if (exp) { exp.disabled = n === 0; exp.classList.toggle('on', n > 0); }
    const allBtn = document.getElementById('libSelectAll');
    if (allBtn) allBtn.textContent = st.view.length > 0 && st.view.every(function (p) { return st.sel[String(p.id)]; }) ? '全不选' : '全选';
  }
  V2.libSelectToggle = function (id) {
    const st = libState();
    if (!st.select) return;
    const k = String(id);
    if (st.sel[k]) delete st.sel[k]; else st.sel[k] = 1;
    syncLibSelDom();
  };
  V2.actions.libSelect = function () {
    const st = libState();
    st.select = true; st.sel = {};
    V2.render();
  };
  V2.actions.libSelectCancel = function () {
    const st = libState();
    st.select = false; st.sel = {};
    V2.render();
  };
  V2.actions.libSelectAll = function () {
    const st = libState();
    const allOn = st.view.length > 0 && st.view.every(function (p) { return st.sel[String(p.id)]; });
    st.view.forEach(function (p) {
      if (allOn) delete st.sel[String(p.id)]; else st.sel[String(p.id)] = 1;
    });
    syncLibSelDom();
  };
  V2.actions.libSelectExport = function () {
    const st = libState();
    const ids = selectedLibIds();
    if (!ids.length) { V2.toast('先勾几张卡'); return; }
    const recs = V2.allPrompts().filter(function (p) { return !!st.sel[String(p.id)]; });
    if (!recs.length) { V2.toast('选中的卡已经不在卡库里'); return; }
    const json = V2.packBuild(recs);
    const d = new Date();
    const name = 'izyAether-pack-' + d.getFullYear() + V2.pad2(d.getMonth() + 1) + V2.pad2(d.getDate()) + '-' + V2.pad2(d.getHours()) + V2.pad2(d.getMinutes()) + '.json';
    const ok = V2.downloadText(name, json, 'application/json;charset=utf-8');
    if (!ok) { V2.toast('浏览器不允许下载，请检查权限'); return; }
    V2.toast('已导出组包 · ' + recs.length + ' 张');
    st.select = false; st.sel = {};
    V2.render();
  };
  V2.actions.libMode = function (el) {
    const st = libState();
    const m = Number(el.dataset.m);
    if (m !== 0 && m !== 3) return;
    st.layout = m;
    V2.patchPrefs({ libLayout: m });
    const btn = document.getElementById('libModeBtn');
    if (btn) {
      btn.dataset.m = String(m === 3 ? 0 : 3);
      btn.setAttribute('aria-label', m === 3 ? '切到网格' : '切到展厅');
      btn.innerHTML = V2.icon(m === 3 ? 'grid' : 'hall', 17, 2);
    }
    const lib = document.querySelector('.library');
    if (lib) lib.classList.toggle('is-hall', m === 3);
    initCursors(); clampCursors();
    const area = document.getElementById('libArea');
    const inner = document.getElementById('libInner');
    if (!area || !inner) { applyLibLayout(true); return; }
    const cards = Array.prototype.slice.call(inner.querySelectorAll('.lib-card'));
    const ar = area.getBoundingClientRect();
    const seen = cards.map(function (el) {
      if (el.style.visibility === 'hidden') return false;
      const b = el.getBoundingClientRect();
      return b.bottom > ar.top - 20 && b.top < ar.bottom + 20;
    });
    /* 网格往下滚过：先把卡按当前看到的位置摆好（滚动量折进 transform），再开始动画，免得先跳回顶部 */
    const sTop = area.scrollTop;
    if (m === 3 && sTop > 0) {
      area.classList.add('no-anim');
      st.layout = 0; st._gridShift = sTop;
      applyLibLayout(false);
      void area.offsetWidth;
      st._gridShift = 0; st.layout = m;
      area.classList.remove('no-anim');
    }
    cards.forEach(function (el, i) { el.classList.toggle('snap', !seen[i]); });
    clearTimeout(V2._libMoveT);
    area.classList.add('lib-moving');
    void area.offsetWidth;
    applyLibLayout(true);
    V2._libMoveT = setTimeout(function () {
      area.classList.remove('lib-moving');
      cards.forEach(function (el) { el.classList.remove('snap'); });
    }, 820);
  };
  V2.actions.openCollection = function (el) {
    const cat = el.dataset.cat || '';
    V2.go('collection/' + encodeURIComponent(cat));
  };
  V2.actions.menuPin = function (el) {
    const card = V2.cardById(el.dataset.id);
    if (!card) return;
    V2.closeSheet();
    const on = !card.pinned;
    V2.setPinned(card, on);
    V2.toast(on ? '已置顶到桌面卡环' : '已取消置顶');
    V2.render();
  };
  V2.actions.menuFav = function (el) {
    const card = V2.cardById(el.dataset.id);
    if (!card) return;
    V2.closeSheet();
    const on = !card.fav;
    V2.setFav(card, on);
    V2.toast(on ? '已收藏' : '已取消收藏');
    V2.render();
  };
  V2.actions.menuSelect = function (el) {
    const st = libState();
    const id = String(el.dataset.id || '');
    if (!id) return;
    st.select = true; st.sel = {}; st.sel[id] = 1;
    V2.closeSheet();
    V2.render();
  };
  V2.actions.menuEdit = function (el) {
    const id = el.dataset.id;
    V2.closeSheet();
    V2.go('edit/' + encodeURIComponent(id));
  };
  V2.actions.menuTrash = function (el) {
    const id = el.dataset.id;
    const card = V2.cardById(id);
    if (!card) return;
    V2.closeSheet();
    V2.dialog({
      title: card.builtin ? '删除这张内置卡？' : '移入回收站？',
      message: card.builtin ? '会从卡库隐藏，并进入回收站，7 天内可恢复。' : '「' + card.title + '」会进入回收站，7 天内可恢复。',
      okText: card.builtin ? '删除' : '移入回收站', danger: true,
      onOk: function () {
        V2.moveToTrash(card);
        V2.toast(card.builtin ? '已删除，可在「我 → 回收站」恢复' : '已移入回收站');
        V2.render();
      }
    });
  };
  function bindLibrary() {
    const area = document.getElementById('libArea');
    if (!area) return;
    const st = libState();
    initCursors(); clampCursors();
    const hi = Array.isArray(st.highlight) ? st.highlight.slice() : [];
    let hiIdx = -1;
    if (hi.length) {
      const set = {};
      hi.forEach(function (id) { set[String(id)] = 1; });
      area.querySelectorAll('.lib-card').forEach(function (el) { if (set[String(el.dataset.id)]) el.classList.add('is-new'); });
      hiIdx = st.view.findIndex(function (p) { return set[String(p.id)]; });
      if (hiIdx >= 0) {
        const n = st.view.length;
        if (st.layout === 1) {
          st.slantOff = V2.clamp(hiIdx - 2, 0, Math.max(0, n - 12));
        } else if (st.layout === 2) {
          const fanMin = n > 12 ? 5.5 : (n - 1) / 2;
          const fanMax = n > 12 ? Math.max(5.5, n - 6.5) : (n - 1) / 2;
          st.fanCur = V2.clamp(hiIdx, fanMin, fanMax);
        }
      }
      st.highlight = null;
    }
    area.classList.add('no-anim');
    applyLibLayout(false);
    requestAnimationFrame(function () { requestAnimationFrame(function () { area.classList.remove('no-anim'); }); });
    if (hiIdx >= 0 && st.layout === 0) {
      area.scrollTop = Math.max(0, Math.floor(hiIdx / 3) * 146 - 100);
    } else if (hiIdx < 0 && st.layout === 0 && typeof st.scrollTop === 'number') {
      area.scrollTop = Math.max(0, st.scrollTop);
      st.scrollTop = 0;
    }
    let timer = null, start = null, moved = false, dragging = false, pid = null, base = 0, live = 0, mode0 = 0, longPressed = false;
    function clearTimer() { if (timer) { clearTimeout(timer); timer = null; } }
    function down(e) {
      if (e.button !== undefined && e.button !== 0) return;
      const cardEl = e.target.closest && e.target.closest('.lib-card');
      start = { x: e.clientX, y: e.clientY, card: cardEl ? cardEl.dataset.id : '', mode: st.layout };
      moved = false; dragging = false; mode0 = st.layout; longPressed = false;
      pid = e.pointerId;
      live = mode0 === 1 ? (st.slantOff || 0) : (mode0 === 3 ? (st.hallCol || 0) : (st.fanCur || 0));
      base = live;
      clearTimer();
      if (start.card) {
        timer = setTimeout(function () {
          timer = null;
          if (!moved && start && start.card) {
            longPressed = true;
            V2.suppressClick(450);
            V2.openCardMenu(start.card);
            start = null;
          }
        }, 520);
      }
    }
    function move(e) {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (Math.abs(dx) > 7 || Math.abs(dy) > 7) { moved = true; clearTimer(); }
      if (mode0 !== 0 && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        if (!dragging) {
          dragging = true;
          try { area.setPointerCapture(pid); } catch (err) { /* ignore */ }
          area.classList.add('no-trans');
        }
        e.preventDefault();
        const dir = mode0 === 1 ? 66 : (mode0 === 3 ? 70 : 120);
        live = base + (-dx) / dir;
        if (mode0 === 3) {
          st.hallCol = V2.clamp(live, 0, Math.max(0, Math.ceil(st.view.length / 3) - 1));
        } else if (mode0 === 1) {
          st.slantOff = V2.clamp(live, 0, Math.max(0, st.view.length - 12));
        } else {
          const n = st.view.length;
          const fanMin = n > 12 ? 5.5 : (n - 1) / 2;
          const fanMax = n > 12 ? Math.max(5.5, n - 6.5) : (n - 1) / 2;
          st.fanCur = V2.clamp(live, fanMin, fanMax);
        }
        applyLibLayout(false);
      }
    }
    function up(e) {
      clearTimer();
      if (!start) {
        if (longPressed) { V2.suppressClick(420); longPressed = false; dragging = false; pid = null; }
        return;
      }
      const dx = e.clientX - start.x;
      const wasDrag = dragging;
      start = null;
      if (wasDrag) {
        V2.suppressClick(380);
        area.classList.remove('no-trans');
        const step = dx < -40 ? 1 : (dx > 40 ? -1 : 0);
        if (mode0 === 3) {
          const maxCol = Math.max(0, Math.ceil(st.view.length / 3) - 1);
          let target = Math.round(base + (-dx) / 70);
          if (target === Math.round(base) && step) target = Math.round(base) + step;
          st.hallCol = V2.clamp(target, 0, maxCol);
          st.hallCur = Math.min(st.view.length - 1, st.hallCol * 3 + (st.hallCur % 3));
        } else if (mode0 === 1) {
          st.slantOff = V2.clamp(base + step, 0, Math.max(0, st.view.length - 12));
        } else {
          const n = st.view.length;
          const fanMin = n > 12 ? 5.5 : (n - 1) / 2;
          const fanMax = n > 12 ? Math.max(5.5, n - 6.5) : (n - 1) / 2;
          const halfBase = (n > 12) ? 5.5 : (n - 1) / 2;
          let target = n > 12 ? (Math.floor((base - 0.5)) + 0.5 + step) : halfBase;
          st.fanCur = V2.clamp(target, fanMin, fanMax);
        }
        applyLibLayout(true);
      } else if (moved) {
        V2.suppressClick(250);
      }
      dragging = false; pid = null; longPressed = false;
    }
    area.addEventListener('pointerdown', down);
    area.addEventListener('pointermove', move, { passive: false });
    area.addEventListener('pointerup', up);
    area.addEventListener('pointercancel', function () { clearTimer(); start = null; dragging = false; area.classList.remove('no-trans'); });
  }

  /* ══════════ 合集翻阅 ══════════ */
  V2.screens.collection = function (ctx) {
    const cat = (ctx && ctx.args && ctx.args[0]) || '';
    const list = V2.allPrompts().filter(function (p) { return (p.category || '未分类') === cat; });
    const cs = V2.state.collection;
    if (cs.curCat !== cat) { cs.curCat = cat; cs.i = list.length > 1 ? 1 : 0; }
    if (cs.i >= list.length) cs.i = Math.max(0, list.length - 1);
    const cur = list[cs.i] || null;
    const from = 'collection/' + cat;
    const cardsHtml = list.map(function (p, i) {
      const bg = V2.cardGradient(p, i);
      return '<button type="button" class="cf" data-act="flowPick" data-idx="' + i + '" aria-label="' + esc(p.title) + '" style="background:' + bg + '">' +
        '<span class="cf-kind">' + esc(V2.typeLabel(p)) + '</span>' +
        '<span class="cf-emoji stk3">' + V2.coverGlyph(p) + '</span>' +
        '<span class="cf-title">' + esc(p.title) + '</span>' +
        '<span class="cf-note">' + esc(p.note || '') + '</span>' +
        '</button>';
    }).join('');
    const thumbs = list.map(function (p, i) {
      return '<button type="button" class="th" data-act="flowPick" data-idx="' + i + '" aria-label="' + esc(p.title) + '" style="background:' + (V2.cardStyle() === 'photo' ? V2.cardGradient(p, i) : V2.catColor(p.category)) + '">' + V2.coverGlyph(p) + '</button>';
    }).join('');
    const html = '<div class="screen grad collection" data-screen="collection">' +
      '<header class="coll-top">' +
      '<a class="rb r48 g" href="#/library" aria-label="返回卡库">' + V2.icon('back', 20, 2.4) + '</a>' +
      '<span class="coll-title">' + esc(cat) + ' <span class="coll-count">' + list.length + ' 张</span></span>' +
      '<a class="rb r48 g" href="#/library" aria-label="切回网格">' + V2.icon('grid', 20, 2.2) + '</a>' +
      '</header>' +
      (list.length ? (
        '<div class="flow-area" id="flowArea">' + cardsHtml + '</div>' +
        '<div class="flow-info"><div class="flow-pos" id="flowPos">' + (cs.i + 1) + ' / ' + list.length + '</div>' +
        '<button type="button" class="flow-title" id="flowTitle" data-act="openCard" data-id="' + esc(cur.id) + '" data-from="' + esc(from) + '">' + esc(cur.title) + ' ›</button></div>' +
        '<div class="flow-bottom">' +
        '<div class="g flow-thums"><div class="flow-thumbs hscroll" id="flowThumbs">' + thumbs + '</div></div>' +
        '<button type="button" class="rb r72 solid flow-open" id="flowOpen" data-act="openCard" data-id="' + esc(cur.id) + '" data-from="' + esc(from) + '" aria-label="打开这张卡">' + V2.icon('arrowR', 22, 2.4) + '</button>' +
        '</div>'
      ) : (
        '<div class="coll-empty"><div class="stk3 coll-empty-emoji">📭</div><b>这个分类里还没有卡</b><span>到卡库选一张别的，或新建 / 导入一张。</span></div>'
      )) +
      '</div>';
    return { html: html, bind: bindCollection, meta: { cat: cat } };
  };
  function paintFlow() {
    const cs = V2.state.collection;
    const title = document.querySelector('.coll-title');
    const list = V2.allPrompts().filter(function (p) { return (p.category || '未分类') === cs.curCat; });
    const area = document.getElementById('flowArea');
    if (!area || !list.length) return;
    cs.i = V2.clamp(cs.i, 0, list.length - 1);
    const cur = cs.i;
    area.querySelectorAll('.cf').forEach(function (el, i) {
      const d = i - cur, a = Math.abs(d);
      const tf = d === 0 ? 'translateZ(0)' : 'translateX(' + (d * 120 + Math.sign(d) * 40) + 'px) translateZ(' + (-120 - a * 60) + 'px) rotateY(' + (-Math.sign(d) * 58) + 'deg)';
      el.style.transform = tf;
      el.style.zIndex = String(20 - a);
      el.style.opacity = a > 2 ? '0' : '1';
      el.style.filter = d === 0 ? 'none' : 'brightness(.92)';
    });
    const pos = document.getElementById('flowPos');
    if (pos) pos.textContent = (cs.i + 1) + ' / ' + list.length;
    const titleBtn = document.getElementById('flowTitle');
    const openBtn = document.getElementById('flowOpen');
    const from = 'collection/' + cs.curCat;
    if (titleBtn) { titleBtn.textContent = list[cur].title + ' ›'; titleBtn.dataset.id = list[cur].id; titleBtn.dataset.from = from; }
    if (openBtn) { openBtn.dataset.id = list[cur].id; openBtn.dataset.from = from; }
    document.querySelectorAll('#flowThumbs .th').forEach(function (el, i) {
      el.style.boxShadow = i === cur ? '0 0 0 2.5px #fff, 0 0 0 4.5px #141414' : 'none';
    });
    const strip = document.getElementById('flowThumbs');
    const active = strip && strip.querySelectorAll('.th')[cur];
    if (strip && active) {
      const left = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
      strip.scrollLeft = Math.max(0, left);
    }
  }
  V2.actions.flowPick = function (el) {
    if (V2.clickSuppressed()) return;
    const idx = Number(el.dataset.idx);
    const cs = V2.state.collection;
    if (!(idx >= 0)) return;
    if (idx !== cs.i) { cs.i = idx; paintFlow(); }
  };
  function bindCollection() {
    const area = document.getElementById('flowArea');
    if (!area) return;
    area.classList.add('no-anim');
    paintFlow();
    requestAnimationFrame(function () { requestAnimationFrame(function () { area.classList.remove('no-anim'); }); });
    let startX = null, startY = null, moved = false;
    area.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      startX = e.clientX; startY = e.clientY; moved = false;
    });
    area.addEventListener('pointermove', function (e) {
      if (startX === null) return;
      if (Math.abs(e.clientX - startX) > 6 || Math.abs(e.clientY - startY) > 6) moved = true;
    });
    area.addEventListener('pointerup', function (e) {
      if (startX === null) return;
      const dx = e.clientX - startX;
      const cs = V2.state.collection;
      startX = null;
      if (Math.abs(dx) > 40) {
        const list = V2.allPrompts().filter(function (p) { return (p.category || '未分类') === cs.curCat; });
        cs.i = V2.clamp(cs.i + (dx < 0 ? 1 : -1), 0, list.length - 1);
        V2.suppressClick(380);
        paintFlow();
      } else if (moved) {
        V2.suppressClick(250);
      }
    });
    area.addEventListener('pointercancel', function () { startX = null; });
    /* 空分类/键盘等无需额外绑定 */
  }
})();
