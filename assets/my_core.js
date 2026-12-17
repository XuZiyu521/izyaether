/* izyAether Web · 我的版共享数据/逻辑层（window.MY）
 * 契约：AIWorkbench/.workbuddy/plan/websync_contract_20261214.md §2
 * 加载顺序：app.js → screens.js → bars.js → my_core.js（本文件只暴露 window.MY，不定义其它全局）
 * 参考（唯一事实来源，逐条对齐）：手机版 PromptRepo.ets / PromptDiff.ets / PromptPrefs.ets /
 *   PackService.ets / GitHubImport.ets / VarParser.ets / PromptMeta.ets / LibraryPage.ets（DEDUPE / 额度口径）。
 *
 * 存储（沿用 app.js 的 LS/store；本文件绝不改 LS 常量）：
 *   izy.prompts           自建 + 我的版（fork）记录（现有 web prompt 字段 + origin_* / varDefaults / varValues / prefsOn / builtin）
 *   izy.pv                { [promptId]: [{id,title,content,note,kind,createdAt,meta}] }，最新在前，上限 30
 *   izy.prefs             { identity,domain,language,tone,length,format,avoid }
 *   izy.bvar              { [builtinId]: { values:{}, prefsOn:true } }（内置条目的变量记忆 / 偏好开关覆盖，内置本身不改）
 *   izy.hidden_builtin / izy.usage / izy.bfav 只读（内置条目的隐藏、使用统计、收藏——与 app.js 现有口径一致）
 *
 * 几个容易踩的口径（写死并在此说明）：
 *   · allPrompts()：内置（过滤 hidden_builtin + 遇到未删 fork 时隐藏内置原行，对齐手机 DEDUPE_BUILTIN）+ 自建；
 *     内置 fav/useCount/lastUsedAt 仍来自 izy.bfav / izy.usage（保持网页现有行为）；fork 复制当时的 fav/useCount/lastUsedAt。
 *   · byId(id) 严格在 allPrompts() 里找：内置被 fork 接管后 byId(内置id) 返回 null；详情/改造台用 findFork(id) 兜底
 *     （与 my_detail.js resolveRec 一致；手机 PromptRepo.byId 不过滤去重，但网页列表去重后按契约「allPrompts 中查找」）。
 *   · forkBuiltin 幂等；内置行从不动；fork 删除（进回收站）后内置原行自动重新出现（findFork 只看未删自建）。
 *   · packImport 额度与手机 canCreateMore 一致：Pro/试用期不限；免费态按「非 fork 自建数 < LIMIT_PROMPT」逐条放行，
 *     超出的计入 limited（当前 PAYWALL_ENABLED=false → isPro() 恒 true，实际不拦；与网页现有 edit/imp/paste 口径一致）。
 *   · 版本 meta 存对象 {type,category,tags,targetModel,varDefaults}；老快照/空 meta（{} / '{}'）回滚时只恢复标题/正文/备注，
 *     元数据保持当前值（对齐手机 restoreVersion）。
 *   · 改标题/正文后 addVersion 由调用方显式调用（saveMine 不写历史）；forkBuiltin / restoreVersion / restoreToOrigin 自动写。
 */
