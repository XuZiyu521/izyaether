/* izyAether Web · web-edit（网页改造台）
 * 对应 websync 契约 §4；只写 assets/my_edit.js + my_edit.css，不改 app.js / screens.js。
 *
 * 覆盖：SCREENS.edit / window.bindEdit（在 screens.js 之后加载，整页接管 #library/edit/<id>、#library/edit/new）。
 * 依赖：window.MY（my_core.js，按契约 §2 调用，不在这里实现）；现有全局
 *       SCREENS / t / esc / toast / goHash / parseHash / render / store / LS / DATA /
 *       IC / mdLite / parseVars / renderVars / tagSuggest / catLabel / isPro / LIMIT_PROMPT
 *
 * 能力（对齐手机版 v2 PromptEditPage）：
 *   原版 / 我的版 / 改动对照 · 已改 N 处 · 还原原版（立即落库）· 预览弹层 · 历史版本（相对原版/当前差异、
 *   展开全文、回滚立即生效、带 meta）· 快速加要求 6 chips · 加模块 6 个 · Skill 阶段结构（上移/下移/删除/加阶段/
 *   自动重编号/【通用规则】保留）· 选区设为变量 + 变量默认值 · 我的偏好开关 + 去设置 · 未保存提醒（返回圆钮 +
 *   浏览器返回）· 保存/新建（fork 内置不覆盖、origin、版本）。
 */
