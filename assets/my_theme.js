/* ══════════════════════════════════════════════════════════════════════
   izyAether Web · 外观 / 外壳 JS（websync2 2026-12-14）
   职责（契约 §0.1 / §0.2 / §1）：
     · 风格唯一：沉浸玻璃（html.glass 恒开；不再有经典 / izy.style 忽略）；
     · 外观只有 深色 / 浅色：izy.theme 未设置或旧值 'system' → 按 prefers-color-scheme 解析；
       选了持久化 'dark' | 'light'；根 class = html.glass.dark / html.glass.light（html.dark 保留兼容旧 CSS）；
     · 背景：深色 = 当前封面（cover_N / 自定义照片）+ 按亮度压暗（复用 measureTone）；
             浅色 = 浅色封面 cover_light_N（自定义照片用原图 + 重白柔化 veil，见 my_theme.css）；
     · 覆盖全局：applyTheme / presetCoverUrl / coverImgUrl / coverHTML / isGlass / buildChrome；
     · Dock = 手机当前（玻璃药丸 3 项 + 独立「我的」圆；选中蓝图标+蓝字、无白块无蓝圆；深/浅同一套）；
     · 侧栏跟随深浅、保留点击。
   对外：window.THEME2 = { isLight(), mode(), setMode(m), presetUrl(n), apply() }（+ stored/system/coverUrl 辅助）。
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var KEY_THEME = 'izy.theme';
  var KEY_COVER = 'izy.cover';
  var KEY_PROFILE = 'izy.profile';
  var COVERS = 6;
  var MQ = (window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null);

  /* ── 存储（与 app.js 的 store 同一口径：JSON 存；缺 store 时直接读 localStorage） ── */
  function readKey(k, def) {
    try {
      if (window.store && typeof store.get === 'function') return store.get(k, def);
      var s = localStorage.getItem(k);
      return s === null ? def : JSON.parse(s);
    } catch (e) { return def; }
  }
  function writeKey(k, v) {
    try {
      if (window.store && typeof store.set === 'function') { store.set(k, v); return; }
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) { /* 存盘失败：本次运行内仍生效 */ }
  }

  /* ── 主题解析：只有 dark / light；未设置或旧 'system' 按系统解析 ── */
  function storedMode() {
    var v = readKey(KEY_THEME, null);
    return (v === 'dark' || v === 'light' || v === 'system') ? v : null;
  }
  function systemDark() {
    return !!(MQ && MQ.matches);
  }
  function resolvedMode() {
    var v = storedMode();
    if (v === 'dark' || v === 'light') return v;
    return systemDark() ? 'dark' : 'light';
  }
  function isLight() { return resolvedMode() === 'light'; }
  function wideNow() { return (window.innerWidth || 0) > (window.innerHeight || 0); }

  /* ── 封面 ── */
  function normalizeCover(n) {
    var i = Math.round(Number(n));
    return (i >= 1 && i <= COVERS) ? i : 1;
  }
  /* 浅色用浅色专用预设 cover_light_N（同序号同色相粉彩版）；深色原图 cover_N；横屏用 _w 横版 */
  function presetUrl(n) {
    var i = normalizeCover(n);
    return 'assets/img/' + (isLight() ? 'cover_light_' : 'cover_') + i + (wideNow() ? '_w' : '') + '.jpg';
  }
  function customCover() {
    var p = readKey(KEY_PROFILE, {}) || {};
    return !!(p.coverCustom && p.coverImg);
  }
  function coverImgUrl() {
    var p = readKey(KEY_PROFILE, {}) || {};
    if (p.coverCustom && p.coverImg) return p.coverImg;
    return presetUrl(readKey(KEY_COVER, 1));
  }
  function escapeHtml(s) {
    if (typeof window.esc === 'function') return window.esc(s);
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function coverHTML(title, sub, fade) {
    var img = coverImgUrl();
    /* 结构与旧版一致（tail 多画 56px 压在首卡后；玻璃下图片层由 #glassbg 承担，这里保留供非玻璃兜底/旧调用） */
    return '<div class="cover tail" style="--cover_fade:' + (fade || 48) + 'px">' +
      '<img src="' + escapeHtml(img) + '" alt="">' +
      '<div class="scrim"></div><div class="fblur"></div><div class="fade"></div>' +
      '<div class="ttl">' + (title ? '<h1>' + escapeHtml(title) + '</h1>' : '') +
      (sub ? '<div class="sub">' + escapeHtml(sub) + '</div>' : '') + '</div>' +
      '</div>';
  }

  /* ── 背景（#glassbg）与根 class ── */
  function ensureTz(root) {
    /* 浏览器「字体大小」放大补偿（沿用 app.js 旧逻辑）：实测放大倍数写进 --tz，玻璃字号除以它 */
    if (root.style.getPropertyValue('--tz')) return;
    try {
      var pr = document.createElement('span');
      pr.style.cssText = 'position:absolute;visibility:hidden;font-size:100px;line-height:1;white-space:nowrap';
      pr.textContent = '国';
      document.body.appendChild(pr);
      var tz = Math.max(1, Math.min(2, pr.getBoundingClientRect().height / 100));
      pr.remove();
      root.style.setProperty('--tz', tz.toFixed(3));
    } catch (e) { /* 量不到就按 1 处理 */ }
  }
  function applyTheme() {
    if (!document.body) return resolvedMode();
    var root = document.documentElement;
    var light = isLight();
    /* 风格唯一：恒 glass；深浅互斥。html.dark 保留供旧 CSS 兼容（浅色时移除）。 */
    root.classList.add('glass');
    root.classList.toggle('dark', !light);
    root.classList.toggle('light', light);
    ensureTz(root);

    var bg = document.getElementById('glassbg');
    if (!bg) {
      bg = document.createElement('div');
      bg.id = 'glassbg';
      bg.innerHTML = '<img class="sharp" alt=""><img class="soft" alt=""><i></i>';
      document.body.insertBefore(bg, document.body.firstChild);
    }
    var url = coverImgUrl();
    /* 自定义照片浅色 = 原图 + 重白柔化 veil；内置浅色封面 = 轻白柔化 */
    bg.classList.toggle('veil-custom', light && customCover());
    var imgs = bg.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) {
      if (imgs[i].getAttribute('src') !== url) imgs[i].setAttribute('src', url);
    }
    /* 深色：按当前封面亮度自适应压暗（沿用 app.js 的 measureTone + TONE_CACHE，不重复实现） */
    if (!light && typeof window.measureTone === 'function') {
      try { window.measureTone(url, bg); } catch (e) { /* 读不到像素用默认压暗 */ }
    }
    return light ? 'light' : 'dark';
  }

  /* ── 外壳：侧栏 + 手机当前 Dock ──
     Dock 结构：玻璃药丸 3 项（库/额度/比价）+ 独立「我的」圆；选中=蓝图标+蓝字，未选=白；
     无白块、无蓝圆底（旧 .ib .bg / .orb .circle 不再渲染）。
     图标：白色 PNG（ic_tab_*_w.png）当 alpha 遮罩、颜色跟 currentColor → 选中蓝/未选白可精确控制，深浅同一套。 */
  /* 图标用 CSS 类（.ic-library 等）给 --ic 遮罩源：url 相对 my_theme.css 解析（img/…），
     本地与 GitHub Pages 子路径 /izyaether/ 都正确；白色 PNG 当 alpha 遮罩，颜色跟 currentColor */
  function dockIconClass(icon) { return 'ic ic-' + icon; }
  function buildChrome() {
    var navEl = document.getElementById('nav');
    var dockEl = document.getElementById('dock');
    var NAVX = (typeof NAV !== 'undefined' && NAV) ? NAV : [
      { p: 'library', icon: 'library', key: 'tab.library', dock: 1 },
      { p: 'quota', icon: 'gauge', key: 'tab.quota', dock: 1 },
      { p: 'price', icon: 'price', key: 'tab.pricing', dock: 1 },
      { p: 'mine', icon: 'mine', key: 'tab.mine', dock: 2 }
    ];
    var TT = (typeof window.t === 'function') ? window.t : function (k) { return k; };
    var page = (typeof S !== 'undefined' && S) ? S.page : 'library';
    var on = function (p) { return page === p ? ' on' : ''; };

    if (navEl) {
      navEl.innerHTML = NAVX.map(function (x) {
        var active = page === x.p;
        return '<button class="navbtn' + (active ? ' on' : '') + '" data-p="' + x.p + '"' +
          (active ? ' aria-current="page"' : '') + '>' +
          '<span class="nic ' + dockIconClass(x.icon) + '"></span>' +
          escapeHtml(TT(x.key)) + '</button>';
      }).join('');
    }

    if (dockEl) {
      var items = NAVX.filter(function (x) { return x.dock === 1; });
      var mine = NAVX.filter(function (x) { return x.dock === 2; })[0];
      dockEl.innerHTML =
        '<div class="dockcol"><div class="dockrow">' +
        '<div class="pill">' + items.map(function (x) {
          var active = page === x.p;
          return '<button class="it' + on(x.p) + '" data-p="' + x.p + '"' + (active ? ' aria-current="page"' : '') + '>' +
            '<span class="ib"><span class="' + dockIconClass(x.icon) + '"></span></span>' +
            '<span class="lb">' + escapeHtml(TT(x.key)) + '</span></button>';
        }).join('') + '</div>' +
        '<button class="orb' + on(mine.p) + '" data-p="' + mine.p + '"' + (page === mine.p ? ' aria-current="page"' : '') + '>' +
        '<span class="ib"><span class="' + dockIconClass(mine.icon) + '"></span></span>' +
        '<span class="lb">' + escapeHtml(TT(mine.key)) + '</span></button>' +
        '</div></div>';
    }

    /* 跟手反馈沿用 app.js 的 bindDockTouch（光团 + 靠近放大）；外壳高度沿用 syncShellH */
    if (typeof window.bindDockTouch === 'function') { try { window.bindDockTouch(); } catch (e) { } }
    if (typeof window.syncShellH === 'function') { try { window.syncShellH(); } catch (e) { } }

    var go = function (b) {
      b.onclick = function () {
        var p = b.getAttribute('data-p');
        if (typeof window.navTo === 'function') window.navTo(p);
        else if (typeof goHash === 'function') goHash(p);
      };
    };
    var dockBtns = document.querySelectorAll('#dock [data-p]');
    for (var i = 0; i < dockBtns.length; i++) go(dockBtns[i]);
    var navBtns = document.querySelectorAll('.navbtn');
    for (var j = 0; j < navBtns.length; j++) go(navBtns[j]);

    if (typeof LANGS !== 'undefined' && LANGS) {
      var sel = document.getElementById('langPick');
      if (sel) {
        sel.innerHTML = LANGS.map(function (x) { return '<option value="' + x[0] + '">' + escapeHtml(x[1]) + '</option>'; }).join('');
        sel.value = (typeof S !== 'undefined' && S) ? S.lang : sel.value;
        sel.onchange = function () {
          if (typeof S !== 'undefined' && S) S.lang = sel.value;
          writeKey('izy.lang', sel.value);
          buildChrome();
          if (typeof window.render === 'function') window.render();
        };
      }
    }
    var ver = document.getElementById('verLine');
    if (ver) ver.textContent = 'izyAether v1.0.0 · ' + TT('price.sub');
  }

  /* ── 对外接口 ── */
  function setMode(m) {
    if (m === 'dark' || m === 'light') writeKey(KEY_THEME, m);
    else if (m === 'system') writeKey(KEY_THEME, 'system');
    applyTheme();
    /* 不在这里 render：调用方（外观弹层）关层后自行 render()，避免双渲染/关层顺序打架 */
    return resolvedMode();
  }
  var THEME2 = {
    isLight: function () { return isLight(); },
    mode: function () { return resolvedMode(); },
    setMode: setMode,
    presetUrl: function (n) { return presetUrl(n); },
    apply: function () { return applyTheme(); },
    /* 辅助（web-mine / 自测用） */
    stored: function () { return storedMode(); },
    system: function () { return systemDark() ? 'dark' : 'light'; },
    coverUrl: function () { return coverImgUrl(); },
    isCustomCover: function () { return customCover(); },
    buildChrome: buildChrome
  };
  window.THEME2 = THEME2;

  /* ── 覆盖全局（app.js 里的函数声明是全局对象属性，boot/render 的标识符调用会走到这里） ── */
  window.applyTheme = applyTheme;
  window.presetCoverUrl = presetUrl;
  window.coverImgUrl = coverImgUrl;
  window.coverHTML = coverHTML;
  window.isGlass = function () { return true; };
  window.buildChrome = buildChrome;

  /* ── 系统深浅变化：只在「未显式选深/浅」（未设置或旧 'system'）时跟随 ── */
  function onSchemeChange() {
    var v = storedMode();
    if (v === 'dark' || v === 'light') return;
    applyTheme();
    if (typeof window.render === 'function' && typeof S !== 'undefined' && S && S.ready) window.render();
  }
  if (MQ) {
    if (MQ.addEventListener) MQ.addEventListener('change', onSchemeChange);
    else if (MQ.addListener) MQ.addListener(onSchemeChange);
  }

  /* ── 窗口横竖切换：换对应版本封面（深/浅都处理；app.js 旧监听只认 cover_N） ── */
  var lastWide = wideNow();
  function onResize() {
    if (wideNow() === lastWide) return;
    lastWide = wideNow();
    applyTheme();
    var list = document.querySelectorAll('img[src*="assets/img/cover_"]');
    for (var i = 0; i < list.length; i++) {
      var m = (list[i].getAttribute('src') || '').match(/cover_(?:light_)?(\d)(?:_w)?\.jpg/);
      if (m) list[i].setAttribute('src', presetUrl(m[1]));
    }
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  /* ── 首屏：脚本加载即定根 class + 背景（不等 boot 的 fetch；避免深色用户先闪浅色） ── */
  try { applyTheme(); } catch (e) { /* 首屏失败由 boot 再调一次 */ }
})();