(function () {
  'use strict';

  /* ═════════════════════════ 常量 ═════════════════════════ */
  var MY_LS = { prefs: 'izy.prefs', pv: 'izy.pv', bvar: 'izy.bvar' };
  var PREF_KEYS = ['identity', 'domain', 'language', 'tone', 'length', 'format', 'avoid'];
  var PREF_LABEL_KEYS = {
    identity: 'pref.identity', domain: 'pref.domain', language: 'pref.language',
    tone: 'pref.tone', length: 'pref.length', format: 'pref.format', avoid: 'pref.avoid'
  };
  /* 仅在 app.js 的 t() 不可用时兜底（字面量与 data/i18n.json zh-CN 一致；正常页面永远走 t()） */
  var FALLBACK_T = {
    'pref.block.title': '## 我的偏好（回答时请遵守）',
    'pref.block.line': '- {0}：{1}',
    'pref.identity': '我是谁',
    'pref.domain': '领域 / 研究方向',
    'pref.language': '输出语言',
    'pref.tone': '语气',
    'pref.length': '长度',
    'pref.format': '输出格式',
    'pref.avoid': '不要'
  };
  var VERSION_MAX = 30;
  var PACK_FORMAT = 'izyAether.pack';
  var PACK_VERSION = 1;
  var DEFAULT_LIMIT = 20;           /* 手机 PromptRepo.FREE_LIMIT=20；网页以 app.js 的 LIMIT_PROMPT 为准 */
  var GH_TIMEOUT_MS = 12000;        /* 对齐 GitHubImport：超时 12s */
  var GH_MAX_CHARS = 300000;        /* 对齐 Http.getText：最多 300KB */
  var GH_ACCEPT_TEXT = 'text/plain, text/markdown, */*';
  var GH_ACCEPT_RAW = 'application/vnd.github.raw';

  /* ═════════════════════════ 运行时适配（app.js 的全局可复用；独立加载时逐级兜底） ═════════════════════════ */

  function appStore() {
    try {
      if (typeof store !== 'undefined' && store && typeof store.get === 'function' && typeof store.set === 'function') return store;
    } catch (e) { /* 未加载 app.js */ }
    try {
      if (typeof window !== 'undefined' && window.store && typeof window.store.get === 'function') return window.store;
    } catch (e) { /* ignore */ }
    return null;
  }

  function sget(key, def) {
    var st = appStore();
    if (st) {
      try {
        var v = st.get(key, def);
        return v === undefined ? def : v;
      } catch (e) { return def; }
    }
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(key);
        return raw === null ? def : JSON.parse(raw);
      }
    } catch (e) { /* ignore */ }
    return def;
  }

  function sset(key, val) {
    var st = appStore();
    if (st) {
      try { st.set(key, val); return; } catch (e) { /* ignore */ }
    }
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { /* ignore */ }
  }

  /* 现有 LS 常量（app.js 顶层 const；独立加载时用字面量兜底） */
  function lsKey(name, fallback) {
    try {
      if (typeof LS !== 'undefined' && LS && typeof LS[name] === 'string' && LS[name]) return LS[name];
    } catch (e) { /* ignore */ }
    return fallback;
  }

  function dataObj() {
    try {
      if (typeof DATA !== 'undefined' && DATA && typeof DATA === 'object') return DATA;
    } catch (e) { /* ignore */ }
    try {
      if (typeof window !== 'undefined' && window.DATA && typeof window.DATA === 'object') return window.DATA;
    } catch (e) { /* ignore */ }
    return {};
  }

  /* 免费版上限：每次调用读取 app.js 当前 LIMIT_PROMPT（web-lib 对齐手机后为 20） */
  function limitPrompt() {
    try {
      if (typeof LIMIT_PROMPT !== 'undefined' && typeof LIMIT_PROMPT === 'number' && LIMIT_PROMPT > 0) return LIMIT_PROMPT;
    } catch (e) { /* ignore */ }
    return DEFAULT_LIMIT;
  }

  /* 会员/试用态：与 app.js isPro() 同口径（PAYWALL_ENABLED=false 时恒 true） */
  function proActive() {
    try {
      if (typeof isPro === 'function') return !!isPro();
    } catch (e) { /* ignore */ }
    return false;
  }

  /* 文案：优先 app.js 的 t()（走 current lang + data/i18n.json）；缺失时用内置 zh-CN 兜底 */
  function tt(k) {
    var args = [].slice.call(arguments, 1);
    try {
      if (typeof t === 'function') {
        var out = t.apply(null, arguments);
        if (typeof out === 'string' && out !== k) return out;
      }
    } catch (e) { /* ignore */ }
    var s = FALLBACK_T[k];
    if (s === undefined) return k;
    args.forEach(function (a, i) { s = s.split('{' + i + '}').join(String(a)); });
    return s;
  }

  /* ═════════════════════════ 小工具 ═════════════════════════ */

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function toArray(v) { return Array.isArray(v) ? v : []; }
  function str(v) { return (v === undefined || v === null) ? '' : String(v); }
  function indexOfId(list, id) {
    if (!Array.isArray(list) || !id) return -1;
    for (var i = 0; i < list.length; i++) if (list[i] && String(list[i].id) === String(id)) return i;
    return -1;
  }
  function recordId(p) {
    if (p === undefined || p === null) return '';
    if (typeof p === 'string') return p;
    if (typeof p === 'object') return p.id === undefined || p.id === null ? '' : String(p.id);
    return '';
  }
  /* 开关值归一：缺省按 def；false/0/'0'/'false' 视为关 */
  function boolOf(v, def) {
    if (v === undefined || v === null) return def !== false;
    if (v === false || v === 0 || v === '0' || v === 'false') return false;
    return true;
  }
  function sortMap(o) {
    var out = {};
    Object.keys(o || {}).sort().forEach(function (k) { out[k] = o[k]; });
    return out;
  }

  /* 变量值表：只保留非空字符串值（对齐 VarParser.parseValues / stringifyValues；兼容对象或 JSON 字符串） */
  function cleanVarMap(v) {
    var out = {};
    if (v === undefined || v === null) return out;
    var obj = v;
    if (typeof v === 'string') {
      var s = v.trim();
      if (!s) return out;
      try { obj = JSON.parse(s); } catch (e) { return out; }
    }
    if (!isObj(obj)) return out;
    Object.keys(obj).forEach(function (k) {
      var raw = obj[k];
      if (raw === undefined || raw === null) return;
      var sv = String(raw);
      if (k !== '' && sv.length > 0) out[k] = sv;
    });
    return out;
  }

  function cleanTags(v) {
    var out = [];
    function add(x) {
      if (x === undefined || x === null) return;
      var s = String(x).trim();
      if (s.length > 0 && out.indexOf(s) < 0) out.push(s);
    }
    if (Array.isArray(v)) v.forEach(add);
    else if (typeof v === 'string') v.split(/[,，]/).forEach(add);
    return out;
  }

  function extractVars(content) {
    var s = str(content);
    try {
      if (typeof parseVars === 'function') return parseVars(s);
    } catch (e) { /* ignore */ }
    var out = [];
    var re = /\{\{([^{}]+)\}\}/g;
    var m;
    while ((m = re.exec(s)) !== null) {
      var v = m[1].trim();
      if (v.length > 0 && out.indexOf(v) < 0) out.push(v);
    }
    return out;
  }

  function fallbackRenderVars(content, values) {
    var vals = isObj(values) ? values : {};
    return str(content).replace(/\{\{([^{}]+)\}\}/g, function (sub, name) {
      var val = vals[String(name).trim()];
      return (val !== undefined && val !== null && String(val).length > 0) ? String(val) : sub;
    });
  }

  function renderTextVars(content, values) {
    try {
      if (typeof renderVars === 'function') return renderVars(str(content), isObj(values) ? values : {});
    } catch (e) { /* ignore */ }
    return fallbackRenderVars(content, values);
  }

  /* ═════════════════════════ 内置条目 / 隐藏 / 统计（只读） ═════════════════════════ */

  function rawBuiltins() {
    var d = dataObj();
    return Array.isArray(d.builtinPrompts) ? d.builtinPrompts : [];
  }
  function rawBuiltin(id) {
    var want = str(id);
    if (!want) return null;
    var arr = rawBuiltins();
    for (var i = 0; i < arr.length; i++) {
      var b = arr[i];
      if (!b || typeof b !== 'object') continue;
      var bid = b.id || ('b_' + b.title);
      if (bid === want) return b;
    }
    return null;
  }
  function builtinState() {
    var hidden = toArray(sget(lsKey('hidden', 'izy.hidden_builtin'), []));
    var use = sget(lsKey('usage', 'izy.usage'), {});
    if (!isObj(use)) use = {};
    var bfav = toArray(sget(lsKey('bfav', 'izy.bfav'), []));
    return { hidden: hidden, use: use, bfav: bfav };
  }
  /* 与 app.js 现有 allPrompts 一致的内置行装饰：builtin:true + id + fav/useCount/lastUsedAt（usage/bfav 口径） */
  function decorateBuiltin(b, state) {
    var st = state || builtinState();
    var id = b.id || ('b_' + b.title);
    var u = st.use[id] || {};
    return Object.assign({}, b, {
      builtin: true,
      id: id,
      useCount: u.n || 0,
      lastUsedAt: u.t || 0,
      fav: st.bfav.indexOf(id) >= 0
    });
  }
  /* 记录是否按「内置」看待：带 builtin 标记，或传入的是未装饰的 DATA 内置定义且自建表里没有同 id 记录 */
  function isBuiltinRec(p, selfList) {
    if (!p || typeof p !== 'object') return false;
    if (p.builtin === true || p.builtin === 1) return true;
    if (p.id && rawBuiltin(p.id)) {
      var list = selfList || selfListSafe();
      if (indexOfId(list, p.id) < 0) return true;
    }
    return false;
  }
  function selfListSafe() {
    var v = sget(lsKey('prompts', 'izy.prompts'), []);
    return Array.isArray(v) ? v.filter(function (x) { return !!x && typeof x === 'object'; }) : [];
  }
  function bvarAll() {
    var v = sget(MY_LS.bvar, {});
    return isObj(v) ? v : {};
  }
  function bvarEntry(id, all) {
    var bag = all || bvarAll();
    var raw = isObj(bag[id]) ? bag[id] : {};
    return { values: cleanVarMap(raw.values), prefsOn: boolOf(raw.prefsOn, true) };
  }
  /* 只保留 izy.bvar 既有结构（values/prefsOn），写回时顺带把同 id 的其它旧字段一并保留 */
  function bvarWrite(id, patch) {
    var all = bvarAll();
    var prev = isObj(all[id]) ? all[id] : {};
    var cur = bvarEntry(id, all);
    var next = Object.assign({}, prev, {
      values: patch.values === undefined ? cur.values : cleanVarMap(patch.values),
      prefsOn: patch.prefsOn === undefined ? cur.prefsOn : !!patch.prefsOn
    });
    all[id] = next;
    sset(MY_LS.bvar, all);
    return next;
  }

  /* ═════════════════════════ 来源展示（对齐手机 PromptMeta） ═════════════════════════ */

  function shortOf(srcLabel, source) {
    if (srcLabel) return String(srcLabel);
    var s = str(source);
    if (!s) return '';
    var i = s.lastIndexOf('·');
    return i >= 0 ? s.substring(i + 1).trim() : s;
  }

  function originSrcOf(p) {
    if (!p) return '';
    if (isBuiltinRec(p)) return str(p.source) || str(p.srcLabel);
    if (p.originSrc) return String(p.originSrc);
    if (p.originId) {
      var b = rawBuiltin(p.originId);
      if (b) return str(b.source) || str(b.srcLabel);
    }
    return '';
  }

  function sourceLabelOf(p) {
    if (!p) return '';
    if (isBuiltinRec(p)) return str(p.source) || str(p.srcLabel);
    if (p.originSrc) return String(p.originSrc);
    if (p.originId) {
      var b = rawBuiltin(p.originId);
      if (b) return str(b.source) || str(b.srcLabel);
    }
    return '';
  }

  function sourceShortOf(p) {
    if (!p) return '';
    if (isBuiltinRec(p)) return shortOf(p.srcLabel, p.source);
    if (p.originId) {
      var b = rawBuiltin(p.originId);
      if (b) {
        var shortB = shortOf(b.srcLabel, b.source);
        if (shortB) return shortB;
      }
    }
    if (p.originSrc) return shortOf('', p.originSrc);
    return '';
  }

  function sourceUrlOf(p) {
    if (!p) return '';
    if (isBuiltinRec(p)) return str(p.sourceUrl);
    if (p.originUrl) return String(p.originUrl);
    if (p.originId) {
      var b = rawBuiltin(p.originId);
      if (b) return str(b.sourceUrl);
    }
    return '';
  }

  /* ═════════════════════════ 原文 / 我的版 关系 ═════════════════════════ */

  function originTitleOf(p) {
    if (!p) return '';
    if (p.originTitle !== undefined && p.originTitle !== null) return String(p.originTitle);
    return str(p.title);
  }
  function originContentOf(p) {
    if (!p) return '';
    if (p.originContent !== undefined && p.originContent !== null) return String(p.originContent);
    return '';
  }

  function hasOriginOf(p) {
    if (!p) return false;
    if (p.builtin === true || p.builtin === 1) return true;   /* 内置：原版 = 自身 */
    return originContentOf(p).length > 0;
  }

  function originOfRec(p) {
    if (!p) return { title: '', content: '' };
    if (p.builtin === true || p.builtin === 1) return { title: str(p.title), content: str(p.content) };
    if (originContentOf(p).length > 0) return { title: originTitleOf(p), content: originContentOf(p) };
    return { title: str(p.title), content: str(p.content) };
  }

  function isEditedOf(p) {
    if (!p || p.builtin === true || p.builtin === 1) return false;
    if (originContentOf(p).length === 0) return false;
    return str(p.title) !== originTitleOf(p) || str(p.content) !== originContentOf(p);
  }

  /* ═════════════════════════ 改动对照（逐字移植 PromptDiff.ets） ═════════════════════════ */

  function diffBlocksOf(text) {
    var norm = str(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var raw = norm.split(/\n\s*\n/);
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var t = raw[i].trim();
      if (t.length > 0) out.push(t);
    }
    return out;
  }

  function diffBlockList(a, b) {
    var n = a.length;
    var m = b.length;
    var i, j, p;
    var dp = [];
    for (i = 0; i <= n; i++) {
      var row = [];
      for (j = 0; j <= m; j++) row.push(0);
      dp.push(row);
    }
    for (i = n - 1; i >= 0; i--) {
      for (j = m - 1; j >= 0; j--) {
        if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
        else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
    var ops = [];
    i = 0;
    j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) { ops.push({ t: 'eq', s: a[i] }); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push({ t: 'del', s: a[i] }); i++; }
      else { ops.push({ t: 'ins', s: b[j] }); j++; }
    }
    while (i < n) { ops.push({ t: 'del', s: a[i] }); i++; }
    while (j < m) { ops.push({ t: 'ins', s: b[j] }); j++; }
    /* 连续删/增配对：先收集一段里所有 del / ins，再按顺序配对（多出的单独 del / add） */
    var out = [];
    var k = 0;
    while (k < ops.length) {
      if (ops[k].t === 'eq') { k++; continue; }
      var dels = [];
      var ins = [];
      while (k < ops.length && ops[k].t !== 'eq') {
        if (ops[k].t === 'del') dels.push(ops[k].s);
        else ins.push(ops[k].s);
        k++;
      }
      var pairs = dels.length < ins.length ? dels.length : ins.length;
      for (p = 0; p < pairs; p++) out.push({ kind: 'mod', orig: dels[p], mine: ins[p] });
      for (p = pairs; p < dels.length; p++) out.push({ kind: 'del', orig: dels[p], mine: '' });
      for (p = pairs; p < ins.length; p++) out.push({ kind: 'add', orig: '', mine: ins[p] });
    }
    return out;
  }

  function diffFull(origTitle, origContent, title, content) {
    var empty = { count: 0, blocks: [], titleChanged: false, contentChanged: false };
    var oc = str(origContent);
    if (oc.trim().length === 0) return empty;
    var a = diffBlocksOf(oc);
    var b = diffBlocksOf(content);
    var blocks = diffBlockList(a, b);
    var titleChanged = str(origTitle) !== str(title);
    var contentChanged = blocks.length > 0;
    return {
      count: blocks.length + (titleChanged ? 1 : 0),
      blocks: blocks,
      titleChanged: titleChanged,
      contentChanged: contentChanged
    };
  }

  /* ═════════════════════════ 版本元数据 ═════════════════════════ */

  function metaOfFieldsFn(type, category, tags, targetModel, varDefaults) {
    return {
      type: type === 'skill' ? 'skill' : 'prompt',
      category: category === undefined || category === null ? '' : String(category),
      tags: cleanTags(tags),
      targetModel: targetModel === undefined || targetModel === null ? '' : String(targetModel),
      varDefaults: sortMap(cleanVarMap(varDefaults))
    };
  }

  function parseMetaRaw(m) {
    if (m === undefined || m === null) return null;
    if (typeof m === 'string') {
      var s = m.trim();
      if (!s || s === '{}') return null;
      try {
        var o = JSON.parse(s);
        if (isObj(o) && Object.keys(o).length > 0) return o;
      } catch (e) { /* 坏 meta：只回滚内容 */ }
      return null;
    }
    if (isObj(m)) return Object.keys(m).length > 0 ? m : null;
    return null;
  }

  /* 规范化快照 meta：空/坏 → {}（老快照）；否则补齐 5 字段（与手机 metaOfFields 同形，便于全同比较） */
  function cleanMeta(m) {
    var raw = parseMetaRaw(m);
    if (!raw) return {};
    return {
      type: raw.type === 'skill' ? 'skill' : 'prompt',
      category: raw.category === undefined || raw.category === null ? '' : String(raw.category),
      tags: cleanTags(raw.tags),
      targetModel: raw.targetModel === undefined || raw.targetModel === null ? '' : String(raw.targetModel),
      varDefaults: sortMap(cleanVarMap(raw.varDefaults))
    };
  }

  function metaKeyOf(m) {
    var c = cleanMeta(m);
    return Object.keys(c).length === 0 ? '{}' : JSON.stringify(c);
  }

  function pvAll() {
    var v = sget(MY_LS.pv, {});
    return isObj(v) ? v : {};
  }

  /* ═════════════════════════ 偏好（对齐 PromptPrefs.ets） ═════════════════════════ */

  function cleanPrefs(p) {
    var out = {};
    PREF_KEYS.forEach(function (k) {
      var v = isObj(p) ? p[k] : '';
      out[k] = (v === undefined || v === null) ? '' : String(v);
    });
    return out;
  }
  /* 「已设置偏好」= 至少一个字段 trim 后非空（偏好页保存时已 trim；这里再兜一层空白，
   * 与 app.js myHasPrefs 兜底口径一致；否则纯空白会生成只有标题行的空偏好块被附加到正文） */
  function hasAnyPrefs(p) {
    for (var i = 0; i < PREF_KEYS.length; i++) {
      var k = PREF_KEYS[i];
      var v = isObj(p) ? p[k] : undefined;
      if (v !== undefined && v !== null && String(v).trim().length > 0) return true;
    }
    return false;
  }
  function buildPrefBlock(p) {
    var lines = [tt('pref.block.title')];
    PREF_KEYS.forEach(function (k) {
      var v = isObj(p) ? p[k] : undefined;
      var s = (v === undefined || v === null) ? '' : String(v).trim();
      if (s.length === 0) return;
      lines.push(tt('pref.block.line', tt(PREF_LABEL_KEYS[k]), s));
    });
    return lines.join('\n');
  }

  /* ═════════════════════════ 组包（对齐 PackService.ets） ═════════════════════════ */

  function packBuildFn(recs) {
    var items = [];
    toArray(recs).forEach(function (r) {
      if (!r || typeof r !== 'object') return;
      items.push({
        t: str(r.title),
        c: str(r.content),
        y: r.type === 'skill' ? 'skill' : 'prompt',
        g: Array.isArray(r.tags) ? r.tags.slice() : [],
        m: str(r.targetModel),
        n: str(r.note),
        k: str(r.category)
      });
    });
    return JSON.stringify({
      format: PACK_FORMAT,
      version: PACK_VERSION,
      exportedAt: new Date().toISOString(),
      count: items.length,
      items: items
    });
  }

  function packParseFn(text) {
    var o;
    if (typeof text === 'string') {
      try { o = JSON.parse(text); } catch (e) { return null; }
    } else if (isObj(text)) {
      o = text;
    } else {
      return null;
    }
    if (!isObj(o) || o.format !== PACK_FORMAT || !Array.isArray(o.items)) return null;
    var out = [];
    o.items.forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      if (typeof it.t !== 'string' || typeof it.c !== 'string') return;
      if (it.t.trim().length === 0 || it.c.trim().length === 0) return;
      out.push({
        id: '',
        title: it.t,
        content: it.c,
        type: it.y === 'skill' ? 'skill' : 'prompt',
        category: typeof it.k === 'string' ? it.k : '',
        tags: Array.isArray(it.g) ? cleanTags(it.g) : [],
        variables: [],
        targetModel: typeof it.m === 'string' ? it.m : '',
        useCount: 0,
        lastUsedAt: 0,
        fav: false,
        note: typeof it.n === 'string' ? it.n : '',
        createdAt: 0,
        updatedAt: 0,
        builtin: false,
        originId: '',
        originTitle: '',
        originContent: '',
        originSrc: '',
        originUrl: '',
        varDefaults: {},
        varValues: {},
        prefsOn: true
      });
    });
    return out;
  }

  /* ═════════════════════════ GitHub 链接拉取（镜像 GitHubImport.ets；浏览器 CORS 内） ═════════════════════════ */

  function stripWrappers(s) {
    var t = str(s);
    if (t.length >= 2) {
      var a = t.charAt(0);
      var b = t.charAt(t.length - 1);
      if ((a === '<' && b === '>') || (a === '"' && b === '"') || (a === "'" && b === "'")) {
        t = t.substring(1, t.length - 1).trim();
      }
    }
    return t;
  }
  function baseNameOf(p) {
    var at = p.lastIndexOf('/');
    return at >= 0 ? p.substring(at + 1) : p;
  }

  /* 链接 → { fetchUrl, pageUrl, label, accept, fallbacks }；不合法返回 null（UI 提示 imp.link.bad） */
  function resolveLink(input) {
    var raw = str(input).trim();
    if (raw.length === 0 || raw.indexOf(' ') >= 0 || raw.indexOf('\n') >= 0) return null;
    raw = stripWrappers(raw);
    /* 自动补协议：显式主机名（github.com/... / 任意 domain.tld/path） */
    if (!/^https?:\/\//i.test(raw)) {
      if (/^(www\.)?(github\.com|raw\.githubusercontent\.com|gist\.github\.com|gist\.githubusercontent\.com)\//i.test(raw)
        || /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(\/|$)/.test(raw)) {
        raw = 'https://' + raw;
      } else {
        return null;
      }
    }
    if (!/^https?:\/\//i.test(raw)) return null;
    /* 去 hash；query 按手机 GitHubImport 的 originNoQuery 口径最终丢弃（raw/blob 分支按 path 段重建，不带 query） */
    var hashAt = raw.indexOf('#');
    if (hashAt >= 0) raw = raw.substring(0, hashAt);
    var schemeEnd = raw.indexOf('://');
    if (schemeEnd < 0) return null;
    var afterScheme = raw.substring(schemeEnd + 3);
    var host = afterScheme;
    var path = '';
    var slashAt = afterScheme.indexOf('/');
    if (slashAt >= 0) {
      host = afterScheme.substring(0, slashAt);
      path = afterScheme.substring(slashAt + 1);
    }
    var qAt = path.indexOf('?');
    if (qAt >= 0) path = path.substring(0, qAt);
    host = host.toLowerCase();
    if (host.length === 0) return null;
    while (path.length > 0 && path.charAt(path.length - 1) === '/') path = path.substring(0, path.length - 1);
    var parts = path.length > 0 ? path.split('/') : [];
    var originBase = raw.substring(0, schemeEnd + 3) + afterScheme;
    var qOrigin = originBase.indexOf('?');
    var originNoQuery = qOrigin >= 0 ? originBase.substring(0, qOrigin) : originBase;

    /* ① raw.githubusercontent.com/{owner}/{repo}/{branch}/{...path} */
    if (host === 'raw.githubusercontent.com') {
      if (parts.length < 4) return null;
      var rOwner = parts[0];
      var rRepo = parts[1];
      var rBranch = parts[2];
      var rFile = parts.slice(3).join('/');
      return {
        fetchUrl: 'https://raw.githubusercontent.com/' + rOwner + '/' + rRepo + '/' + rBranch + '/' + rFile,
        pageUrl: 'https://github.com/' + rOwner + '/' + rRepo + '/blob/' + rBranch + '/' + rFile,
        label: 'GitHub · ' + rOwner + '/' + rRepo + '/' + baseNameOf(rFile),
        accept: GH_ACCEPT_TEXT,
        fallbacks: []
      };
    }

    /* ② github.com：blob / raw 文件；仓库页 / tree 页拉默认分支 README */
    if (host === 'github.com' || host === 'www.github.com') {
      if (parts.length < 2) return null;
      var gOwner = parts[0];
      var gRepoRaw = parts[1];
      var gRepo = gRepoRaw.slice(-4) === '.git' ? gRepoRaw.substring(0, gRepoRaw.length - 4) : gRepoRaw;
      var mode = parts.length > 2 ? parts[2] : '';
      if (mode === 'blob' || mode === 'raw') {
        if (parts.length < 5) return null;
        var gBranch = parts[3];
        var gFile = parts.slice(4).join('/');
        return {
          fetchUrl: 'https://raw.githubusercontent.com/' + gOwner + '/' + gRepo + '/' + gBranch + '/' + gFile,
          pageUrl: 'https://github.com/' + gOwner + '/' + gRepo + '/blob/' + gBranch + '/' + gFile,
          label: 'GitHub · ' + gOwner + '/' + gRepo + '/' + baseNameOf(gFile),
          accept: GH_ACCEPT_TEXT,
          fallbacks: []
        };
      }
      /* 仓库页：优先 raw HEAD 常见 README 文件名（真机可用），都失败再退回 GitHub API（raw 直出 markdown） */
      var rawBase = 'https://raw.githubusercontent.com/' + gOwner + '/' + gRepo + '/HEAD/';
      var repoPage = 'https://github.com/' + gOwner + '/' + gRepo;
      return {
        fetchUrl: rawBase + 'README.md',
        pageUrl: repoPage,
        label: 'GitHub · ' + gOwner + '/' + gRepo,
        accept: GH_ACCEPT_TEXT,
        fallbacks: [
          rawBase + 'README',
          rawBase + 'readme.md',
          rawBase + 'readme',
          'https://api.github.com/repos/' + gOwner + '/' + gRepo + '/readme'
        ]
      };
    }

    /* ③ gist */
    if (host === 'gist.github.com') {
      if (parts.length < 2) return null;
      var gUser = parts[0];
      var gId = parts[1];
      return {
        fetchUrl: 'https://gist.githubusercontent.com/' + gUser + '/' + gId + '/raw',
        pageUrl: 'https://gist.github.com/' + gUser + '/' + gId,
        label: 'GitHub Gist · ' + gUser + '/' + gId,
        accept: GH_ACCEPT_TEXT,
        fallbacks: []
      };
    }
    if (host === 'gist.githubusercontent.com') {
      return {
        fetchUrl: originNoQuery,
        pageUrl: originNoQuery,
        label: 'GitHub Gist',
        accept: GH_ACCEPT_TEXT,
        fallbacks: []
      };
    }

    /* ④ 其它 http(s) 文本链接（浏览器 CORS 允许则成功，否则按 fail） */
    return {
      fetchUrl: originNoQuery,
      pageUrl: originNoQuery,
      label: host,
      accept: GH_ACCEPT_TEXT,
      fallbacks: []
    };
  }

  function fetchFn() {
    try {
      if (typeof fetch === 'function') return fetch;
    } catch (e) { /* ignore */ }
    try {
      if (typeof window !== 'undefined' && typeof window.fetch === 'function') return window.fetch;
    } catch (e) { /* ignore */ }
    return null;
  }

  /* 单次请求：12s 超时、GET、只带 Accept（User-Agent 在浏览器里是禁止头，交给浏览器默认 UA；api 用 raw Accept） */
  function fetchOnce(url, accept) {
    return new Promise(function (resolve, reject) {
      var f = fetchFn();
      if (!f) { reject(new Error('fetch unavailable')); return; }
      var done = false;
      var ctrl = null;
      var timer = null;
      function finish(ok, val) {
        if (done) return;
        done = true;
        if (timer) { try { clearTimeout(timer); } catch (e) { /* ignore */ } }
        if (ok) resolve(val); else reject(val);
      }
      var opts = { method: 'GET', headers: { Accept: accept }, cache: 'no-store' };
      try {
        if (typeof AbortController !== 'undefined') {
          ctrl = new AbortController();
          opts.signal = ctrl.signal;
        }
      } catch (e) { ctrl = null; }
      if (typeof setTimeout === 'function') {
        timer = setTimeout(function () {
          try { if (ctrl) ctrl.abort(); } catch (e) { /* ignore */ }
          finish(false, new Error('timeout'));
        }, GH_TIMEOUT_MS);
      }
      var p;
      try { p = f(url, opts); } catch (e) { finish(false, e); return; }
      Promise.resolve(p).then(function (resp) {
        if (!resp) { finish(false, new Error('no response')); return; }
        var status = typeof resp.status === 'number' ? resp.status : 0;
        var ok = (typeof resp.ok === 'boolean') ? resp.ok : (status >= 200 && status < 300);
        if (!ok) {
          var err = new Error('HTTP ' + status);
          err.status = status;
          finish(false, err);
          return;
        }
        var bodyP;
        try { bodyP = resp.text(); } catch (e) { finish(false, e); return; }
        Promise.resolve(bodyP).then(function (body) {
          finish(true, typeof body === 'string' ? body : str(body));
        }).catch(function (e) { finish(false, e); });
      }).catch(function (e) { finish(false, e); });
    });
  }

  /* 每个候选地址最多试 2 次（对齐 Http.getText 失败重试一次）；4xx（除 429）/ 超长不重试，直接换下一个候选 */
  function fetchCandidate(url, accept) {
    var attempt = 0;
    var lastErr = null;
    function next() {
      if (attempt >= 2) return Promise.reject(lastErr || new Error('fetch failed'));
      attempt++;
      return fetchOnce(url, accept).then(function (raw) {
        if (raw.length === 0) {
          var e = new Error('empty body');
          throw e;
        }
        if (raw.length > GH_MAX_CHARS) {
          var big = new Error('response too large');
          big.noRetry = true;
          throw big;
        }
        return raw;
      }).catch(function (e) {
        lastErr = e;
        if (e && e.noRetry) throw e;
        var st = e && e.status;
        if (typeof st === 'number' && st >= 400 && st < 500 && st !== 429) throw e;
        return next();
      });
    }
    return next();
  }

  function badLink() { return { ok: false, text: '', title: '', pageUrl: '', label: '', error: 'bad' }; }
  function failLink() { return { ok: false, text: '', title: '', pageUrl: '', label: '', error: 'fail' }; }

  function fetchResolvedLink(r) {
    var urls = [r.fetchUrl].concat(r.fallbacks || []);
    var idx = 0;
    function step() {
      if (idx >= urls.length) return Promise.resolve(failLink());
      var url = urls[idx++];
      var accept = url.indexOf('api.github.com') >= 0 ? GH_ACCEPT_RAW : r.accept;
      return fetchCandidate(url, accept).then(function (raw) {
        var text = normalizeTextFn(raw);
        if (text.length === 0) return step();
        return { ok: true, text: text, title: titleOfFn(text), pageUrl: r.pageUrl, label: r.label, error: '' };
      }).catch(function () {
        return step();
      });
    }
    return step();
  }

  function normalizeTextFn(raw) {
    var s = str(raw);
    if (s.length > 0 && s.charCodeAt(0) === 0xFEFF) s = s.substring(1);
    s = s.split('\r\n').join('\n');
    s = s.split('\r').join('\n');
    return s.trim();
  }

  /* titleOf 兜底：首行（等价 ImportParser.single / impMake 的标题规则，仅当 screens.js 的 impMake 不可用时） */
  function fallbackTitleOf(text) {
    var lines = str(text).replace(/\r\n?/g, '\n').split('\n');
    for (var i = 0; i < lines.length && i < 8; i++) {
      var s = lines[i].trim();
      if (s.length === 0) continue;
      var m = s.match(/^(?:标题|题目|名称|title)\s*[:：]\s*(.+)$/i);
      if (m && m[1].trim().length > 0) s = m[1].trim();
      s = s.replace(/^[#>*\-`=\s]+/, '').trim();
      s = s.replace(/[】」》"':：\s]+$/, '').trim();
      if (s.length === 0) s = '未命名';
      if (s.length > 26) s = s.substring(0, 26) + '…';
      return s;
    }
    return '未命名';
  }

  function titleOfFn(text) {
    var s = str(text);
    try {
      if (typeof impMake === 'function') {
        var parsed = impMake('', s);
        if (parsed && typeof parsed.title === 'string' && parsed.title.length > 0) return parsed.title;
      }
    } catch (e) { /* 兜底首行 */ }
    return fallbackTitleOf(s);
  }

  function ghFetchFn(input) {
    var r = null;
    try { r = resolveLink(input); } catch (e) { r = null; }
    if (!r) return Promise.resolve(badLink());
    return fetchResolvedLink(r).catch(function () { return failLink(); });
  }

  /* ═════════════════════════ window.MY ═════════════════════════ */

  var MY = {
    LS: MY_LS,

    /* ── 基础 ── */

    /* 唯一 id：'p' + Date.now() + 随机（prefix 缺省 'p'） */
    id: function (prefix) {
      var pre = (prefix === undefined || prefix === null || prefix === '') ? 'p' : String(prefix);
      var rand = '';
      try { rand = Math.random().toString(36).slice(2, 8); } catch (e) { rand = ''; }
      if (!rand) rand = String(Math.floor(Math.random() * 1e9));
      return pre + Date.now() + rand;
    },

    /* 未删自建 + 我的版（回收站在 izy.trash，不在此表） */
    selfPrompts: function () {
      return selfListSafe();
    },

    /* 内置（过滤已删 hidden_builtin；有未删 fork 时隐藏内置原行 DEDUPE_BUILTIN）+ 自建/我的版 */
    allPrompts: function () {
      var st = builtinState();
      var mine = selfListSafe();
      var forkOrigins = {};
      mine.forEach(function (x) { if (x.originId) forkOrigins[String(x.originId)] = 1; });
      var built = [];
      rawBuiltins().forEach(function (b) {
        if (!b || typeof b !== 'object') return;
        var id = b.id || ('b_' + b.title);
        if (st.hidden.indexOf(id) >= 0) return;
        if (forkOrigins[id]) return;   /* 内置原行被我的版接管 */
        built.push(decorateBuiltin(b, st));
      });
      var own = mine.map(function (x) {
        var o = Object.assign({}, x);
        o.lastUsedAt = x.lastUsedAt || x.lastUsed || 0;
        return o;
      });
      return built.concat(own);
    },

    /* 在 allPrompts() 中查找（内置被 fork 接管后按内置 id 查不到；用 findFork(id) 兜底） */
    byId: function (id) {
      var want = str(id);
      if (!want) return null;
      var all = this.allPrompts();
      for (var i = 0; i < all.length; i++) if (all[i] && String(all[i].id) === want) return all[i];
      return null;
    },

    /* 某内置条目当前未删的 fork（我的版）；没有返回 null（自建/我的版原样返回，内置未 fork 才新建） */
    findFork: function (builtinId) {
      var bid = recordId(builtinId);
      if (!bid) return null;
      var mine = selfListSafe();
      for (var i = 0; i < mine.length; i++) {
        if (mine[i] && str(mine[i].originId) === bid) return mine[i];
      }
      return null;
    },

    /* 改成我的：内置 → 独立副本（幂等；内置行原封不动；不占免费额度）；记一条 kind='fork' 历史 */
    forkBuiltin: function (builtinRec) {
      if (!builtinRec || typeof builtinRec !== 'object') return builtinRec || null;
      var rec = builtinRec;
      var id0 = recordId(rec);
      /* 传入未装饰的 DATA 内置定义时也按内置处理；已有同 id 自建则视作自建原样返回 */
      if (!(rec.builtin === true || rec.builtin === 1)) {
        if (!id0) return rec;
        if (rawBuiltin(id0) && indexOfId(selfListSafe(), id0) < 0) {
          rec = decorateBuiltin(rawBuiltin(id0));
        } else {
          return rec;
        }
      }
      var bid = recordId(rec);
      if (!bid) return rec;
      var existing = this.findFork(bid);
      if (existing) return existing;

      var raw = rawBuiltin(bid);
      var src = raw ? Object.assign({}, raw, { id: bid }) : rec;
      var now = Date.now();
      var title = str(src.title);
      var content = str(src.content);
      var catRaw = str(src.category);
      var rawTags = cleanTags(src.tags);
      /* 题材用真实题材（不写集合名「内置精选」）；旧数据只有集合名时从 tags 里找题材 */
      var forkCategory = (catRaw && catRaw !== '内置精选') ? catRaw : '';
      if (!forkCategory) {
        for (var ti = 0; ti < rawTags.length; ti++) {
          if (rawTags[ti] !== '内置' && rawTags[ti] !== '内置精选') { forkCategory = rawTags[ti]; break; }
        }
      }
      /* tags 去掉「内置」与集合名；补上真实题材（去重） */
      var forkTags = [];
      rawTags.forEach(function (x) {
        if (x === '内置' || x === '内置精选' || x === catRaw) return;
        if (forkTags.indexOf(x) < 0) forkTags.push(x);
      });
      if (forkCategory && forkTags.indexOf(forkCategory) < 0) forkTags.push(forkCategory);

      var st = builtinState();
      var u = st.use[bid] || {};
      var useCount = typeof u.n === 'number' ? u.n : 0;
      var lastUsedAt = typeof u.t === 'number' ? u.t : 0;
      var fav = st.bfav.indexOf(bid) >= 0;
      var originSrc = str(src.source) || str(src.srcLabel);
      var originUrl = str(src.sourceUrl);

      var fork = {
        id: this.id('p'),
        title: title,
        content: content,
        type: src.type === 'skill' ? 'skill' : 'prompt',
        category: forkCategory,
        tags: forkTags,
        variables: extractVars(content),
        targetModel: str(src.targetModel),
        note: str(src.note),
        useCount: useCount,
        lastUsedAt: lastUsedAt,
        lastUsed: lastUsedAt,
        fav: fav,
        createdAt: now,
        updatedAt: now,
        builtin: false,
        originId: bid,
        originTitle: title,
        originContent: content,
        originSrc: originSrc,
        originUrl: originUrl,
        varDefaults: {},
        varValues: {},
        prefsOn: true
      };
      var saved = this.saveMine(fork, true);
      try { this.addVersion(saved, 'fork'); } catch (e) { /* 历史写失败不影响 fork 主流程 */ }
      return saved;
    },

    /* 写/更新 izy.prompts：新记录自动补 origin=当前标题/正文；已有保留 origin/createdAt；updatedAt=now；返回落库记录 */
    saveMine: function (rec, isNew) {
      if (!rec || typeof rec !== 'object') return rec || null;
      var list = selfListSafe();
      var now = Date.now();
      var wantId = recordId(rec);
      var idx = wantId ? indexOfId(list, wantId) : -1;
      var base = idx >= 0 ? list[idx] : null;
      var out = base ? Object.assign({}, base) : {};
      Object.keys(rec).forEach(function (k) {
        if (rec[k] !== undefined) out[k] = rec[k];
      });
      out.id = wantId || this.id('p');
      out.builtin = false;
      out.type = out.type === 'skill' ? 'skill' : 'prompt';
      out.title = str(out.title);
      out.content = str(out.content);
      out.note = str(out.note);
      out.category = str(out.category);
      out.targetModel = (out.targetModel === undefined || out.targetModel === null)
        ? (base ? '' : '通用') : String(out.targetModel);
      out.tags = cleanTags(out.tags);
      out.variables = extractVars(out.content);

      /* 原文（origin_*）：已有记录保留已有原版；新记录/首次补原版 = 当前标题/正文 */
      var baseOrigin = base ? originContentOf(base) : '';
      if (baseOrigin.length > 0) {
        out.originTitle = originTitleOf(base);
        out.originContent = baseOrigin;
      } else if (rec.originContent !== undefined && rec.originContent !== null && String(rec.originContent).length > 0) {
        out.originContent = String(rec.originContent);
        out.originTitle = (rec.originTitle !== undefined && rec.originTitle !== null && String(rec.originTitle).length > 0)
          ? String(rec.originTitle) : str(out.title);
      } else {
        out.originContent = str(out.content);
        out.originTitle = (rec.originTitle !== undefined && rec.originTitle !== null && String(rec.originTitle).length > 0)
          ? String(rec.originTitle) : str(out.title);
      }

      /* 来源（originId/Src/Url）：已有非空保留，否则取传入值 */
      out.originId = (base && base.originId) ? String(base.originId) : str(rec.originId);
      out.originSrc = (base && base.originSrc) ? String(base.originSrc) : str(rec.originSrc);
      out.originUrl = (base && base.originUrl) ? String(base.originUrl) : str(rec.originUrl);

      /* 时间：已有保留 createdAt；新记录用传入或 now；updatedAt 恒 now */
      out.createdAt = (base && base.createdAt) ? base.createdAt : (rec.createdAt ? rec.createdAt : now);
      out.updatedAt = now;

      /* 变量表 / 偏好开关：只存非空变量值；prefsOn 缺省 true */
      var vdInput = rec.varDefaults !== undefined ? rec.varDefaults : (base ? base.varDefaults : undefined);
      var vvInput = rec.varValues !== undefined ? rec.varValues : (base ? base.varValues : undefined);
      out.varDefaults = cleanVarMap(vdInput);
      out.varValues = cleanVarMap(vvInput);
      var prefsInput = rec.prefsOn !== undefined ? rec.prefsOn : (base ? base.prefsOn : undefined);
      out.prefsOn = boolOf(prefsInput, true);

      /* 统计 / 收藏：已有保留；新记录补默认 */
      var lu = out.lastUsedAt || out.lastUsed || 0;
      out.lastUsedAt = typeof lu === 'number' ? lu : 0;
      out.lastUsed = out.lastUsedAt;
      out.useCount = typeof out.useCount === 'number' ? out.useCount : 0;
      out.fav = !!out.fav;

      if (idx >= 0) list[idx] = out; else list.unshift(out);
      sset(lsKey('prompts', 'izy.prompts'), list);
      return out;
    },

    /* ── 原版 / 我的版 关系与来源 ── */

    /* 内置 → true（原版=自身）；自建/我的版 → 有 originContent */
    hasOrigin: function (p) { return hasOriginOf(p); },

    /* {title, content}：有 origin_* 用 origin_*，否则用当前（内置=自身） */
    originOf: function (p) { return originOfRec(p); },

    /* 相对原版是否已改（标题或正文）；内置未 fork 恒 false */
    isEdited: function (p) { return isEditedOf(p); },

    /* 已改 N 处 = 段落改动块 + 标题改动；内置未 fork / 无原版恒 0 */
    diffCount: function (p) {
      if (!p || p.builtin === true || p.builtin === 1) return 0;
      if (originContentOf(p).length === 0) return 0;
      return diffFull(originTitleOf(p), originContentOf(p), str(p.title), str(p.content)).count;
    },

    /* 来源原文：内置=source；自建/我的版=originSrc（fork 缺省回退内置 source） */
    originSrcOf: function (p) { return originSrcOf(p); },

    /* 来源完整说明（PromptMeta.sourceLabel 口径） */
    sourceLabel: function (p) { return sourceLabelOf(p); },

    /* 卡片用短来源（PromptMeta.sourceShort 口径：内置/ fork 用内置 srcLabel；导入用 originSrc 末段） */
    sourceShort: function (p) { return sourceShortOf(p); },

    /* 来源链接：内生 sourceUrl；自建/导入 originUrl；fork 回退内置 sourceUrl */
    sourceUrl: function (p) { return sourceUrlOf(p); },

    /* ── 历史版本（izy.pv） ── */

    /* 元数据快照：{type,category,tags,targetModel,varDefaults} */
    metaOfFields: function (type, category, tags, targetModel, varDefaults) {
      return metaOfFieldsFn(type, category, tags, targetModel, varDefaults);
    },

    metaOf: function (p) {
      if (!p || typeof p !== 'object') return metaOfFieldsFn('prompt', '', [], '', {});
      return metaOfFieldsFn(p.type, p.category, p.tags, p.targetModel, p.varDefaults);
    },

    /* 某条内容的版本（最新在前）；meta 统一为对象（老快照 '{}' → {}） */
    versions: function (id) {
      var pid = recordId(id);
      if (!pid) return [];
      var pv = pvAll();
      var arr = Array.isArray(pv[pid]) ? pv[pid] : [];
      return arr.map(function (v) {
        v = (v && typeof v === 'object') ? v : {};
        return {
          id: v.id === undefined || v.id === null ? '' : v.id,
          title: str(v.title),
          content: str(v.content),
          note: str(v.note),
          kind: str(v.kind),
          createdAt: typeof v.createdAt === 'number' ? v.createdAt : 0,
          meta: cleanMeta(v.meta)
        };
      });
    },

    /* 追加历史快照：与最新一条 title/content/note/meta 全同则跳过；kind: fork|save|restore；上限 30 条。
     * p 可以是记录/表单对象（含 id/title/content/note/type/category/tags/targetModel/varDefaults）或 promptId；
     * metaOverride 不传则取 p 的当前 meta；传 {} / '{}' 表示老快照式空 meta（回滚时不动元数据）。 */
    addVersion: function (p, kind, metaOverride) {
      var pid = recordId(p);
      if (!pid) return null;
      var src;
      if (typeof p === 'string') src = this.byId(pid) || selfListSafe().filter(function (x) { return String(x.id) === pid; })[0] || {};
      else src = p;
      var title = str(src.title);
      var content = str(src.content);
      var note = str(src.note);
      var k = (kind === undefined || kind === null || kind === '') ? 'save' : String(kind);
      var metaObj = (metaOverride === undefined) ? this.metaOf(src) : cleanMeta(metaOverride);

      var pv = pvAll();
      var arr = Array.isArray(pv[pid]) ? pv[pid].slice() : [];
      if (arr.length > 0) {
        var last = arr[0] || {};
        if (str(last.title) === title && str(last.content) === content && str(last.note) === note
          && metaKeyOf(last.meta) === metaKeyOf(metaObj)) {
          return null;   /* 与最新一条全同：跳过 */
        }
      }
      var ver = {
        id: this.id('v'),
        title: title,
        content: content,
        note: note,
        kind: k,
        createdAt: Date.now(),
        meta: metaObj
      };
      arr.unshift(ver);
      if (arr.length > VERSION_MAX) arr = arr.slice(0, VERSION_MAX);
      pv[pid] = arr;
      sset(MY_LS.pv, pv);
      return ver;
    },

    /* 回滚到历史版本（立即落库）：先存当前 restore 快照；再 title/content/note + meta 的
     * type/category/tags/targetModel/varDefaults 全恢复（空 meta 保持当前元数据）；updatedAt=now；返回新记录。 */
    restoreVersion: function (id, ver) {
      var pid = recordId(id);
      if (!pid) return null;
      var v = ver;
      if (typeof v === 'string') {
        v = this.versions(pid).filter(function (x) { return String(x.id) === v; })[0] || null;
      }
      if (!v || typeof v !== 'object') return null;
      /* 至少要有 title 或 content 字符串，避免把坏对象当版本把内容/备注抹空 */
      if (typeof v.title !== 'string' && typeof v.content !== 'string') return null;
      var list = selfListSafe();
      var idx = indexOfId(list, pid);
      if (idx < 0) return null;
      var cur = list[idx];
      var now = Date.now();

      /* ① 当前行先存一条 restore 快照（与最新全同则 addVersion 跳过） */
      try { this.addVersion(cur, 'restore'); } catch (e) { /* 历史写失败不阻断恢复 */ }

      /* ② 内容 + 元数据恢复 */
      var rawMeta = parseMetaRaw(v.meta);
      var type = cur.type;
      var category = str(cur.category);
      var tags = cleanTags(cur.tags);
      var targetModel = str(cur.targetModel);
      var varDefaults = cleanVarMap(cur.varDefaults);
      if (rawMeta) {
        if (rawMeta.type === 'skill' || rawMeta.type === 'prompt') type = rawMeta.type;
        if (typeof rawMeta.category === 'string') category = rawMeta.category;
        if (Array.isArray(rawMeta.tags)) tags = cleanTags(rawMeta.tags);
        if (typeof rawMeta.targetModel === 'string') targetModel = rawMeta.targetModel;
        if (rawMeta.varDefaults !== undefined && rawMeta.varDefaults !== null) {
          /* 手机口径：meta 里带 varDefaults（哪怕 '{}'）即恢复；空串 / 缺省保持当前 */
          if (!(typeof rawMeta.varDefaults === 'string' && rawMeta.varDefaults.trim() === '')) {
            varDefaults = cleanVarMap(rawMeta.varDefaults);
          }
        }
      }
      var title = v.title === undefined || v.title === null ? str(cur.title) : String(v.title);
      var content = v.content === undefined || v.content === null ? str(cur.content) : String(v.content);
      var note = v.note === undefined || v.note === null ? '' : String(v.note);

      var updated = Object.assign({}, cur, {
        title: title,
        content: content,
        note: note,
        type: type,
        category: category,
        tags: tags,
        targetModel: targetModel,
        varDefaults: varDefaults,
        variables: extractVars(content),
        updatedAt: now
      });
      list[idx] = updated;
      sset(lsKey('prompts', 'izy.prompts'), list);
      return updated;
    },

    /* 还原为原版（立即落库）：先存当前 restore 快照；再 title/content=origin；note 保留；updatedAt=now；返回新记录。
     * 内置/无原版/找不到自建 → 原样返回（不写历史、不改库）。 */
    restoreToOrigin: function (p) {
      var wantId = recordId(p);
      var list = selfListSafe();
      var idx = wantId ? indexOfId(list, wantId) : -1;
      if (idx < 0) {
        if (p && typeof p === 'object') return p;
        return wantId ? this.byId(wantId) : null;
      }
      var cur = list[idx];
      var oc = originContentOf(cur);
      if (oc.length === 0) return cur;
      try { this.addVersion(cur, 'restore'); } catch (e) { /* 历史写失败不阻断还原 */ }
      var ot = originTitleOf(cur);
      var title = ot.length > 0 ? ot : str(cur.title);
      var updated = Object.assign({}, cur, {
        title: title,
        content: oc,
        variables: extractVars(oc),
        updatedAt: Date.now()
      });
      list[idx] = updated;
      sset(lsKey('prompts', 'izy.prompts'), list);
      return updated;
    },

    /* 上游更新（立即落库）：origin_* = 上游；autoMine=true 时我的版 title/content 一并更新并刷 updatedAt；
     * autoMine=false 绝不覆盖我的版（title/content/updatedAt 都不动）。返回新记录；找不到自建返回 null。 */
    updateOrigin: function (id, upTitle, upText, autoMine) {
      var pid = recordId(id);
      var list = selfListSafe();
      var idx = pid ? indexOfId(list, pid) : -1;
      if (idx < 0) return null;
      var cur = list[idx];
      var nt = str(upTitle);
      var nc = str(upText);
      var updated = Object.assign({}, cur, { originTitle: nt, originContent: nc });
      if (autoMine) {
        updated.title = nt;
        updated.content = nc;
        updated.variables = extractVars(nc);
        updated.updatedAt = Date.now();
      }
      list[idx] = updated;
      sset(lsKey('prompts', 'izy.prompts'), list);
      return updated;
    },

    /* ── 改动对照（PromptDiff.full） ── */

    diff: function (origTitle, origContent, title, content) {
      return diffFull(origTitle, origContent, title, content);
    },

    /* ── 偏好（PromptPrefs 口径） ── */

    prefs: function () {
      return cleanPrefs(sget(MY_LS.prefs, {}));
    },

    savePrefs: function (p) {
      var obj = cleanPrefs(p);
      /* v2 外观把 glassLevel / depthLevel / libLayout 存在同一个 izy.prefs；
         经典版改偏好时只合并 7 个偏好键，别把 v2 的外观设置抹掉。 */
      var cur = sget(MY_LS.prefs, {});
      if (isObj(cur)) obj = Object.assign({}, cur, obj);
      sset(MY_LS.prefs, obj);
      return obj;
    },

    hasPrefs: function () {
      return hasAnyPrefs(this.prefs());
    },

    /* 摘要：非空字段的值用 ' · ' 连接（顺序同手机 summary） */
    prefsSummary: function () {
      var p = this.prefs();
      var parts = [];
      PREF_KEYS.forEach(function (k) {
        var v = (p[k] === undefined || p[k] === null) ? '' : String(p[k]).trim();
        if (v.length > 0) parts.push(v);
      });
      return parts.join(' · ');
    },

    /* 偏好块（markdown 小节）：标题 + 非空字段行（labelKey 走 t()，9 语言） */
    prefsBlock: function () {
      return buildPrefBlock(this.prefs());
    },

    /* 使用时附加偏好：on=false 或无偏好 → 原样；否则去尾部空白 + '\n\n' + block（空正文只给 block） */
    applyPrefs: function (text, on, prefs) {
      if (!on) return text;
      var p = (prefs === undefined || prefs === null) ? this.prefs() : cleanPrefs(prefs);
      if (!hasAnyPrefs(p)) return text;
      var block = buildPrefBlock(p);
      if (block.length === 0) return text;
      var body = (text === undefined || text === null ? '' : String(text)).replace(/\s+$/, '');
      return body.length > 0 ? body + '\n\n' + block : block;
    },

    /* 单条「套用我的偏好」开关：用户条目读/写 p.prefsOn；内置读/写 izy.bvar；默认 true */
    prefsOn: function (p) {
      if (p === undefined || p === null) return true;
      var id = recordId(p);
      if (isBuiltinRec(p)) {
        if (!id) return true;
        return bvarEntry(id).prefsOn;
      }
      if (typeof p === 'object') return boolOf(p.prefsOn, true);
      var rec = selfListSafe().filter(function (x) { return String(x.id) === id; })[0];
      return rec ? boolOf(rec.prefsOn, true) : true;
    },

    setPrefsOn: function (p, on) {
      var val = !!on;
      if (!p) return val;
      var id = recordId(p);
      if (!id) {
        if (typeof p === 'object') p.prefsOn = val;
        return val;
      }
      if (isBuiltinRec(p)) {
        bvarWrite(id, { prefsOn: val });
        if (typeof p === 'object') p.prefsOn = val;
        return val;
      }
      var list = selfListSafe();
      var idx = indexOfId(list, id);
      if (idx >= 0) {
        list[idx] = Object.assign({}, list[idx], { prefsOn: val });
        sset(lsKey('prompts', 'izy.prompts'), list);
      }
      if (typeof p === 'object') p.prefsOn = val;
      return val;
    },

    /* ── 变量：默认值 / 记忆 / 使用文本 ── */

    /* 变量默认值：用户条目读 p.varDefaults；内置无默认值槽 → {} */
    varDefaults: function (p) {
      if (!p) return {};
      var id = recordId(p);
      if (isBuiltinRec(p)) return {};
      if (typeof p === 'object') return cleanVarMap(p.varDefaults);
      var rec = selfListSafe().filter(function (x) { return String(x.id) === id; })[0];
      return rec ? cleanVarMap(rec.varDefaults) : {};
    },

    /* 变量记忆（上次填写）：用户条目读 p.varValues；内置读 izy.bvar[id].values */
    varValues: function (p) {
      if (!p) return {};
      var id = recordId(p);
      if (isBuiltinRec(p)) return id ? bvarEntry(id).values : {};
      if (typeof p === 'object') return cleanVarMap(p.varValues);
      var rec = selfListSafe().filter(function (x) { return String(x.id) === id; })[0];
      return rec ? cleanVarMap(rec.varValues) : {};
    },

    /* 存变量默认值（只存非空值；不改 updatedAt）：
     * 用户条目写 p.varDefaults；内置无 defaults 槽，落到 bvar.values（预填时经 varValues 生效）。 */
    saveVarDefaults: function (p, map) {
      var clean = cleanVarMap(map);
      if (!p) return clean;
      var id = recordId(p);
      if (!id) return clean;
      if (isBuiltinRec(p)) return this.saveVarValues(p, clean);
      var list = selfListSafe();
      var idx = indexOfId(list, id);
      if (idx >= 0) {
        list[idx] = Object.assign({}, list[idx], { varDefaults: clean });
        sset(lsKey('prompts', 'izy.prompts'), list);
      }
      if (typeof p === 'object') p.varDefaults = clean;
      return clean;
    },

    /* 存变量记忆（只存非空值；不改 updatedAt）：用户条目写 p.varValues；内置写 izy.bvar[id].values */
    saveVarValues: function (p, map) {
      var clean = cleanVarMap(map);
      if (!p) return clean;
      var id = recordId(p);
      if (!id) return clean;
      if (isBuiltinRec(p)) {
        bvarWrite(id, { values: clean });
        return clean;
      }
      var list = selfListSafe();
      var idx = indexOfId(list, id);
      if (idx >= 0) {
        list[idx] = Object.assign({}, list[idx], { varValues: clean });
        sset(lsKey('prompts', 'izy.prompts'), list);
      }
      if (typeof p === 'object') p.varValues = clean;
      return clean;
    },

    /* 使用文本：renderVars(p.content, values) → applyPrefs(text, prefsOn(p), prefs()) */
    useText: function (p, values) {
      if (!p) return '';
      var rec = p;
      if (typeof p === 'string') rec = this.byId(p) || this.findFork(p) || selfListSafe().filter(function (x) { return String(x.id) === p; })[0] || { content: '' };
      var rendered = renderTextVars(rec && rec.content, isObj(values) ? values : {});
      return this.applyPrefs(rendered, this.prefsOn(rec), this.prefs());
    },

    /* ── 组包（与手机 PackService 互通） ── */

    packBuild: function (recs) {
      return packBuildFn(recs);
    },

    packParse: function (text) {
      return packParseFn(text);
    },

    /* 逐条导入为副本：新副本走 saveMine（origin 自动=内容）；返回 {added, limited, ids}；格式坏返回 null。
     * 额度对齐手机 canCreateMore：Pro/试用不限；免费态按非 fork 自建数 < LIMIT_PROMPT 放行，超出计入 limited。 */
    packImport: function (text) {
      var items = packParseFn(text);
      if (items === null) return null;
      var ids = [];
      var added = 0;
      var limited = 0;
      var pro = proActive();
      var limit = limitPrompt();
      var used = 0;
      if (!pro) {
        used = this.selfPrompts().filter(function (x) { return !x.originId; }).length;
      }
      items.forEach(function (it) {
        if (!pro && used >= limit) { limited++; return; }
        var copy = Object.assign({}, it);
        copy.id = copy.id || MY.id('p');
        copy.builtin = false;
        copy.createdAt = 0;
        copy.updatedAt = 0;
        copy.originId = '';
        copy.originTitle = '';
        copy.originContent = '';
        copy.originSrc = '';
        copy.originUrl = '';
        copy.varDefaults = {};
        copy.varValues = {};
        copy.prefsOn = true;
        copy.useCount = 0;
        copy.lastUsedAt = 0;
        copy.fav = false;
        var saved = MY.saveMine(copy, true);
        if (saved && saved.id) {
          ids.push(saved.id);
          added++;
          used++;
        }
      });
      return { added: added, limited: limited, ids: ids };
    },

    /* 浏览器下载：Blob + a[download]；返回是否已触发 */
    downloadFile: function (name, text, mime) {
      try {
        if (typeof document === 'undefined' || typeof Blob === 'undefined') return false;
        var urlApi = (typeof URL !== 'undefined' && URL) ? URL : null;
        if (!urlApi || typeof urlApi.createObjectURL !== 'function') return false;
        var type = mime || 'application/json;charset=utf-8';
        var blob = new Blob([text === undefined || text === null ? '' : String(text)], { type: type });
        var href = urlApi.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = href;
        a.download = name || 'download.json';
        if (a.style) a.style.display = 'none';
        var host = document.body || document.documentElement;
        if (host && host.appendChild) host.appendChild(a);
        try { a.click(); } catch (e) { /* ignore */ }
        try {
          if (a.remove) a.remove();
          else if (a.parentNode) a.parentNode.removeChild(a);
        } catch (e) { /* ignore */ }
        if (typeof setTimeout === 'function' && typeof urlApi.revokeObjectURL === 'function') {
          setTimeout(function () { try { urlApi.revokeObjectURL(href); } catch (e) { /* ignore */ } }, 1500);
        }
        return true;
      } catch (e) {
        return false;
      }
    },

    /* ── GitHub 拉取 / 上游检查 ── */

    /* 拉取链接文本：支持 raw、github blob/raw、仓库页（HEAD README 回退链→api）/gist/任意 http(s)。
     * 返回 Promise<{ok,text,title,pageUrl,label,error}>；error: ''|'bad'|'fail'（浏览器 CORS 失败 = 'fail'）。 */
    ghFetch: function (input) {
      return ghFetchFn(input);
    },

    /* 用保存的 pageUrl 重新拉上游（导入后「检查更新」） */
    ghRefetch: function (pageUrl) {
      return ghFetchFn(pageUrl);
    },

    /* 去 BOM / 统一换行 / 去首尾空白（GitHubImport.normalizeText） */
    normalizeText: function (raw) {
      return normalizeTextFn(raw);
    },

    /* 标题：优先 screens.js 的 impMake('', text).title；不可用时首行兜底 */
    titleOf: function (text) {
      return titleOfFn(text);
    }
  };

  /* 暴露：浏览器 window.MY；Node require 时也给 module.exports 方便纯函数测试 */
  var root = (typeof window !== 'undefined') ? window : ((typeof globalThis !== 'undefined') ? globalThis : this);
  if (root) root.MY = MY;
  if (typeof module !== 'undefined' && module && module.exports) module.exports = MY;
})();
