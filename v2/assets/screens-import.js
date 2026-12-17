/* izyAether v2「纸与墨」· 导入（GitHub 仓库 → 弧墙挑卡 / 从空白开始）
 * 依据：交接说明 §4.2、§5.5、§7；设计源码 V-Import
 */
(function () {
  'use strict';
  const V2 = window.V2, esc = V2.esc;
  V2.state = V2.state || {};
  V2.state.import = V2.state.import || { repo: '', info: null, items: [], selected: {}, imported: {}, loading: false, error: '', loadingRepo: '' };
  function st() { return V2.state.import; }
  /* README 兜底：去掉安装、许可、目录这类说明性小节和网页代码标题，只留像卡片的内容 */
  const JUNK = /^(install(ation|ing)?|usage|how to use|getting started|quick ?start|licen[cs]e|contribut|credits?|acknowledg|references?|why\b|faq|table of contents|contents|toc|changelog|support|sponsor|about|links?|demo|setup|requirements|prerequisites|roadmap|star history|announce|updates?\b|news\b|running\b|appearances?|citation|cite\b|community|resources|lecture|courses?\b|blog\b|安装|使用方法|用法|许可|贡献|目录|致谢|参考|常见问题|更新日志|公告|社区)/i;
  function cleanTitle(t) {
    return String(t || '').replace(/<[^>]*>?/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#]+/g, '').replace(/\s+/g, ' ').trim();
  }
  function cleanReadmeItems(items) {
    return items.map(function (it) { return Object.assign({}, it, { title: cleanTitle(it.title) }); })
      .filter(function (it) { return it.title.length >= 2 && !JUNK.test(it.title) && String(it.content || '').length >= 40; });
  }
  function fmtStars(n) {
    if (typeof n !== 'number' || !isFinite(n)) return '—';
    if (n >= 10000) return (n / 10000).toFixed(1) + '万';
    return String(n);
  }
  V2.actions.openImport = function (el) {
    const repo = (el && el.dataset && el.dataset.repo) ? el.dataset.repo : '';
    V2.go('import' + (repo ? '?repo=' + encodeURIComponent(repo) : ''));
  };
  V2.actions.importClose = function () { V2.go(V2.lastSpace()); };
  V2.actions.importBlank = function () { V2.go('edit/new?from=import'); };
  function startLoad(repo) {
    const s = st();
    if (s.loading && s.loadingRepo === repo) return;
    s.repo = repo; s.loading = true; s.loadingRepo = repo; s.error = ''; s.info = null; s.items = []; s.selected = {}; s.imported = {};
    V2.GITHUB.load(repo).then(function (info) {
      s.loading = false;
      if (!info || !info.ok) {
        s.error = (info && info.error) === 'badLink' ? '这个链接不像 GitHub 仓库或文件' : '没读到这个仓库（网络 / 权限 / 地址）';
        s.info = null; s.items = [];
      } else {
        const items = (info.skills && info.skills.length) ? info.skills : cleanReadmeItems(V2.parseImportText(info.sourceText || ''));
        s.info = info; s.items = items; s.error = '';
        s.imported = V2.importedTitleSet(info);
        s.selected = {};
      }
      const r = V2.currentRoute;
      if (r && r.name === 'import' && r.params && r.params.repo === repo) V2.render();
    }).catch(function () {
      s.loading = false; s.error = '读取失败'; s.info = null;
      const r = V2.currentRoute;
      if (r && r.name === 'import' && r.params && r.params.repo === repo) V2.render();
    });
  }
  V2.actions.importFetch = function () {
    const el = document.getElementById('importRepoInput');
    const raw = el ? el.value.trim() : '';
    if (!raw) { V2.toast('先粘贴 GitHub 仓库或文件链接'); if (el) el.focus(); return; }
    V2.closeSheet();
    V2.go('import?repo=' + encodeURIComponent(raw));
  };
  V2.actions.importPickRepo = function (el) { V2.go('import?repo=' + encodeURIComponent(el.dataset.repo || '')); };
  V2.actions.importRepoSheet = function () {
    const s = st();
    const name = s.info ? (s.info.owner + '/' + s.info.repo) : s.repo;
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">换一个仓库</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">粘 GitHub 仓库链接、文件链接，或 owner/repo。</p>' +
      '<label class="field-label">GitHub 仓库 / 文件</label><input id="importRepoInput" class="field" type="text" autocomplete="off" spellcheck="false" placeholder="owner/repo 或 https://github.com/owner/repo" value="' + esc(name || '') + '">' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn" data-act="importFetch">读取</button></div></div>';
    V2.sheet(inner, { label: '换一个仓库' });
  };
  V2.actions.importPick = function (el) {
    const s = st(); const i = Number(el.dataset.i);
    if (!(i >= 0) || !s.items[i]) return;
    if (el.disabled || s.imported[s.items[i].title]) return;
    s.selected[i] = !s.selected[i];
    paintImport();
  };
  V2.actions.importAll = function () {
    const s = st();
    const selectable = s.items.map(function (it, i) { return s.imported[it.title] ? -1 : i; }).filter(function (i) { return i >= 0; });
    if (!selectable.length) { V2.toast('这个仓库的卡都已经在卡库里了'); return; }
    const all = selectable.every(function (i) { return s.selected[i]; });
    s.selected = {};
    if (!all) selectable.forEach(function (i) { s.selected[i] = true; });
    paintImport();
  };
  function selectedCount() {
    const s = st(); let n = 0;
    s.items.forEach(function (it, i) { if (s.selected[i] && !s.imported[it.title]) n++; });
    return n;
  }
  function paintImport() {
    const s = st();
    document.querySelectorAll('.import-wall .wc[data-i], .import-flat .wc[data-i]').forEach(function (el) {
      const i = Number(el.dataset.i); const imp = !!s.imported[s.items[i] && s.items[i].title];
      const sel = !!s.selected[i] && !imp;
      el.classList.toggle('sel', sel);
      el.classList.toggle('imported', imp);
      el.disabled = imp;
      el.setAttribute('aria-pressed', sel ? 'true' : 'false');
    });
    const n = selectedCount();
    const cnt = document.getElementById('importSel'); if (cnt) cnt.textContent = String(n);
    const selectable = s.items.filter(function (it) { return !s.imported[it.title]; }).length;
    const all = selectable > 0 && n === selectable;
    const allBtn = document.getElementById('importAll');
    if (allBtn) { allBtn.textContent = all ? '全不选' : '全选'; allBtn.disabled = selectable === 0; }
    const go = document.getElementById('importGo');
    if (go) go.disabled = n === 0;
  }
  V2.actions.importCommit = function () {
    const s = st();
    if (!s.info || !s.items.length) return;
    const chosen = [];
    s.items.forEach(function (it, i) { if (s.selected[i] && !s.imported[it.title]) chosen.push(it); });
    if (!chosen.length) { V2.toast('还没有选卡'); return; }
    const saved = V2.importGithubCards(s.info, chosen);
    const ids = saved.map(function (x) { return x.id; });
    for (let i = 0; i < s.items.length; i++) if (s.selected[i]) delete s.selected[i];
    s.imported = V2.importedTitleSet(s.info);
    V2.state.library = V2.state.library || { filter: 'all', query: '', fanCur: null, slantOff: null, layout: V2.libLayout() };
    V2.state.library.filter = 'all'; V2.state.library.query = '';
    V2.state.library.highlight = ids;
    V2.state.library.fanCur = null; V2.state.library.slantOff = null;
    V2.toast('已收入 ' + ids.length + ' 张卡');
    V2.go('library');
  };
  V2.importStart = startLoad;

  function wallCard(it, i, totalIndex, depth) {
    const sel = false, imp = false;
    const bg = V2.cardGradient({ title: it.title, category: '' }, i);
    return { it: it, i: i, bg: bg };
  }
  function emptyHtml() {
    const s = st();
    const repos = V2.ghRepos().slice(0, 5);
    const err = s.error ? '<div class="import-error">' + esc(s.error) + '</div>' : '';
    return '<div class="screen dark import-screen import-empty" data-screen="import">' +
      '<div class="import-glow" aria-hidden="true"></div>' +
      '<header class="import-top"><button type="button" class="rb g" data-act="importClose" aria-label="关闭">' + V2.icon('close', 18, 2.4) + '</button>' +
      '<span class="g import-pill static"><span class="mono">GitHub</span></span></header>' +
      '<div class="import-empty-box">' +
      '<div class="stk3 import-empty-ic">🗂️</div>' +
      '<div class="import-empty-title">从 GitHub 读一个仓库</div>' +
      '<p>粘一个仓库或文件链接，读完挑卡收入卡库。也可以从空白开始。</p>' +
      (err || '') +
      '<div class="import-inputrow"><input id="importRepoInput" class="field" type="text" autocomplete="off" spellcheck="false" placeholder="owner/repo 或 https://github.com/...">' +
      '<button type="button" class="import-read" data-act="importFetch">读取</button></div>' +
      '<button type="button" class="import-newblank" data-act="importBlank">＋ 从空白开始</button>' +
      (repos.length ? '<div class="import-recent-title">最近读过的仓库</div><div class="import-recent">' + repos.map(function (r) {
        return '<button type="button" class="import-rep" data-act="importPickRepo" data-repo="' + esc(r.owner + '/' + r.repo) + '"><span class="mono">' + esc(r.owner + '/' + r.repo) + '</span><span class="import-rep-r">' + (r.hasUpdate ? '<i class="upd"></i>有更新 · ' : '') + '★ ' + fmtStars(r.stars) + '</span></button>';
      }).join('') + '</div>' : '') +
      '</div></div>';
  }
  function loadingHtml() {
    const s = st();
    return '<div class="screen dark import-screen import-empty" data-screen="import">' +
      '<div class="import-glow" aria-hidden="true"></div>' +
      '<header class="import-top"><button type="button" class="rb g" data-act="importClose" aria-label="关闭">' + V2.icon('close', 18, 2.4) + '</button>' +
      '<span class="g import-pill static"><span class="mono">' + esc(s.loadingRepo || 'GitHub') + '</span></span></header>' +
      '<div class="import-empty-box"><div class="import-spinner" aria-hidden="true"></div><div class="import-empty-title">正在读这个仓库…</div><p>拉 README，拆成卡。</p></div></div>';
  }
  function repoHtml() {
    const s = st(); const info = s.info; const items = s.items;
    const depth = V2.depthLevel();
    const n = selectedCount();
    const total = items.length;
    const importedCount = items.filter(function (it) { return s.imported[it.title]; }).length;
    const selectable = total - importedCount;
    const all = selectable > 0 && n === selectable;
    const isFile = info.kind === 'file';
    const title = isFile ? '这个文件里' : '这个仓库里';
    let wall = '';
    if (depth === 0) {
      wall = '<div class="import-flat">' + flatCardsHtml(items, s, true) + '</div>';
    } else {
      const rows = Math.ceil((items.length + 1) / 7);
      const sizerH = Math.max(520, rows * 110 + 80);
      wall = '<div class="wall-sizer" style="height:' + sizerH + 'px"><div class="wall-scene"><div class="wall-spin">' +
        wallCardsHtml(items, s, true) + '</div></div></div>';
    }
    const html = '<div class="screen dark import-screen" data-screen="import">' +
      '<div class="import-glow" aria-hidden="true"></div>' +
      '<header class="import-top">' +
      '<button type="button" class="rb g" data-act="importClose" aria-label="关闭">' + V2.icon('close', 18, 2.4) + '</button>' +
      '<button type="button" class="g import-pill" data-act="importRepoSheet"><span class="mono">' + esc(info.owner + '/' + info.repo) + '</span><span class="import-pill-star">★ ' + fmtStars(info.stars) + '</span></button>' +
      '</header>' +
      '<div class="import-head"><div class="import-title">' + title + '<br>有 ' + items.length + ' 张卡</div><p>点卡片挑选，导入后每张都能随便改</p></div>' +
      '<div class="import-wall' + (depth === 0 ? ' flat' : '') + '" id="importWall">' + wall + '</div>' +
      '<div class="import-bar g">' +
      '<span class="import-count">已选 <b id="importSel">' + n + '</b> / ' + total + ' 张</span>' +
      '<button type="button" class="import-allbtn" id="importAll" data-act="importAll"' + (selectable === 0 ? ' disabled' : '') + '>' + (all ? '全不选' : '全选') + '</button>' +
      '<button type="button" class="import-go" id="importGo" data-act="importCommit"' + (n === 0 ? ' disabled' : '') + '>收入卡库</button>' +
      '</div>' +
      '</div>';
    return html;
  }
  function wallCardsHtml(items, s, includeBlank) {
    let html = '';
    /* 交接说明 §5.5：每行最多 7 张，列角度间隔 15°，后推 320，行距 110；每行和整面墙都按实际张数居中。 */
    const count = items.length + (includeBlank ? 1 : 0);
    const rows = Math.max(1, Math.ceil(count / 7));
    function pos(j) {
      const row = Math.floor(j / 7), col = j % 7;
      const inRow = Math.min(7, count - row * 7);
      /* 角度取负号：第一张在左边，从左往右读 */
      return { a: ((inRow - 1) / 2 - col) * 15, y: (row - (rows - 1) / 2) * 110 };
    }
    if (includeBlank) {
      const p = pos(0);
      html += '<button type="button" class="wc wc-blank" data-act="importBlank" aria-label="从空白开始" style="transform:rotateY(' + p.a + 'deg) translateZ(-320px) translateY(' + p.y + 'px)"><span class="wc-plus">＋</span><span class="wc-title">从空白开始</span></button>';
    }
    items.forEach(function (it, i) {
      const j = i + (includeBlank ? 1 : 0);
      const p = pos(j);
      const imp = !!s.imported[it.title];
      const sel = !!s.selected[i] && !imp;
      const bg = V2.cardGradient({ title: it.title, category: '' }, i);
      html += '<button type="button" class="wc' + (sel ? ' sel' : '') + (imp ? ' imported' : '') + '" data-act="importPick" data-i="' + i + '" aria-pressed="' + (sel ? 'true' : 'false') + '"' + (imp ? ' disabled' : '') +
        ' style="transform:rotateY(' + p.a + 'deg) translateZ(-320px) translateY(' + p.y + 'px);background:' + bg + '">' +
        '<span class="stk wc-emoji">' + esc(V2.coverEmoji({ title: it.title, category: '' })) + '</span>' +
        '<span class="wc-title">' + esc(it.title) + '</span>' + (imp ? '<span class="wc-check" aria-hidden="true">' + V2.icon('check', 12, 2.6) + '</span>' : '') + '</button>';
    });
    return html;
  }
  function flatCardsHtml(items, s, includeBlank) {
    let html = '';
    if (includeBlank) html += '<button type="button" class="wc wc-flat wc-blank" data-act="importBlank" aria-label="从空白开始"><span class="wc-plus">＋</span><span class="wc-title">从空白开始</span></button>';
    items.forEach(function (it, i) {
      const imp = !!s.imported[it.title];
      const sel = !!s.selected[i] && !imp;
      const bg = V2.cardGradient({ title: it.title, category: '' }, i);
      html += '<button type="button" class="wc wc-flat' + (sel ? ' sel' : '') + (imp ? ' imported' : '') + '" data-act="importPick" data-i="' + i + '" aria-pressed="' + (sel ? 'true' : 'false') + '"' + (imp ? ' disabled' : '') + ' style="background:' + bg + '">' +
        '<span class="stk wc-emoji">' + esc(V2.coverEmoji({ title: it.title, category: '' })) + '</span><span class="wc-title">' + esc(it.title) + '</span>' + (imp ? '<span class="wc-check" aria-hidden="true">' + V2.icon('check', 12, 2.6) + '</span>' : '') + '</button>';
    });
    return html;
  }
  V2.screens.import = function (ctx) {
    const repo = (ctx && ctx.params && ctx.params.repo) || '';
    const s = st();
    if (repo) {
      if (s.loading && s.loadingRepo === repo) return { html: loadingHtml(), bind: bindImport };
      if (s.repo !== repo) {
        startLoad(repo);
        return { html: loadingHtml(), bind: bindImport };
      }
      if (s.error) return { html: emptyHtml(), bind: bindImport };
      if (!s.info) {
        startLoad(repo);
        return { html: loadingHtml(), bind: bindImport };
      }
      return { html: repoHtml(), bind: bindImport };
    }
    if (s.loading) return { html: loadingHtml(), bind: bindImport };
    return { html: emptyHtml(), bind: bindImport };
  };
  function bindImport() {
    const input = document.getElementById('importRepoInput');
    if (input) {
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); V2.actions.importFetch(); } });
      if (st().error) input.value = st().repo || input.value;
    }
    paintImport();
  }
})();
