/* izyAether v2「纸与墨」· 我（会员卡 / 主题 / 玻璃 / 3D / 旧功能入口）
 * 依据：交接说明 §2.1、§4.2、§5.9；设计源码 V-Me
 */
(function () {
  'use strict';
  const V2 = window.V2, esc = V2.esc;
  V2.state = V2.state || {};
  const LANG_LABELS = { 'zh-CN': '简体中文', 'zh-TW': '繁體中文', 'en-US': 'English', 'ja-JP': '日本語', 'ko-KR': '한국어', 'de-DE': 'Deutsch', 'es-ES': 'Español', 'fr-FR': 'Français', 'ru-RU': 'Русский' };
  const LANGS = Object.keys(LANG_LABELS);
  const DEPTHS = ['关', '轻', '标准', '沉浸'];
  function planInfo() {
    const plan = V2.store.get(V2.LS.pro, '');
    const until = V2.store.get(V2.LS.proUntil, -1);
    const purchased = plan === 'forever' || (plan === 'annual' && typeof until === 'number' && until > Date.now());
    let untilText = '升级 PRO';
    if (purchased) untilText = plan === 'forever' ? '永久' : ('到 ' + V2.ymLabel(until));
    return { plan: plan, until: until, purchased: purchased, untilText: untilText };
  }
  function meData() {
    const profile = V2.store.get(V2.LS.profile, {}) || {};
    const auth = V2.store.get(V2.LS.auth, null);
    const logged = !!(auth && auth.token);
    const lang = V2.store.get(V2.LS.lang, 'zh-CN') || 'zh-CN';
    const backupAt = Number(V2.store.get('izy.lastBackupAt', 0)) || 0;
    let backupText = '未备份';
    if (backupAt) {
      const d = new Date(backupAt), n = new Date();
      if (d.toDateString() === n.toDateString()) backupText = '今天';
      else if (new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1).toDateString() === d.toDateString()) backupText = '昨天';
      else backupText = V2.monthDay(backupAt);
    }
    const p = planInfo();
    return {
      profile: profile, auth: auth, logged: logged, plan: p,
      name: profile.nick || 'Aether 玩家',
      cards: V2.allPrompts().length, repos: V2.ghRepos().length, friends: 0,
      lang: lang, langLabel: LANG_LABELS[lang] || lang,
      prefsSet: V2.hasPrefs(),
      backupText: backupText, trash: V2.trashCount(),
      accountText: logged ? '已登录' : '未登录',
      themeRaw: V2.themeId(), depth: V2.depthLevel(), glass: V2.glassLevel()
    };
  }
  function rowsHtml(d) {
    const rows = [
      ['friend', '👥', '好友与分享码', d.friends + ' 位'],
      ['gh', '🐙', 'GitHub 来源', d.repos + ' 个'],
      ['backup', '☁️', '备份与恢复', d.backupText],
      ['trash', '🗑️', '回收站', d.trash + ' 张'],
      ['lang', '🌐', '语言', d.langLabel],
      ['prefs', '✍️', '我的偏好', d.prefsSet ? '已设置' : '未设置'],
      ['account', '🔐', '账号与登录', d.accountText],
      ['legal', '📄', '法律信息', ''],
      ['about', 'ℹ️', '关于', '']
    ];
    return rows.map(function (r, i) {
      return '<button type="button" class="me-row" data-act="meRow" data-row="' + r[0] + '"' + (i ? ' style="border-top:1px solid var(--line2)"' : '') + '>' +
        '<span class="stk me-emoji">' + r[1] + '</span><span class="me-name">' + r[2] + '</span><span class="me-val">' + esc(r[3]) + (r[3] ? ' ' : '') + '›</span></button>';
    }).join('');
  }
  V2.screens.me = function () {
    const d = meData();
    const a = V2.depthAmp(d.depth);
    const themeOn = d.themeRaw;
    const html = '<div class="screen me" data-screen="me">' +
      '<header class="me-top" id="meTop"><button type="button" class="rb soft" data-act="goParent" data-from="' + esc(V2.currentRoute && V2.currentRoute.name === 'me' ? V2.lastSpace() : V2.lastSpace()) + '" aria-label="关闭">' + V2.icon('close', 18, 2.4) + '</button>' +
      '<span class="me-top-title">我</span><span class="me-top-spacer"></span></header>' +
      '<div class="me-scroll" id="meScroll">' +
      '<div class="me-cardwrap">' +
      '<div class="me-glow' + (d.plan.purchased ? '' : ' free') + '" aria-hidden="true"></div>' +
      '<div class="me-card' + (d.plan.purchased ? '' : ' free') + '" style="--a:' + a + '" data-depth="' + d.depth + '">' +
      '<span class="me-card-top"><span class="me-pro">izyAether PRO</span><button type="button" class="me-until' + (d.plan.purchased ? '' : ' up') + '" data-act="meUpgrade">' + esc(d.plan.untilText) + '</button></span>' +
      '<span class="me-card-bottom"><span><b>' + esc(d.name) + '</b><br><span>' + d.cards + ' 张卡 · ' + d.repos + ' 个仓库 · ' + d.friends + ' 位好友</span></span></span>' +
      '<span class="stk3 me-card-emoji" aria-hidden="true">🃏</span>' +
      '</div></div>' +
      '<section class="me-panel">' +
      '<span class="me-3dlabel" style="margin-top:0">主题</span>' +
      '<div class="me-swatches">' + V2.THEMES.map(function (t) {
        return '<button type="button" class="me-sw' + (d.themeRaw === t.id ? ' on' : '') + '" data-act="meTheme" data-mode="' + t.id + '" aria-label="' + t.name + '">' +
          '<span class="me-sw-dot ' + t.base + '" style="background:' + t.bg + '"></span><span class="me-sw-name">' + t.name + '</span></button>';
      }).join('') +
      '<button type="button" class="me-sw' + (d.themeRaw === 'system' ? ' on' : '') + '" data-act="meTheme" data-mode="system" aria-label="跟随系统"><span class="me-sw-dot sys"></span><span class="me-sw-name">跟随系统</span></button>' +
      '</div>' +
      '<span class="me-3dlabel">卡面</span>' +
      '<div class="segwrap me-cardstyle">' + [['photo', '照片'], ['minimal', '简约'], ['sticker', '贴纸']].map(function (t) { return '<button type="button" class="seg' + (V2.cardStyle() === t[0] ? ' on' : '') + '" data-act="meCardStyle" data-style="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<span class="me-3dlabel">照片色调</span>' +
      '<div class="segwrap me-cardstyle">' + [['color', '彩色'], ['mono', '黑白']].map(function (t) { return '<button type="button" class="seg' + (V2.photoTone() === t[0] ? ' on' : '') + '" data-act="mePhotoTone" data-tone="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<label class="me-glass"><span class="me-glasslbl"><span>玻璃 · 清透</span><b id="meGlassVal">' + d.glass + '</b><span>磨砂</span></span>' +
      '<input id="meGlass" type="range" min="0" max="100" value="' + d.glass + '" data-input="meGlass" aria-label="玻璃强度"></label>' +
      '<span class="me-3dlabel">3D 强度</span>' +
      '<div class="segwrap me-depths">' + DEPTHS.map(function (n, i) { return '<button type="button" class="seg' + (d.depth === i ? ' on' : '') + '" data-act="meDepth" data-level="' + i + '">' + n + '</button>'; }).join('') + '</div>' +
      '<p class="me-depthnote" id="meDepthNote">' + esc(V2.depthNotes[d.depth]) + '</p>' +
      '</section>' +
      '<nav class="me-rows" aria-label="设置">' + rowsHtml(d) + '</nav>' +
      '</div>' +
      '</div>';
    return { html: html, bind: bindMe };
  };
  function bindMe() {
    const sc = document.getElementById('meScroll');
    const top = document.getElementById('meTop');
    if (sc && top) {
      const onSc = function () { top.classList.toggle('scrolled', sc.scrollTop > 4); };
      sc.addEventListener('scroll', onSc, { passive: true }); onSc();
    }
  }
  V2.actions.meTheme = function (el) {
    const mode = el.dataset.mode;
    if (mode !== 'system' && !V2.themeInfo(mode)) return;
    V2.setThemeMode(mode);
    const theme = V2.themeFor('me');
    V2.applyStageChrome(theme);
    document.querySelectorAll('.me-swatches .me-sw').forEach(function (b) { b.classList.toggle('on', b.dataset.mode === mode); });
  };
  V2.actions.mePhotoTone = function (el) {
    V2.patchPrefs({ photoTone: el.dataset.tone === 'mono' ? 'mono' : 'color' });
    document.querySelectorAll('[data-act="mePhotoTone"]').forEach(function (b) { b.classList.toggle('on', b.dataset.tone === V2.photoTone()); });
    V2.toast(V2.photoTone() === 'mono' ? '照片换成黑白' : '照片换成彩色');
  };
  V2.actions.meCardStyle = function (el) {
    V2.setCardStyle(el.dataset.style);
    document.querySelectorAll('.me-cardstyle .seg').forEach(function (b) { b.classList.toggle('on', b.dataset.style === V2.cardStyle()); });
  };
  V2.inputs.meGlass = function (el) {
    const v = V2.setGlassLevel(el.value);
    const lab = document.getElementById('meGlassVal');
    if (lab) lab.textContent = String(v);
  };
  V2.actions.meDepth = function (el) {
    const lv = Number(el.dataset.level);
    if (!(lv >= 0 && lv < 4)) return;
    V2.setDepthLevel(lv);
    document.querySelectorAll('.me-depths .seg').forEach(function (b) { b.classList.toggle('on', Number(b.dataset.level) === lv); });
    const note = document.getElementById('meDepthNote');
    if (note) note.textContent = V2.depthNotes[lv];
    const card = document.querySelector('.me-card');
    if (card) { card.style.setProperty('--a', String(V2.depthAmp(lv))); card.dataset.depth = String(lv); }
  };
  V2.actions.meUpgrade = function () {
    const d = meData();
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">izyAether 会员</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">' + (d.plan.purchased ? '当前会员：' + esc(d.plan.untilText) + '。' : '当前是免费态。网页版不接支付，会员购买在经典版或 App 里完成。') + '</p>' +
      '<div class="me-procard' + (d.plan.purchased ? '' : ' free') + '"><b>izyAether PRO</b><span>' + esc(d.plan.untilText) + '</span></div>' +
      '<div class="sheet-btn-row"><a class="sheet-btn soft" href="../v1.html#price" target="_blank" rel="noopener">去经典版看方案 ↗</a><button type="button" class="sheet-btn" data-sheet-close>知道了</button></div>' +
      '</div>';
    V2.sheet(inner, { label: 'izyAether 会员' });
  };
  V2.actions.meRow = function (el) {
    const row = el.dataset.row;
    if (row === 'friend') return openFriendSheet();
    if (row === 'gh') return openGhSheet();
    if (row === 'backup') return openBackupSheet();
    if (row === 'trash') { V2.go('trash?from=me'); return; }
    if (row === 'lang') return openLangSheet();
    if (row === 'prefs') return openPrefsSheet();
    if (row === 'account') return openAccountSheet();
    if (row === 'legal') return openLegalSheet();
    if (row === 'about') return openAboutSheet();
  };
  function openFriendSheet() {
    const d = meData();
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">好友与分享码</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">好友与群组是服务器功能：网页版沿用经典版（需配置服务器）。本页的分享码导入只在本机完成。</p>' +
      '<div class="me-kv"><span>好友</span><b>' + d.friends + ' 位</b></div>' +
      '<label class="field-label" style="margin-top:14px">粘贴分享码</label><textarea id="meShareCode" class="field" rows="3" placeholder="izy://p/..."></textarea>' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn" data-act="meShareCodeImport">导入到卡库</button></div>' +
      '<p class="sheet-sub" style="margin-top:16px">或导入 .json 组包（和手机 PackService 格式互通，好友之间互传）</p>' +
      '<div class="sheet-btn-row"><label class="sheet-btn soft">选择组包文件<input id="mePackFile" type="file" accept=".json,application/json" data-change="mePackFile" hidden></label></div>' +
      '<div class="sheet-btn-row"><a class="sheet-btn soft" href="../v1.html#mine/friends" target="_blank" rel="noopener">好友与群组（经典版） ↗</a></div>' +
      '</div>';
    V2.sheet(inner, { label: '好友与分享码' });
  }
  V2.actions.meShareCodeImport = function () {
    const el = document.getElementById('meShareCode');
    const code = el ? el.value.trim() : '';
    const rec = V2.importCode(code);
    if (!rec) { V2.toast('没认出分享码（应含 izy://p/...）'); return; }
    V2.closeSheet();
    V2.toast('已导入「' + rec.title + '」');
    V2.render();
  };
  V2.changes.mePackFile = function (el) {
    const f = el && el.files && el.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = function () {
      try { el.value = ''; } catch (e) { /* ignore */ }
      const r = V2.importPack(String(reader.result || ''));
      if (!r || !r.added) { V2.toast('没认出组包（需要 izyAether.pack 格式）'); return; }
      V2.closeSheet();
      V2.toast('已导入组包 · ' + r.added + ' 张');
      V2.render();
    };
    reader.onerror = function () { V2.toast('读文件失败，再试一次'); };
    reader.readAsText(f);
  };
  function openPrefsSheet() {
    const p = V2.prefsValues();
    const fields = V2.PREF_KEYS.map(function (k) {
      const ph = {
        identity: '例：化学专业研究生，常写论文', domain: '例：计算化学、机器学习',
        language: '例：中文 / 英文', tone: '例：直接、专业、不说套话',
        length: '例：300 字以内 / 详细展开', format: '例：先结论后理由，分点',
        avoid: '例：不要编造参考文献'
      }[k];
      return '<label class="pref-field"><span class="pref-l">' + esc(V2.PREF_LABELS[k]) + '</span>' +
        '<input class="field" id="pref_' + k + '" type="text" autocomplete="off" spellcheck="false" placeholder="' + esc(ph) + '" value="' + esc(p[k] || '') + '"></label>';
    }).join('');
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">我的偏好</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">写一次，之后复制 / 发送每张卡时自动附在正文末尾；单张卡可在详情里关掉。不会改动原文。</p>' +
      '<div class="pref-grid">' + fields + '</div>' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn soft" data-act="mePrefsClear">清空</button><button type="button" class="sheet-btn" data-act="mePrefsSave">保存</button></div>' +
      '</div>';
    V2.sheet(inner, { label: '我的偏好' });
  }
  V2.actions.mePrefsSave = function () {
    const patch = {};
    V2.PREF_KEYS.forEach(function (k) {
      const el = document.getElementById('pref_' + k);
      patch[k] = el ? el.value : '';
    });
    V2.savePrefs(patch);
    V2.closeSheet();
    V2.toast(V2.hasPrefs() ? '偏好已保存' : '偏好已清空');
    V2.render();
  };
  V2.actions.mePrefsClear = function () {
    const patch = {};
    V2.PREF_KEYS.forEach(function (k) { patch[k] = ''; });
    V2.savePrefs(patch);
    V2.closeSheet();
    V2.toast('偏好已清空');
    V2.render();
  };
  function openGhSheet() {
    const repos = V2.ghRepos();
    const rows = repos.length ? repos.map(function (r) {
      return '<div class="ghrow"><div class="ghrow-l"><b>' + esc(r.owner + '/' + r.repo) + '</b><span>' + (r.hasUpdate ? '有更新 · ' : '') + '★ ' + (typeof r.stars === 'number' ? (r.stars >= 10000 ? (r.stars / 10000).toFixed(1) + '万' : String(r.stars)) : '—') + '</span></div>' +
        '<div class="ghrow-b"><button type="button" class="ghbtn" data-act="meGhOpen" data-repo="' + esc(r.owner + '/' + r.repo) + '">导入</button></div></div>';
    }).join('') : '<div class="hempty">还没有关注过 GitHub 仓库。去导入页读一个吧。</div>';
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">GitHub 来源</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">这里的「更新」只记录仓库 README 上次导入版本的差异；已导入的卡不会替你自动覆盖。</p>' +
      '<div class="ghlist">' + rows + '</div>' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn soft" data-act="meGhCheck">检查更新</button><a class="sheet-btn" href="#/import" data-act="openImport">读新仓库</a></div>' +
      '</div>';
    V2.sheet(inner, { label: 'GitHub 来源' });
  }
  V2.actions.meGhOpen = function (el) {
    const repo = el.dataset.repo || '';
    V2.closeSheet();
    V2.go('import?repo=' + encodeURIComponent(repo));
  };
  V2.actions.meGhCheck = async function () {
    V2.closeSheet();
    V2.toast('正在检查更新…');
    let res = { changed: 0 };
    try { res = await V2.ghCheckUpdates(true); } catch (e) { res = { changed: 0 }; }
    V2.toast('检查完成：' + (res.changed || 0) + ' 个仓库有更新');
    V2.render();
    setTimeout(function () { openGhSheet(); }, 60);
  };
  function openLangSheet() {
    const cur = V2.store.get(V2.LS.lang, 'zh-CN') || 'zh-CN';
    const rows = LANGS.map(function (l) {
      return '<button type="button" class="langrow' + (l === cur ? ' on' : '') + '" data-act="meLangPick" data-lang="' + l + '"><span>' + esc(LANG_LABELS[l]) + '</span>' + (l === cur ? '<b>✓</b>' : '') + '</button>';
    }).join('');
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">语言</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">选择会写入 izy.lang，经典版界面会按它切换。v2 新界面目前只有中文文案（未翻译）。</p>' +
      '<div class="langlist">' + rows + '</div></div>';
    V2.sheet(inner, { label: '语言' });
  }
  V2.actions.meLangPick = function (el) {
    const l = el.dataset.lang;
    if (LANGS.indexOf(l) < 0) return;
    V2.store.set(V2.LS.lang, l);
    V2.closeSheet();
    V2.toast('已切换为 ' + LANG_LABELS[l] + '（v2 新文案暂只有中文）');
    V2.render();
  };
  function openAccountSheet() {
    const d = meData();
    const user = d.auth && d.auth.user && typeof d.auth.user === 'object' ? (d.auth.user.nickname || d.auth.user.name || d.auth.user.email || d.auth.user.phone || '已登录') : '';
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">账号与登录</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<div class="me-kv"><span>登录状态</span><b>' + (d.logged ? '已登录' : '未登录') + '</b></div>' +
      (d.logged ? '<div class="me-kv"><span>账号</span><b>' + esc(user) + '</b></div>' : '') +
      '<p class="sheet-sub">登录 / 注册 / 好友 / 群组在经典版（服务器）和 App 里；网页 v2 不伪造账号。昵称改这里会显示在会员卡上。</p>' +
      '<label class="field-label">昵称</label><input id="meNickInput" class="field" type="text" maxlength="24" value="' + esc(d.profile.nick || '') + '" placeholder="Aether 玩家">' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn" data-act="meNickSave">保存昵称</button><a class="sheet-btn soft" href="../v1.html#mine" target="_blank" rel="noopener">经典版账号 ↗</a></div>' +
      '</div>';
    V2.sheet(inner, { label: '账号与登录' });
  }
  V2.actions.meNickSave = function () {
    const el = document.getElementById('meNickInput');
    const nick = el ? el.value.trim() : '';
    const p = V2.store.get(V2.LS.profile, {}) || {};
    p.nick = nick;
    V2.store.set(V2.LS.profile, p);
    V2.closeSheet();
    V2.toast(nick ? '昵称已保存' : '已恢复默认名');
    V2.render();
  };
  function openBackupSheet() {
    const d = meData();
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">备份与恢复</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">备份为 JSON，不含 API Key（只带手动记的余额、卡片、偏好、语言、会员状态等）。当前：' + esc(d.backupText) + '。</p>' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn" data-act="meBackupExport">导出备份</button>' +
      '<button type="button" class="sheet-btn soft" data-act="meBackupPick">从备份恢复</button></div>' +
      '<input type="file" id="meBackupFile" accept=".json,application/json" style="display:none">' +
      '<p class="sheet-note">恢复按 id 合并：备份里同 id 以备份为准，不删现有；API Key 不恢复。</p></div>';
    V2.sheet(inner, { label: '备份与恢复' });
  }
  function buildBackup() {
    const keys = V2.keys();
    const manual = [], skipped = [];
    keys.forEach(function (k) {
      if (k && k.manual) { const c = V2.clone(k); delete c.key; manual.push(c); }
      else skipped.push(k && k.vendorId);
    });
    return {
      app: 'izyAether', format: 'izyAether.backup', version: 1, exportedAt: new Date().toISOString(),
      prompts: V2.selfPrompts(), cats: V2.store.get(V2.LS.cats, []) || [],
      prefs: V2.store.get(V2.LS.prefs, {}) || {}, profile: V2.store.get(V2.LS.profile, {}) || {},
      theme: V2.store.get(V2.LS.theme, '') || '', cover: V2.store.get(V2.LS.cover, 1),
      order: V2.store.get('izy.order', []) || [], vorder: V2.store.get('izy.vorder', []) || [], sorder: V2.store.get('izy.sorder', []) || [],
      libOpen: V2.store.get('izy.lib_open', []) || [], libRec: V2.store.get('izy.lib_rec', []) || [], libRecPos: V2.store.get('izy.lib_recpos', 0),
      pbPins: V2.store.get('izy.pb_pins', []) || [], pbSort: V2.store.get('izy.pb_sort', 0) || 0, pbRecent: V2.store.get('izy.pb_recent', []) || [],
      mySubs: V2.store.get(V2.LS.mySubs, []) || [], spendMonths: V2.store.get(V2.LS.spendMonths, {}) || {},
      bfav: V2.store.get(V2.LS.bfav, []) || [], usage: V2.store.get(V2.LS.usage, {}) || {}, hidden: V2.store.get(V2.LS.hidden, []) || [],
      trash: V2.store.get(V2.LS.trash, []) || [], follow: V2.store.get(V2.LS.follow, []) || [], alert: V2.store.get('izy.alert', null),
      budget: V2.getBudget() || null, pv: V2.store.get(V2.LS.pv, {}) || {}, bvar: V2.store.get(V2.LS.bvar, {}) || {},
      lang: V2.store.get(V2.LS.lang, 'zh-CN') || 'zh-CN', pro: V2.store.get(V2.LS.pro, '') || '', proUntil: V2.store.get(V2.LS.proUntil, -1),
      v2meta: V2.store.get(V2.LS.cardmeta, {}) || {}, v2gh: V2.store.get(V2.LS.gh, {}) || {},
      manual: manual, skippedKeys: skipped.length
    };
  }
  V2.actions.meBackupExport = function () {
    try {
      const o = buildBackup();
      const name = 'izyAether_backup_' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '.json';
      const ok = V2.downloadText(name, JSON.stringify(o, null, 2), 'application/json');
      if (!ok) { V2.toast('浏览器不允许下载'); return; }
      V2.store.set('izy.lastBackupAt', Date.now());
      V2.toast('已导出备份（不含 API Key）');
      V2.closeSheet();
      V2.render();
    } catch (e) { V2.toast('导出失败：' + ((e && e.message) || e)); }
  };
  V2.actions.meBackupPick = function () {
    const inp = document.getElementById('meBackupFile');
    if (!inp) return;
    inp.value = '';
    inp.onchange = function () {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = function () {
        let o = null;
        try { o = JSON.parse(String(rd.result || '')); } catch (e) { o = null; }
        const src = (o && o.data && Array.isArray(o.data.prompts) && !Array.isArray(o.prompts)) ? Object.assign({}, o, o.data) : o;
        const prompts = src && Array.isArray(src.prompts) ? src.prompts : null;
        const fmtOk = o && (!o.format || o.format === 'izyAether.backup' || o.kind === 'izyaether-backup');
        if (!prompts || !fmtOk) { V2.toast('不是 izyAether 备份'); return; }
        V2.dialog({
          title: '从备份恢复？', message: '会按 id 合并 ' + prompts.length + ' 条卡：备份里同 id 以备份为准，现有卡不删；API Key 不恢复。',
          okText: '恢复', cancelText: '取消',
          onOk: function () {
            const res = restoreBackup(src, prompts);
            V2.closeSheet();
            V2.toast('已恢复 ' + res.prompts + ' 条卡' + (res.manual ? '、' + res.manual + ' 个手动账户' : '') + (res.skippedKeys ? '；另有 ' + res.skippedKeys + ' 个 API Key 未恢复' : ''));
            V2.render();
          }
        });
      };
      rd.readAsText(f);
    };
    inp.click();
  };
  function mergeById(existing, backup) {
    const out = Array.isArray(existing) ? existing.slice() : [];
    const pos = {};
    out.forEach(function (x, i) { if (x && x.id !== undefined && x.id !== null) pos[String(x.id)] = i; });
    (Array.isArray(backup) ? backup : []).forEach(function (x) {
      if (!x || typeof x !== 'object') return;
      if (x.id !== undefined && x.id !== null && String(x.id).length > 0) {
        const k = String(x.id);
        if (pos[k] !== undefined) out[pos[k]] = x; else { pos[k] = out.length; out.push(x); }
      } else out.push(x);
    });
    return out;
  }
  function uniqConcat(a, b) {
    const out = [], seen = {};
    (a || []).concat(b || []).forEach(function (x) {
      if (typeof x !== 'string' || !x || seen[x]) return;
      seen[x] = 1; out.push(x);
    });
    return out;
  }
  function mergePvMap(map) {
    const cur = V2.store.get(V2.LS.pv, {}) || {};
    Object.keys(map).forEach(function (pid) {
      const b = map[pid];
      if (!Array.isArray(b)) return;
      const base = Array.isArray(cur[pid]) ? cur[pid] : [];
      const byId = {}, keys = [], noId = [];
      base.forEach(function (v) {
        if (!v || typeof v !== 'object') return;
        const k = (v.id !== undefined && v.id !== null && String(v.id).length > 0) ? String(v.id) : '';
        if (k) { byId[k] = v; keys.push(k); } else noId.push(v);
      });
      b.forEach(function (v) {
        if (!v || typeof v !== 'object') return;
        const k = (v.id !== undefined && v.id !== null && String(v.id).length > 0) ? String(v.id) : '';
        if (k) { if (!byId[k]) keys.push(k); byId[k] = v; } else noId.push(v);
      });
      const out = keys.map(function (k) { return byId[k]; }).concat(noId);
      out.sort(function (x, y) { return (Number(y && y.createdAt) || 0) - (Number(x && x.createdAt) || 0); });
      cur[pid] = out.slice(0, 30);
    });
    V2.store.set(V2.LS.pv, cur);
  }
  function restoreBackup(o, prompts) {
    const mine = V2.selfPrompts();
    let n = 0;
    prompts.forEach(function (p) {
      if (!p || typeof p !== 'object' || p.builtin === true || p.builtin === 1) return;
      if (!p.title && !p.content) return;
      if (!p.id) p.id = V2.uid('p');
      const idx = mine.findIndex(function (x) { return String(x.id) === String(p.id); });
      if (idx >= 0) mine[idx] = Object.assign({}, mine[idx], p, { builtin: false }); else mine.unshift(Object.assign({}, p, { builtin: false }));
      n++;
    });
    V2.store.set(V2.LS.prompts, mine);
    const cats = V2.store.get(V2.LS.cats, []) || [];
    let nCat = 0;
    (Array.isArray(o.cats) ? o.cats : []).forEach(function (c) { if (typeof c === 'string' && c && cats.indexOf(c) < 0) { cats.push(c); nCat++; } });
    if (nCat) V2.store.set(V2.LS.cats, cats);
    if (o.prefs && typeof o.prefs === 'object' && !Array.isArray(o.prefs)) V2.store.set(V2.LS.prefs, Object.assign({}, V2.store.get(V2.LS.prefs, {}) || {}, o.prefs));
    if (o.profile && typeof o.profile === 'object' && !Array.isArray(o.profile)) V2.store.set(V2.LS.profile, Object.assign({}, V2.store.get(V2.LS.profile, {}) || {}, o.profile));
    if (o.theme === 'light' || o.theme === 'dark' || o.theme === 'system') V2.store.set(V2.LS.theme, o.theme);
    if (o.theme === 'paper') V2.store.set(V2.LS.theme, 'light');
    const cov = Number(o.cover);
    if (isFinite(cov) && cov >= 1 && cov <= 6) V2.store.set(V2.LS.cover, Math.round(cov));
    const curOrder = V2.store.get('izy.order', []) || [];
    if (Array.isArray(o.order)) V2.store.set('izy.order', uniqConcat(curOrder, o.order));
    if (Array.isArray(o.vorder)) V2.store.set('izy.vorder', uniqConcat(V2.store.get('izy.vorder', []) || [], o.vorder));
    if (Array.isArray(o.sorder)) V2.store.set('izy.sorder', uniqConcat(V2.store.get('izy.sorder', []) || [], o.sorder));
    if (Array.isArray(o.libOpen)) V2.store.set('izy.lib_open', uniqConcat(V2.store.get('izy.lib_open', []) || [], o.libOpen));
    if (Array.isArray(o.libRec)) V2.store.set('izy.lib_rec', uniqConcat(V2.store.get('izy.lib_rec', []) || [], o.libRec));
    if (typeof o.libRecPos === 'number') V2.store.set('izy.lib_recpos', o.libRecPos);
    if (Array.isArray(o.pbPins)) V2.store.set('izy.pb_pins', uniqConcat(V2.store.get('izy.pb_pins', []) || [], o.pbPins));
    if (typeof o.pbSort === 'number') V2.store.set('izy.pb_sort', o.pbSort);
    if (Array.isArray(o.pbRecent)) V2.store.set('izy.pb_recent', uniqConcat(V2.store.get('izy.pb_recent', []) || [], o.pbRecent).slice(0, 8));
    if (Array.isArray(o.mySubs)) V2.store.set(V2.LS.mySubs, mergeById(V2.mySubs(), o.mySubs));
    if (o.spendMonths && typeof o.spendMonths === 'object' && !Array.isArray(o.spendMonths)) V2.store.set(V2.LS.spendMonths, Object.assign({}, V2.store.get(V2.LS.spendMonths, {}) || {}, o.spendMonths));
    if (Array.isArray(o.bfav)) V2.store.set(V2.LS.bfav, uniqConcat(V2.store.get(V2.LS.bfav, []) || [], o.bfav));
    if (o.usage && typeof o.usage === 'object' && !Array.isArray(o.usage)) V2.store.set(V2.LS.usage, Object.assign({}, V2.store.get(V2.LS.usage, {}) || {}, o.usage));
    if (Array.isArray(o.hidden)) V2.store.set(V2.LS.hidden, uniqConcat(V2.store.get(V2.LS.hidden, []) || [], o.hidden));
    if (Array.isArray(o.follow)) V2.store.set(V2.LS.follow, uniqConcat(V2.store.get(V2.LS.follow, []) || [], o.follow));
    if (Array.isArray(o.trash)) V2.store.set(V2.LS.trash, mergeById(V2.store.get(V2.LS.trash, []) || [], o.trash));
    const st = (o.settings && typeof o.settings === 'object' && !Array.isArray(o.settings)) ? o.settings : null;
    let al = (o.alert && typeof o.alert === 'object' && !Array.isArray(o.alert)) ? o.alert : null;
    if (!al && st && (typeof st.alertOn === 'boolean' || typeof st.alertTh === 'number')) al = { on: st.alertOn === true, th: (typeof st.alertTh === 'number' && st.alertTh > 0) ? st.alertTh : 10 };
    if (al) {
      const curAl = V2.store.get('izy.alert', { on: true, th: 10 }) || {};
      V2.store.set('izy.alert', { on: (typeof al.on === 'boolean') ? al.on : !!curAl.on, th: (typeof al.th === 'number' && al.th > 0) ? al.th : (curAl.th || 10) });
    }
    const bud = (typeof o.budget === 'number') ? o.budget : ((st && typeof st.budget === 'number') ? st.budget : null);
    if (bud !== null && bud >= 0) V2.setBudget(bud);
    if (o.pv && typeof o.pv === 'object' && !Array.isArray(o.pv)) mergePvMap(o.pv);
    if (o.bvar && typeof o.bvar === 'object' && !Array.isArray(o.bvar)) V2.store.set(V2.LS.bvar, Object.assign({}, V2.store.get(V2.LS.bvar, {}) || {}, o.bvar));
    /* 手动记账：同 id 跳过，新条目追加；永远不带 Key（与经典版合并规则一致） */
    let nManual = 0;
    if (Array.isArray(o.manual)) {
      const keys = V2.keys(), have = {};
      keys.forEach(function (k) { if (k && k.id !== undefined && k.id !== null) have[String(k.id)] = true; });
      o.manual.forEach(function (m) {
        if (!m || typeof m !== 'object') return;
        const mid = (typeof m.id === 'string' && m.id.length > 0) ? m.id : '';
        if (mid && have[mid]) return;
        const vend = (typeof m.vendorId === 'string' && m.vendorId.length > 0) ? m.vendorId : 'unknown';
        let hist = [];
        if (Array.isArray(m.hist)) hist = m.hist.map(function (h) { return { t: Number(h && h.t) || 0, bal: Number(h && h.bal) || 0 }; });
        else if (Array.isArray(m.log)) hist = m.log.map(function (h) { return { t: Number(h && h.ts) || 0, bal: Number(h && h.balance) || 0 }; });
        const last = hist.length ? hist[hist.length - 1] : null;
        const rec = {
          id: mid || V2.uid('m'), vendorId: vend, manual: true, key: '',
          name: (typeof m.name === 'string' && m.name.length > 0) ? m.name : (V2.vendorName(vend) || vend),
          alias: (typeof m.alias === 'string' && m.alias.length > 0) ? m.alias : '默认',
          hist: hist, bal: (typeof m.bal === 'number') ? m.bal : (last ? last.bal : 0),
          cur: (typeof m.cur === 'string' && m.cur.length > 0) ? m.cur : 'CNY',
          ts: (typeof m.ts === 'number' && m.ts > 0) ? m.ts : (last ? last.t : Date.now()), msg: ''
        };
        keys.push(rec); nManual++; if (mid) have[mid] = true;
      });
      if (nManual) V2.saveKeys(keys);
    }
    /* v2 新增字段（经典版会忽略，不影响旧站读回） */
    if (typeof o.lang === 'string' && LANG_LABELS[o.lang]) V2.store.set(V2.LS.lang, o.lang);
    if (o.pro === 'annual' || o.pro === 'forever' || o.pro === 'free') V2.store.set(V2.LS.pro, o.pro);
    if (typeof o.proUntil === 'number') V2.store.set(V2.LS.proUntil, o.proUntil);
    if (o.v2meta && typeof o.v2meta === 'object' && !Array.isArray(o.v2meta)) V2.store.set(V2.LS.cardmeta, Object.assign({}, V2.store.get(V2.LS.cardmeta, {}) || {}, o.v2meta));
    if (o.v2gh && typeof o.v2gh === 'object' && !Array.isArray(o.v2gh)) {
      const cur = V2.store.get(V2.LS.gh, {}) || {};
      if (!cur.repos || typeof cur.repos !== 'object') cur.repos = {};
      const add = (o.v2gh.repos && typeof o.v2gh.repos === 'object') ? o.v2gh.repos : {};
      Object.keys(add).forEach(function (k) { cur.repos[k] = Object.assign({}, cur.repos[k] || {}, add[k]); });
      V2.store.set(V2.LS.gh, cur);
    }
    return { prompts: n, cats: nCat, manual: nManual, skippedKeys: (typeof o.skippedKeys === 'number' && o.skippedKeys > 0) ? o.skippedKeys : 0 };
  }

  function openLegalSheet() {
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">法律信息</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">v2 沿用 izyAether 的隐私与条款；全部数据默认只存在这台设备。</p>' +
      '<div class="sheet-btn-row"><a class="sheet-btn soft" href="../legal/privacy.html" target="_blank" rel="noopener">隐私政策 ↗</a><a class="sheet-btn soft" href="../legal/terms.html" target="_blank" rel="noopener">使用条款 ↗</a></div>' +
      '<p class="sheet-note">第三方模型价格与订阅计划仅作信息展示，商标归各厂商；以厂商官网为准。</p></div>';
    V2.sheet(inner, { label: '法律信息' });
  }
  function openAboutSheet() {
    const d = meData();
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">关于</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<div class="me-procard' + (d.plan.purchased ? '' : ' free') + '"><b>izyAether v2 · 纸与墨</b><span>' + esc(d.plan.untilText) + '</span></div>' +
      '<div class="me-kv"><span>卡片</span><b>' + d.cards + ' 张</b></div>' +
      '<div class="me-kv"><span>模型 / 订阅</span><b>' + V2.apiModels().length + ' / ' + V2.subscriptions().length + '</b></div>' +
      '<div class="me-kv"><span>价格更新</span><b>' + esc(V2.priceUpdatedLabel()) + '</b></div>' +
      '<div class="me-kv"><span>界面</span><b>v2 纸与墨 · 线上版</b></div>' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn" data-act="meInstall">安装到本机</button></div>' +
      '<div class="sheet-btn-row"><a class="sheet-btn soft" href="../v1.html" target="_blank" rel="noopener">回到经典版 ↗</a><button type="button" class="sheet-btn" data-sheet-close>知道了</button></div>' +
      '<p class="sheet-note">旧版经典站保留在 /v1.html；数据在浏览器 localStorage izy.*。</p></div>';
    V2.sheet(inner, { label: '关于' });
  }
  V2.actions.meInstall = async function () {
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
        V2.toast('已经在独立窗口里打开了');
        return;
      }
    } catch (e) { /* ignore */ }
    if (V2.installPrompt) {
      const p = V2.installPrompt;
      V2.installPrompt = null;
      try {
        p.prompt();
        const choice = await p.userChoice;
        V2.toast(choice && choice.outcome === 'accepted' ? '已开始安装' : '已取消安装');
      } catch (e) {
        V2.toast('安装没有完成，可在浏览器菜单中重试');
      }
      return;
    }
    V2.toast('点浏览器地址栏右侧的安装图标，或 Chrome 菜单 → 安装页面为应用');
  };
})();
