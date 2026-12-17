/* izyAether v2「纸与墨」· 路由 / 启动 / 主题与键盘钩子 */
(function () {
  'use strict';
  const V2 = window.V2;

  V2.parseHash = function () {
    let h = String(location.hash || '').replace(/^#/, '');
    if (h.charAt(0) === '/') h = h.slice(1);
    const qi = h.indexOf('?');
    const path = qi >= 0 ? h.slice(0, qi) : h;
    const qs = qi >= 0 ? h.slice(qi + 1) : '';
    const parts = path.split('/').filter(Boolean).map(function (x) {
      try { return decodeURIComponent(x); } catch (e) { return x; }
    });
    const params = {};
    try { new URLSearchParams(qs).forEach(function (v, k) { params[k] = v; }); } catch (e) { /* ignore */ }
    return { name: parts[0] || 'home', args: parts.slice(1), params: params };
  };
  function clearOverlays() {
    const l = document.getElementById('v2-layer');
    if (l) { l.classList.remove('on'); l.innerHTML = ''; }
    const d = document.getElementById('v2-dialog');
    if (d) { d.classList.remove('on'); d.innerHTML = ''; }
    const s = document.getElementById('stage');
    if (s) s.classList.remove('has-sheet');
  }
  V2.render = function () {
    const stage = document.getElementById('stage');
    const host = document.getElementById('screen');
    if (!stage || !host) return;
    const r = V2.parseHash();
    V2.currentRoute = r;
    V2.currentScreen = r.name;
    if (r.name !== 'library' && V2.state.library && V2.state.library.select) {
      V2.state.library.select = false;
      V2.state.library.sel = {};
    }
    const def = V2.screens[r.name];
    clearOverlays();
    if (['home', 'library', 'ledger'].indexOf(r.name) >= 0) V2.setLastSpace(r.name);
    if (!def) {
      V2.applyStageChrome('paper');
      host.innerHTML = '<div class="screen notfound"><div class="notfound-box"><div class="stk3 notfound-emoji">🫥</div><b>这条路没有卡</b><span>检查一下链接，或回到桌面。</span><a class="sheet-btn" href="#/home" data-act="space" data-name="home">回桌面</a></div></div>';
      document.title = 'izyAether v2 · 未找到';
      return;
    }
    const theme = V2.themeFor(r.name);
    V2.applyStageChrome(theme);
    let res;
    try {
      res = def(r) || {};
    } catch (e) {
      console.error(e);
      host.innerHTML = '<div class="screen notfound"><div class="notfound-box"><div class="stk3 notfound-emoji">⚠️</div><b>这一屏出错了</b><span>' + V2.esc((e && e.message) || String(e)) + '</span><a class="sheet-btn" href="#/home" data-act="space" data-name="home">回桌面</a></div></div>';
      document.title = 'izyAether v2 · 出错';
      return;
    }
    host.innerHTML = res.html || '';
    try {
      if (res.bind) res.bind();
    } catch (e) {
      console.error(e);
      V2.toast('交互初始化出错：' + ((e && e.message) || e));
    }
    const names = { home: '桌面', library: '卡库', ledger: '账本', collection: '合集', card: '卡片', edit: '编辑', import: '导入', share: '分享', me: '我', compare: '比价', account: '账户', addkey: '添加账户', trash: '回收站', social: '好友与群聊', chat: '聊天', legal: '法律信息', about: '关于' };
    document.title = 'izyAether v2 · ' + (names[r.name] || r.name);
    V2.ghDirty = false;
  };
  window.addEventListener('hashchange', function () { V2.render(); });
  V2.onSystemTheme = function () {
    if (!V2.currentScreen) return;
    const theme = V2.themeFor(V2.currentScreen);
    V2.applyStageChrome(theme);
  };
  V2.onReducedMotion = function () { /* CSS 媒体查询已接管；JS 惯性在每次启动时检查 */ };
  function fatal(message) {
    const f = document.getElementById('v2-fatal');
    if (f) {
      f.hidden = false;
      f.innerHTML = '<div class="fatal-box"><b>izyAether v2 没法启动</b><span>' + V2.esc(message || '未知错误') + '</span><button type="button" id="v2Retry">重试</button></div>';
      const b = document.getElementById('v2Retry');
      if (b) b.onclick = function () { boot(); };
    }
  }
  async function boot() {
    V2.closeSheet && V2.closeSheet();
    const f = document.getElementById('v2-fatal');
    if (f) f.hidden = true;
    const host = document.getElementById('screen');
    if (host) host.innerHTML = '<div class="screen booting"><div class="booting-box"><span class="stk3 booting-emoji">🪶</span><b>izyAether</b><span>把纸和墨铺开…</span></div></div>';
    V2.applyStageChrome('paper');
    V2.bindDelegates();
    const ok = await V2.loadData();
    if (!ok) { fatal('读取 data/app-data.json 失败：' + (V2.dataError || '未知')); return; }
    V2.whenReady();
    V2.render();
    /* 更新检查：只做已关注仓库；不阻塞首屏 */
    setTimeout(function () {
      try {
        const repos = V2.ghRepos();
        if (!repos.length) return;
        V2.ghCheckUpdates(false).then(function (res) {
          if (!res || !res.changed) return;
          const typing = document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
          const sheet = document.querySelector('.v2-layer.on');
          if (!typing && !sheet && (V2.currentScreen === 'home' || V2.currentScreen === 'library')) V2.render();
        }).catch(function () { /* 网络失败保留缓存 */ });
      } catch (e) { /* ignore */ }
    }, 2600);
  }
  if (document.readyState === 'complete' || document.readyState === 'interactive') boot();
  else document.addEventListener('DOMContentLoaded', boot);

  /* 可安装入口（Chrome / Edge）：浏览器满足条件才交付 prompt；Safari 走分享 → 添加到主屏幕。 */
  V2.installPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    V2.installPrompt = e;
  });
  window.addEventListener('appinstalled', function () { V2.installPrompt = null; });
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { /* 离线壳失败不挡页面 */ });
    });
  }
})();
