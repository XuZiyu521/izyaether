/* izyAether Web · web-mine（我的页 v2 + 好友与群组说明页）
 * 契约：websync2_contract_20261214 §0.4 / §1 / §2；只写 assets/my_mine.js + my_mine.css，不改其它文件。
 * 覆盖：window.viewMine / window.bindMine；新增 SCREENS.friends / window.bindFriends，加载时 BINDER.friends='bindFriends'。
 * 复用：store/LS、MY、t/esc、hdrTitle、goHash、render、applyTheme、THEME2、dlg、toast、closeMask、
 *       openLang、importShare、pickPackFile、presetCoverUrl、avatarSrc、MY.downloadFile、isPro/LIMIT_PROMPT。
 * 结构（对齐手机 MinePage 2026-12-14）：
 *   封面呼吸区（玻璃下不显示封面图，背景交给 #glassbg）→ 头像/昵称/编辑资料 → 三格统计
 *   →「偏好」卡：封面 / 语言 / 外观 / 我的偏好
 *   →「数据」卡：完整备份 / 从备份恢复 / 导入好友分享 / 导入组包 / 回收站
 *   →「关于」卡：版本 / 隐私 / 价格 / 条款。
 */
(function () {
  'use strict';

  /* ── 内联小图标（用 currentColor，深浅随 CSS 走；不依赖旧 IC 的硬编码色） ── */
  var CHEV = '<svg class="mm-chev" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18L15 12L9 6"/></svg>';
  var CHECK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5L10 17.5L19 7"/></svg>';
  var CHECK_W = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5L10 17.5L19 7"/></svg>';
  var USERS = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>';

  /* ══════════════════════════════════════════════════════════════
   * 小工具
   * ══════════════════════════════════════════════════════════════ */
  function byId(id) { return document.getElementById(id); }

  /** 当前生效深浅：优先 THEME2；再根 class；最后按 izy.theme / 系统偏好兜底 */
  function isLightNow() {
    try {
      if (window.THEME2 && typeof window.THEME2.isLight === 'function') return !!window.THEME2.isLight();
    } catch (e) { /* fallthrough */ }
    var cls = document.documentElement.classList;
    if (cls.contains('light')) return true;
    if (cls.contains('dark')) return false;
    var m = store.get(LS.theme, 'light');
    if (m === 'light') return true;
    if (m === 'dark') return false;
    try { return !(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) { return true; }
  }

  function currentProfile() { return store.get(LS.profile, {}) || {}; }

  /** 预设封面序号（1..6）；自定义封面存在时行里显示「自定义」 */
  function coverIndex() {
    var n = Number(store.get(LS.cover, 1));
    if (!(n >= 1 && n <= 6)) return 1;
    return Math.round(n);
  }
  function isCustomCover() {
    var p = currentProfile();
    return !!(p.coverCustom && p.coverImg);
  }
  function prefsOn() {
    try { if (typeof myHasPrefs === 'function') return !!myHasPrefs(); } catch (e) { /* ignore */ }
    try { if (window.MY && typeof window.MY.hasPrefs === 'function') return !!window.MY.hasPrefs(); } catch (e) { /* ignore */ }
    var p = store.get('izy.prefs', {}) || {};
    return ['identity', 'domain', 'language', 'tone', 'length', 'format', 'avoid'].some(function (k) {
      return String(p[k] == null ? '' : p[k]).trim().length > 0;
    });
  }
  function selfList() {
    try { if (window.MY && typeof window.MY.selfPrompts === 'function') return window.MY.selfPrompts() || []; } catch (e) { /* ignore */ }
    return store.get(LS.prompts, []) || [];
  }
  function allList() {
    try { if (typeof allPrompts === 'function') return allPrompts() || []; } catch (e) { /* ignore */ }
    try { if (window.MY && typeof window.MY.allPrompts === 'function') return window.MY.allPrompts() || []; } catch (e) { /* ignore */ }
    return [];
  }
  function getPrefsObj() {
    try { if (window.MY && typeof window.MY.prefs === 'function') return window.MY.prefs() || {}; } catch (e) { /* ignore */ }
    return store.get('izy.prefs', {}) || {};
  }
  function setPrefsObj(p) {
    try { if (window.MY && typeof window.MY.savePrefs === 'function') { window.MY.savePrefs(p); return; } } catch (e) { /* ignore */ }
    store.set('izy.prefs', p || {});
  }

  function closeMineMasks() {
    ['mmCoverMask', 'mmAppearMask'].forEach(function (id) {
      var el = byId(id);
      if (el) el.remove();
    });
  }
  function openMineMask(el) {
    try { if (typeof closeMask === 'function') closeMask(); } catch (e) { /* ignore */ }
    closeMineMasks();
    document.body.appendChild(el);
  }
  /** 主题 / 背景改完：applyTheme 刷 #glassbg + 根 class；render 重画当前页（行值/缩略图/统计） */
  function refreshShell() {
    try { applyTheme(); } catch (e) { /* ignore */ }
    try { render(); } catch (e) { /* ignore */ }
  }

  /* ══════════════════════════════════════════════════════════════
   * ① 我的页：viewMine / bindMine
   * ══════════════════════════════════════════════════════════════ */
  window.viewMine = function () {
    var p = currentProfile();
    var nick = p.nick || t('mine.name.default');
    var bio = p.bio || t('mine.editProfile');
    /* 选填资料行：性别 · 年龄 · 属地（与旧版一致；全空不出现） */
    var gv = p.gender === 'm' ? 'male' : (p.gender === 'f' ? 'female' : (p.gender === 's' ? 'secret' : p.gender));
    var genderTxt = (gv === 'male' || gv === 'female' || gv === 'secret') ? t('profile.gender.' + gv) : '';
    var extra = [genderTxt, p.age ? p.age + t('profile.age.unit') : '', p.region].filter(Boolean).join(' · ');

    var all = allList();
    var nPrompt = 0, nSkill = 0;
    all.forEach(function (x) {
      if (!x) return;
      if (x.type === 'skill') nSkill++;
      else nPrompt++;
    });
    var nKeys = 0;
    try { nKeys = (store.get(LS.keys, []) || []).length; } catch (e) { nKeys = 0; }

    var cvCustom = isCustomCover();
    var cvN = coverIndex();
    var coverVal = cvCustom ? t('mine.cover.custom') : (cvN + ' / 6');

    var langVal = S.lang;
    try {
      var hit = LANGS.filter(function (x) { return x[0] === S.lang; })[0];
      if (hit) langVal = hit[1];
    } catch (e) { /* ignore */ }
    var themeVal = isLightNow() ? t('mine.appearance.light') : t('mine.appearance.dark');
    var prefVal = prefsOn() ? t('pref.state.on') : t('pref.state.off');
    var av = 'assets/img/avatar_default.png';
    try { if (typeof avatarSrc === 'function') av = avatarSrc(); } catch (e) { /* ignore */ }
    if (p.avatarCustom) av = p.avatarCustom;

    return `<div class="mmine">
      <div class="mm-head">
        <div class="mm-prof" id="mmProfile" role="button" tabindex="0">
          <span class="mm-av"><img src="${esc(av)}" alt="" onerror="this.onerror=null;this.src='assets/img/avatar_default.png'"></span>
          <div class="mm-ptxt">
            <div class="mm-name">${esc(nick)}</div>
            <div class="mm-bio">${esc(bio)}</div>
            ${extra ? `<div class="mm-extra">${esc(extra)}</div>` : ''}
          </div>
          <span class="mm-go">${CHEV}</span>
        </div>
        <div class="mm-stats">
          <button class="mm-stat" id="mmStatPrompt" type="button"><b>${nPrompt}</b><i>${esc(t('mine.stat.prompts'))}</i></button>
          <button class="mm-stat" id="mmStatSkill" type="button"><b>${nSkill}</b><i>${esc(t('mine.stat.skill'))}</i></button>
          <button class="mm-stat" id="mmStatKeys" type="button"><b>${nKeys}</b><i>${esc(t('mine.stat.keys'))}</i></button>
        </div>
      </div>

      <div class="mm-body">
        <div class="mm-gt">${esc(t('mine.pref'))}</div>
        <div class="mm-card">
          <div class="mm-row" id="mmCoverRow" role="button" tabindex="0">
            <span class="mm-rl">${esc(t('mine.cover'))}</span>
            <span class="mm-val" id="mmCoverVal">${esc(coverVal)}</span>${CHEV}
          </div>
          <div class="mm-div"></div>
          <div class="mm-row" id="mmLangRow" role="button" tabindex="0">
            <span class="mm-rl">${esc(t('mine.language'))}</span>
            <span class="mm-val">${esc(langVal)}</span>${CHEV}
          </div>
          <div class="mm-div"></div>
          <div class="mm-row" id="mmThemeRow" role="button" tabindex="0">
            <span class="mm-rl">${esc(t('mine.appearance'))}</span>
            <span class="mm-val" id="mmThemeVal">${esc(themeVal)}</span>${CHEV}
          </div>
          <div class="mm-div"></div>
          <div class="mm-row" id="mmPrefsRow" role="button" tabindex="0">
            <span class="mm-rl">${esc(t('pref.title'))}</span>
            <span class="mm-val" id="mmPrefsVal">${esc(prefVal)}</span>${CHEV}
          </div>
        </div>

        <div class="mm-gt">${esc(t('mine.data'))}</div>
        <div class="mm-card">
          <div class="mm-drow" id="mmBackup" role="button" tabindex="0">
            <span class="mm-dcol"><b>${esc(t('backup.title'))}</b><i>${esc(t('backup.sub'))}</i></span>${CHEV}
          </div>
          <div class="mm-div"></div>
          <div class="mm-drow" id="mmRestore" role="button" tabindex="0">
            <span class="mm-dcol"><b>${esc(t('restore.title'))}</b><i>${esc(t('restore.sub'))}</i></span>${CHEV}
          </div>
          <div class="mm-div"></div>
          <div class="mm-drow" id="mmImportShare" role="button" tabindex="0">
            <span class="mm-dcol"><b>${esc(t('mine.import'))}</b><i>${esc(t('mine.import.hint'))}</i></span>${CHEV}
          </div>
          <div class="mm-div"></div>
          <div class="mm-drow" id="mmPack" role="button" tabindex="0">
            <span class="mm-dcol"><b>${esc(t('pack.import'))}</b><i>${esc(t('pack.import.hint'))}</i></span>${CHEV}
          </div>
          <div class="mm-div"></div>
          <div class="mm-drow" id="mmTrash" role="button" tabindex="0">
            <span class="mm-dcol"><b>${esc(t('mine.trash'))}</b><i>${esc(t('mine.trash.hint'))}</i></span>${CHEV}
          </div>
        </div>

        <div class="mm-gt">${esc(t('mine.about'))}</div>
        <div class="mm-card mm-about">
          <div class="mm-ab1">izyAether v1.0.0</div>
          <div class="mm-ab2">${esc(t('mine.about.privacy'))}</div>
          <div class="mm-ab2">${esc(t('mine.about.price'))}</div>
          <div class="mm-ab2">${esc(t('mine.about.tm'))}</div>
          <div class="mm-ablinks">
            <a href="legal/privacy.html" target="_blank" rel="noopener">${esc(t('legal.privacy'))}</a>
            <a href="legal/terms.html" target="_blank" rel="noopener">${esc(t('legal.terms'))}</a>
            <a href="v2/">打开 v2 纸与墨 ↗</a>
          </div>
        </div>
        <div class="mm-bottom"></div>
      </div>
    </div>`;
  };

  window.bindMine = function () {
    var on = function (id, fn) {
      var el = byId(id);
      if (el) el.onclick = fn;
    };
    on('mmProfile', function () { goHash('mine/profile'); });
    on('mmStatPrompt', function () { goHash('library'); });
    on('mmStatSkill', function () { goHash('library'); });
    on('mmStatKeys', function () { goHash('quota'); });
    on('mmCoverRow', function () { openCoverSheet(); });
    on('mmLangRow', function () {
      closeMineMasks();
      try { if (typeof openLang === 'function') openLang(); } catch (e) { /* ignore */ }
    });
    on('mmThemeRow', function () { openAppearanceSheet(); });
    on('mmPrefsRow', function () { goHash('mine/prefs'); });
    on('mmBackup', function () { doFullBackup(); });
    on('mmRestore', function () { pickRestoreFile(); });
    on('mmImportShare', function () {
      closeMineMasks();
      try { if (typeof importShare === 'function') importShare(); } catch (e) { /* ignore */ }
    });
    on('mmPack', function () {
      closeMineMasks();
      if (typeof window.pickPackFile === 'function') window.pickPackFile();
      else toast(t('pack.import.hint'));
    });
    on('mmTrash', function () { goHash('library/trash'); });
  };

  /* ══════════════════════════════════════════════════════════════
   * ② 外观弹层：深色 / 浅色
   * ══════════════════════════════════════════════════════════════ */
  function setTheme(mode) {
    var m = (mode === 'dark') ? 'dark' : 'light';
    closeMineMasks();
    try {
      if (window.THEME2 && typeof window.THEME2.setMode === 'function') {
        window.THEME2.setMode(m);          /* 持久化 izy.theme + applyTheme（不 render） */
      } else {
        store.set(LS.theme, m);
        applyTheme();
      }
    } catch (e) {
      try { store.set(LS.theme, m); applyTheme(); } catch (e2) { /* ignore */ }
    }
    try { render(); } catch (e3) { /* ignore */ }
  }

  function openAppearanceSheet() {
    closeMineMasks();
    try { if (typeof closeMask === 'function') closeMask(); } catch (e) { /* ignore */ }
    var light = isLightNow();
    var m = document.createElement('div');
    m.className = 'mask';
    m.id = 'mmAppearMask';
    m.innerHTML = `<div class="sheet mm-sheet" role="dialog" aria-modal="true" aria-label="${esc(t('mine.appearance'))}">
      <div class="mm-sh">${esc(t('mine.appearance'))}</div>
      <div class="mm-ap-list">
        <button class="mm-ap-row${light ? '' : ' on'}" data-mmode="dark" type="button"><span>${esc(t('mine.appearance.dark'))}</span><i class="mm-ap-ck">${CHECK}</i></button>
        <div class="mm-div mm-div-flat"></div>
        <button class="mm-ap-row${light ? ' on' : ''}" data-mmode="light" type="button"><span>${esc(t('mine.appearance.light'))}</span><i class="mm-ap-ck">${CHECK}</i></button>
      </div>
    </div>`;
    document.body.appendChild(m);
    m.querySelectorAll('[data-mmode]').forEach(function (b) {
      b.onclick = function () { setTheme(b.getAttribute('data-mmode')); };
    });
    m.onclick = function (e) { if (e.target === m) closeMineMasks(); };
  }

  /* ══════════════════════════════════════════════════════════════
   * ③ 封面弹层：6 预设（浅色自动浅色封面）+ 从相册选图（≤512KB dataURL）+ 恢复默认
   * ══════════════════════════════════════════════════════════════ */
  var COVER_MAX_CHARS = 512 * 1024;   /* dataURL 字符上限（约 512KB） */

  function setCoverPreset(n) {
    var num = (n >= 1 && n <= 6) ? Math.round(n) : 1;
    var pp = Object.assign({}, currentProfile());
    pp.coverCustom = false;
    pp.coverImg = '';
    store.set(LS.cover, num);
    store.set(LS.profile, pp);
    closeMineMasks();
    refreshShell();
  }

  /** 照片 → 缩到长边 ≤1600 / 逐步降质，保证 dataURL ≤ 512KB；cb('')=超限，cb(null)=读图失败 */
  function encodeCover(file, cb) {
    var rd = new FileReader();
    rd.onload = function () {
      var im = new Image();
      im.onload = function () {
        try {
          var sizes = [1600, 1280, 1024, 800, 640];
          var qs = [0.82, 0.76, 0.68, 0.6];
          for (var si = 0; si < sizes.length; si++) {
            var k = Math.min(1, sizes[si] / Math.max(im.width || 1, im.height || 1));
            var cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round((im.width || 1) * k));
            cv.height = Math.max(1, Math.round((im.height || 1) * k));
            cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
            for (var qi = 0; qi < qs.length; qi++) {
              var data = cv.toDataURL('image/jpeg', qs[qi]);
              if (data.length <= COVER_MAX_CHARS) { cb(data); return; }
            }
          }
          cb('');
        } catch (e) { cb(''); }
      };
      im.onerror = function () { cb(null); };
      im.src = rd.result;
    };
    rd.onerror = function () { cb(null); };
    rd.readAsDataURL(file);
  }

  function setCoverBusy(maskEl, on) {
    if (!maskEl) return;
    var pick = maskEl.querySelector('#mmCvPick');
    if (pick) {
      pick.disabled = !!on;
      pick.classList.toggle('is-busy', !!on);
    }
  }

  function openCoverSheet() {
    closeMineMasks();
    try { if (typeof closeMask === 'function') closeMask(); } catch (e) { /* ignore */ }
    var p = currentProfile();
    var custom = !!(p.coverCustom && p.coverImg);
    var cur = coverIndex();
    var thumbs = '';
    for (var i = 1; i <= 6; i++) {
      var src = (typeof presetCoverUrl === 'function') ? presetCoverUrl(i) : ('assets/img/cover_' + i + '.jpg');
      thumbs += `<button class="mm-cv${!custom && cur === i ? ' on' : ''}" data-cvn="${i}" type="button" aria-label="${esc(t('web.cover.preset', i))}">`
        + `<img src="${esc(src)}" alt="">`
        + `<span class="mm-cv-ck">${CHECK_W}</span></button>`;
    }
    var m = document.createElement('div');
    m.className = 'mask';
    m.id = 'mmCoverMask';
    m.innerHTML = `<div class="sheet mm-sheet mm-cv-sheet" role="dialog" aria-modal="true" aria-label="${esc(t('mine.cover'))}">
      <div class="mm-sh">${esc(t('mine.cover'))}</div>
      <div class="mm-cv-label">${esc(t('mine.cover.preset'))}</div>
      <div class="mm-cv-grid">${thumbs}</div>
      <button class="mm-cv-album${custom ? ' on' : ''}" id="mmCvPick" type="button" aria-label="${esc(t('mine.cover.pick'))} / ${esc(t('mine.album'))}">
        ${custom ? `<img class="mm-cv-album-th" src="${esc(p.coverImg)}" alt="">` : ''}
        <span>${esc(t('mine.cover.pick'))}</span>
        ${custom ? `<i class="mm-cv-album-ck">${CHECK_W}</i>` : ''}
      </button>
      <button class="mm-cv-reset" id="mmCvReset" type="button">${esc(t('mine.cover.reset'))}</button>
      <input type="file" accept="image/*" id="mmCoverFile" style="position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0">
    </div>`;
    document.body.appendChild(m);
    m.querySelectorAll('[data-cvn]').forEach(function (b) {
      b.onclick = function () { setCoverPreset(Number(b.getAttribute('data-cvn'))); };
    });
    var reset = m.querySelector('#mmCvReset');
    if (reset) reset.onclick = function () { setCoverPreset(1); };
    var file = m.querySelector('#mmCoverFile');
    var pick = m.querySelector('#mmCvPick');
    if (pick && file) {
      pick.onclick = function () {
        if (pick.disabled) return;
        file.value = '';
        file.click();
      };
    }
    if (file) {
      file.onchange = function () {
        var f = file.files && file.files[0];
        if (!f) return;
        setCoverBusy(m, true);
        encodeCover(f, function (data) {
          setCoverBusy(m, false);
          if (!byId('mmCoverMask')) return;          /* 编码期间弹层已关（选了预设/点了遮罩）：不覆盖 */
          if (data === null) { toast(t('mine.cover.fail')); return; }
          if (!data) { toast(t('web.cover.tooBig')); return; }
          var pp = Object.assign({}, currentProfile());
          pp.coverCustom = true;
          pp.coverImg = data;
          try {
            localStorage.setItem(LS.profile, JSON.stringify(pp));
          } catch (e) {
            toast(t('web.cover.tooBig'));
            return;
          }
          store.set(LS.profile, pp);
          closeMineMasks();
          refreshShell();
        });
      };
    }
    m.onclick = function (e) { if (e.target === m) closeMineMasks(); };
  }

  /* ══════════════════════════════════════════════════════════════
   * ④ 完整备份 / 从备份恢复（网页版）
   *   备份：{format:'izyAether.backup', version:1, ...}；不含 API Key（只带手动记账 + skippedKeys 计数）；
   *   恢复：校验（restore.bad）→ 确认（restore.confirm）→ 合并（同 id 以备份为准；分类合并；不删现有）。
   * ══════════════════════════════════════════════════════════════ */
  var backupBusy = false;

  function stampDate() {
    var d = new Date();
    return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
  }

  function manualParts() {
    var keys = store.get(LS.keys, []) || [];
    var manual = [];
    var skipped = 0;
    keys.forEach(function (k) {
      if (!k || typeof k !== 'object') return;
      if (k.manual === true) {
        var c = Object.assign({}, k);
        delete c.key;                              /* 手动记账本无密钥；双保险不带出 */
        manual.push(c);
      } else {
        skipped++;
      }
    });
    return { manual: manual, skipped: skipped };
  }

  function buildBackup() {
    var mp = manualParts();
    var prompts = selfList();
    var payload = {
      app: 'izyAether',
      format: 'izyAether.backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      prompts: prompts,
      cats: store.get(LS.cats, []) || [],
      prefs: getPrefsObj(),
      profile: currentProfile(),
      theme: store.get(LS.theme, '') || '',
      cover: coverIndex(),
      order: store.get(LS.order, []) || [],
      vorder: store.get('izy.vorder', []) || [],
      sorder: store.get('izy.sorder', []) || [],
      libOpen: store.get('izy.lib_open', []) || [],
      libRec: store.get('izy.lib_rec', []) || [],
      libRecPos: store.get('izy.lib_recpos', 0),
      pbPins: store.get('izy.pb_pins', []) || [],
      pbSort: store.get('izy.pb_sort', 0),
      pbRecent: store.get('izy.pb_recent', []) || [],
      mySubs: store.get('izy.my_subs', []) || [],
      spendMonths: store.get('izy.spend_months', {}) || {},
      bfav: store.get(LS.bfav, []) || [],
      usage: store.get(LS.usage, {}) || {},
      hidden: store.get(LS.hidden, []) || [],
      trash: store.get(LS.trash, []) || [],
      follow: store.get(LS.follow, []) || [],
      alert: store.get(LS.alert, null),
      budget: store.get('izy.budget', null),
      pv: store.get('izy.pv', {}) || {},
      bvar: store.get('izy.bvar', {}) || {},
      manual: mp.manual,
      skippedKeys: mp.skipped
    };
    return { payload: payload, prompts: prompts.length, manual: mp.manual.length, skippedKeys: mp.skipped };
  }

  function downloadBackup(name, text) {
    try {
      if (window.MY && typeof window.MY.downloadFile === 'function') {
        if (window.MY.downloadFile(name, text, 'application/json')) return true;
      }
    } catch (e) { /* fallthrough to Blob */ }
    try {
      var blob = new Blob([text], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 2000);
      return true;
    } catch (e) { return false; }
  }

  function doFullBackup() {
    if (backupBusy) return;
    backupBusy = true;
    var built = null;
    try { built = buildBackup(); } catch (e) { built = null; }
    if (!built) { backupBusy = false; toast(t('mine.export.fail')); return; }
    var name = 'izyAether_backup_' + stampDate() + '.json';
    var text = JSON.stringify(built.payload, null, 2);
    var ok = downloadBackup(name, text);
    backupBusy = false;
    if (!ok) { toast(t('mine.export.fail')); return; }
    var msg = t('backup.done', built.prompts, built.manual);
    if (built.skippedKeys > 0) msg += '\n' + t('backup.keys', built.skippedKeys);
    toast(msg);
  }

  function pickRestoreFile() {
    closeMineMasks();
    var old = byId('mmRestoreInput');
    if (old) old.remove();
    var input = document.createElement('input');
    input.id = 'mmRestoreInput';
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0';
    document.body.appendChild(input);
    var cleanup = function () { try { input.remove(); } catch (e) { /* ignore */ } };
    input.onchange = function () {
      var f = input.files && input.files[0];
      if (!f) { cleanup(); return; }
      var rd = new FileReader();
      rd.onload = function () { cleanup(); handleRestoreText(String(rd.result || '')); };
      rd.onerror = function () { cleanup(); toast(t('restore.bad')); };
      rd.readAsText(f);
    };
    input.click();
  }

  /** 备份文件校验：本 App 备份（format='izyAether.backup'）/ 旧版导出（只有 prompts 数组）/ 手机备份（kind） */
  function normalizeBackup(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
    var fmt = o.format;
    if (fmt !== undefined && fmt !== null && fmt !== '' && fmt !== 'izyAether.backup') {
      if (o.kind !== 'izyaether-backup') return null;
    }
    if (!Array.isArray(o.prompts)) return null;
    return o;
  }

  function asRecord(v) {
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
    if (typeof v === 'string' && v.length > 0) {
      try {
        var x = JSON.parse(v);
        if (x && typeof x === 'object' && !Array.isArray(x)) return x;
      } catch (e) { /* ignore */ }
    }
    return {};
  }
  function asStringList(v) {
    if (!Array.isArray(v)) return [];
    var out = [];
    v.forEach(function (x) {
      if (typeof x === 'string' && x.length > 0 && out.indexOf(x) < 0) out.push(x);
    });
    return out;
  }
  function uniqConcat(a, b) {
    var out = [];
    (a || []).concat(b || []).forEach(function (x) {
      if (x !== undefined && x !== null && out.indexOf(x) < 0) out.push(x);
    });
    return out;
  }
  function mergeById(existing, backup) {
    var out = Array.isArray(existing) ? existing.slice() : [];
    var pos = {};
    out.forEach(function (x, i) { if (x && x.id !== undefined && x.id !== null) pos[String(x.id)] = i; });
    (Array.isArray(backup) ? backup : []).forEach(function (x) {
      if (!x || typeof x !== 'object') return;
      if (x.id !== undefined && x.id !== null && String(x.id).length > 0) {
        var k = String(x.id);
        if (pos[k] !== undefined) out[pos[k]] = x;
        else { pos[k] = out.length; out.push(x); }
      } else out.push(x);
    });
    return out;
  }
  /** 我的版历史版本（izy.pv）：按 promptId 合并；同版本 id 以备份为准；不删本机多出来的；按时间倒序留 30 条 */
  function mergePv(map) {
    var cur = store.get('izy.pv', {}) || {};
    Object.keys(map).forEach(function (pid) {
      var b = map[pid];
      if (!Array.isArray(b)) return;
      var base = Array.isArray(cur[pid]) ? cur[pid] : [];
      var byId = {};
      var keys = [];
      var noId = [];
      base.forEach(function (v) {
        if (!v || typeof v !== 'object') return;
        var k = (v.id !== undefined && v.id !== null && String(v.id).length > 0) ? String(v.id) : '';
        if (k) { byId[k] = v; keys.push(k); } else noId.push(v);
      });
      b.forEach(function (v) {
        if (!v || typeof v !== 'object') return;
        var k = (v.id !== undefined && v.id !== null && String(v.id).length > 0) ? String(v.id) : '';
        if (k) { if (!byId[k]) keys.push(k); byId[k] = v; } else noId.push(v);
      });
      var out = keys.map(function (k) { return byId[k]; }).concat(noId);
      out.sort(function (x, y) { return (Number(y && y.createdAt) || 0) - (Number(x && x.createdAt) || 0); });
      cur[pid] = out.slice(0, 30);
    });
    store.set('izy.pv', cur);
  }

  function normPrompt(r) {
    var content = String(r.content == null ? '' : r.content);
    var title = String(r.title == null ? '' : r.title);
    var id = (typeof r.id === 'string' && r.id.length > 0) ? r.id : '';
    if (!id) {
      if (window.MY && typeof window.MY.id === 'function') id = window.MY.id('p');
      else id = 'p' + Date.now() + Math.random().toString(36).slice(2, 7);
    }
    var lastUsed = (typeof r.lastUsedAt === 'number') ? r.lastUsedAt : ((typeof r.lastUsed === 'number') ? r.lastUsed : 0);
    var vars = [];
    try { if (typeof parseVars === 'function') vars = parseVars(content); } catch (e) { vars = []; }
    /* 原版：备份带 originContent 就用；老数据/老导出没有 → 首次保存口径「原文=当前内容」 */
    var oc = (typeof r.originContent === 'string') ? r.originContent : '';
    var ot = (typeof r.originTitle === 'string') ? r.originTitle : '';
    if (oc.length === 0) { oc = content; if (ot.length === 0) ot = title; }
    return {
      id: id,
      title: title,
      content: content,
      type: r.type === 'skill' ? 'skill' : 'prompt',
      tags: (Array.isArray(r.tags) ? r.tags : []).filter(function (x) { return typeof x === 'string' && x.length > 0; }),
      variables: vars,
      category: typeof r.category === 'string' ? r.category : '',
      targetModel: typeof r.targetModel === 'string' ? r.targetModel : '通用',
      note: typeof r.note === 'string' ? r.note : '',
      createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
      updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
      useCount: typeof r.useCount === 'number' ? r.useCount : 0,
      lastUsedAt: lastUsed,
      lastUsed: lastUsed,
      fav: (r.fav === true || r.isFavorite === true),
      builtin: false,
      originId: typeof r.originId === 'string' ? r.originId : '',
      originTitle: ot,
      originContent: oc,
      originSrc: typeof r.originSrc === 'string' ? r.originSrc : '',
      originUrl: typeof r.originUrl === 'string' ? r.originUrl : '',
      varDefaults: asRecord(r.varDefaults),
      varValues: asRecord(r.varValues),
      prefsOn: (r.prefsOn === false || r.prefsOn === 0) ? false : true
    };
  }

  /** 合并恢复：返回 {prompts, cats, manual, limited, skippedKeys} */
  function applyRestore(o) {
    var pro = true, limit = 20;
    try { if (typeof isPro === 'function') pro = !!isPro(); } catch (e) { pro = true; }
    try { if (typeof LIMIT_PROMPT === 'number' && LIMIT_PROMPT > 0) limit = LIMIT_PROMPT; } catch (e) { limit = 20; }

    /* ── prompts：同 id 原位覆盖（备份为准）；新 id 按备份顺序放最前；现有不删 ── */
    var cur = selfList().slice();
    var pos = {};
    cur.forEach(function (x, i) { if (x && x.id !== undefined && x.id !== null) pos[String(x.id)] = i; });
    var used = cur.filter(function (x) { return x && !x.originId; }).length;
    var added = [];
    var addedPos = {};
    var nPrompt = 0, limited = 0;
    for (var i = 0; i < o.prompts.length; i++) {
      var r = o.prompts[i];
      if (!r || typeof r !== 'object') continue;
      if (r.builtin === true || r.builtin === 1) continue;          /* 内置行由 data 内置库维护，不进 izy.prompts */
      if (typeof r.title !== 'string' || typeof r.content !== 'string') continue;
      var rid = (typeof r.id === 'string' && r.id.length > 0) ? r.id : '';
      var rec = normPrompt(r);
      if (rid && pos[rid] !== undefined) {                          /* 同 id：备份为准（原位替换） */
        cur[pos[rid]] = rec;
        nPrompt++;
        continue;
      }
      if (rid && addedPos[rid] !== undefined) {                     /* 备份内重复 id：后一条覆盖前一条 */
        added[addedPos[rid]] = rec;
        continue;
      }
      if (!pro && used >= limit) { limited++; continue; }           /* 新条目：非 fork 自建数到顶就不加 */
      if (!rec.originId) used++;
      addedPos[rec.id] = added.length;
      added.push(rec);
      nPrompt++;
    }
    if (nPrompt > 0) store.set(LS.prompts, added.concat(cur));

    /* ── categories：合并（保留现有顺序，追加备份里新的） ── */
    var catIn = asStringList(Array.isArray(o.cats) ? o.cats : o.categories);
    var cats = (store.get(LS.cats, []) || []).filter(function (x) { return typeof x === 'string'; });
    var nCat = 0;
    catIn.forEach(function (c) { if (cats.indexOf(c) < 0) { cats.push(c); nCat++; } });
    if (nCat > 0) store.set(LS.cats, cats);

    /* ── manual 手动记账：同 id 跳过；新条目追加（绝不带 Key） ── */
    var manIn = Array.isArray(o.manual) ? o.manual : [];
    var keys = store.get(LS.keys, []) || [];
    var haveIds = {};
    keys.forEach(function (k) { if (k && k.id !== undefined && k.id !== null) haveIds[String(k.id)] = true; });
    var nManual = 0;
    manIn.forEach(function (m) {
      if (!m || typeof m !== 'object') return;
      var mid = (typeof m.id === 'string' && m.id.length > 0) ? m.id : '';
      if (mid && haveIds[mid]) return;
      var vend = (typeof m.vendorId === 'string' && m.vendorId.length > 0) ? m.vendorId : 'unknown';
      var hist = [];
      if (Array.isArray(m.hist)) {
        hist = m.hist.map(function (h) { return { t: Number(h && h.t) || 0, bal: Number(h && h.bal) || 0 }; });
      } else if (Array.isArray(m.log)) {
        hist = m.log.map(function (h) { return { t: Number(h && h.ts) || 0, bal: Number(h && h.balance) || 0 }; });
      }
      var last = hist.length ? hist[hist.length - 1] : null;
      var vlabel = '';
      try { if (typeof vendorLabel === 'function') vlabel = vendorLabel(vend) || ''; } catch (e) { vlabel = ''; }
      var rec = {
        id: mid || ('m' + Date.now() + '_' + Math.floor(Math.random() * 1e6)),
        vendorId: vend,
        manual: true,
        key: '',
        name: (typeof m.name === 'string' && m.name.length > 0) ? m.name : (vlabel || vend),
        alias: (typeof m.alias === 'string' && m.alias.length > 0) ? m.alias : '默认',
        hist: hist,
        bal: (typeof m.bal === 'number') ? m.bal : (last ? last.bal : 0),
        cur: (typeof m.cur === 'string' && m.cur.length > 0) ? m.cur : 'CNY',
        ts: (typeof m.ts === 'number' && m.ts > 0) ? m.ts : (last ? last.t : Date.now()),
        msg: ''
      };
      keys.push(rec);
      if (mid) haveIds[mid] = true;
      nManual++;
    });
    if (nManual > 0) store.set(LS.keys, keys);

    /* ── 设置 / 偏好 / 资料 / 封面 / 顺序 / 收藏 / 统计 / 版本 ── */
    if (o.prefs && typeof o.prefs === 'object' && !Array.isArray(o.prefs)) setPrefsObj(o.prefs);
    if (o.profile && typeof o.profile === 'object' && !Array.isArray(o.profile)) store.set(LS.profile, Object.assign({}, o.profile));
    if (o.theme === 'dark' || o.theme === 'light') store.set(LS.theme, o.theme);
    var cov = (typeof o.cover === 'number') ? o.cover : ((typeof o.cover === 'string') ? Number.parseInt(o.cover, 10) : NaN);
    if (cov >= 1 && cov <= 6) store.set(LS.cover, Math.round(cov));
    if (Array.isArray(o.order)) store.set(LS.order, uniqConcat(asStringList(o.order), store.get(LS.order, []) || []));
    if (Array.isArray(o.vorder)) store.set('izy.vorder', uniqConcat(asStringList(o.vorder), store.get('izy.vorder', []) || []));
    if (Array.isArray(o.sorder)) store.set('izy.sorder', uniqConcat(asStringList(o.sorder), store.get('izy.sorder', []) || []));
    if (Array.isArray(o.libOpen)) store.set('izy.lib_open', uniqConcat(asStringList(o.libOpen), store.get('izy.lib_open', []) || []));
    if (Array.isArray(o.libRec)) store.set('izy.lib_rec', uniqConcat(asStringList(o.libRec), store.get('izy.lib_rec', []) || []));
    if (typeof o.libRecPos === 'number') store.set('izy.lib_recpos', o.libRecPos);
    if (Array.isArray(o.pbPins)) store.set('izy.pb_pins', uniqConcat(asStringList(o.pbPins), store.get('izy.pb_pins', []) || []));
    if (typeof o.pbSort === 'number') store.set('izy.pb_sort', o.pbSort);
    if (Array.isArray(o.pbRecent)) store.set('izy.pb_recent', uniqConcat(asStringList(o.pbRecent), store.get('izy.pb_recent', []) || []).slice(0, 8));
    if (Array.isArray(o.mySubs)) store.set('izy.my_subs', mergeById(store.get('izy.my_subs', []) || [], o.mySubs));
    if (o.spendMonths && typeof o.spendMonths === 'object' && !Array.isArray(o.spendMonths)) {
      store.set('izy.spend_months', Object.assign({}, store.get('izy.spend_months', {}) || {}, o.spendMonths));
    }
    if (Array.isArray(o.bfav)) store.set(LS.bfav, uniqConcat(asStringList(o.bfav), store.get(LS.bfav, []) || []));
    if (Array.isArray(o.hidden)) store.set(LS.hidden, uniqConcat(asStringList(o.hidden), store.get(LS.hidden, []) || []));
    if (Array.isArray(o.follow)) store.set(LS.follow, uniqConcat(asStringList(o.follow), store.get(LS.follow, []) || []));
    if (o.usage && typeof o.usage === 'object' && !Array.isArray(o.usage)) {
      store.set(LS.usage, Object.assign({}, store.get(LS.usage, {}) || {}, o.usage));
    }
    if (Array.isArray(o.trash)) store.set(LS.trash, mergeById(store.get(LS.trash, []) || [], o.trash));

    /* 预警 / 预算：顶层 alert/budget 或手机备份 settings.{alertOn,alertTh,budget} */
    var al = (o.alert && typeof o.alert === 'object' && !Array.isArray(o.alert)) ? o.alert : null;
    var st = (o.settings && typeof o.settings === 'object' && !Array.isArray(o.settings)) ? o.settings : null;
    if (!al && st && (typeof st.alertOn === 'boolean' || typeof st.alertTh === 'number')) {
      al = { on: st.alertOn === true, th: (typeof st.alertTh === 'number' && st.alertTh > 0) ? st.alertTh : 10 };
    }
    if (al) {
      var curAl = store.get(LS.alert, { on: true, th: 10 }) || {};
      store.set(LS.alert, {
        on: (typeof al.on === 'boolean') ? al.on : !!curAl.on,
        th: (typeof al.th === 'number' && al.th > 0) ? al.th : (curAl.th || 10)
      });
    }
    var bud = (typeof o.budget === 'number') ? o.budget : ((st && typeof st.budget === 'number') ? st.budget : null);
    if (bud !== null && bud >= 0) store.set('izy.budget', bud);
    if (o.pv && typeof o.pv === 'object' && !Array.isArray(o.pv)) mergePv(o.pv);
    if (o.bvar && typeof o.bvar === 'object' && !Array.isArray(o.bvar)) {
      store.set('izy.bvar', Object.assign({}, store.get('izy.bvar', {}) || {}, o.bvar));
    }

    return {
      prompts: nPrompt,
      cats: nCat,
      manual: nManual,
      limited: limited,
      skippedKeys: (typeof o.skippedKeys === 'number' && o.skippedKeys > 0) ? o.skippedKeys : 0
    };
  }

  function handleRestoreText(text) {
    var o = null;
    try { o = JSON.parse(text); } catch (e) { o = null; }
    var p = normalizeBackup(o);
    if (!p) { toast(t('restore.bad')); return; }
    var n = p.prompts.length;
    dlg(t('restore.title'), t('restore.confirm', n), t('restore.go'), t('common.cancel'), function () {
      var res = null;
      try { res = applyRestore(p); } catch (e) { res = null; }
      if (!res) { toast(t('restore.bad')); return; }
      try { applyTheme(); } catch (e) { /* ignore */ }
      try { render(); } catch (e) { /* ignore */ }
      var msg = t('restore.done', res.prompts, res.cats, res.manual);
      if (res.limited > 0) msg += '\n' + t('restore.limited', res.limited);
      if (res.skippedKeys > 0) msg += '\n' + t('restore.keys', res.skippedKeys);
      toast(msg);
    });
  }

  /* ══════════════════════════════════════════════════════════════
   * ⑤ 好友与群组说明页（#mine/friends）
   *   纯静态网页版没有服务器/账号：说明好友与群组在 App 内使用 + 用组包文件互传；
   *   不伪造 ID/好友；入口：去锦囊多选分享 / 导入组包。
   * ══════════════════════════════════════════════════════════════ */
  window.SCREENS = window.SCREENS || {};
  window.SCREENS.friends = function () {
    /* 标题独占返回钮右侧全部宽度：hdrTitle 默认再加 .subtop-blank(flex:1) 会把标题挤到一半，
       360 窄屏德语/俄语长标题会被省略成「Freunde &…」；给个 0 宽右占位即可（不改共享 CSS）。 */
    return `<div class="subpage mmfriends">
      ${hdrTitle(t('lib.social'), '<span class="mmfr-sp"></span>')}
      <div class="mmfr-wrap">
        <div class="mmfr-hero">
          <span class="mmfr-ic">${USERS}</span>
          <div class="mmfr-htxt">
            <div class="mmfr-t">${esc(t('lib.social.sub'))}</div>
            <span class="mmfr-off"><i></i>${esc(t('mine.social.off'))}</span>
          </div>
        </div>
        <div class="mmfr-card mmfr-note">
          <div class="mmfr-note-t">${esc(t('web.friends.note'))}</div>
        </div>
        <div class="mm-gt">${esc(t('lib.sel.to'))}</div>
        <div class="mmfr-card">
          <div class="mmfr-step">
            <span class="mmfr-num">1</span>
            <div class="mmfr-stxt"><b>${esc(t('lib.sel'))}</b><span>${esc(t('lib.sel.export'))}</span></div>
          </div>
          <div class="mm-div"></div>
          <div class="mmfr-step">
            <span class="mmfr-num">2</span>
            <div class="mmfr-stxt"><b>${esc(t('pack.import'))}</b><span>${esc(t('pack.import.hint'))}</span></div>
          </div>
        </div>
        <div class="mmfr-btns">
          <button class="mmfr-btn primary" id="mmFrGo" type="button">${esc(t('tab.library'))} · ${esc(t('lib.sel'))}</button>
          <button class="mmfr-btn" id="mmFrPack" type="button">${esc(t('pack.import'))}</button>
        </div>
        <div class="mm-bottom"></div>
      </div>
    </div>`;
  };

  window.bindFriends = function () {
    var go = byId('mmFrGo');
    if (go) go.onclick = function () { goHash('library'); };
    var pk = byId('mmFrPack');
    if (pk) pk.onclick = function () {
      if (typeof window.pickPackFile === 'function') window.pickPackFile();
      else toast(t('pack.import.hint'));
    };
  };

  /* 加载时登记：render() 里 BINDER[S.sub] → window.bindFriends；#mine/friends */
  if (typeof BINDER !== 'undefined' && BINDER) BINDER.friends = 'bindFriends';
})();