(function () {
  'use strict';

  /* ═════════════════════════ 常量与纯工具 ═════════════════════════ */

  /** 快速加要求 6 条（key 冻结；文案在渲染时按当前语言取） */
  var QUICK_KEYS = ['edit.q.conc', 'edit.q.bullets', 'edit.q.short', 'edit.q.result', 'edit.q.example', 'edit.q.unsure'];
  /** 加模块 6 个（h = 标题行 `# 角色`，b = 模板正文；插入 = h + '\n' + b） */
  var MOD_KEYS = [
    'edit.mod.role.h', 'edit.mod.task.h', 'edit.mod.input.h',
    'edit.mod.constraint.h', 'edit.mod.output.h', 'edit.mod.example.h'
  ];
  var PREF_KEYS = ['identity', 'domain', 'language', 'tone', 'length', 'format', 'avoid'];

  function M() { return window.MY || {}; }
  /** 兼容 MY 方法同步或返回 Promise 两种实现（契约 §2 未标 Promise；web-core 可同步可异步） */
  function asPromise(x) { return (x && typeof x.then === 'function') ? x : Promise.resolve(x); }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function trimEnd(s) { return String(s == null ? '' : s).replace(/\s+$/, ''); }
  function trimStart(s) { return String(s == null ? '' : s).replace(/^\s+/, ''); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function arr(v) { return Array.isArray(v) ? v : []; }

  /** 本地时间 MM-DD HH:mm（历史行与确认文案用） */
  function fmtTime(ts) {
    if (!ts) return '-';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '-';
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  /** 标签文本 → 去空去重数组（保存 / 元数据 / 脏检查共用） */
  function parseTags(text) {
    var out = [];
    String(text == null ? '' : text).split(/[,，]/).forEach(function (p) {
      var t = p.trim();
      if (t.length && out.indexOf(t) < 0) out.push(t);
    });
    return out;
  }

  /** 正文里的 {{变量}} 列表（按出现顺序去重） */
  function varsOf(content) {
    return parseVars(content || '');
  }

  function copyMap(o) {
    var r = {};
    if (o && typeof o === 'object') {
      Object.keys(o).forEach(function (k) {
        var v = o[k];
        if (v !== undefined && v !== null && String(v).length > 0) r[k] = String(v);
      });
    }
    return r;
  }

  function replaceHash(h) {
    try { history.replaceState(history.state, '', '#' + h); }
    catch (e) { try { location.replace('#' + h); } catch (e2) { } }
  }

  /** 当前编辑页对应的 hash（用于浏览器返回拦截时把 URL 顶回编辑页） */
  function editHash() {
    return '#library/edit/' + (E.isNew ? 'new' : encodeURIComponent(E.id || ''));
  }

  function goBackSafe() {
    if (history.length > 1) history.back();
    else goHash('library');
  }

  /** 按 id 取内置原始条目（仅用于「直接拿内置 id 进编辑页」时 forkBuiltin 的输入） */
  function builtinRec(id) {
    var bs = (typeof DATA !== 'undefined' && DATA && DATA.builtinPrompts) || [];
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      var bid = b.id || ('b_' + b.title);
      if (bid !== id) continue;
      var use = store.get(LS.usage, {})[bid] || {};
      var fav = (store.get(LS.bfav, []) || []).indexOf(bid) >= 0;
      return Object.assign({}, b, {
        id: bid, builtin: true, fav: fav,
        type: b.type === 'skill' ? 'skill' : 'prompt',
        useCount: use.n || 0, lastUsedAt: use.t || 0
      });
    }
    return null;
  }

  /* ═════════════════════════ Skill 阶段结构（移植手机 SkillStages.ets） ═════════════════════════ */

  var STAGE_MARKER_SRC = '【阶段\\s*\\d+\\s*([^】]*)】';

  function stageMarkers(text) {
    var out = [];
    var re = new RegExp(STAGE_MARKER_SRC, 'g');
    var m = re.exec(text);
    while (m !== null) {
      out.push({ idx: m.index, len: m[0].length, marker: m[0], rest: m[1] !== undefined ? m[1] : '' });
      m = re.exec(text);
    }
    return out;
  }

  /** 拆成 prefix / 阶段块数组 / 尾部【通用规则】后缀（不改块内文字） */
  function stageLayout(content) {
    content = content || '';
    var ms = stageMarkers(content);
    var suffixStart = content.length;
    var genAt = content.indexOf('\n【通用规则');
    if (genAt >= 0) {
      var lineStart = genAt + 1;
      if (!ms.length || lineStart > ms[ms.length - 1].idx) suffixStart = lineStart;
    }
    var real = [];
    for (var i = 0; i < ms.length; i++) if (ms[i].idx < suffixStart) real.push(ms[i]);
    var prefixEnd = real.length ? real[0].idx : suffixStart;
    var prefix = trimEnd(content.substring(0, prefixEnd));
    var blocks = [];
    for (var j = 0; j < real.length; j++) {
      var end = j + 1 < real.length ? real[j + 1].idx : suffixStart;
      blocks.push(trimEnd(content.substring(real[j].idx, end)));
    }
    var suffix = suffixStart < content.length ? trimStart(content.substring(suffixStart)) : '';
    return { prefix: prefix, blocks: blocks, suffix: suffix };
  }

  function stageTitleOf(rest) {
    var t = String(rest || '').trim();
    if (t.length && (t.charAt(0) === '：' || t.charAt(0) === ':')) t = t.substring(1).trim();
    return t;
  }

  function stageParse(content) {
    var l = stageLayout(content);
    var out = [];
    for (var i = 0; i < l.blocks.length; i++) {
      var ms = stageMarkers(l.blocks[i]);
      if (!ms.length) continue;
      out.push({ index: out.length, marker: ms[0].marker, title: stageTitleOf(ms[0].rest), len: l.blocks[i].length });
    }
    return out;
  }

  /** 把块里第一个【阶段】标记的编号改成 n，其余正文不动 */
  function stageRenumber(block, n) {
    var re = new RegExp(STAGE_MARKER_SRC);
    var m = re.exec(block);
    if (m === null) return block;
    var rest = m[1] !== undefined ? m[1].trim() : '';
    var marker = '';
    if (rest.length === 0) marker = '【阶段 ' + n + '】';
    else if (rest.charAt(0) === '：' || rest.charAt(0) === ':') marker = '【阶段 ' + n + rest + '】';
    else marker = '【阶段 ' + n + '：' + rest + '】';
    return block.substring(0, m.index) + marker + block.substring(m.index + m[0].length);
  }

  function stageAssemble(l) {
    var parts = [];
    if (l.prefix.length > 0) parts.push(l.prefix);
    for (var i = 0; i < l.blocks.length; i++) parts.push(stageRenumber(l.blocks[i], i + 1));
    if (l.suffix.length > 0) parts.push(l.suffix);
    return parts.join('\n\n');
  }

  function stageSafeTitle(title) {
    var t = String(title || '').trim();
    t = t.split('】').join('').split('【').join('').split('\n').join(' ').trim();
    return t.length ? t : '新阶段';
  }

  /** 加阶段：新阶段插在尾部【通用规则】之前（没有则末尾）；0 阶段也能加 */
  function stageAdd(content, title, tpl1, tpl2) {
    var l = stageLayout(content);
    var n = l.blocks.length + 1;
    l.blocks.push('【阶段 ' + n + '：' + stageSafeTitle(title) + '】\n- ' + tpl1 + '\n- ' + tpl2);
    return stageAssemble(l);
  }

  /** 上移/下移：dir=-1 上移、+1 下移；越界原样返回 */
  function stageMove(content, index, dir) {
    var l = stageLayout(content);
    var target = index + dir;
    if (index < 0 || index >= l.blocks.length || target < 0 || target >= l.blocks.length || dir === 0) return content;
    var tmp = l.blocks[index];
    l.blocks[index] = l.blocks[target];
    l.blocks[target] = tmp;
    return stageAssemble(l);
  }

  /** 删除阶段并重编号；尾部【通用规则】保留 */
  function stageRemove(content, index) {
    var l = stageLayout(content);
    if (index < 0 || index >= l.blocks.length) return content;
    l.blocks.splice(index, 1);
    return stageAssemble(l);
  }

  /* ═════════════════════════ 快速加要求 / 加模块（移植手机逻辑） ═════════════════════════ */

  function quickItem(k) { return '- ' + t(k); }

  function isQuickOn(k) {
    var item = quickItem(k);
    var lines = String(E.content || '').split('\n');
    for (var i = 0; i < lines.length; i++) if (lines[i].trim() === item) return true;
    return false;
  }

  /** 点 chip：追加/移除 `- 文案` 到正文末尾的「## 我的要求」区块；空区块连标题删；空行干净 */
  function quickToggle(content, k) {
    var head = t('edit.quick.head');
    var headTrim = head.trim();
    var item = quickItem(k);
    var lines = String(content || '').split('\n');
    var i, headIdx = -1;
    for (i = 0; i < lines.length; i++) if (lines[i].trim() === headTrim) headIdx = i;

    if (headIdx < 0) {
      // 没有区块：正文里若手写过同名行，点一下把它删掉；否则末尾接区块
      var remain = [], removed = false;
      for (i = 0; i < lines.length; i++) {
        if (lines[i].trim() === item) { removed = true; continue; }
        remain.push(lines[i]);
      }
      if (removed) {
        return remain.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\s+/, '').replace(/\s+$/, '');
      }
      var base = String(content || '').replace(/\s+$/, '');
      var block = head + '\n' + item;
      return base.length ? base + '\n\n' + block : block;
    }

    var blockEnd = lines.length;
    for (i = headIdx + 1; i < lines.length; i++) {
      if (lines[i].trim().charAt(0) === '#') { blockEnd = i; break; }
    }
    var body = [];
    for (i = headIdx + 1; i < blockEnd; i++) {
      var tt = lines[i].trim();
      if (tt.length) body.push(tt);
    }
    var hit = -1;
    for (i = 0; i < body.length; i++) if (body[i] === item) { hit = i; break; }
    if (hit >= 0) body.splice(hit, 1); else body.push(item);

    var before = trimEnd(lines.slice(0, headIdx).join('\n'));
    var after = trimEnd(trimStart(lines.slice(blockEnd).join('\n')));
    var next;
    if (body.length === 0) {
      if (before.length && after.length) next = before + '\n\n' + after;
      else next = before.length ? before : after;
    } else {
      var blk = head + '\n' + body.join('\n');
      if (before.length && after.length) next = before + '\n\n' + blk + '\n\n' + after;
      else if (before.length) next = before + '\n\n' + blk;
      else if (after.length) next = blk + '\n\n' + after;
      else next = blk;
    }
    return next;
  }

  /** 模块 chip 文案：去掉标题行开头 `# ` */
  function modLabel(hKey) {
    return t(hKey).replace(/^#+\s*/, '');
  }

  /**
   * 加模块：已有同名标题行（trim 后等于 h）→ has=true 不重复；
   * 否则插到 `## 我的要求` 区块之前（没有则正文末尾）；空行干净。
   */
  function modAdd(content, hKey) {
    content = content || '';
    var h = t(hKey);
    var bKey = hKey.substring(0, hKey.length - 1) + 'b';
    var b = t(bKey);
    var hTrim = h.trim();
    var lines = content.split('\n');
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].trim() === hTrim) return { has: true, next: content };
    }
    var block = h + '\n' + b;
    var headTrim = t('edit.quick.head').trim();
    var headIdx = -1;
    for (var j = 0; j < lines.length; j++) if (lines[j].trim() === headTrim) headIdx = j;
    if (headIdx < 0) {
      var base = trimEnd(content);
      return { has: false, next: base.length ? base + '\n\n' + block : block };
    }
    var before = trimEnd(lines.slice(0, headIdx).join('\n'));
    var rest = trimEnd(trimStart(lines.slice(headIdx).join('\n')));
    return {
      has: false,
      next: before.length ? before + '\n\n' + block + '\n\n' + rest : block + '\n\n' + rest
    };
  }

  /* ═════════════════════════ 页面状态 ═════════════════════════ */

  var E = {
    active: false, loaded: false, keep: false, missing: false,
    isNew: false, id: '', newId: '', rec: null,
    title: '', content: '', type: 'prompt', category: '', tagsText: '', targetModel: '通用', note: '',
    originTitle: '', originContent: '', hasOrigin: false,
    viewMode: 'mine',                // 'mine' | 'orig' | 'diff'
    varDefaults: {}, varValuesRaw: {}, varsKey: '',
    prefsOn: true, hasPrefs: false, prefsSummary: '', prefs: {},
    catList: [],
    baseSig: '',
    // 历史 / 预览 sheet
    sheet: '', expandedVerId: -1, versions: [], verOrig: [], verCur: [],
    // 选区设为变量
    selStart: 0, selEnd: 0, varizing: false, varName: '', rangeStart: 0, rangeEnd: 0,
    // 守卫
    saving: false, restoring: false, askingLeave: false, leave: false, pendingFork: false
  };

  function resetState() {
    closeEdMask();
    closeEdDlg();
    E.active = false; E.loaded = false; E.keep = false; E.missing = false; E.leave = false;
    E.isNew = false; E.id = ''; E.newId = ''; E.rec = null;
    E.title = ''; E.content = ''; E.type = 'prompt'; E.category = ''; E.tagsText = '';
    E.targetModel = '通用'; E.note = '';
    E.originTitle = ''; E.originContent = ''; E.hasOrigin = false;
    E.viewMode = 'mine';
    E.varDefaults = {}; E.varValuesRaw = {}; E.varsKey = '';
    E.prefsOn = true; E.hasPrefs = false; E.prefsSummary = ''; E.prefs = {};
    E.catList = [];
    E.baseSig = '';
    E.sheet = ''; E.expandedVerId = -1; E.versions = []; E.verOrig = []; E.verCur = [];
    E.selStart = 0; E.selEnd = 0; E.varizing = false; E.varName = ''; E.rangeStart = 0; E.rangeEnd = 0;
    E.saving = false; E.restoring = false; E.askingLeave = false; E.pendingFork = false;
  }

  /* ═════════════════════════ 偏好 / 线索数据 ═════════════════════════ */

  function prefsSummaryFallback() {
    var p = E.prefs || {};
    var vals = [];
    PREF_KEYS.forEach(function (k) {
      var v = String(p[k] == null ? '' : p[k]).trim();
      if (v.length) vals.push(v);
    });
    return vals.join(' · ');
  }

  function refreshPrefs() {
    var m = M();
    try {
      E.prefs = (m && typeof m.prefs === 'function') ? (m.prefs() || {}) : {};
      E.hasPrefs = (m && typeof m.hasPrefs === 'function') ? !!m.hasPrefs() : !!prefsSummaryFallback();
      E.prefsSummary = (m && typeof m.prefsSummary === 'function') ? (m.prefsSummary() || '') : '';
    } catch (e) {
      E.prefs = {}; E.hasPrefs = false; E.prefsSummary = '';
    }
    if (!E.prefsSummary && E.hasPrefs) E.prefsSummary = prefsSummaryFallback();
    if (!E.hasPrefs) E.prefsSummary = '';
  }

  /** 当前表单的 detectedVars 非空默认值表（对象，按变量出现顺序） */
  function formVarDefaults() {
    var out = {};
    varsOf(E.content).forEach(function (k) {
      var v = E.varDefaults[k];
      if (v !== undefined && v !== null && String(v).length > 0) out[k] = String(v);
    });
    return out;
  }

  /** 当前表单的默认值对（数组形式：脏检查指纹用，顺序稳定） */
  function formVarPairs() {
    var out = [];
    varsOf(E.content).forEach(function (k) {
      var v = E.varDefaults[k];
      if (v !== undefined && v !== null && String(v).length > 0) out.push([k, String(v)]);
    });
    return out;
  }

  /** 当前表单的版本元数据（保存 / 还原 / 回滚前备份用） */
  function formMeta() {
    return M().metaOfFields(E.type === 'skill' ? 'skill' : 'prompt', E.category || '未分类', parseTags(E.tagsText),
      (E.targetModel || '').trim() || '通用', formVarDefaults());
  }

  /** 表单指纹：标题 trim；标签 trim 去重；默认值只比当前变量非空值；其余原样 */
  function formSignature() {
    return JSON.stringify([
      E.title.trim(), E.content, E.note, E.type, E.category, parseTags(E.tagsText),
      E.targetModel, formVarPairs(), !!E.prefsOn
    ]);
  }

  function snapshotBase() { E.baseSig = formSignature(); }

  function isDirty() {
    if (!E.baseSig) return false;
    return formSignature() !== E.baseSig;
  }

  /* ═════════════════════════ 记录读写 / 路线初始化 ═════════════════════════ */

  function catOptions(cur) {
    var list = (store.get(LS.cats, []) || []).slice();
    if (!list.length) list = ['未分类'];
    if (cur && list.indexOf(cur) < 0) list.unshift(cur);
    var sel = cur && list.indexOf(cur) >= 0 ? cur : list[0];
    return { list: list, cur: sel };
  }

  function syncCategory() {
    var c = catOptions(E.category);
    E.catList = c.list;
    E.category = c.cur;
  }

  function loadIntoState(rec) {
    E.isNew = false;
    E.id = rec.id;
    E.rec = rec;
    E.title = rec.title || '';
    E.content = rec.content || '';
    E.type = rec.type === 'skill' ? 'skill' : 'prompt';
    E.category = rec.category || '';
    E.tagsText = arr(rec.tags).join(', ');
    E.targetModel = rec.targetModel || '通用';
    E.note = rec.note || '';
    E.originTitle = '';
    E.originContent = '';
    E.hasOrigin = false;
    try {
      var m = M();
      if (m && typeof m.hasOrigin === 'function' && m.hasOrigin(rec) && !rec.builtin) {
        E.hasOrigin = true;
        var o = (typeof m.originOf === 'function' && m.originOf(rec)) || {};
        E.originTitle = o.title || '';
        E.originContent = o.content || '';
      }
    } catch (e) { E.hasOrigin = false; E.originTitle = ''; E.originContent = ''; }
    try {
      var m2 = M();
      E.varDefaults = copyMap((m2 && typeof m2.varDefaults === 'function' && m2.varDefaults(rec)) || rec.varDefaults || {});
      E.varValuesRaw = copyMap((m2 && typeof m2.varValues === 'function' && m2.varValues(rec)) || rec.varValues || {});
      var po = (m2 && typeof m2.prefsOn === 'function') ? m2.prefsOn(rec) : rec.prefsOn;
      E.prefsOn = po !== false;
    } catch (e2) {
      E.varDefaults = copyMap(rec.varDefaults || {});
      E.varValuesRaw = copyMap(rec.varValues || {});
      E.prefsOn = rec.prefsOn !== false;
    }
    syncCategory();
    E.varsKey = varsOf(E.content).join('\u0001');
    E.selStart = 0; E.selEnd = 0; E.varizing = false; E.varName = ''; E.rangeStart = 0; E.rangeEnd = 0;
    E.expandedVerId = -1; E.sheet = '';
    E.viewMode = 'mine';
    E.missing = false;
    E.active = true; E.loaded = true; E.leave = false; E.keep = false;
  }

  /** 重载历史版本（MY.versions 同步/异步都支持）；after 在版本与计数就绪后回调 */
  function reloadVersions(after) {
    var m = M();
    var id = E.id;
    var apply = function (vs) {
      if (!E.active || E.id !== id) return;
      E.versions = arr(vs);
      recalcVerCounts();
      if (after) after();
    };
    if (!id || !m || typeof m.versions !== 'function') { apply([]); return; }
    var r;
    try { r = m.versions(id); } catch (e) { apply([]); return; }
    if (r && typeof r.then === 'function') {
      r.then(function (vs) { apply(vs); }, function () { apply([]); });
    } else {
      apply(r);
    }
  }

  /** 两套计数：相对原版「已改 N 处」+ 相对当前表单「与当前不同 N 处」 */
  function recalcVerCounts() {
    var ot = E.hasOrigin ? E.originTitle : '';
    var oc = E.hasOrigin ? E.originContent : '';
    var ct = E.title.trim();
    var cc = E.content;
    var m = M();
    E.verOrig = [];
    E.verCur = [];
    E.versions.forEach(function (v) {
      var o = 0, c = 0;
      try {
        o = m.diff(ot, oc, v.title || '', v.content || '').count || 0;
        c = m.diff(v.title || '', v.content || '', ct, cc).count || 0;
      } catch (e) { }
      E.verOrig.push(o);
      E.verCur.push(c);
    });
  }

  function initFromRoute(arg) {
    resetState();
    if (arg === 'new') {
      E.isNew = true;
      E.id = '';
      E.rec = null;
      E.title = ''; E.content = ''; E.type = 'prompt'; E.category = ''; E.tagsText = '';
      E.targetModel = '通用'; E.note = '';
      E.hasOrigin = false; E.originTitle = ''; E.originContent = '';
      E.varDefaults = {}; E.varValuesRaw = {}; E.prefsOn = true;
      E.versions = []; E.verOrig = []; E.verCur = [];
      syncCategory();
      E.varsKey = '';
      refreshPrefs();
      snapshotBase();
      E.active = true; E.loaded = true;
      return 'ok';
    }
    var m = M();
    var p = (m && typeof m.byId === 'function') ? m.byId(arg) : null;
    if (!p) {
      // 已被 fork 隐藏的内置 id → 直接切到 fork；未 fork 的内置 id → 取内置元数据去 fork
      var fk = (m && typeof m.findFork === 'function') ? m.findFork(arg) : null;
      if (fk) {
        p = fk;
        replaceHash('library/edit/' + encodeURIComponent(fk.id));
        if (typeof S !== 'undefined' && S) S.arg = fk.id;
      } else {
        var hidden = store.get(LS.hidden, []) || [];
        if (hidden.indexOf(arg) < 0) {
          var b = builtinRec(arg);
          if (b) p = b;
        }
      }
    }
    if (!p) {
      E.missing = true;
      E.active = true; E.loaded = true;
      return 'missing';
    }
    if (p.builtin) {
      // 内置条目绝不直接改：先 forkBuiltin 成「我的版」，并把 hash 替换成 fork id
      var had = (m && typeof m.findFork === 'function') ? m.findFork(p.id) : null;
      var fork = null;
      try { fork = m.forkBuiltin(p); } catch (e) { fork = null; }
      if (fork && typeof fork.then === 'function') {
        // 异步实现：先渲染一个轻量加载态，fork 完成后填表单并重绘
        E.active = true; E.loaded = true; E.pendingFork = true;
        fork.then(function (fk) {
          if (!E.active || !E.pendingFork) return;
          E.pendingFork = false;
          if (fk && fk.id) {
            replaceHash('library/edit/' + encodeURIComponent(fk.id));
            if (typeof S !== 'undefined' && S) S.arg = fk.id;
          }
          loadIntoState(fk || p);
          refreshPrefs();
          snapshotBase();
          reloadVersions();
          if (!had) toast(t('edit.forked'));
          repaint(false);
        }, function () {
          E.pendingFork = false; E.missing = true;
          repaint(false);
        });
        return 'forking';
      }
      if (fork && fork.id) {
        p = fork;
        replaceHash('library/edit/' + encodeURIComponent(p.id));
        if (typeof S !== 'undefined' && S) S.arg = p.id;
      } else if (p.builtin) {
        // 兜底：fork 没成功就绝不直接编辑内置行
        E.missing = true;
        E.active = true; E.loaded = true;
        return 'missing';
      }
      if (!had) toast(t('edit.forked'));
    }
    loadIntoState(p);
    refreshPrefs();
    snapshotBase();
    reloadVersions();
    return 'ok';
  }

  /* ═════════════════════════ 改动对照 / 预览文本 ═════════════════════════ */

  function emptyDiff() { return { count: 0, blocks: [], titleChanged: false, contentChanged: false }; }

  function curDiff() {
    if (!E.hasOrigin) return emptyDiff();
    try {
      var d = M().diff(E.originTitle, E.originContent, E.title.trim(), E.content);
      return d || emptyDiff();
    } catch (e) { return emptyDiff(); }
  }

  /** 预览里没设默认值的变量（保留 {{变量}}；chip 提示去补默认值） */
  function unsetVars() {
    var out = [];
    varsOf(E.content).forEach(function (k) {
      var v = E.varDefaults[k];
      if (v === undefined || v === null || String(v).length === 0) out.push(k);
    });
    return out;
  }

  function previewPrefsOn() { return !!(E.prefsOn && E.hasPrefs); }

  /** 最终文本：变量按默认值代入 → 再按开关附加「我的偏好」；不可编辑 */
  function previewText() {
    var rendered = renderVars(E.content || '', formVarDefaults());
    try {
      return M().applyPrefs(rendered, previewPrefsOn(), E.prefs || {});
    } catch (e) { return rendered; }
  }

  /* ═════════════════════════ 保存 / 还原 / 回滚 ═════════════════════════ */

  /** 当前表单 → 完整记录（保留原记录字段；新记录自动补 id/createdAt 等） */
  function formRec(overrideId) {
    var base = E.rec || {};
    var id = overrideId || (E.isNew ? (E.newId || '') : E.id);
    return {
      id: id,
      title: E.title.trim(),
      content: E.content,
      type: E.type === 'skill' ? 'skill' : 'prompt',
      category: E.category || '未分类',
      tags: parseTags(E.tagsText),
      targetModel: (E.targetModel || '').trim() || '通用',
      note: E.note || '',
      createdAt: E.isNew ? Date.now() : (base.createdAt || Date.now()),
      updatedAt: Date.now(),
      useCount: E.isNew ? 0 : (base.useCount || 0),
      lastUsedAt: E.isNew ? 0 : (base.lastUsedAt || 0),
      fav: E.isNew ? false : !!base.fav,
      originId: E.isNew ? '' : (base.originId || ''),
      originTitle: E.isNew ? '' : (base.originTitle || ''),
      originContent: E.isNew ? '' : (base.originContent || ''),
      originSrc: E.isNew ? '' : (base.originSrc || ''),
      originUrl: E.isNew ? '' : (base.originUrl || ''),
      varDefaults: formVarDefaults(),
      varValues: E.varValuesRaw || {},
      prefsOn: !!E.prefsOn
    };
  }

  function freeLimit() {
    return (typeof LIMIT_PROMPT !== 'undefined' && typeof LIMIT_PROMPT === 'number') ? LIMIT_PROMPT : 20;
  }

  function doSave() {
    if (E.saving) return;
    var m = M();
    if (!m || typeof m.saveMine !== 'function') return;
    if (!E.title.trim()) { toast(t('edit.needTitle')); return; }
    if (!E.content.trim()) { toast(t('edit.needContent')); return; }
    if (E.isNew) {
      // 免费额度只数非 fork 自建（与手机 countUser / 网页 Mine 额度一致）
      var nonFork = 0;
      try {
        nonFork = (m.selfPrompts ? m.selfPrompts() : []).filter(function (x) { return !x.originId; }).length;
      } catch (e) { nonFork = 0; }
      if (!isPro() && nonFork >= freeLimit()) {
        toast(t('edit.limit', freeLimit()));
        return;
      }
    }
    var targetId = E.isNew ? (E.newId || (E.newId = m.id ? m.id('p') : ('p' + Date.now()))) : E.id;
    E.saving = true;
    var rec = formRec(targetId);
    var meta = m.metaOfFields(rec.type, rec.category, rec.tags, rec.targetModel, rec.varDefaults);
    var fail = function (e) {
      E.saving = false;
      if (e) toast(String((e && e.message) || e));
    };
    // 契约 §4.8 顺序：先 addVersion('save', meta)，再 saveMine（MY 同步/异步均兼容）
    var p1 = null;
    try {
      p1 = (typeof m.addVersion === 'function') ? m.addVersion(Object.assign({}, rec, { id: targetId }), 'save', meta) : null;
    } catch (e) { fail(e); return; }
    asPromise(p1).then(function () {
      var r2;
      try { r2 = m.saveMine(rec, E.isNew); } catch (e) { fail(e); return null; }
      return asPromise(r2);
    }).then(function (saved) {
      if (!E.saving) return;
      var finalId = (saved && saved.id) || targetId;
      snapshotBase();
      E.saving = false;
      E.leave = true; E.active = false; E.loaded = false; E.keep = false;
      toast(t('edit.saved'));
      // 返回详情：replace 当前编辑历史项（新建避免返回再进空新建页；已有也避免回到旧编辑态）
      replaceHash('library/detail/' + encodeURIComponent(finalId));
      render();
    }).catch(fail);
  }

  /** 还原/回滚成功后的统一收尾：重载表单/基线/历史/偏好 → 关弹层 → toast → 重绘（回到「我的版」） */
  function afterServerChange(fresh, toastKey) {
    loadIntoState(fresh);
    refreshPrefs();
    snapshotBase();
    reloadVersions();
    E.viewMode = 'mine';
    E.expandedVerId = -1;
    E.sheet = '';
    E.varizing = false; E.varName = '';
    closeEdMask();
    closeEdDlg();
    E.askingLeave = false;
    toast(t(toastKey));
    repaint(false);
  }

  /** 还原原版（立即落库）：脏表单先存一条 restore 快照（带 meta）→ MY.restoreToOrigin(当前 DB 行) */
  function doRestoreOrigin() {
    if (!E.hasOrigin || E.restoring || !E.id) return;
    var m = M();
    if (!m || typeof m.restoreToOrigin !== 'function') return;
    E.restoring = true;
    var id = E.id;
    var db = null;
    try { db = (typeof m.byId === 'function' ? m.byId(id) : null) || E.rec || formRec(id); } catch (e) { db = E.rec || formRec(id); }
    var fail = function () { E.restoring = false; };
    var p0 = null;
    try {
      if (isDirty() && typeof m.addVersion === 'function') {
        var cur = formRec(id);
        p0 = m.addVersion(cur, 'restore', m.metaOfFields(cur.type, cur.category, cur.tags, cur.targetModel, cur.varDefaults));
      }
    } catch (e) { fail(); return; }
    asPromise(p0).then(function () {
      var r;
      try { r = m.restoreToOrigin(db); } catch (e) { fail(); return null; }
      return asPromise(r);
    }).then(function (fresh) {
      E.restoring = false;
      if (!fresh) return;
      afterServerChange(fresh, 'detail.restore.done');
    }).catch(fail);
  }

  /** 回滚到历史版本（立即落库，含 meta）：脏表单先存 restore 快照 → MY.restoreVersion(id, ver) */
  function doRestoreVersion(v) {
    if (!v || E.restoring || !E.id) return;
    var m = M();
    if (!m || typeof m.restoreVersion !== 'function') return;
    E.restoring = true;
    var id = E.id;
    var fail = function () { E.restoring = false; };
    var p0 = null;
    try {
      if (isDirty() && typeof m.addVersion === 'function') {
        var cur = formRec(id);
        p0 = m.addVersion(cur, 'restore', m.metaOfFields(cur.type, cur.category, cur.tags, cur.targetModel, cur.varDefaults));
      }
    } catch (e) { fail(); return; }
    asPromise(p0).then(function () {
      var r;
      try { r = m.restoreVersion(id, v); } catch (e) { fail(); return null; }
      return asPromise(r);
    }).then(function (fresh) {
      E.restoring = false;
      if (!fresh) return;
      afterServerChange(fresh, 'edit.history.done');
    }).catch(fail);
  }

  /* ═════════════════════════ 自定义确认框（不依赖全局 dlg，便于管住取消/遮罩点击） ═════════════════════════ */

  function closeEdDlg() {
    var m = document.getElementById('edDlgMask');
    if (m) m.remove();
  }

  function edDlg(title, msg, okText, cancelText, onOk, onCancel, tone) {
    closeEdDlg();
    var m = document.createElement('div');
    m.className = 'mask ed-dlgmask';
    m.id = 'edDlgMask';
    m.innerHTML = '<div class="sheet dlg ed-dlg">'
      + '<div class="dlg-t">' + esc(title) + '</div>'
      + '<div class="dlg-m">' + esc(msg) + '</div>'
      + '<div class="dlg-b">'
      + '<button class="btn" id="edDlgNo" type="button">' + esc(cancelText) + '</button>'
      + '<button class="btn primary' + (tone === 'warn' ? ' warn' : '') + '" id="edDlgYes" type="button">' + esc(okText) + '</button>'
      + '</div></div>';
    document.body.appendChild(m);
    var cancel = function () {
      if (m.parentNode) m.remove();
      if (onCancel) onCancel();
    };
    m.addEventListener('click', function (e) { if (e.target === m) cancel(); });
    var no = document.getElementById('edDlgNo');
    if (no) no.onclick = cancel;
    var yes = document.getElementById('edDlgYes');
    if (yes) yes.onclick = function () {
      if (m.parentNode) m.remove();
      if (onOk) onOk();
    };
  }

  /* ═════════════════════════ 未保存提醒 / 返回 / 浏览器返回拦截 ═════════════════════════ */

  function askLeave() {
    if (E.askingLeave) return;
    E.askingLeave = true;
    edDlg(t('edit.unsaved.title'), t('edit.unsaved.msg'), t('edit.unsaved.leave'), t('common.cancel'),
      function () {
        E.askingLeave = false;
        E.leave = true;
        goBackSafe();
      },
      function () {
        E.askingLeave = false;
      }, 'warn');
  }

  /** 返回圆钮：sheet 开着先关；不脏直接退；脏则确认（放弃才离开） */
  function tryBack() {
    if (E.sheet) { closeSheet(); return; }
    if (!isDirty()) {
      E.leave = true;
      goBackSafe();
      return;
    }
    askLeave();
  }

  /** 浏览器返回（popstate）：正在离开编辑页时拦一次 —— 先关弹层/确认框，脏则把 URL 顶回编辑页并弹确认 */
  function onPopState() {
    if (!E.active || !E.loaded || E.leave || (typeof S !== 'undefined' && S && S.sub !== 'edit')) return;
    // 去设置（pref.go → #mine/prefs）：Chrome 里 location.hash 变更也会先发 popstate；
    // 这次是「保留表单离开」，不是返回，直接放行（E.keep 在 onHashChange 里继续保活）
    if (E.keep) return;
    var r = parseHash();
    if (r.sub === 'edit') return;
    // 确认框开着时按返回：视作取消离开（关框、留在编辑页）
    if (document.getElementById('edDlgMask')) {
      closeEdDlg();
      E.askingLeave = false;
      history.pushState({ ed: 1 }, '', editHash());
      return;
    }
    // 历史/预览弹层开着时按返回：先关弹层，不离开页面
    if (E.sheet) {
      history.pushState({ ed: 1 }, '', editHash());
      closeSheet();
      return;
    }
    if (!isDirty()) return;
    history.pushState({ ed: 1 }, '', editHash());
    askLeave();
  }

  /** 离开编辑页（除「去设置再回来」外）清掉编辑会话，下次进入重新从数据加载 */
  function onHashChange() {
    var h = location.hash || '';
    if (h.indexOf('#library/edit/') === 0) return;
    if (E.keep && h === '#mine/prefs') return;
    if (E.active || E.loaded || E.leave || E.keep) {
      E.active = false; E.loaded = false; E.leave = false; E.keep = false;
      E.sheet = ''; closeEdMask(); closeEdDlg(); E.askingLeave = false;
    }
  }

  function openPrefs() {
    // 去设置：保留当前编辑表单（返回后 onPageShow 等价 = 重新渲染并重读 MY.prefs()）
    E.keep = true;
    goHash('mine/prefs');
  }

  /* ═════════════════════════ 弹层（历史 / 预览 共用 #edMask） ═════════════════════════ */

  function closeEdMask() {
    var m = document.getElementById('edMask');
    if (m) m.remove();
  }

  function closeSheet() {
    E.sheet = '';
    E.expandedVerId = -1;
    closeEdMask();
  }

  function openPreview() {
    E.sheet = 'preview';
    paintMask();
  }

  function openHistory() {
    if (E.isNew || !E.id) return;
    E.sheet = 'history';
    E.expandedVerId = -1;
    recalcVerCounts();
    paintMask();
    // 打开时再拉一次最新版本（同步实现立即生效；异步实现到达后原位重绘并保持滚动位置）
    reloadVersions(function () {
      if (E.sheet !== 'history') return;
      var sc = document.querySelector('#edMask .ed-sheet-scroll');
      var top = sc ? sc.scrollTop : 0;
      paintMask();
      var sc2 = document.querySelector('#edMask .ed-sheet-scroll');
      if (sc2) sc2.scrollTop = top;
    });
  }

  function sheetHead(title) {
    return '<div class="ed-sheet-t"><span>' + esc(title) + '</span>'
      + '<button class="ed-x" id="edMaskX" type="button" aria-label="close">' + IC.close() + '</button></div>';
  }

  function previewSheetHtml() {
    var unset = unsetVars();
    var html = '<div class="sheet ed-sheet ed-pv">' + sheetHead(t('edit.preview.title'));
    html += '<div class="ed-sheet-sub">' + esc(t('edit.preview.hint')) + '</div>';
    html += '<div class="ed-pv-status"><span class="ed-pv-chip' + (previewPrefsOn() ? ' on' : '') + '">'
      + esc(previewPrefsOn() ? t('pref.attached') : t('detail.pref.off')) + '</span></div>';
    if (unset.length) {
      html += '<div class="ed-pv-vars">' + unset.map(function (v) {
        return '<span class="ed-vchip">' + esc('{{' + v + '}}') + '</span>';
      }).join('') + '</div>';
    }
    html += '<div class="ed-sheet-scroll"><div class="ed-pv-text">' + esc(previewText()) + '</div></div>';
    html += '</div>';
    return html;
  }

  function versionSummary(v) {
    var title = v.title || '';
    var content = v.content || '';
    if (title !== E.title) return title + '\n' + content;
    return content.length ? content : title;
  }

  function historySheetHtml() {
    var html = '<div class="sheet ed-sheet ed-his">' + sheetHead(t('edit.history'));
    if (!E.versions.length) {
      html += '<div class="ed-his-empty">' + esc(t('edit.history.empty')) + '</div></div>';
      return html;
    }
    html += '<div class="ed-sheet-scroll">';
    E.versions.forEach(function (v, idx) {
      var oc = E.verOrig[idx] || 0;
      var cc = E.verCur[idx] || 0;
      var expanded = E.expandedVerId === v.id;
      html += '<div class="ed-hrow">';
      html += '<div class="ed-hrow-top">';
      html += '<div class="ed-hrow-hit" data-expand="' + idx + '">'
        + '<span class="ed-h-time">' + esc(fmtTime(v.createdAt)) + '</span>'
        + '<span class="ed-h-orig' + (oc > 0 ? ' on' : '') + '">' + esc(oc > 0 ? t('edit.changed', oc) : t('edit.changed.none')) + '</span>'
        + '</div>';
      html += '<button class="ed-hrestore" data-restore="' + idx + '" type="button">' + esc(t('edit.history.restore')) + '</button>';
      html += '</div>';
      html += '<div class="ed-hrow-body" data-expand="' + idx + '">';
      html += '<div class="ed-hrow-cur">'
        + '<span class="ed-h-cur' + (cc > 0 ? ' diff' : ' same') + '">' + esc(cc > 0 ? t('edit.history.diff', cc) : t('edit.history.same')) + '</span>'
        + (expanded ? '' : '<span class="ed-h-tap">' + esc(t('edit.history.tap')) + '</span>')
        + '</div>';
      if (expanded) {
        html += '<div class="ed-h-full"><div class="ed-h-ftitle">' + esc(v.title || '') + '</div>'
          + '<div class="ed-h-fbody">' + esc(v.content || '') + '</div></div>';
      } else {
        html += '<div class="ed-h-sum">' + esc(versionSummary(v)) + '</div>';
      }
      html += '</div></div>';
    });
    html += '</div></div>';
    return html;
  }

  function paintMask() {
    closeEdMask();
    if (!E.sheet) return;
    var m = document.createElement('div');
    m.className = 'mask ed-mask';
    m.id = 'edMask';
    m.innerHTML = E.sheet === 'preview' ? previewSheetHtml() : historySheetHtml();
    document.body.appendChild(m);
    bindMask();
  }

  function toggleExpand(idx) {
    var v = E.versions[idx];
    if (!v) return;
    E.expandedVerId = E.expandedVerId === v.id ? -1 : v.id;
    var sc = document.querySelector('#edMask .ed-sheet-scroll');
    var top = sc ? sc.scrollTop : 0;
    paintMask();
    var sc2 = document.querySelector('#edMask .ed-sheet-scroll');
    if (sc2) sc2.scrollTop = top;
  }

  function askRestoreVersion(v) {
    edDlg(t('edit.history.confirm'), t('edit.history.msg', fmtTime(v.createdAt)),
      t('common.confirm'), t('common.cancel'), function () { doRestoreVersion(v); }, null, 'primary');
  }

  function askRestoreOrigin() {
    edDlg(t('edit.restore.title'), t('detail.restore.msg'),
      t('common.confirm'), t('common.cancel'), function () { doRestoreOrigin(); }, null, 'primary');
  }

  /* ═════════════════════════ 选区 → 设为变量 ═════════════════════════ */

  function selLen() {
    var len = String(E.content || '').length;
    var s = clamp(E.selStart || 0, 0, len);
    var e = clamp(E.selEnd || 0, 0, len);
    return e > s ? e - s : 0;
  }

  function varBarHtml() {
    if (E.viewMode !== 'mine') return '';
    if (E.varizing) {
      return '<div class="ed-vb-in">'
        + '<input type="text" id="edVarName" class="einput ed-vname" value="' + esc(E.varName) + '" placeholder="' + esc(t('edit.varize.name')) + '" autocomplete="off" spellcheck="false">'
        + '<button class="btn primary ed-vok" id="edVarOk" type="button">' + esc(t('common.confirm')) + '</button>'
        + '<button class="btn ed-vno" id="edVarCancel" type="button">' + esc(t('common.cancel')) + '</button>'
        + '</div>';
    }
    var n = selLen();
    if (n > 0) {
      return '<div class="ed-vb-in">'
        + '<span class="ed-vsel">' + esc(t('edit.varize.selected', n)) + '</span>'
        + '<span class="ed-vb-sp"></span>'
        + '<button class="btn primary ed-vok" id="edVarize" type="button">' + esc(t('edit.varize')) + '</button>'
        + '</div>';
    }
    return '';
  }

  function paintVarBar(focusName) {
    var el = document.getElementById('edVarBar');
    if (!el) return;
    var html = varBarHtml();
    if (html) {
      el.innerHTML = html;
      el.style.display = 'block';
      bindVarBar();
      if (focusName && E.varizing) {
        var inp = document.getElementById('edVarName');
        if (inp) { try { inp.focus(); } catch (e) { } }
      }
    } else {
      el.innerHTML = '';
      el.style.display = 'none';
    }
    paintVarHint();
  }

  function paintVarHint() {
    var h = document.getElementById('edVarHint');
    if (!h) return;
    var show = E.viewMode === 'mine' && !E.varizing && selLen() === 0;
    h.style.display = show ? '' : 'none';
  }

  function bindVarBar() {
    var b = document.getElementById('edVarize');
    if (b) b.onclick = function () { openVarize(); };
    var ok = document.getElementById('edVarOk');
    if (ok) ok.onclick = function () { confirmVarize(); };
    var no = document.getElementById('edVarCancel');
    if (no) no.onclick = function () { cancelVarize(); };
    var nm = document.getElementById('edVarName');
    if (nm) {
      nm.oninput = function () { E.varName = nm.value; };
      nm.onkeydown = function (ev) {
        if (ev.key === 'Enter') { ev.preventDefault(); confirmVarize(); }
        if (ev.key === 'Escape') { ev.preventDefault(); cancelVarize(); }
      };
    }
  }

  function syncSelection() {
    if (E.viewMode !== 'mine' || E.varizing || !E.active) return;
    var ta = document.getElementById('pBody');
    if (!ta) return;
    var s = 0, e = 0;
    try { s = ta.selectionStart || 0; e = ta.selectionEnd || 0; } catch (err) { }
    if (s === E.selStart && e === E.selEnd) return;
    E.selStart = s; E.selEnd = e;
    paintVarBar(false);
  }

  /** 点「设为变量」：固定本次选区，展开内联命名行（顶部 sticky 操作条里） */
  function openVarize() {
    var ta = document.getElementById('pBody');
    var s = E.selStart, e = E.selEnd;
    if (ta && (ta.selectionEnd || 0) > (ta.selectionStart || 0)) {
      s = ta.selectionStart || 0;
      e = ta.selectionEnd || 0;
    }
    var len = String(E.content || '').length;
    s = clamp(s, 0, len);
    e = clamp(e, s, len);
    if (e <= s) return;
    E.rangeStart = s; E.rangeEnd = e;
    E.varName = '';
    E.selStart = s; E.selEnd = e;
    E.varizing = true;
    paintVarBar(true);
  }

  function cancelVarize() {
    E.varizing = false;
    E.varName = '';
    E.rangeStart = 0; E.rangeEnd = 0;
    E.selStart = 0; E.selEnd = 0;
    paintVarBar(false);
  }

  /** 确认变量名：把选中片段替换为 {{变量名}}，更新正文/变量区/已改数 */
  function confirmVarize() {
    var nm = (E.varName || '').trim();
    if (!nm) { toast(t('edit.varize.need')); return; }
    var c = String(E.content || '');
    var s = clamp(E.rangeStart, 0, c.length);
    var e = clamp(E.rangeEnd, s, c.length);
    if (e <= s) { cancelVarize(); return; }
    E.content = c.slice(0, s) + '{{' + nm + '}}' + c.slice(e);
    E.varizing = false;
    E.varName = '';
    E.rangeStart = 0; E.rangeEnd = 0;
    E.selStart = 0; E.selEnd = 0;
    var ta = document.getElementById('pBody');
    if (ta) ta.value = E.content;
    afterContentChange();
    paintVarBar(false);
    paintVarHint();
  }

  /* ═════════════════════════ 表单联动刷新（不整页重绘，保住输入焦点与选区） ═════════════════════════ */

  function afterContentChange() {
    E.selStart = 0; E.selEnd = 0;
    if (E.varizing) {
      E.varizing = false; E.varName = ''; E.rangeStart = 0; E.rangeEnd = 0;
    }
    refreshVarsIfChanged();
    refreshStages();
    refreshQuick();
    refreshStatus();
    refreshSuggest();
  }

  function refreshVarsIfChanged(force) {
    var box = document.getElementById('eVarsBox');
    if (!box) return;
    var key = varsOf(E.content).join('\u0001');
    if (!force && key === E.varsKey) return;
    E.varsKey = key;
    box.innerHTML = varsHtml();
    bindVars();
  }

  function refreshStages() {
    var box = document.getElementById('edStages');
    if (!box) return;
    box.innerHTML = stagesHtml();
    bindStages();
  }

  function refreshQuick() {
    document.querySelectorAll('[data-qk]').forEach(function (b) {
      b.classList.toggle('on', isQuickOn(b.getAttribute('data-qk')));
    });
  }

  function refreshStatus() {
    var box = document.getElementById('edStatus');
    if (!box) return;
    box.innerHTML = statusHtml();
    bindStatus();
  }

  function refreshSuggest() {
    var box = document.getElementById('eSuggestBox');
    if (!box) return;
    box.innerHTML = suggestHtml();
    bindSuggest();
  }

  /* ═════════════════════════ 视图（HTML 片段） ═════════════════════════ */

  function statusHtml() {
    if (!E.hasOrigin) return '';
    var d = curDiff();
    var diff = E.viewMode === 'diff';
    var has = d.count > 0;
    var html = '<div class="ed-status"><div class="ed-status-row">';
    html += '<div class="ed-seg" role="tablist">'
      + '<button class="ed-seg-b' + (E.viewMode === 'orig' ? ' on' : '') + '" data-vm="orig" type="button">' + esc(t('edit.mode.orig')) + '</button>'
      + '<button class="ed-seg-b' + (E.viewMode === 'mine' ? ' on' : '') + '" data-vm="mine" type="button">' + esc(t('edit.mode.mine')) + '</button>'
      + '</div>';
    html += '<button class="ed-chip' + (diff ? ' on' : (has ? ' has' : '')) + '" id="edChanged" type="button">'
      + esc(has ? t('edit.changed', d.count) : t('edit.changed.none')) + '</button>';
    html += '</div>';
    if (has) {
      html += '<div class="ed-pills">'
        + '<button class="ed-pill diff' + (diff ? ' on' : '') + '" id="edDiffPill" type="button">' + esc(t('edit.diff.title')) + '</button>'
        + '<button class="ed-pill restore" id="edRestorePill" type="button">' + esc(t('edit.restore')) + '</button>'
        + '</div>';
    }
    html += '</div>';
    return html;
  }

  function stagesHtml() {
    if (E.type !== 'skill') return '';
    var sts = stageParse(E.content);
    var rows = sts.map(function (st, i) {
      var first = i === 0, last = i === sts.length - 1;
      return '<div class="ed-stage">'
        + '<div class="ed-stage-m">' + esc(st.marker) + '</div>'
        + '<div class="ed-stage-b">'
        + '<button class="ed-sbtn' + (first ? ' off' : '') + '" data-st-up="' + i + '" type="button"' + (first ? ' disabled' : '') + '>' + esc(t('edit.stage.up')) + '</button>'
        + '<button class="ed-sbtn' + (last ? ' off' : '') + '" data-st-down="' + i + '" type="button"' + (last ? ' disabled' : '') + '>' + esc(t('edit.stage.down')) + '</button>'
        + '<button class="ed-sbtn del" data-st-del="' + i + '" type="button">' + esc(t('edit.stage.del')) + '</button>'
        + '</div></div>';
    }).join('');
    return '<div class="ed-card ed-stages">'
      + '<div class="ed-sec-t">' + esc(t('edit.stages')) + '</div>'
      + '<div class="ed-sec-h">' + esc(t('edit.stages.hint')) + '</div>'
      + rows
      + '<button class="ed-addbtn" id="edStageAdd" type="button">' + esc(t('edit.stage.add')) + '</button>'
      + '</div>';
  }

  function varsHtml() {
    var vars = varsOf(E.content);
    if (!vars.length) return '<div class="ed-varsnone">' + esc(t('edit.vars.none')) + '</div>';
    var rows = vars.map(function (v) {
      return '<div class="ed-vrow"><span class="ed-vchip">' + esc(v) + '</span>'
        + '<input type="text" class="einput ed-vin" data-vd="' + esc(v) + '" value="' + esc(E.varDefaults[v] || '')
        + '" placeholder="' + esc(t('edit.vars.default')) + '" autocomplete="off"></div>';
    }).join('');
    return '<div class="ed-card ed-vars">'
      + '<div class="ed-vars-t">' + esc(t('edit.vars', vars.length)) + '</div>'
      + rows
      + '<div class="ed-remember">' + esc(t('edit.vars.remember')) + '</div>'
      + '</div>';
  }

  function modulesHtml() {
    return '<div class="ed-card ed-mods">'
      + '<div class="ed-sec-t">' + esc(t('edit.modules')) + '</div>'
      + '<div class="ed-sec-h">' + esc(t('edit.modules.hint')) + '</div>'
      + '<div class="ed-chips">' + MOD_KEYS.map(function (k) {
        return '<button class="ed-mchip" data-mk="' + esc(k) + '" type="button">' + esc(modLabel(k)) + '</button>';
      }).join('') + '</div>'
      + '</div>';
  }

  function quickHtml() {
    return '<div class="ed-card ed-quick">'
      + '<div class="ed-sec-t">' + esc(t('edit.quick')) + '</div>'
      + '<div class="ed-sec-h">' + esc(t('edit.quick.hint')) + '</div>'
      + '<div class="ed-chips">' + QUICK_KEYS.map(function (k) {
        return '<button class="ed-qchip' + (isQuickOn(k) ? ' on' : '') + '" data-qk="' + esc(k) + '" type="button">' + esc(t(k)) + '</button>';
      }).join('') + '</div>'
      + '</div>';
  }

  function prefsHtml() {
    var sub = E.hasPrefs ? (E.prefsSummary || prefsSummaryFallback()) : t('pref.empty');
    return '<div class="ed-card ed-prefs">'
      + '<div class="ed-prefs-row">'
      + '<div class="ed-prefs-l"><div class="ed-prefs-t">' + esc(t('pref.apply')) + '</div>'
      + '<div class="ed-prefs-s">' + esc(sub) + '</div></div>'
      + '<button class="tsw' + (E.prefsOn ? ' on' : '') + '" id="edPrefsSw" role="switch" aria-checked="' + (E.prefsOn ? 'true' : 'false') + '" aria-label="' + esc(t('pref.apply')) + '" type="button"><i></i></button>'
      + '</div>'
      + '<div class="ed-prefs-go"><span class="ed-state' + (E.hasPrefs ? ' on' : '') + '">'
      + esc(E.hasPrefs ? t('pref.state.on') : t('pref.state.off')) + '</span>'
      + '<button class="ed-link" id="edPrefsGo" type="button">' + esc(t('pref.go')) + '</button></div>'
      + '</div>';
  }

  function suggestHtml() {
    var sg = [];
    try {
      sg = (typeof tagSuggest === 'function') ? (tagSuggest(E.title, E.content, E.category) || []) : [];
    } catch (e) { sg = []; }
    if (!sg.length) return '';
    return '<div class="esug-l">' + esc(t('edit.tags.suggest')) + '</div>'
      + '<div class="esug-row">' + sg.map(function (s) {
        return '<button class="esug" data-tag="' + esc(s) + '" type="button">+ ' + esc(s) + '</button>';
      }).join('') + '</div>';
  }

  function editFormHtml() {
    syncCategory();
    var cats = catOptions(E.category);
    E.catList = cats.list;
    E.category = cats.cur;
    E.varsKey = varsOf(E.content).join('\u0001');
    var html = '<div class="ewrap ed-body">';
    html += '<input type="text" id="pTitle" class="einput" value="' + esc(E.title) + '" placeholder="' + esc(t('edit.title.hint')) + '" maxlength="60" autocomplete="off">';
    html += '<div class="erow"><div class="etype-group">'
      + '<button class="etchip' + (E.type !== 'skill' ? ' on prompt' : '') + '" data-pt="prompt" type="button">Prompt</button>'
      + '<button class="etchip' + (E.type === 'skill' ? ' on skill' : '') + '" data-pt="skill" type="button">Skill</button>'
      + '</div>'
      + '<select id="pCat" class="esel">' + cats.list.map(function (c) {
        return '<option value="' + esc(c) + '"' + (c === cats.cur ? ' selected' : '') + '>' + esc(catLabel(c)) + '</option>';
      }).join('') + '</select></div>';
    html += '<input type="text" id="pModel" class="einput" value="' + esc(E.targetModel) + '" placeholder="' + esc(t('edit.target.hint')) + '">';
    html += '<textarea id="pBody" class="einput earea" rows="12" placeholder="' + esc(t('edit.content.hint')) + '">' + esc(E.content) + '</textarea>';
    html += '<div class="ed-varhint" id="edVarHint">' + esc(t('edit.varize.hint')) + '</div>';
    html += '<div id="edStages">' + stagesHtml() + '</div>';
    html += '<div id="eVarsBox">' + varsHtml() + '</div>';
    html += modulesHtml();
    html += quickHtml();
    html += prefsHtml();
    html += '<input type="text" id="pTags" class="einput" value="' + esc(E.tagsText) + '" placeholder="' + esc(t('edit.tags.hint')) + '">';
    html += '<div id="eSuggestBox">' + suggestHtml() + '</div>';
    html += '<textarea id="pNote" class="einput earea short" rows="3" placeholder="' + esc(t('edit.note.hint')) + '">' + esc(E.note) + '</textarea>';
    html += '<div class="epaste-row"><button class="epaste" id="pPaste" type="button">' + esc(t('edit.paste')) + '</button></div>';
    html += '</div>';
    return html;
  }

  function origViewHtml() {
    var sl = '';
    try { sl = (E.rec && typeof M().sourceLabel === 'function') ? (M().sourceLabel(E.rec) || '') : ''; } catch (e) { sl = ''; }
    if (!sl && E.rec && E.rec.originSrc) sl = E.rec.originSrc;
    var html = '<div class="ewrap ed-body ed-origwrap">';
    html += '<div class="ed-orig-badge">' + esc(t('edit.orig.readonly')) + '</div>';
    if (sl) html += '<div class="ed-orig-src"><span>' + esc(t('detail.source')) + '</span><b>' + esc(sl) + '</b></div>';
    if (E.originTitle) html += '<div class="ed-orig-t">' + esc(E.originTitle) + '</div>';
    html += '<div class="ed-orig-card">' + mdLite(E.originContent) + '</div>';
    html += '</div>';
    return html;
  }

  function diffViewHtml() {
    var d = curDiff();
    var blocks = arr(d.blocks);
    var html = '<div class="ewrap ed-body ed-diffwrap">';
    html += '<div class="ed-diff-head">' + esc(t('edit.diff.title')) + '</div>';
    if (!blocks.length && !d.titleChanged) {
      html += '<div class="ed-card ed-diff-empty">' + esc(t('edit.diff.none')) + '</div></div>';
      return html;
    }
    if (d.titleChanged) {
      html += '<div class="ed-dgroup">'
        + '<div class="ed-dlabel">' + esc(t('edit.diff.titleLine')) + '</div>'
        + '<div class="ed-dorig"><div class="ed-dmode">' + esc(t('edit.mode.orig')) + '</div><div class="ed-dtext">' + esc(E.originTitle) + '</div></div>'
        + '<div class="ed-dmine"><div class="ed-dmode">' + esc(t('edit.mode.mine')) + '</div><div class="ed-dtext">' + esc(E.title) + '</div></div>'
        + '</div>';
    }
    blocks.forEach(function (b) {
      html += '<div class="ed-dgroup">';
      if (b.kind !== 'add') {
        html += '<div class="ed-dorig"><div class="ed-dmode">' + esc(t('edit.mode.orig')) + '</div><div class="ed-dtext">' + esc(b.orig || '') + '</div></div>';
      }
      if (b.kind !== 'del') {
        html += '<div class="ed-dmine"><div class="ed-dmode">' + esc(t('edit.mode.mine')) + '</div><div class="ed-dtext">' + esc(b.mine || '') + '</div></div>';
      }
      html += '</div>';
    });
    html += '</div>';
    return html;
  }

  function missingHtml() {
    return '<div class="subpage edit ed-page"><div class="ed-top"><div class="subtop ed-toprow">'
      + '<button class="tb-back" id="edBack" type="button" aria-label="back">' + IC.left() + '</button>'
      + '<span class="subtop-t ed-title">' + esc(t('edit.mode.mine')) + '</span><span class="subtop-blank"></span>'
      + '</div></div><div class="empty"><div class="e1">' + esc(t('lib.deleted')) + '</div></div></div>';
  }

  function loadingHtml() {
    return '<div class="subpage edit ed-page"><div class="ed-top"><div class="subtop ed-toprow">'
      + '<button class="tb-back" id="edBack" type="button" aria-label="back">' + IC.left() + '</button>'
      + '<span class="subtop-t ed-title">' + esc(t('edit.mode.mine')) + '</span><span class="subtop-blank"></span>'
      + '</div></div></div>';
  }

  function viewHtml() {
    if (E.missing) return missingHtml();
    if (E.pendingFork) return loadingHtml();
    var editing = E.viewMode === 'mine';
    var html = '<div class="subpage edit ed-page">';
    html += '<div class="ed-top">';
    html += '<div class="subtop ed-toprow">'
      + '<button class="tb-back" id="edBack" type="button" aria-label="back">' + IC.left() + '</button>'
      + '<span class="subtop-t ed-title">' + esc(E.isNew ? t('edit.new') : t('edit.mode.mine')) + '</span>'
      + '<span class="subtop-blank"></span>'
      + (editing ? '<button class="topbar-act primary" id="pSave" type="button">' + esc(t('common.save')) + '</button>' : '')
      + '</div>';
    if (editing) {
      html += '<div class="ed-tools">'
        + '<button class="ed-tool" id="edPreview" type="button">' + esc(t('edit.preview')) + '</button>'
        + (!E.isNew ? '<button class="ed-tool" id="edHistory" type="button">' + esc(t('edit.history')) + '</button>' : '')
        + '</div>';
    }
    html += '<div id="edStatus">' + statusHtml() + '</div>';
    html += '</div>'; // .ed-top
    if (E.viewMode === 'orig') html += origViewHtml();
    else if (E.viewMode === 'diff') html += diffViewHtml();
    else html += editFormHtml();
    html += '<div class="ed-varbar" id="edVarBar" style="display:none"></div>';
    html += '</div>';
    return html;
  }

  function repaint(keepScroll) {
    var c = document.getElementById('content');
    if (!c) return;
    var top = keepScroll ? c.scrollTop : 0;
    c.innerHTML = viewHtml();
    bindPage();
    c.scrollTop = top;
  }

  /* ═════════════════════════ DOM 绑定 ═════════════════════════ */

  function bindStatus() {
    var box = document.getElementById('edStatus');
    if (!box) return;
    box.querySelectorAll('[data-vm]').forEach(function (b) {
      b.onclick = function () {
        var vm = b.getAttribute('data-vm');
        if (E.viewMode === vm) return;
        enterView(vm);
      };
    });
    var ch = document.getElementById('edChanged');
    if (ch) ch.onclick = function () {
      if (curDiff().count > 0 || E.viewMode === 'diff') enterView(E.viewMode === 'diff' ? 'mine' : 'diff');
    };
    var dp = document.getElementById('edDiffPill');
    if (dp) dp.onclick = function () { enterView(E.viewMode === 'diff' ? 'mine' : 'diff'); };
    var rp = document.getElementById('edRestorePill');
    if (rp) rp.onclick = function () { askRestoreOrigin(); };
  }

  /** 切原版/我的版/对照视图：清选区与命名行，整页重绘（不保留滚动，视图从头看） */
  function enterView(mode) {
    if (mode !== 'mine') {
      E.selStart = 0; E.selEnd = 0;
      if (E.varizing) { E.varizing = false; E.varName = ''; E.rangeStart = 0; E.rangeEnd = 0; }
    }
    E.viewMode = mode;
    repaint(false);
  }

  function bindVars() {
    var box = document.getElementById('eVarsBox');
    if (!box) return;
    box.querySelectorAll('[data-vd]').forEach(function (el) {
      el.oninput = function () {
        var k = el.getAttribute('data-vd');
        E.varDefaults[k] = el.value;
      };
    });
  }

  function bindStages() {
    var box = document.getElementById('edStages');
    if (!box) return;
    box.querySelectorAll('[data-st-up]').forEach(function (b) {
      b.onclick = function () { stageOp('up', parseInt(b.getAttribute('data-st-up'), 10)); };
    });
    box.querySelectorAll('[data-st-down]').forEach(function (b) {
      b.onclick = function () { stageOp('down', parseInt(b.getAttribute('data-st-down'), 10)); };
    });
    box.querySelectorAll('[data-st-del]').forEach(function (b) {
      b.onclick = function () { stageOp('del', parseInt(b.getAttribute('data-st-del'), 10)); };
    });
    var add = document.getElementById('edStageAdd');
    if (add) add.onclick = function () { stageOp('add'); };
  }

  function bindSuggest() {
    var box = document.getElementById('eSuggestBox');
    if (!box) return;
    box.querySelectorAll('[data-tag]').forEach(function (b) {
      b.onclick = function () { appendTag(b.getAttribute('data-tag')); };
    });
  }

  function appendTag(tag) {
    var parts = parseTags(E.tagsText);
    if (parts.indexOf(tag) < 0) parts.push(tag);
    E.tagsText = parts.join(', ');
    var el = document.getElementById('pTags');
    if (el) el.value = E.tagsText;
    refreshSuggest();
  }

  function applyContent(next) {
    E.content = next;
    E.selStart = 0; E.selEnd = 0;
    var ta = document.getElementById('pBody');
    if (ta) ta.value = next;
    afterContentChange();
    paintVarBar(false);
    paintVarHint();
  }

  function toggleQuick(k) {
    var next = quickToggle(E.content, k);
    if (next === E.content) {
      // 极端情况（未知 key）：至少刷新高亮
      refreshQuick();
      return;
    }
    applyContent(next);
  }

  function addModule(k) {
    var r = modAdd(E.content, k);
    if (r.has) { toast(t('edit.modules.has')); return; }
    if (r.next === E.content) return;
    applyContent(r.next);
  }

  function stageOp(op, idx) {
    var next = E.content;
    if (op === 'add') next = stageAdd(E.content, t('edit.stage.new'), t('edit.stage.tpl1'), t('edit.stage.tpl2'));
    else if (op === 'up') next = stageMove(E.content, idx, -1);
    else if (op === 'down') next = stageMove(E.content, idx, 1);
    else if (op === 'del') next = stageRemove(E.content, idx);
    if (next === E.content) return;
    applyContent(next);
  }

  function bindForm() {
    var title = document.getElementById('pTitle');
    if (title) title.oninput = function () {
      E.title = title.value;
      refreshSuggest();
      refreshStatus();
    };
    document.querySelectorAll('[data-pt]').forEach(function (b) {
      b.onclick = function () {
        E.type = b.getAttribute('data-pt') === 'skill' ? 'skill' : 'prompt';
        document.querySelectorAll('[data-pt]').forEach(function (x) {
          var on = x.getAttribute('data-pt') === E.type;
          x.classList.toggle('on', on);
          x.classList.toggle('prompt', on && E.type === 'prompt');
          x.classList.toggle('skill', on && E.type === 'skill');
        });
        refreshStages();
      };
    });
    var cat = document.getElementById('pCat');
    if (cat) cat.onchange = function () {
      E.category = cat.value;
      refreshSuggest();
    };
    var model = document.getElementById('pModel');
    if (model) model.oninput = function () { E.targetModel = model.value; };
    var body = document.getElementById('pBody');
    if (body) {
      body.addEventListener('input', function () {
        E.content = body.value;
        afterContentChange();
        E.selStart = body.selectionStart || 0;
        E.selEnd = body.selectionEnd || 0;
        paintVarBar(false);
        paintVarHint();
      });
      body.addEventListener('select', syncSelection);
      body.addEventListener('keyup', syncSelection);
      body.addEventListener('mouseup', syncSelection);
      body.addEventListener('touchend', syncSelection);
    }
    var tags = document.getElementById('pTags');
    if (tags) tags.oninput = function () { E.tagsText = tags.value; };
    var note = document.getElementById('pNote');
    if (note) note.oninput = function () { E.note = note.value; };
    var paste = document.getElementById('pPaste');
    if (paste) paste.onclick = function () {
      if (!navigator.clipboard || !navigator.clipboard.readText) return toast(t('edit.clipEmpty'));
      navigator.clipboard.readText().then(function (txt) {
        if (txt && txt.length) applyContent(txt);
        else toast(t('edit.clipEmpty'));
      }, function () { toast(t('edit.clipEmpty')); });
    };
    bindVars();
    bindStages();
    bindSuggest();
    document.querySelectorAll('[data-qk]').forEach(function (b) {
      b.onclick = function () { toggleQuick(b.getAttribute('data-qk')); };
    });
    document.querySelectorAll('[data-mk]').forEach(function (b) {
      b.onclick = function () { addModule(b.getAttribute('data-mk')); };
    });
    var sw = document.getElementById('edPrefsSw');
    if (sw) sw.onclick = function () {
      E.prefsOn = !E.prefsOn;
      sw.classList.toggle('on', E.prefsOn);
      sw.setAttribute('aria-checked', E.prefsOn ? 'true' : 'false');
    };
    var go = document.getElementById('edPrefsGo');
    if (go) go.onclick = function () { openPrefs(); };
  }

  function bindPage() {
    var back = document.getElementById('edBack');
    if (back) back.onclick = function () { tryBack(); };
    var save = document.getElementById('pSave');
    if (save) save.onclick = function () { doSave(); };
    var pv = document.getElementById('edPreview');
    if (pv) pv.onclick = function () { openPreview(); };
    var hs = document.getElementById('edHistory');
    if (hs) hs.onclick = function () { openHistory(); };
    bindStatus();
    bindForm();
    paintVarHint();
    paintVarBar(false);
  }

  function bindMask() {
    var m = document.getElementById('edMask');
    if (!m) return;
    var x = document.getElementById('edMaskX');
    if (x) x.onclick = function () { closeSheet(); };
    m.addEventListener('click', function (e) { if (e.target === m) closeSheet(); });
    m.querySelectorAll('[data-expand]').forEach(function (el) {
      el.onclick = function () { toggleExpand(parseInt(el.getAttribute('data-expand'), 10)); };
    });
    m.querySelectorAll('[data-restore]').forEach(function (el) {
      el.onclick = function () {
        var v = E.versions[parseInt(el.getAttribute('data-restore'), 10)];
        if (v) askRestoreVersion(v);
      };
    });
  }

  /* ═════════════════════════ 路由入口 / 全局事件 ═════════════════════════ */

  SCREENS.edit = function () {
    var arg = (typeof S !== 'undefined' && S && S.arg) ? S.arg : '';
    if (!window.MY) {
      // MY 未加载（脚本顺序异常）时不白屏：给出可返回的提示
      return '<div class="subpage edit ed-page"><div class="ed-top"><div class="subtop ed-toprow">'
        + '<button class="tb-back" id="edBack" type="button" aria-label="back">' + IC.left() + '</button>'
        + '<span class="subtop-t ed-title">' + esc(t('edit.mode.mine')) + '</span></div></div>'
        + '<div class="empty"><div class="e1">' + esc(t('lib.deleted')) + '</div></div></div>';
    }
    var reuse = E.active && ((arg === 'new' && E.isNew) || (!E.isNew && E.id === arg));
    if (reuse) {
      // 同一次编辑会话的重绘（浏览器返回拦截 / 去设置返回 / 切语言）：保留未保存表单，只重读偏好
      E.keep = false;
      refreshPrefs();
      if (E.sheet) paintMask();   // 切语言时弹层文案跟着刷新
    } else {
      var st = initFromRoute(arg);
      if (st === 'forking') return loadingHtml();
    }
    return viewHtml();
  };

  window.bindEdit = function () { bindPage(); };

  /* 浏览器返回拦截（popstate 早于 hashchange / render）：仅编辑页会话生效 */
  window.addEventListener('popstate', function () { try { onPopState(); } catch (e) { } });
  /* 离开编辑页时清理会话状态（app.js 的 hashchange → render 先执行，这里在其后收尾） */
  window.addEventListener('hashchange', function () { try { onHashChange(); } catch (e) { } });
  /* 选区变化（鼠标拖选 / 键盘 / 移动端长按手柄）：只读当前 textarea 的选区，不整页重绘 */
  document.addEventListener('selectionchange', function () {
    try {
      if (!E.active || E.viewMode !== 'mine' || E.varizing) return;
      if (typeof S !== 'undefined' && S && S.sub !== 'edit') return;
      var ta = document.getElementById('pBody');
      if (ta && document.activeElement === ta) syncSelection();
    } catch (e) { }
  });
  /* Esc：先关确认框（视作取消），再关历史/预览弹层 */
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' && e.keyCode !== 27) return;
    if (document.getElementById('edDlgMask')) {
      closeEdDlg();
      E.askingLeave = false;
      return;
    }
    if (E.sheet) { closeSheet(); return; }
    if (E.varizing) cancelVarize();
  });
})();
