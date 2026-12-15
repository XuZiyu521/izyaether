/* izyAether Web · 登录 + 账号 + 好友与群组（2026-12-14）
 *
 * 只写本文件 + my_social.css；不改 app.js / my_mine.js / my_theme.js 等。
 * 覆盖/包装：
 *   · window.SOCIAL      —— 服务器探测、auth 状态、request()、登录/注册/短信/退出/OAuth、好友/群组 API
 *   · window.viewMine    —— 包一层：在 .mm-body 顶部注入「账号」组（原有行/ID 不变）
 *   · window.bindMine    —— 包一层：先跑原 bindMine，再绑新 ID
 *   · window.SCREENS.friends / window.bindFriends —— 覆盖 my_mine.js 的静态说明页为真正的登录门 + 好友/群组页
 *   · index.html 里在 my_compare.js 之后、AppBoot 之前加载（BINDER.friends 仍为 'bindFriends'）
 *
 * 服务器解析顺序（首个 /health 返回 {ok:true} 的胜出）：
 *   1) localStorage['izy.server']（用户手填，原始字符串）
 *   2) data/server.json 的 { base }（cache-busted；缺失/空则跳过）
 *   3) 同源 <origin>/api/v1
 *   4) 仅 localhost / 127.0.0.1 / 0.0.0.0 / ::1：http://127.0.0.1:8787/api/v1
 * 归一化：去尾斜杠；没有 /api/v1 结尾则补上。
 * 登录态：localStorage['izy.auth'] = { token, user, base, provider }；启动时用 /auth/me 校验；
 *   401 → 清掉并重渲染；网络失败 → 保留 token，页面显示「未连接服务器」+ 重试。
 *
 * 安全：token 只放 Authorization 头；任何日志/错误文案都不带 token。
 */
(function () {
  'use strict';

  /* ══════════════════════════════════════════════════════════════
   * 常量 / 基础工具
   * ══════════════════════════════════════════════════════════════ */
  var LS_SERVER = 'izy.server';
  var LS_AUTH = 'izy.auth';
  var SS_BASE = 'izy.social.base';
  var HEALTH_TIMEOUT = 4000;
  var REQ_TIMEOUT = 10000;
  var SMS_COOLDOWN = 60;
  var AUTH_HASH_PREFIX = '#auth?';
  var QQ_NOTE = ['未配置（需 QQ互联 AppID/AppKey）', 'Not configured (needs QQ Connect AppID/AppKey)'];
  var WX_NOTE = ['未配置（需微信开放平台 AppID/AppSecret）', 'Not configured (needs WeChat Open Platform AppID/AppSecret)'];
  var SMS_OFF_HINT = ['短信验证码未配置，请用手机号+密码', 'SMS codes are not configured — use phone + password'];
  var PHONE_RE = /^1[3-9]\d{9}$/;
  var ID_RE = /^[A-Z0-9]{8}$/;
  var CODE_RE = /^[A-Z0-9]{6}$/;
  var SMS_CODE_RE = /^\d{6}$/;

  function byId(id) { return document.getElementById(id); }
  function escH(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  /* 当前语言：S 是 app.js 顶层 const（不是 window.S），所以用裸标识符 + 兜底 */
  function langNow() {
    try { if (typeof S !== 'undefined' && S && S.lang) return String(S.lang); } catch (e) { /* ignore */ }
    try { if (window.S && window.S.lang) return String(window.S.lang); } catch (e) { /* ignore */ }
    try { var v = JSON.parse(localStorage.getItem('izy.lang') || 'null'); if (typeof v === 'string') return v; } catch (e) { /* ignore */ }
    return 'zh-CN';
  }
  /** 本地 zh/en：S.lang 以 zh 开头（zh-CN / zh-TW）给中文，其余给英文 */
  function st(zh, en) { return langNow().indexOf('zh') === 0 ? zh : en; }
  /** 复用现有 i18n key（key 缺失时回退） */
  function T(key, fallback) {
    try { if (typeof t === 'function') { var v = t(key); if (v && v !== key) return v; } } catch (e) { /* ignore */ }
    return fallback === undefined ? key : fallback;
  }

  function appReady() {
    try { return !!(typeof S !== 'undefined' && S && S.ready); } catch (e) { return false; }
  }
  function routeNow() {
    try {
      if (typeof parseHash === 'function') return parseHash();
      if (typeof window.parseHash === 'function') return window.parseHash();
    } catch (e) { /* ignore */ }
    return null;
  }
  function isMinePage() { var r = routeNow(); return !!r && r.main === 'mine' && !r.sub; }
  function isFriendsPage() { var r = routeNow(); return !!r && r.main === 'mine' && r.sub === 'friends'; }

  function showToast(msg) {
    try { if (typeof toast === 'function') { toast(msg); return; } } catch (e) { /* ignore */ }
    try { if (typeof window.toast === 'function') window.toast(msg); } catch (e) { /* ignore */ }
  }
  function go(hash) {
    try { if (typeof goHash === 'function') { goHash(hash); return; } } catch (e) { /* ignore */ }
    location.hash = hash;
  }
  function renderNow() {
    if (!appReady()) return false;
    try {
      if (typeof render === 'function') { render(); return true; }
      if (typeof window.render === 'function') { window.render(); return true; }
    } catch (e) { /* 永不因重渲染把页面打崩 */ }
    return false;
  }
  /** 页面还在 boot（数据没拉完）时，等 S.ready 后再渲染；最多等 ~6s */
  function rerenderWhenReady(preserveScroll) {
    if (renderNow(preserveScroll)) return;
    var tries = 0;
    (function tick() {
      if (renderNow(preserveScroll)) return;
      if (++tries > 120) return;
      setTimeout(tick, 50);
    })();
  }
  function rerenderNow(preserveScroll) {
    if (!appReady()) return false;
    var c = preserveScroll ? byId('content') : null;
    var top = c ? c.scrollTop : 0;
    try {
      if (typeof render === 'function') render();
      else if (typeof window.render === 'function') window.render();
      else return false;
    } catch (e) { return false; }
    if (c && preserveScroll) { try { c.scrollTop = top; } catch (e) { /* ignore */ } }
    return true;
  }
  function maybeRerender() {
    if (isMinePage() || isFriendsPage()) rerenderWhenReady(true);
  }
  function charLen(s) { try { return Array.from(String(s == null ? '' : s)).length; } catch (e) { return String(s == null ? '' : s).length; } }
  function trimNick(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    try { return Array.from(s).slice(0, 24).join(''); } catch (e) { return s.slice(0, 24); }
  }
  function normalizePublicId(raw) {
    return String(raw == null ? '' : raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
  }
  function formatPublicId(id8) { return id8.length === 8 ? id8.slice(0, 4) + '-' + id8.slice(4) : id8; }
  function initialOf(name) {
    var s = String(name == null ? '' : name).trim();
    if (!s) return 'i';
    try { var arr = Array.from(s); return arr[0].toUpperCase(); } catch (e) { return s.charAt(0).toUpperCase(); }
  }
  function hostOf(base) {
    try { return new URL(String(base)).host; } catch (e) {
      return String(base || '').replace(/^https?:\/\//i, '').replace(/\/api\/v1.*$/i, '').replace(/\/+$/, '');
    }
  }
  function isLocalHost() {
    var h = '';
    try { h = String(location.hostname || '').toLowerCase(); } catch (e) { h = ''; }
    return h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h === '::1' || h === '[::1]';
  }

  /* 输入框归一化：去尾斜杠；没有 /api/v1 结尾就补上 */
  function normalizeBase(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
    s = s.replace(/\/+$/, '');
    if (!/\/api\/v1$/i.test(s)) s += '/api/v1';
    return s;
  }
  function readServerPref() {
    var raw = '';
    try { raw = localStorage.getItem(LS_SERVER) || ''; } catch (e) { raw = ''; }
    raw = String(raw).trim();
    if (!raw) return '';
    if (raw.charAt(0) === '"') {
      try { var p = JSON.parse(raw); if (typeof p === 'string') raw = p.trim(); } catch (e) { /* ignore */ }
    }
    return normalizeBase(raw);
  }

  /* ══════════════════════════════════════════════════════════════
   * 状态
   * ══════════════════════════════════════════════════════════════ */
  var EMPTY_DATA = function () {
    return { friends: [], incoming: [], outgoing: [], groups: [], loaded: false, error: '' };
  };
  var state = {
    isReady: false,
    conn: 'unknown',            /* unknown | ok | down */
    base: '',
    providers: { phonePassword: true, phoneSms: false, smsDev: false, qq: false, wechat: false },
    providersKnown: false,
    providersTriedAt: 0,
    legacyServer: false,        /* /auth/providers 404/非 JSON：大概率是旧版服务器 */
    user: null,
    token: '',
    provider: '',
    auth: 'none',               /* none | pending | ok | unreachable */
    lastError: null,
    oauthError: '',
    autoPending: false,
    loading: false,
    lastLoadStart: 0,
    data: EMPTY_DATA(),
    openGroups: {},
    memberCache: {},
    memberLoading: {},
    memberErr: {},
    addMsg: null,
    groupMsg: null,
    addDraft: '',
    groupNameDraft: '',
    joinDraft: '',
    serverDraft: '',
    reqBusy: '',
    _resolving: null,
    _loadPromise: null,
    _loadSeq: 0
  };

  function readAuth() {
    try {
      var a = JSON.parse(localStorage.getItem(LS_AUTH) || 'null');
      if (a && typeof a.token === 'string' && a.token) return a;
    } catch (e) { /* ignore */ }
    return null;
  }
  function writeAuth(rec) {
    try {
      if (rec && rec.token) localStorage.setItem(LS_AUTH, JSON.stringify(rec));
      else localStorage.removeItem(LS_AUTH);
    } catch (e) { /* 存盘失败：本次会话内仍可用 */ }
  }
  function persistSession() {
    if (!state.token) { writeAuth(null); return; }
    writeAuth({ token: state.token, user: state.user || null, base: state.base || '', provider: state.provider || '' });
  }
  function clearAuthLocal() {
    try { localStorage.removeItem(LS_AUTH); } catch (e) { /* ignore */ }
    state.token = '';
    state.user = null;
    state.provider = '';
    state.auth = 'none';
    state.data = EMPTY_DATA();
    state.openGroups = {};
    state.memberCache = {};
    state.memberLoading = {};
    state.memberErr = {};
    state.addMsg = null;
    state.groupMsg = null;
    state.addDraft = '';
    state.groupNameDraft = '';
    state.joinDraft = '';
    state.reqBusy = '';
    state._loadSeq = (state._loadSeq || 0) + 1;   /* 作废在途的 loadSocial */
    state.loading = false;
    state._loadPromise = null;
  }
  function saveSession(token, user, provider) {
    state.token = token;
    state.user = user || null;
    state.provider = provider || '';
    state.auth = user ? 'ok' : 'pending';
    if (state.base) state.conn = 'ok';
    state.oauthError = '';
    persistSession();
  }

  /* ══════════════════════════════════════════════════════════════
   * 错误文案（错误码 → 友好 zh/en）
   * ══════════════════════════════════════════════════════════════ */
  var ERR_TEXT = {
    BAD_PHONE: ['手机号格式不正确（需 11 位大陆手机号）', 'Invalid phone number (11 digits, mainland China)'],
    BAD_PASSWORD: ['密码需 6~64 位', 'Password must be 6–64 characters'],
    PHONE_TAKEN: ['该手机号已注册，请直接登录', 'This phone is already registered — sign in instead'],
    BAD_CREDENTIALS: ['手机号或密码不正确', 'Wrong phone or password'],
    BAD_CODE: ['验证码不正确', 'Invalid verification code'],
    CODE_EXPIRED: ['验证码已过期，请重新获取', 'Code expired — request a new one'],
    TOO_MANY_TRIES: ['验证码错误次数过多，请重新获取', 'Too many wrong codes — request a new one'],
    TOO_FREQUENT: ['操作太频繁，请稍后再试', 'Too many requests — try again shortly'],
    SMS_NOT_CONFIGURED: ['短信服务未配置，请用手机号+密码登录', 'SMS is not configured — use phone + password'],
    SMS_SEND_FAILED: ['短信发送失败，请稍后再试', 'Failed to send SMS — try again later'],
    NOT_FOUND: ['找不到这个 ID', 'No such ID'],
    SELF: ['不能加自己', 'You cannot add yourself'],
    ALREADY_FRIENDS: ['已经是好友了', 'Already friends'],
    ALREADY_MEMBER: ['已经在群里了', 'Already in this group'],
    OWNER_CANNOT_LEAVE: ['群主不能直接退出，请解散群', 'The owner cannot leave — dissolve the group instead'],
    BAD_NAME: ['群名称需 1~30 个字符', 'Group name must be 1–30 characters'],
    BAD_ID: ['请输入 8 位 ID（如 ABCD-EFGH）', 'Enter an 8-character ID (e.g. ABCD-EFGH)'],
    BAD_RETURN: ['登录回跳地址不在服务器白名单（WEB_BASES）', 'Return URL is not allowed by the server (WEB_BASES)'],
    UNAUTHORIZED: ['登录已失效，请重新登录', 'Session expired — please sign in again'],
    BAD_TOKEN: ['登录已失效，请重新登录', 'Session expired — please sign in again'],
    TOKEN_EXPIRED: ['登录已失效，请重新登录', 'Session expired — please sign in again'],
    NETWORK: ['无法连接服务器，请检查网络或服务器地址', 'Cannot reach the server — check network or server URL'],
    TIMEOUT: ['请求超时，请重试', 'Request timed out — try again'],
    NO_SERVER: ['未连接服务器', 'Server not connected'],
    BAD_RESPONSE: ['服务器返回的不是 JSON，请确认地址指向 izyAether 后端', 'The server did not return JSON — check that the URL points to the izyAether backend'],
    QQ_NOT_CONFIGURED: ['QQ 登录未配置（需 QQ互联 AppID/AppKey）', 'QQ sign-in is not configured (needs QQ Connect AppID/AppKey)'],
    WECHAT_NOT_CONFIGURED: ['微信登录未配置（需微信开放平台 AppID/AppSecret）', 'WeChat sign-in is not configured (needs WeChat Open Platform AppID/AppSecret)']
  };

  function errObj(code, message, status) {
    return { code: String(code || 'ERROR'), message: message || '', status: status || 0 };
  }
  /** 错误 → 文案；overrides 为 { CODE: '文案' } 按调用场景覆盖 */
  function errText(e, overrides) {
    var code = (e && e.code) || '';
    if (overrides && hasOwn(overrides, code) && overrides[code]) return overrides[code];
    var pair = hasOwn(ERR_TEXT, code) ? ERR_TEXT[code] : null;
    if (pair) return st(pair[0], pair[1]);
    if (e && e.message) return String(e.message);
    return st('操作失败，请稍后重试', 'Something went wrong — please try again');
  }

  function oauthErrorText(code) {
    var c = String(code || '').toLowerCase();
    var map = {
      bad_state: ['登录校验失败（状态已过期或无效），请重试', 'Sign-in verification failed (expired or invalid state) — please try again'],
      qq_denied: ['QQ 登录已取消', 'QQ sign-in was cancelled'],
      wechat_denied: ['微信登录已取消', 'WeChat sign-in was cancelled'],
      qq_not_configured: ['QQ 登录未配置（需 QQ互联 AppID/AppKey）', 'QQ sign-in is not configured (needs QQ Connect AppID/AppKey)'],
      wechat_not_configured: ['微信登录未配置（需微信开放平台 AppID/AppSecret）', 'WeChat sign-in is not configured (needs WeChat Open Platform AppID/AppSecret)'],
      qq_exchange_failed: ['QQ 登录失败：换取登录凭据失败，请重试', 'QQ sign-in failed: could not exchange credentials — try again'],
      wechat_exchange_failed: ['微信登录失败：换取登录凭据失败，请重试', 'WeChat sign-in failed: could not exchange credentials — try again'],
      qq_failed: ['QQ 登录失败，请重试', 'QQ sign-in failed — please try again'],
      wechat_failed: ['微信登录失败，请重试', 'WeChat sign-in failed — please try again']
    };
    if (hasOwn(map, c)) return st(map[c][0], map[c][1]);
    return st('第三方登录失败（' + c + '）', 'Third-party sign-in failed (' + c + ')');
  }

  function providerLabel(p) {
    p = String(p || '').toLowerCase();
    if (p === 'qq') return 'QQ';
    if (p === 'wechat') return st('微信', 'WeChat');
    if (p === 'sms') return st('验证码', 'SMS');
    if (p === 'phone') return st('手机号', 'phone');
    return st('账号', 'account');
  }
  function methodText(u) {
    var p = String(state.provider || '').toLowerCase();
    if (p === 'qq') return st('QQ 登录', 'Signed in with QQ');
    if (p === 'wechat') return st('微信登录', 'Signed in with WeChat');
    if (p === 'sms') return st('验证码登录', 'Signed in via SMS');
    if (p === 'phone') return st('手机号登录', 'Phone sign-in');
    var ms = (u && Array.isArray(u.methods)) ? u.methods : [];
    if (ms.indexOf('qq') >= 0) return st('QQ 登录', 'Signed in with QQ');
    if (ms.indexOf('wechat') >= 0) return st('微信登录', 'Signed in with WeChat');
    if (ms.indexOf('phone') >= 0) return st('手机号登录', 'Phone sign-in');
    return st('已登录', 'Signed in');
  }

  /* ══════════════════════════════════════════════════════════════
   * 网络层：fetch 超时 / JSON / request()
   * ══════════════════════════════════════════════════════════════ */
  function fetchT(url, init, ms, timeoutMsg) {
    init = init || {};
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    if (ctrl) init.signal = ctrl.signal;
    var timer = null;
    return new Promise(function (resolve, reject) {
      var settled = false;
      var done = function (fn, v) { if (settled) return; settled = true; if (timer) clearTimeout(timer); fn(v); };
      timer = setTimeout(function () {
        try { if (ctrl) ctrl.abort(); } catch (e) { /* ignore */ }
        done(reject, errObj('TIMEOUT', timeoutMsg || ERR_TEXT.TIMEOUT[langNow().indexOf('zh') === 0 ? 0 : 1], 0));
      }, ms);
      Promise.resolve().then(function () { return fetch(url, init); }).then(function (r) {
        done(resolve, r);
      }, function () {
        done(reject, errObj('NETWORK', ERR_TEXT.NETWORK[langNow().indexOf('zh') === 0 ? 0 : 1], 0));
      });
    });
  }

  /** 统一请求：JSON in/out；超时 10s；错误抛 {code,message,status}；绝不打印 token */
  async function request(method, path, body, opts) {
    opts = opts || {};
    var base = opts.base || state.base || '';
    if (!base) throw errObj('NO_SERVER', errText({ code: 'NO_SERVER' }), 0);
    var url = base + path;
    var headers = { 'Accept': 'application/json' };
    var tok = opts.token || state.token || '';
    if (tok && opts.noAuth !== true) headers['Authorization'] = 'Bearer ' + tok;
    var init = { method: method, headers: headers, cache: 'no-store' };
    if (body !== undefined && body !== null) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    var res;
    try {
      res = await fetchT(url, init, opts.timeout || REQ_TIMEOUT);
    } catch (e) {
      throw (e && e.code) ? e : errObj('NETWORK', errText({ code: 'NETWORK' }), 0);
    }
    var text = '';
    try { text = await res.text(); } catch (e) { text = ''; }
    var data = null;
    if (text) { try { data = JSON.parse(text); } catch (e) { data = null; } }
    if (!res.ok) {
      var code = String((data && (data.error || data.code)) || ('HTTP_' + res.status));
      var msg = String((data && (data.message || data.msg)) || '');
      throw errObj(code, msg || errText({ code: code }), res.status);
    }
    if (data == null) {
      throw errObj('BAD_RESPONSE', errText({ code: 'BAD_RESPONSE' }), res.status || 200);
    }
    return data;
  }

  /* 判断 401 是不是「登录失效」而不是「登录接口本身返回 401」 */
  function isAuthExpired(e) {
    if (!e || e.status !== 401) return false;
    var c = String(e.code || '');
    return c === 'UNAUTHORIZED' || c === 'BAD_TOKEN' || c === 'TOKEN_EXPIRED' || c === 'INVALID_TOKEN'
      || c === 'AUTH_REQUIRED' || c === '' || c === 'HTTP_401';
  }
  /** 统一处理接口错误：401 清登录态；网络失败标记离线；返回 'expired' | 'offline' | 'error' */
  function handleApiError(e, opts) {
    opts = opts || {};
    if (!e) return 'error';
    if (opts.forceExpired || isAuthExpired(e)) {
      clearAuthLocal();
      state.conn = 'ok';
      state.lastError = e;
      showToast(st('登录已失效，请重新登录', 'Session expired — please sign in again'));
      return 'expired';
    }
    if (e.code === 'NETWORK' || e.code === 'TIMEOUT' || !e.status) {
      state.conn = 'down';
      if (state.token) state.auth = 'unreachable';
      state.lastError = e;
      return 'offline';
    }
    state.lastError = e;
    return 'error';
  }

  /* ══════════════════════════════════════════════════════════════
   * 服务器探测 / 归一化
   * ══════════════════════════════════════════════════════════════ */
  async function probe(base) {
    if (!base) return false;
    try {
      var r = await fetchT(base + '/health', { method: 'GET', cache: 'no-store', headers: { 'Accept': 'application/json' } }, HEALTH_TIMEOUT);
      if (!r || !r.ok) return false;
      var txt = '';
      try { txt = await r.text(); } catch (e) { txt = ''; }
      var j = null;
      try { j = JSON.parse(txt); } catch (e) { j = null; }
      return !!(j && j.ok === true);
    } catch (e) { return false; }
  }

  async function serverCandidates() {
    var list = [];
    var user = readServerPref();
    /* 用户手动填写/保存过服务器地址 → 只用它（失败就进离线态并回填该地址，不再默默回退到别的服务器）；
       清空后点「连接」恢复自动探测（data/server.json → 同源 → 本机 8787）。 */
    if (user) return [user];
    var cfg = '';
    try {
      var r = await fetchT('data/server.json?ts=' + Date.now(), { method: 'GET', cache: 'no-store', headers: { 'Accept': 'application/json' } }, 3500);
      if (r && r.ok) {
        var txt = '';
        try { txt = await r.text(); } catch (e) { txt = ''; }
        try {
          var j = JSON.parse(txt);
          var b = (j && typeof j.base === 'string') ? j.base.trim() : '';
          if (b) cfg = normalizeBase(b);
        } catch (e) { /* 缺失/非 JSON：跳过 */ }
      }
    } catch (e) { /* 缺失/超时：跳过 */ }
    if (cfg && list.indexOf(cfg) < 0) list.push(cfg);
    var same = '';
    try { same = location.origin + '/api/v1'; } catch (e) { same = ''; }
    if (same && list.indexOf(same) < 0) list.push(same);
    if (isLocalHost()) {
      var loc = 'http://127.0.0.1:8787/api/v1';
      if (list.indexOf(loc) < 0) list.push(loc);
    }
    return list;
  }

  /** 依次探测候选；首个健康的胜出并记入 sessionStorage（会话级持久化） */
  async function resolveBase() {
    if (state._resolving) return state._resolving;
    state._resolving = (async function () {
      var list = await serverCandidates();
      for (var i = 0; i < list.length; i++) {
        if (await probe(list[i])) {
          state.base = list[i];
          try { sessionStorage.setItem(SS_BASE, list[i]); } catch (e) { /* ignore */ }
          return list[i];
        }
      }
      state.base = '';
      return '';
    })();
    try { return await state._resolving; } finally { state._resolving = null; }
  }

  async function loadProviders() {
    state.providersTriedAt = Date.now();
    try {
      var j = await request('GET', '/auth/providers', null, { noAuth: true, timeout: 6000 });
      if (j && typeof j === 'object') {
        state.providers = {
          phonePassword: j.phonePassword !== false,
          phoneSms: !!j.phoneSms,
          smsDev: !!j.smsDev,
          qq: !!j.qq,
          wechat: !!j.wechat
        };
        state.providersKnown = true;
        state.legacyServer = false;
      }
    } catch (e) {
      state.providersKnown = false;
      state.providers = { phonePassword: true, phoneSms: false, smsDev: false, qq: false, wechat: false };
      state.legacyServer = !!(e && (e.status === 404 || e.code === 'BAD_RESPONSE'));
    }
    return state.providers;
  }
  function smsEnabled() { return !!(state.providers && state.providers.phoneSms); }

  /* ══════════════════════════════════════════════════════════════
   * Auth：校验 / 登录 / 注册 / 短信 / 退出
   * ══════════════════════════════════════════════════════════════ */
  async function validateAuth(opts) {
    opts = opts || {};
    var a = readAuth();
    if (!a || !a.token) {
      state.token = ''; state.user = null; state.provider = ''; state.auth = 'none';
      return false;
    }
    state.token = a.token;
    state.provider = a.provider || '';
    if (!state.user && a.user) state.user = a.user;
    if (!state.base) { state.auth = 'unreachable'; return false; }
    state.auth = 'pending';
    try {
      var j = await request('GET', '/auth/me', null, { timeout: 8000 });
      if (!j || !j.user) throw errObj('BAD_RESPONSE', errText({ code: 'BAD_RESPONSE' }), 502);
      state.user = j.user;
      state.auth = 'ok';
      state.conn = 'ok';
      persistSession();
      return true;
    } catch (e) {
      if (e && e.status === 401) {
        clearAuthLocal();
        state.conn = 'ok';
        state.lastError = e;
        if (!opts.silent) showToast(st('登录已失效，请重新登录', 'Session expired — please sign in again'));
        return false;
      }
      state.lastError = e;
      if (e && (e.code === 'NETWORK' || e.code === 'TIMEOUT' || !e.status)) {
        state.conn = 'down';
        state.auth = 'unreachable';
      } else {
        state.auth = 'unreachable';
      }
      return false;
    }
  }

  function normCreds(a, b) {
    if (a && typeof a === 'object') return a;
    return { phone: a, password: b };
  }

  async function apiLogin(a, b) {
    var c = normCreds(a, b);
    var res = await request('POST', '/auth/login', { phone: String(c.phone || '').trim(), password: String(c.password || '') }, { noAuth: true });
    if (!res || !res.token) throw errObj('BAD_RESPONSE', errText({ code: 'BAD_RESPONSE' }), 502);
    state.conn = 'ok';
    saveSession(res.token, res.user || null, 'phone');
    return { token: res.token, user: res.user || null };
  }
  async function apiRegister(a, b, nickname) {
    var c = normCreds(a, b);
    var nick = nickname !== undefined ? nickname : c.nickname;
    var body = { phone: String(c.phone || '').trim(), password: String(c.password || '') };
    var nk = trimNick(nick);
    if (nk) body.nickname = nk;
    var res = await request('POST', '/auth/register', body, { noAuth: true });
    if (!res || !res.token) throw errObj('BAD_RESPONSE', errText({ code: 'BAD_RESPONSE' }), 502);
    state.conn = 'ok';
    saveSession(res.token, res.user || null, 'phone');
    return { token: res.token, user: res.user || null };
  }
  async function apiSmsSend(phone) {
    return request('POST', '/auth/sms/send', { phone: String(phone || '').trim() }, { noAuth: true, timeout: 12000 });
  }
  async function apiSmsLogin(a, b, c) {
    var cred = (a && typeof a === 'object') ? a : { phone: a, code: b, nickname: c };
    var body = { phone: String(cred.phone || '').trim(), code: String(cred.code || '').trim() };
    var nk = trimNick(cred.nickname);
    if (nk) body.nickname = nk;
    var res = await request('POST', '/auth/sms/login', body, { noAuth: true });
    if (!res || !res.token) throw errObj('BAD_RESPONSE', errText({ code: 'BAD_RESPONSE' }), 502);
    state.conn = 'ok';
    saveSession(res.token, res.user || null, 'sms');
    return { token: res.token, user: res.user || null };
  }
  async function apiLogout() {
    if (state.token) {
      try { await request('POST', '/auth/logout', null, { timeout: 6000 }); } catch (e) { /* 本地照样退出 */ }
    }
    clearAuthLocal();
    return { ok: true };
  }

  async function oauthStart(provider) {
    provider = String(provider || '').toLowerCase();
    if (provider !== 'qq' && provider !== 'wechat') return false;
    if (!state.providersKnown) { try { await loadProviders(); } catch (e) { /* ignore */ } }
    if (byId('socLoginMask')) updateLoginProviderUI();
    var on = !!(state.providers && state.providers[provider]);
    if (!on) {
      showToast(provider === 'qq'
        ? st('QQ 登录未配置（需 QQ互联 AppID/AppKey）', 'QQ sign-in is not configured (needs QQ Connect AppID/AppKey)')
        : st('微信登录未配置（需微信开放平台 AppID/AppSecret）', 'WeChat sign-in is not configured (needs WeChat Open Platform AppID/AppSecret)'));
      return false;
    }
    if (!state.base) {
      showToast(st('未连接服务器，请先配置服务器地址', 'Server not connected — configure the server URL first'));
      return false;
    }
    var back = '';
    try { back = location.origin + location.pathname; } catch (e) { back = String(location.href || '').split('#')[0]; }
    var url = state.base + '/auth/' + provider + '/start?return=' + encodeURIComponent(back);
    try { location.href = url; } catch (e) { return false; }
    return true;
  }

  /* ══════════════════════════════════════════════════════════════
   * 启动 / 重探测 / OAuth 回跳
   * ══════════════════════════════════════════════════════════════ */
  function parseAuthHash() {
    var h = String(location.hash || '');
    if (h.indexOf(AUTH_HASH_PREFIX) !== 0) return null;
    var q = h.slice(AUTH_HASH_PREFIX.length);
    var p;
    try { p = new URLSearchParams(q); } catch (e) { return { token: '', provider: '', error: 'bad_state' }; }
    return {
      token: p.get('token') || '',
      provider: String(p.get('provider') || '').toLowerCase(),
      error: p.get('error') || ''
    };
  }
  /** 同步把 #auth?... 换成 #mine/friends（在 await 之前调用，避免 AppBoot / 路由把库页当目标） */
  function cleanAuthHashSync() {
    try {
      if (String(location.hash || '').indexOf(AUTH_HASH_PREFIX) === 0) history.replaceState(null, '', '#mine/friends');
    } catch (e) {
      try { location.hash = 'mine/friends'; } catch (e2) { /* ignore */ }
    }
  }

  async function resolveAndAuth() {
    if (!state.base) await resolveBase();
    state.conn = state.base ? 'ok' : 'down';
    if (state.base) await loadProviders();
    if (state.token) await validateAuth({ silent: false });
    else state.auth = 'none';
  }

  async function handleOAuthReturn(oa) {
    if (oa.token) {
      if (!state.base) await resolveBase();
      if (!state.base) {
        writeAuth({ token: oa.token, user: null, base: '', provider: oa.provider || '' });
        state.token = oa.token; state.user = null; state.provider = oa.provider || '';
        state.auth = 'unreachable'; state.conn = 'down';
        state.oauthError = st('已收到登录凭据，但连不上服务器；请检查服务器地址后重试', 'Got a sign-in token but cannot reach the server — check the server URL and retry');
        maybeRerender();
        return;
      }
      state.conn = 'ok';
      var rec = { token: oa.token, user: null, base: state.base, provider: oa.provider || '' };
      writeAuth(rec);
      state.token = oa.token; state.user = null; state.provider = oa.provider || ''; state.auth = 'pending';
      await loadProviders();
      var u = null;
      try {
        var j = await request('GET', '/auth/me', null, { timeout: 8000 });
        u = (j && j.user) ? j.user : null;
      } catch (e) {
        if (e && e.status === 401) {
          clearAuthLocal();
          state.oauthError = st('登录凭据已失效，请重新登录', 'Sign-in token is no longer valid — please sign in again');
          showToast(state.oauthError);
          maybeRerender();
          return;
        }
        state.auth = 'unreachable';
        if (e && (e.code === 'NETWORK' || e.code === 'TIMEOUT' || !e.status)) state.conn = 'down';
        state.oauthError = st('已收到登录凭据，但验证失败：', 'Got a sign-in token but verification failed: ') + errText(e);
        showToast(state.oauthError);
        maybeRerender();
        return;
      }
      if (!u) {
        clearAuthLocal();
        state.oauthError = st('登录失败：服务器未返回用户信息', 'Sign-in failed: the server returned no user');
        showToast(state.oauthError);
        maybeRerender();
        return;
      }
      rec.user = u;
      writeAuth(rec);
      state.user = u; state.auth = 'ok'; state.conn = 'ok';
      state.oauthError = '';
      state.addMsg = null; state.groupMsg = null;
      state.autoPending = false;
      var label = providerLabel(oa.provider);
      var toastZh = oa.provider === 'qq' ? '已用 QQ 登录' : (oa.provider === 'wechat' ? '已用微信登录' : '已用 ' + label + ' 登录');
      var toastEn = 'Signed in with ' + (oa.provider === 'qq' ? 'QQ' : (oa.provider === 'wechat' ? 'WeChat' : label));
      showToast(st(toastZh, toastEn));
      maybeRerender();
      if (isFriendsPage()) loadSocial();
      return;
    }
    if (oa.error) {
      var msg = oauthErrorText(oa.error);
      state.oauthError = msg;
      showToast(msg);
      await resolveAndAuth();
      maybeRerender();
      return;
    }
    cleanAuthHashSync();
    await resolveAndAuth();
    maybeRerender();
  }

  function bootSync() {
    var a = readAuth();
    if (a && a.token) {
      state.token = a.token;
      state.user = a.user || null;
      state.provider = a.provider || '';
      state.auth = 'pending';
    } else if (state.auth !== 'pending' && state.auth !== 'ok') {
      state.auth = 'none';
    }
    state.conn = 'unknown';
    state.isReady = false;
    state.autoPending = isFriendsPage() || state.autoPending;
    state.serverDraft = readServerPref() || (a && a.base ? normalizeBase(a.base) : '') || state.serverDraft;
  }

  var readyResolve = null;
  var readyPromise = new Promise(function (res) { readyResolve = res; });
  function snapshot() {
    return {
      base: state.base,
      conn: state.conn,
      auth: state.auth,
      user: state.user,
      provider: state.provider,
      providers: state.providers,
      providersKnown: state.providersKnown,
      legacy: state.legacyServer,
      isReady: state.isReady,
      error: state.lastError || null
    };
  }
  function finishReady() {
    state.isReady = true;
    var r = readyResolve;
    readyResolve = null;
    if (r) { try { r(snapshot()); } catch (e) { /* ignore */ } }
  }

  var handlingAuth = false;

  function init() {
    bootSync();
    (function run() {
      var oa = parseAuthHash();
      if (oa) {
        handlingAuth = true;
        cleanAuthHashSync();
        if (oa.token) {
          /* 先让页面进入「正在验证登录状态…」，AppBoot 若随后渲染也不会闪登录门 */
          state.token = oa.token;
          state.provider = oa.provider || '';
          state.auth = 'pending';
        }
        handleOAuthReturn(oa).catch(function (e) {
          state.lastError = e;
          maybeRerender();
        }).then(function () {
          handlingAuth = false;
          finishReady();
        });
        return;
      }
      (async function () {
        try {
          await resolveAndAuth();
        } catch (e) {
          state.lastError = e;
          if (!state.base) state.conn = 'down';
          if (!state.token) state.auth = 'none';
        }
        finishReady();
        maybeRerender();
        if (state.auth === 'ok' && state.conn === 'ok' && isFriendsPage()) loadSocial();
      })();
    })();
  }

  window.addEventListener('hashchange', function () {
    var oa = parseAuthHash();
    if (oa) {
      if (handlingAuth) { cleanAuthHashSync(); return; }
      handlingAuth = true;
      cleanAuthHashSync();
      /* App 的 hashchange 监听比本文件先注册，可能刚把库页画出来 → 立刻切回好友页 */
      rerenderNow(true);
      handleOAuthReturn(oa).catch(function (e) {
        state.lastError = e;
      }).then(function () {
        handlingAuth = false;
      });
      return;
    }
    /* 进入好友页：App 的 render 已先跑过（binder 时 autoPending 还是 false），这里补一次自动拉取 */
    if (isFriendsPage()) {
      state.autoPending = true;
      if (state.conn === 'ok' && state.auth === 'ok' && !state.loading) {
        state.autoPending = false;
        loadSocial();
      }
    }
  });

  /* ══════════════════════════════════════════════════════════════
   * 好友 / 群组：数据加载与操作
   * ══════════════════════════════════════════════════════════════ */
  function setRefreshBusy(on) {
    var b = byId('socRefresh');
    if (!b) return;
    b.disabled = !!on;
    b.classList.toggle('is-busy', !!on);
    b.textContent = on ? st('刷新中…', 'Refreshing…') : st('刷新', 'Refresh');
  }
  function setBtnBusy(id, on, busyText) {
    var b = byId(id);
    if (!b) return;
    if (!b.getAttribute('data-label')) b.setAttribute('data-label', b.textContent || '');
    b.disabled = !!on;
    b.textContent = (on && busyText) ? busyText : (b.getAttribute('data-label') || b.textContent || '');
  }

  function loadSocial(opts) {
    opts = opts || {};
    if (state._loadPromise) return state._loadPromise;
    if (state.conn !== 'ok' || state.auth !== 'ok' || !state.token) return Promise.resolve(null);
    var myToken = state.token;
    var mySeq = ++state._loadSeq;
    state.loading = true;
    state.lastLoadStart = Date.now();
    state.autoPending = false;
    setRefreshBusy(true);
    state._loadPromise = (async function () {
      var out = { ok: false };
      var needRender = false;
      try {
        var results = await Promise.all([
          request('GET', '/auth/me'),
          request('GET', '/friends'),
          request('GET', '/friends/requests'),
          request('GET', '/groups')
        ]);
        if (state.token !== myToken) { out.aborted = true; return out; }   /* 期间已退出/换号：丢弃结果 */
        var me = results[0], fr = results[1], rq = results[2], gr = results[3];
        if (me && me.user) { state.user = me.user; persistSession(); }
        state.data.friends = (fr && Array.isArray(fr.friends)) ? fr.friends : [];
        state.data.incoming = (rq && Array.isArray(rq.incoming)) ? rq.incoming : [];
        state.data.outgoing = (rq && Array.isArray(rq.outgoing)) ? rq.outgoing : [];
        state.data.groups = (gr && Array.isArray(gr.groups)) ? gr.groups : [];
        state.data.loaded = true;
        state.data.error = '';
        state.auth = 'ok';
        state.conn = 'ok';
        /* 清理已不存在的群的展开/成员缓存 */
        var ids = {};
        state.data.groups.forEach(function (g) { ids[g.id] = 1; });
        Object.keys(state.openGroups || {}).forEach(function (k) { if (!ids[k]) { delete state.openGroups[k]; delete state.memberCache[k]; delete state.memberErr[k]; } });
        out.ok = true;
      } catch (e) {
        if (state.token !== myToken) { out.aborted = true; return out; }
        var kind = handleApiError(e, { forceExpired: true });
        if (kind === 'error') state.data.error = errText(e);
        if (kind === 'expired') needRender = true;   /* clearAuthLocal 会让 _loadSeq 前进，这里仍要重渲染回登录门 */
        out.error = e;
        out.kind = kind;
      } finally {
        if (state._loadSeq === mySeq || needRender) {
          state.loading = false;
          state._loadPromise = null;
          setRefreshBusy(false);
          if (isFriendsPage()) rerenderWhenReady(true);
        }
      }
      return out;
    })();
    return state._loadPromise;
  }

  /** 重新探测服务器 + 校验登录态（#socRetry / SOCIAL.refresh / SOCIAL.retry 用） */
  async function refreshAll() {
    if (state.loading) { try { await state._loadPromise; } catch (e) { /* ignore */ } }
    state.addMsg = null;
    state.groupMsg = null;
    state.oauthError = '';
    state.lastError = null;
    state.conn = 'unknown';
    state.base = '';
    state.autoPending = false;
    await resolveBase();
    state.conn = state.base ? 'ok' : 'down';
    if (state.base) await loadProviders();
    if (state.token) await validateAuth({ silent: false });
    else state.auth = 'none';
    if (isFriendsPage()) {
      rerenderWhenReady(true);
      if (state.conn === 'ok' && state.auth === 'ok') await loadSocial();
    } else {
      maybeRerender();
    }
    return { ok: state.conn === 'ok', base: state.base, auth: state.auth, conn: state.conn };
  }

  /** 用户点「连接」：先探测输入地址；成功则写 localStorage['izy.server'] 并重载 providers/auth */
  async function setServer(raw) {
    var input = String(raw == null ? '' : raw).trim();
    var n = normalizeBase(input);
    if (!input) {
      /* 留空 = 清除手填地址，恢复自动探测 */
      try { localStorage.removeItem(LS_SERVER); } catch (e) { /* ignore */ }
      state.serverDraft = '';
      state.conn = 'unknown';
      state.base = '';
      await resolveBase();
      state.conn = state.base ? 'ok' : 'down';
      if (state.base) await loadProviders();
      if (state.token) await validateAuth({ silent: true });
      else state.auth = 'none';
      state.autoPending = false;
      maybeRerender();
      return { ok: state.conn === 'ok', base: state.base, auth: state.auth };
    }
    var health = false;
    try { health = await probe(n); } catch (e) { health = false; }
    if (!health) {
      state.lastError = errObj('NETWORK', st('无法连接该服务器，请检查地址和服务器是否在运行', 'Cannot reach that server — check the URL and that the server is running'), 0);
      return { ok: false, error: state.lastError };
    }
    try { localStorage.setItem(LS_SERVER, n); } catch (e) { /* ignore */ }
    state.base = n;
    state.serverDraft = n;
    state.conn = 'ok';
    state.lastError = null;
    try { sessionStorage.setItem(SS_BASE, n); } catch (e) { /* ignore */ }
    await loadProviders();
    if (state.token) await validateAuth({ silent: true });
    else state.auth = 'none';
    state.autoPending = false;
    maybeRerender();
    return { ok: true, base: n, auth: state.auth };
  }

  function setAddMsg(kind, text) { state.addMsg = { kind: kind, text: text }; }
  function setGroupMsg(kind, text) { state.groupMsg = { kind: kind, text: text }; }
  function findGroup(id) {
    var gs = state.data.groups || [];
    for (var i = 0; i < gs.length; i++) if (gs[i].id === id) return gs[i];
    return null;
  }

  async function addFriend(raw) {
    var id = normalizePublicId(raw);
    if (!id || !ID_RE.test(id)) {
      setAddMsg('err', st('请输入 8 位 ID（如 ABCD-EFGH）', 'Enter an 8-character ID (e.g. ABCD-EFGH)'));
      rerenderWhenReady(true);
      return { ok: false, code: 'BAD_ID' };
    }
    var formatted = formatPublicId(id);
    setBtnBusy('socAddBtn', true, st('添加中…', 'Adding…'));
    try {
      var j = await request('POST', '/friends/requests', { publicId: formatted });
      var stt = j && j.status;
      var msg = stt === 'accepted' ? st('已成为好友', 'You are now friends') : st('好友请求已发送', 'Friend request sent');
      state.addDraft = '';
      state.addMsg = { kind: 'ok', text: msg };
      showToast(msg);
      setBtnBusy('socAddBtn', false);
      await loadSocial();
      return { ok: true, status: stt || 'pending' };
    } catch (e) {
      setBtnBusy('socAddBtn', false);
      var kind = handleApiError(e);
      if (kind === 'expired' || kind === 'offline') {
        state.addMsg = null;
        rerenderWhenReady(true);
        return { ok: false, code: e.code, error: e };
      }
      var map = {
        NOT_FOUND: st('找不到这个 ID', 'No such ID'),
        SELF: st('不能加自己', 'You cannot add yourself'),
        ALREADY_FRIENDS: st('已经是好友了', 'Already friends'),
        BAD_ID: st('请输入 8 位 ID（如 ABCD-EFGH）', 'Enter an 8-character ID (e.g. ABCD-EFGH)')
      };
      setAddMsg('err', errText(e, map));
      await loadSocial();
      return { ok: false, code: e.code, error: e };
    }
  }

  async function answerRequest(id, accept) {
    if (!id || state.reqBusy) return { ok: false };
    state.reqBusy = String(id);
    try {
      await request('POST', '/friends/requests/' + encodeURIComponent(id) + (accept ? '/accept' : '/decline'));
      state.reqBusy = '';
      showToast(accept ? st('已同意，已成为好友', 'Accepted — you are now friends') : st('已拒绝好友请求', 'Friend request declined'));
      await loadSocial();
      return { ok: true };
    } catch (e) {
      state.reqBusy = '';
      var kind = handleApiError(e);
      if (kind === 'expired' || kind === 'offline') { rerenderWhenReady(true); return { ok: false, code: e.code, error: e }; }
      showToast(errText(e, { NOT_FOUND: st('该请求已失效', 'This request is no longer valid') }));
      await loadSocial();
      return { ok: false, code: e.code, error: e };
    }
  }

  async function createGroup(raw) {
    var name = String(raw == null ? '' : raw).trim();
    if (!name) { setGroupMsg('err', st('请输入群名称', 'Enter a group name')); rerenderWhenReady(true); return { ok: false, code: 'BAD_NAME' }; }
    if (charLen(name) > 30) { setGroupMsg('err', st('群名称需 1~30 个字符', 'Group name must be 1–30 characters')); rerenderWhenReady(true); return { ok: false, code: 'BAD_NAME' }; }
    setBtnBusy('socGroupCreate', true, st('创建中…', 'Creating…'));
    try {
      var j = await request('POST', '/groups', { name: name });
      var g = (j && j.group) || {};
      var msg = st('群已创建，邀请码 ' + (g.inviteCode || '') + '（复制发给好友即可加入）', 'Group created — invite code ' + (g.inviteCode || '') + ' (share it so friends can join)');
      state.groupNameDraft = '';
      state.groupMsg = { kind: 'ok', text: msg };
      showToast(st('群已创建', 'Group created'));
      setBtnBusy('socGroupCreate', false);
      await loadSocial();
      return { ok: true, group: g };
    } catch (e) {
      setBtnBusy('socGroupCreate', false);
      var kind = handleApiError(e);
      if (kind === 'expired' || kind === 'offline') { state.groupMsg = null; rerenderWhenReady(true); return { ok: false, code: e.code, error: e }; }
      setGroupMsg('err', errText(e, { BAD_NAME: st('群名称需 1~30 个字符', 'Group name must be 1–30 characters') }));
      await loadSocial();
      return { ok: false, code: e.code, error: e };
    }
  }

  async function joinGroup(raw) {
    var code = String(raw == null ? '' : raw).trim().toUpperCase().replace(/[\s-]/g, '');
    if (!code) { setGroupMsg('err', st('请输入 6 位邀请码', 'Enter the 6-character invite code')); rerenderWhenReady(true); return { ok: false, code: 'BAD_CODE' }; }
    if (!CODE_RE.test(code)) { setGroupMsg('err', st('邀请码格式不正确（6 位字母数字）', 'Invalid invite code (6 letters/digits)')); rerenderWhenReady(true); return { ok: false, code: 'BAD_CODE' }; }
    setBtnBusy('socJoinBtn', true, st('加入中…', 'Joining…'));
    try {
      var j = await request('POST', '/groups/join', { inviteCode: code });
      var g = (j && j.group) || {};
      var msg = st('已加入群组「' + (g.name || '') + '」', 'Joined "' + (g.name || '') + '"');
      state.joinDraft = '';
      state.groupMsg = { kind: 'ok', text: msg };
      showToast(msg);
      setBtnBusy('socJoinBtn', false);
      await loadSocial();
      return { ok: true, group: g };
    } catch (e) {
      setBtnBusy('socJoinBtn', false);
      var kind = handleApiError(e);
      if (kind === 'expired' || kind === 'offline') { state.groupMsg = null; rerenderWhenReady(true); return { ok: false, code: e.code, error: e }; }
      setGroupMsg('err', errText(e, {
        NOT_FOUND: st('群不存在/邀请码错误', 'Group not found — wrong invite code'),
        BAD_CODE: st('邀请码格式不正确（6 位字母数字）', 'Invalid invite code (6 letters/digits)'),
        ALREADY_MEMBER: st('已经在群里了', 'Already in this group')
      }));
      await loadSocial();
      return { ok: false, code: e.code, error: e };
    }
  }

  async function doLeaveGroup(id) {
    if (!id) return { ok: false };
    try {
      await request('POST', '/groups/' + encodeURIComponent(id) + '/leave');
      delete state.openGroups[id];
      delete state.memberCache[id];
      delete state.memberErr[id];
      state.groupMsg = { kind: 'ok', text: st('已退出群组', 'Left the group') };
      showToast(st('已退出群组', 'Left the group'));
      await loadSocial();
      return { ok: true };
    } catch (e) {
      var kind = handleApiError(e);
      if (kind === 'expired' || kind === 'offline') { rerenderWhenReady(true); return { ok: false, code: e.code, error: e }; }
      var msg = errText(e, {
        OWNER_CANNOT_LEAVE: st('群主不能直接退出，请解散群', 'The owner cannot leave — dissolve the group instead'),
        NOT_FOUND: st('群不存在', 'Group not found')
      });
      state.groupMsg = { kind: 'err', text: msg };
      showToast(msg);
      await loadSocial();
      return { ok: false, code: e.code, error: e };
    }
  }

  async function doDissolveGroup(id) {
    if (!id) return { ok: false };
    try {
      await request('POST', '/groups/' + encodeURIComponent(id) + '/dissolve');
      delete state.openGroups[id];
      delete state.memberCache[id];
      delete state.memberErr[id];
      state.groupMsg = { kind: 'ok', text: st('群已解散', 'Group dissolved') };
      showToast(st('群已解散', 'Group dissolved'));
      await loadSocial();
      return { ok: true };
    } catch (e) {
      var kind = handleApiError(e);
      if (kind === 'expired' || kind === 'offline') { rerenderWhenReady(true); return { ok: false, code: e.code, error: e }; }
      var msg = errText(e, {
        NOT_FOUND: st('群不存在', 'Group not found'),
        FORBIDDEN: st('只有群主可以解散群组', 'Only the group owner can dissolve it'),
        NOT_OWNER: st('只有群主可以解散群组', 'Only the group owner can dissolve it')
      });
      state.groupMsg = { kind: 'err', text: msg };
      showToast(msg);
      await loadSocial();
      return { ok: false, code: e.code, error: e };
    }
  }

  async function toggleMembers(id) {
    if (!id) return;
    if (state.openGroups[id]) {
      delete state.openGroups[id];
      rerenderWhenReady(true);
      return;
    }
    state.openGroups[id] = true;
    if (!state.memberCache[id]) {
      if (state.memberLoading[id]) { rerenderWhenReady(true); return; }
      state.memberLoading[id] = true;
      delete state.memberErr[id];
      rerenderWhenReady(true);
      try {
        var j = await request('GET', '/groups/' + encodeURIComponent(id));
        state.memberCache[id] = (j && Array.isArray(j.members)) ? j.members : [];
        delete state.memberErr[id];
      } catch (e) {
        var kind = handleApiError(e);
        if (kind === 'expired' || kind === 'offline') {
          delete state.openGroups[id];
          rerenderWhenReady(true);
          return;
        }
        state.memberErr[id] = errText(e, { NOT_FOUND: st('群不存在', 'Group not found') });
      } finally {
        state.memberLoading[id] = false;
        rerenderWhenReady(true);
      }
      return;
    }
    rerenderWhenReady(true);
  }

  async function onRefreshClick() {
    if (state.loading) return;
    state.addMsg = null;
    state.groupMsg = null;
    if (state.conn === 'ok' && state.auth === 'ok') {
      await loadSocial();
    } else {
      await refreshAll();
    }
  }
  async function onRetryClick() {
    var b = byId('socRetry');
    setBtnBusy('socRetry', true, st('连接中…', 'Connecting…'));
    var r = await refreshAll();
    setBtnBusy('socRetry', false);
    if (r && !r.ok) showToast(st('仍然无法连接服务器', 'Still cannot reach the server'));
  }

  /* ══════════════════════════════════════════════════════════════
   * 退出登录（确认框 → API → 清态 → 重渲染）
   * ══════════════════════════════════════════════════════════════ */
  async function doLogoutAndRefresh() {
    try { await apiLogout(); } catch (e) { /* 已本地清态 */ }
    state.oauthError = '';
    state.autoPending = false;
    showToast(st('已退出登录', 'Signed out'));
    if (isFriendsPage() || isMinePage()) rerenderWhenReady(true);
    else maybeRerender();
  }
  function confirmLogout() {
    var run = function () { doLogoutAndRefresh(); };
    try {
      if (typeof dlg === 'function') {
        dlg(
          st('退出登录', 'Sign out'),
          st('退出后需要重新登录才能使用好友与群组；本机锦囊、Key 和偏好不受影响。', 'You will need to sign in again to use friends & groups. Local prompts, keys and preferences are unaffected.'),
          st('退出登录', 'Sign out'),
          T('common.cancel', st('取消', 'Cancel')),
          run,
          'warn'
        );
        return;
      }
    } catch (e) { /* 走直接退出 */ }
    run();
  }
  function openLeaveDialog(id) {
    var g = findGroup(id);
    if (!g) return;
    var run = function () { doLeaveGroup(id); };
    try {
      if (typeof dlg === 'function') {
        dlg(
          st('退出群组', 'Leave group'),
          st('确定退出「' + (g.name || '') + '」吗？退出后需重新邀请/输入邀请码才能回来。', 'Leave "' + (g.name || '') + '"? You would need a new invite to rejoin.'),
          st('退出', 'Leave'),
          T('common.cancel', st('取消', 'Cancel')),
          run,
          'warn'
        );
        return;
      }
    } catch (e) { /* ignore */ }
    run();
  }
  function openDissolveDialog(id) {
    var g = findGroup(id);
    if (!g) return;
    var run = function () { doDissolveGroup(id); };
    try {
      if (typeof dlg === 'function') {
        dlg(
          st('解散群组', 'Dissolve group'),
          st('解散后群成员与群内消息将一并移除，且无法恢复。确定解散「' + (g.name || '') + '」吗？', 'Dissolving removes the members and messages and cannot be undone. Dissolve "' + (g.name || '') + '"?'),
          st('解散', 'Dissolve'),
          T('common.cancel', st('取消', 'Cancel')),
          run,
          'warn'
        );
        return;
      }
    } catch (e) { /* ignore */ }
    run();
  }

  /* ══════════════════════════════════════════════════════════════
   * 复制（toast 用指定文案）
   * ══════════════════════════════════════════════════════════════ */
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      try { ta.setSelectionRange(0, text.length); } catch (e) { /* ignore */ }
      /* 与 app.js copyText/fallbackCopy 同口径：execCommand 不抛错就算成功（headless 无焦点时它返回 false 但不抛错） */
      var ok = false;
      try { document.execCommand('copy'); ok = true; } catch (e) { ok = false; }
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function copyWithToast(text, msg) {
    text = String(text == null ? '' : text);
    if (!text) return false;
    var done = function (ok) { showToast(ok ? msg : st('复制失败，请手动选择复制', 'Copy failed — select and copy manually')); return ok; };
    /* 先同步 execCommand：点击手势仍在，headless / 非安全上下文也能成功；
       失败再走 Clipboard API（异步，可能因焦点/权限被拒）。 */
    var syncOk = false;
    try { syncOk = fallbackCopy(text); } catch (e) { syncOk = false; }
    if (syncOk) return done(true);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        return true;
      }
    } catch (e) { /* fallthrough */ }
    return done(false);
  }

  /* ══════════════════════════════════════════════════════════════
   * 登录 / 注册 / 验证码 / 账号 弹层
   * ══════════════════════════════════════════════════════════════ */
  var lg = null;   /* { tab, busy, sending, countdown, timer, devCode, error, account, from, focusServer } */
  var CHEV = '<svg class="mm-chev" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18L15 12L9 6"/></svg>';
  var USERS_SVG = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>';
  var CLOUD_OFF_SVG = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M8.5 8.6A5.5 5.5 0 0 0 7 19h9.5"/><path d="M17.6 17.2A5 5 0 0 0 17.5 7.3 7 7 0 0 0 6.7 6.3"/></svg>';
  var CLOSE_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var CHECK_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5L10 17.5L19 7"/></svg>';

  function serverInputValue() {
    var pref = readServerPref();
    if (pref) return pref;
    if (state.base) return state.base;
    var a = readAuth();
    if (a && a.base) return normalizeBase(a.base);
    /* 本次会话上次解析成功的地址（sessionStorage，仅用于回填输入框，不改变候选顺序） */
    try { var sb = sessionStorage.getItem(SS_BASE) || ''; if (sb) return sb; } catch (e) { /* ignore */ }
    return state.serverDraft || '';
  }
  function srvStatusText() {
    return state.base
      ? st('服务器：已连接 ', 'Server: connected ') + hostOf(state.base)
      : st('未连接服务器', 'Server not connected');
  }
  function srvStatusHtml() {
    var on = !!state.base && state.conn === 'ok';
    return '<div class="soc-srvline' + (on ? ' on' : '') + '" id="lgSrv"><i class="soc-dot"></i><span>' + escH(srvStatusText()) + '</span></div>';
  }
  function srvBoxHtml() {
    return '<div class="soc-srvbox">'
      + srvStatusHtml()
      + '<div class="soc-srv-row">'
      +   '<input class="soc-input" id="lgServerInput" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="http://127.0.0.1:8787 或 https://…/api/v1" value="' + escH(serverInputValue()) + '" aria-label="' + escH(st('服务器地址', 'Server URL')) + '">'
      +   '<button class="soc-btn soc-btn-ghost" id="lgServerSave" type="button">' + escH(st('连接', 'Connect')) + '</button>'
      + '</div>'
      + '<div class="soc-srv-hint">' + escH(st('填服务器根地址或带 /api/v1 的地址；留空后点连接可恢复自动探测', 'Enter the server root or a /api/v1 URL; save empty to auto-detect')) + '</div>'
      + '<div class="soc-legacy" id="lgLegacy"' + (state.legacyServer ? '' : ' hidden') + '>' + escH(st('该服务器未启用账号登录（/auth/providers 不可用），请确认服务器版本与地址。', 'This server does not expose account sign-in (/auth/providers unavailable) — check the server version and URL.')) + '</div>'
      + '</div>';
  }

  function submitLabel() {
    if (!lg) return st('登录', 'Sign in');
    var busy = !!lg.busy;
    if (lg.tab === 'register') return busy ? st('注册中…', 'Registering…') : st('注册并登录', 'Register & sign in');
    if (lg.tab === 'sms') return busy ? st('登录中…', 'Signing in…') : st('登录', 'Sign in');
    return busy ? st('登录中…', 'Signing in…') : st('登录', 'Sign in');
  }

  function oauthColHtml(provider) {
    var on = !!(state.providers && state.providers[provider]);
    var isQQ = provider === 'qq';
    var note = isQQ ? QQ_NOTE : WX_NOTE;
    var label = isQQ ? ('QQ ' + st('登录', 'sign-in')) : st('微信登录', 'WeChat sign-in');
    return '<div class="soc-oauth-col">'
      + '<button class="soc-oauth-btn' + (on ? '' : ' is-off') + '" id="' + (isQQ ? 'lgQQ' : 'lgWechat') + '" type="button" aria-disabled="' + (on ? 'false' : 'true') + '">'
      +   '<span class="soc-oauth-ic">' + (isQQ ? 'Q' : '微') + '</span><span>' + escH(label) + '</span>'
      + '</button>'
      + '<div class="soc-oauth-note" id="' + (isQQ ? 'lgQQNote' : 'lgWechatNote') + '">' + (on ? '' : escH(st(note[0], note[1]))) + '</div>'
      + '</div>';
  }

  function loginSheetHtml() {
    var acct = !!(lg && lg.account && state.user);
    var u = state.user || {};
    var title = acct ? st('账号', 'Account') : st('登录 izyAether', 'Sign in to izyAether');
    var body = '';
    if (acct) {
      var nick = u.nickname || st('用户', 'User');
      var meta = methodText(u) + (u.phoneMasked ? ' · ' + u.phoneMasked : '');
      body = '<div class="soc-acct-sheet" id="lgAccountBox">'
        + '<div class="soc-acct-top">'
        +   '<span class="soc-av">' + escH(initialOf(nick)) + '</span>'
        +   '<div class="soc-acct-txt"><div class="soc-nick" id="lgAccountNick">' + escH(nick) + '</div><div class="soc-meta">' + escH(meta) + '</div></div>'
        + '</div>'
        + '<div class="soc-idrow"><span class="soc-idlabel">' + escH(st('我的 ID', 'My ID')) + '</span><code class="soc-idval" id="lgAccountId">' + escH(u.publicId || '') + '</code>'
        +   '<button class="soc-copy" id="lgCopyId" type="button">' + escH(st('复制', 'Copy')) + '</button></div>'
        + '<div class="soc-sheet-btns">'
        +   '<button class="soc-btn soc-btn-primary" id="lgGoSocial" type="button">' + escH(T('lib.social', st('好友与群组', 'Friends & groups'))) + '</button>'
        +   '<button class="soc-btn soc-btn-ghost" id="lgAccountLogout" type="button">' + escH(T('profile.logout', st('退出登录', 'Sign out'))) + '</button>'
        + '</div>'
        + srvBoxHtml()
        + '<div class="soc-err" id="lgErr" role="alert" hidden></div>'
        + '</div>';
    } else {
      var smsOn = smsEnabled();
      body = '<div class="soc-tabs" role="tablist" aria-label="' + escH(st('登录方式', 'Sign-in method')) + '">'
        + '<button class="soc-tab' + (lg.tab === 'login' ? ' on' : '') + '" id="lgTabLogin" role="tab" data-lgtab="login" type="button" aria-selected="' + (lg.tab === 'login' ? 'true' : 'false') + '">' + escH(st('登录', 'Sign in')) + '</button>'
        + '<button class="soc-tab' + (lg.tab === 'register' ? ' on' : '') + '" id="lgTabRegister" role="tab" data-lgtab="register" type="button" aria-selected="' + (lg.tab === 'register' ? 'true' : 'false') + '">' + escH(st('注册', 'Register')) + '</button>'
        + '<button class="soc-tab' + (lg.tab === 'sms' ? ' on' : '') + (smsOn ? '' : ' is-off') + '" id="lgTabSms" role="tab" data-lgtab="sms" type="button" aria-selected="' + (lg.tab === 'sms' ? 'true' : 'false') + '" aria-disabled="' + (smsOn ? 'false' : 'true') + '">' + escH(st('验证码登录', 'Code sign-in')) + '</button>'
        + '</div>'
        + '<div class="soc-smshint" id="lgSmsHint"' + (smsOn ? ' hidden' : '') + '>' + escH(st(SMS_OFF_HINT[0], SMS_OFF_HINT[1])) + '</div>'
        + '<div class="soc-field" id="lgPhoneRow"><label class="soc-label" for="lgPhone">' + escH(st('手机号', 'Phone')) + '</label>'
        +   '<input class="soc-input" id="lgPhone" type="tel" inputmode="numeric" autocomplete="tel" maxlength="11" placeholder="' + escH(st('11 位手机号', '11-digit phone number')) + '"></div>'
        + '<div class="soc-field" id="lgPassRow"' + (lg.tab === 'sms' ? ' hidden' : '') + '><label class="soc-label" for="lgPass">' + escH(st('密码', 'Password')) + '</label>'
        +   '<input class="soc-input" id="lgPass" type="password" autocomplete="current-password" maxlength="64" placeholder="' + escH(st('6~64 位密码', '6–64 characters')) + '"></div>'
        + '<div class="soc-field" id="lgNickRow"' + (lg.tab === 'register' ? '' : ' hidden') + '><label class="soc-label" for="lgNick">' + escH(st('昵称（选填）', 'Nickname (optional)')) + '</label>'
        +   '<input class="soc-input" id="lgNick" type="text" maxlength="24" autocomplete="nickname" placeholder="' + escH(st('不填则自动生成', 'Leave blank to auto-generate')) + '"></div>'
        + '<div class="soc-field" id="lgCodeRow"' + (lg.tab === 'sms' ? '' : ' hidden') + '><label class="soc-label" for="lgCode">' + escH(st('验证码', 'Code')) + '</label>'
        +   '<div class="soc-coderow">'
        +     '<input class="soc-input" id="lgCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="' + escH(st('6 位短信验证码', '6-digit SMS code')) + '">'
        +     '<button class="soc-btn soc-btn-ghost" id="lgSendCode" type="button">' + escH(st('发送验证码', 'Send code')) + '</button>'
        +   '</div></div>'
        + '<div class="soc-dev" id="lgSmsDev" hidden></div>'
        + '<div class="soc-err" id="lgErr" role="alert" hidden></div>'
        + '<button class="soc-btn soc-btn-primary soc-submit" id="lgSubmit" type="button">' + escH(submitLabel()) + '</button>'
        + '<div class="soc-or"><span>' + escH(st('或使用第三方账号', 'or continue with')) + '</span></div>'
        + '<div class="soc-oauth">' + oauthColHtml('qq') + oauthColHtml('wechat') + '</div>'
        + '<div class="soc-privacy" id="lgPrivacy">' + escH(st(
            '登录 / 好友 / 群组数据保存在你配置的服务器；网页本身只托管在 GitHub Pages；API Key 永不上传；组包分享仍可用文件。',
            'Sign-in, friends and groups live on the server you configure. This site is only hosted on GitHub Pages; API keys are never uploaded; pack sharing still works via files.'
          )) + '</div>'
        + srvBoxHtml();
    }
    return '<div class="sheet soc-sheet" id="socSheet" role="dialog" aria-modal="true" aria-label="' + escH(title) + '">'
      + '<div class="soc-sh"><div class="soc-sh-t" id="lgTitle">' + escH(title) + '</div><button class="soc-x" id="lgClose" type="button" aria-label="' + escH(st('关闭', 'Close')) + '">' + CLOSE_SVG + '</button></div>'
      + body
      + '</div>';
  }

  function closeLoginSheet() {
    if (lg && lg.timer) { try { clearInterval(lg.timer); } catch (e) { /* ignore */ } lg.timer = null; }
    var m = byId('socLoginMask');
    if (m) m.remove();
    if (lg) { lg.countdown = 0; lg.busy = false; lg.sending = false; }
  }

  function openLoginSheet(opts) {
    opts = opts || {};
    closeLoginSheet();
    try { if (typeof closeMask === 'function') closeMask(); } catch (e) { /* ignore */ }
    ['mmCoverMask', 'mmAppearMask'].forEach(function (id) { var el = byId(id); if (el) el.remove(); });
    lg = {
      tab: 'login',
      busy: false,
      sending: false,
      countdown: 0,
      timer: null,
      devCode: '',
      error: '',
      account: !!opts.account && !!state.user,
      from: opts.from || '',
      focusServer: !!opts.focusServer
    };
    var m = document.createElement('div');
    m.className = 'mask soc-mask';
    m.id = 'socLoginMask';
    m.innerHTML = loginSheetHtml();
    document.body.appendChild(m);
    bindLoginSheet(m);
  }

  function loginErrText(e, tab) {
    var c = (e && e.code) || '';
    var over = {};
    if (c === 'NOT_FOUND' || c === 'BAD_RESPONSE' || c === 'HTTP_404') {
      over = {
        NOT_FOUND: st('服务器未启用账号登录（版本过旧或地址填错），请检查服务器', 'This server does not support account sign-in (old version or wrong URL) — check the server'),
        BAD_RESPONSE: st('服务器未启用账号登录（版本过旧或地址填错），请检查服务器', 'This server does not support account sign-in (old version or wrong URL) — check the server'),
        HTTP_404: st('服务器未启用账号登录（版本过旧或地址填错），请检查服务器', 'This server does not support account sign-in (old version or wrong URL) — check the server')
      };
    }
    if (tab === 'sms') {
      over.CODE_EXPIRED = st('验证码已过期，请重新获取', 'Code expired — request a new one');
      over.TOO_MANY_TRIES = st('验证码错误次数过多，请重新获取', 'Too many wrong codes — request a new one');
    }
    return errText(e, over);
  }

  function showLoginErr(msg) {
    if (!lg) return;
    lg.error = String(msg || '');
    var el = byId('lgErr');
    if (el) {
      el.textContent = lg.error;
      el.hidden = !lg.error;
      if (lg.error) el.classList.add('show');
      else el.classList.remove('show');
    }
  }
  function clearLoginErr() {
    if (!lg) return;
    lg.error = '';
    var el = byId('lgErr');
    if (el) { el.textContent = ''; el.hidden = true; el.classList.remove('show'); }
  }
  function focusEl(id) {
    var el = byId(id);
    if (!el) return;
    try { el.focus(); } catch (e) { /* ignore */ }
  }
  function inputVal(id) {
    var el = byId(id);
    return el ? String(el.value == null ? '' : el.value) : '';
  }

  function setLoginBusy(on) {
    if (!lg) return;
    lg.busy = !!on;
    var b = byId('lgSubmit');
    if (b) { b.disabled = !!on; b.classList.toggle('is-busy', !!on); b.textContent = submitLabel(); }
    refreshSendBtn();
  }
  function refreshSendBtn() {
    var b = byId('lgSendCode');
    if (!b || !lg) return;
    if (lg.countdown > 0) {
      b.disabled = true;
      b.textContent = st('重新发送 (', 'Resend (') + lg.countdown + 's)';
    } else {
      b.disabled = !!lg.sending || !!lg.busy;
      b.textContent = st('发送验证码', 'Send code');
    }
  }
  function startSmsCountdown(sec) {
    if (!lg) return;
    lg.countdown = sec;
    if (lg.timer) { try { clearInterval(lg.timer); } catch (e) { /* ignore */ } lg.timer = null; }
    refreshSendBtn();
    lg.timer = setInterval(function () {
      if (!lg) return;
      lg.countdown = Math.max(0, lg.countdown - 1);
      if (lg.countdown <= 0) {
        if (lg.timer) { try { clearInterval(lg.timer); } catch (e) { /* ignore */ } lg.timer = null; }
      }
      refreshSendBtn();
    }, 1000);
  }

  function setLoginTab(tab) {
    if (!lg) return;
    if (tab === 'sms' && !smsEnabled()) {
      /* 未配置短信：不切 tab，只把提示亮出来（#lgSmsHint 通常已可见） */
      var hint0 = byId('lgSmsHint');
      if (hint0) hint0.hidden = false;
      return;
    }
    if (tab !== 'login' && tab !== 'register' && tab !== 'sms') tab = 'login';
    lg.tab = tab;
    clearLoginErr();
    [['lgTabLogin', 'login'], ['lgTabRegister', 'register'], ['lgTabSms', 'sms']].forEach(function (p) {
      var el = byId(p[0]);
      if (el) {
        el.classList.toggle('on', p[1] === tab);
        el.setAttribute('aria-selected', p[1] === tab ? 'true' : 'false');
      }
    });
    var passRow = byId('lgPassRow'); if (passRow) passRow.hidden = (tab === 'sms');
    var nickRow = byId('lgNickRow'); if (nickRow) nickRow.hidden = (tab !== 'register');
    var codeRow = byId('lgCodeRow'); if (codeRow) codeRow.hidden = (tab !== 'sms');
    var b = byId('lgSubmit'); if (b) b.textContent = submitLabel();
    refreshSendBtn();
  }

  function updateSrvUI() {
    var el = byId('lgSrv');
    if (el) {
      var on = !!state.base && state.conn === 'ok';
      el.classList.toggle('on', on);
      el.innerHTML = '<i class="soc-dot"></i><span>' + escH(srvStatusText()) + '</span>';
    }
    var legacy = byId('lgLegacy');
    if (legacy) legacy.hidden = !state.legacyServer;
  }

  function updateLoginProviderUI() {
    if (!lg) return;
    var smsOn = smsEnabled();
    var tSms = byId('lgTabSms');
    if (tSms) {
      tSms.classList.toggle('is-off', !smsOn);
      tSms.setAttribute('aria-disabled', smsOn ? 'false' : 'true');
    }
    var hint = byId('lgSmsHint');
    if (hint) hint.hidden = smsOn;
    var qqOn = !!(state.providers && state.providers.qq);
    var wxOn = !!(state.providers && state.providers.wechat);
    var qq = byId('lgQQ');
    if (qq) { qq.classList.toggle('is-off', !qqOn); qq.setAttribute('aria-disabled', qqOn ? 'false' : 'true'); }
    var wx = byId('lgWechat');
    if (wx) { wx.classList.toggle('is-off', !wxOn); wx.setAttribute('aria-disabled', wxOn ? 'false' : 'true'); }
    var qn = byId('lgQQNote'); if (qn) qn.textContent = qqOn ? '' : st(QQ_NOTE[0], QQ_NOTE[1]);
    var wn = byId('lgWechatNote'); if (wn) wn.textContent = wxOn ? '' : st(WX_NOTE[0], WX_NOTE[1]);
    updateSrvUI();
    if (!smsOn && lg.tab === 'sms') setLoginTab('login');
    if (lg.error && state.base && state.conn === 'ok' && /未连接服务器|Server not connected/.test(lg.error)) clearLoginErr();
  }
  async function refreshLoginProviderUI() {
    if (!byId('socLoginMask')) return;
    if (!state.providersKnown || Date.now() - state.providersTriedAt > 5000) {
      try { await loadProviders(); } catch (e) { /* ignore */ }
    }
    if (!byId('socLoginMask')) return;
    updateLoginProviderUI();
  }

  async function sendSmsCode() {
    if (!lg || lg.sending || lg.countdown > 0) return;
    clearLoginErr();
    var phone = inputVal('lgPhone').trim();
    if (!phone) { showLoginErr(st('请输入手机号', 'Enter your phone number')); focusEl('lgPhone'); return; }
    if (!PHONE_RE.test(phone)) { showLoginErr(st('手机号格式不正确（需 11 位大陆手机号）', 'Invalid phone number (11 digits, mainland China)')); focusEl('lgPhone'); return; }
    lg.sending = true;
    refreshSendBtn();
    try {
      var j = await apiSmsSend(phone);
      if (j && j.devCode) {
        lg.devCode = String(j.devCode);
        var dev = byId('lgSmsDev');
        if (dev) {
          dev.hidden = false;
          dev.textContent = st('演示验证码：', 'Demo code: ') + lg.devCode + st('（未接短信服务）', ' (SMS not connected)');
        }
        var codeEl = byId('lgCode');
        if (codeEl && !codeEl.value) codeEl.value = lg.devCode;   /* 演示模式自动填入，可改 */
      } else {
        var dev2 = byId('lgSmsDev'); if (dev2) dev2.hidden = true;
      }
      showToast(st('验证码已发送', 'Code sent'));
      startSmsCountdown(SMS_COOLDOWN);
    } catch (e) {
      var kind = handleApiError(e);
      if (kind === 'offline') { updateSrvUI(); maybeRerender(); }
      showLoginErr(errText(e, {
        SMS_NOT_CONFIGURED: st('短信服务未配置，请用手机号+密码登录', 'SMS is not configured — use phone + password'),
        TOO_FREQUENT: st('发送太频繁，请 60 秒后再试', 'Too frequent — wait 60 seconds')
      }));
    } finally {
      if (lg) lg.sending = false;
      refreshSendBtn();
    }
  }

  async function submitLogin() {
    if (!lg || lg.busy) return;
    clearLoginErr();
    var tab = lg.tab;
    if (tab === 'sms' && !smsEnabled()) {
      setLoginTab('login');
      showLoginErr(st(SMS_OFF_HINT[0], SMS_OFF_HINT[1]));
      return;
    }
    var phone = inputVal('lgPhone').trim();
    var pass = inputVal('lgPass');
    var nick = trimNick(inputVal('lgNick'));
    var code = inputVal('lgCode').trim();
    if (!phone) { showLoginErr(st('请输入手机号', 'Enter your phone number')); focusEl('lgPhone'); return; }
    if (!PHONE_RE.test(phone)) { showLoginErr(st('手机号格式不正确（需 11 位大陆手机号）', 'Invalid phone number (11 digits, mainland China)')); focusEl('lgPhone'); return; }
    if (tab === 'login' || tab === 'register') {
      if (!pass) { showLoginErr(st('请输入密码', 'Enter your password')); focusEl('lgPass'); return; }
      if (pass.length < 6 || pass.length > 64) { showLoginErr(st('密码需 6~64 位', 'Password must be 6–64 characters')); focusEl('lgPass'); return; }
    }
    if (tab === 'register' && nick && charLen(nick) > 24) {
      showLoginErr(st('昵称最多 24 个字符', 'Nickname must be 24 characters or fewer')); focusEl('lgNick'); return;
    }
    if (tab === 'sms') {
      if (!code) { showLoginErr(st('请输入验证码', 'Enter the verification code')); focusEl('lgCode'); return; }
      if (!SMS_CODE_RE.test(code)) { showLoginErr(st('验证码格式不正确（6 位数字）', 'Invalid code format (6 digits)')); focusEl('lgCode'); return; }
    }
    setLoginBusy(true);
    try {
      if (tab === 'login') {
        await apiLogin(phone, pass);
        afterLoginSuccess(st('已登录', 'Signed in'));
      } else if (tab === 'register') {
        await apiRegister(phone, pass, nick);
        afterLoginSuccess(st('已注册并登录', 'Registered & signed in'));
      } else {
        await apiSmsLogin(phone, code, nick);
        afterLoginSuccess(st('已登录', 'Signed in'));
      }
    } catch (e) {
      setLoginBusy(false);
      if (e && (e.code === 'NETWORK' || e.code === 'TIMEOUT' || !e.status)) {
        state.conn = 'down';
        state.lastError = e;
        updateSrvUI();
        maybeRerender();
      }
      showLoginErr(loginErrText(e, tab));
      if (e && e.code === 'BAD_CREDENTIALS') focusEl('lgPass');
      if (e && (e.code === 'BAD_CODE' || e.code === 'CODE_EXPIRED')) focusEl('lgCode');
    }
  }

  async function onOAuthClick(provider) {
    clearLoginErr();
    if (!lg || lg.busy) return;
    var ok = await oauthStart(provider);
    if (ok) return;
    var on = !!(state.providers && state.providers[provider]);
    if (!on) {
      showLoginErr(provider === 'qq'
        ? st('QQ 登录未配置（需 QQ互联 AppID/AppKey）', 'QQ sign-in is not configured (needs QQ Connect AppID/AppKey)')
        : st('微信登录未配置（需微信开放平台 AppID/AppSecret）', 'WeChat sign-in is not configured (needs WeChat Open Platform AppID/AppSecret)'));
    } else if (!state.base) {
      showLoginErr(st('未连接服务器，请先填写服务器地址并点「连接」', 'Server not connected — enter the server URL and tap Connect'));
    }
  }

  async function saveServerFromSheet() {
    var inp = byId('lgServerInput');
    var raw = inp ? inp.value : '';
    var btn = byId('lgServerSave');
    clearLoginErr();
    setBtnBusy('lgServerSave', true, st('连接中…', 'Connecting…'));
    var res;
    try { res = await setServer(raw); } catch (e) { res = { ok: false, error: e }; }
    setBtnBusy('lgServerSave', false);
    if (res && res.ok) {
      if (inp) inp.value = state.base || normalizeBase(raw);
      updateSrvUI();
      updateLoginProviderUI();
      showToast(st('已连接服务器', 'Server connected'));
      if (lg && lg.account) {
        if (state.auth !== 'ok') {
          closeLoginSheet();
          maybeRerender();
          if (isFriendsPage()) { rerenderWhenReady(true); }
        } else {
          maybeRerender();
        }
      } else {
        maybeRerender();
        if (state.conn === 'ok' && state.auth === 'ok' && isFriendsPage() && !state.loading) loadSocial();
      }
    } else {
      updateSrvUI();
      var msg = res && res.error ? errText(res.error) : st('无法连接该服务器，请检查地址和服务器是否在运行', 'Cannot reach that server — check the URL and that the server is running');
      showLoginErr(msg);
    }
  }

  function bindLoginSheet(m) {
    var on = function (id, fn) { var el = byId(id); if (el) el.onclick = fn; };
    on('lgClose', function () { closeLoginSheet(); });
    m.onclick = function (e) { if (e.target === m) closeLoginSheet(); };
    /* 服务器输入（登录模式与账号模式共用） */
    var srvIn = byId('lgServerInput');
    if (srvIn) {
      srvIn.addEventListener('input', function () { state.serverDraft = srvIn.value; });
      srvIn.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.keyCode === 13) { ev.preventDefault(); saveServerFromSheet(); }
      });
    }
    on('lgServerSave', saveServerFromSheet);

    if (lg.account) {
      on('lgGoSocial', function () {
        closeLoginSheet();
        if (isFriendsPage()) { rerenderWhenReady(true); if (state.auth === 'ok' && !state.loading) loadSocial(); }
        else go('mine/friends');
      });
      on('lgAccountLogout', function () { closeLoginSheet(); confirmLogout(); });
      on('lgCopyId', function () { copyWithToast((state.user && state.user.publicId) || '', st('ID 已复制', 'ID copied')); });
      if (state.conn !== 'ok') {
        showLoginErr(st('未连接服务器：请先填写服务器地址并点「连接」', 'Server not connected — enter the server URL and tap Connect'));
        if (lg.focusServer && srvIn) { try { srvIn.focus(); } catch (e) { /* ignore */ } }
      }
      return;
    }

    [['lgTabLogin', 'login'], ['lgTabRegister', 'register'], ['lgTabSms', 'sms']].forEach(function (p) {
      var el = byId(p[0]);
      if (el) el.onclick = function () { setLoginTab(p[1]); };
    });
    ['lgPhone', 'lgPass', 'lgNick', 'lgCode'].forEach(function (id) {
      var el = byId(id);
      if (!el) return;
      el.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.keyCode === 13) { ev.preventDefault(); submitLogin(); }
      });
      el.addEventListener('input', function () { if (lg && lg.error) clearLoginErr(); });
    });
    on('lgSubmit', submitLogin);
    on('lgSendCode', sendSmsCode);
    on('lgQQ', function () { onOAuthClick('qq'); });
    on('lgWechat', function () { onOAuthClick('wechat'); });

    if (state.conn !== 'ok') {
      showLoginErr(st('未连接服务器：请先填写服务器地址并点「连接」', 'Server not connected — enter the server URL and tap Connect'));
      if (lg.focusServer && srvIn) { try { srvIn.focus(); } catch (e) { /* ignore */ } }
    }
    refreshLoginProviderUI();
  }

  function afterLoginSuccess(msg) {
    closeLoginSheet();
    state.lastError = null;
    state.oauthError = '';
    state.addMsg = null;
    state.groupMsg = null;
    state.autoPending = true;
    showToast(msg);
    if (isFriendsPage()) {
      state.autoPending = false;
      rerenderWhenReady(true);
      if (state.auth === 'ok' && !state.loading) loadSocial();
    } else {
      go('mine/friends');
    }
  }

  /* 全局 Esc：只关我们自己的弹层 */
  document.addEventListener('keydown', function (ev) {
    if ((ev.key === 'Escape' || ev.keyCode === 27) && byId('socLoginMask')) {
      ev.preventDefault();
      closeLoginSheet();
    }
  });

  /* ══════════════════════════════════════════════════════════════
   * ① 我的页：包装 viewMine / bindMine（只注入「账号」组，原行/ID 不动）
   * ══════════════════════════════════════════════════════════════ */
  function mineBlockHtml() {
    var logged = !!(state.token && state.user);
    var pending = !!(state.token && !state.user && (state.auth === 'pending' || state.auth === 'unreachable'));
    var down = state.conn === 'down' || state.auth === 'unreachable';
    var srvHint = down
      ? '<div class="mm-div"></div><div class="mm-drow soc-mine-hint" id="mmSrvHintRow" role="button" tabindex="0"><span class="mm-dcol"><b>' + escH(st('未连接服务器 · 去设置', 'Server offline · Settings')) + '</b><i>' + escH(st('点这里检查服务器地址；好友与群组暂不可用', 'Tap to check the server URL; friends & groups are unavailable')) + '</i></span>' + CHEV + '</div>'
      : '';
    if (logged) {
      var u = state.user || {};
      var nick = u.nickname || st('用户', 'User');
      var meta = methodText(u) + (u.phoneMasked ? ' · ' + u.phoneMasked : '');
      return '<div class="mm-gt">' + escH(st('账号', 'Account')) + '</div>'
        + '<div class="mm-card soc-mine-card">'
        +   '<div class="mm-drow soc-mine-acct" id="mmAccountRow" role="button" tabindex="0">'
        +     '<span class="soc-av soc-mine-av">' + escH(initialOf(nick)) + '</span>'
        +     '<span class="mm-dcol soc-mine-col"><b>' + escH(nick) + '</b><i>' + escH(meta) + '</i><i class="soc-mine-idline">' + escH(st('我的 ID：', 'My ID: ')) + '<span class="soc-mine-idv">' + escH(u.publicId || '') + '</span></i></span>'
        +     CHEV
        +   '</div>'
        +   '<div class="mm-div"></div>'
        +   '<div class="mm-drow" id="mmSocialRow" role="button" tabindex="0"><span class="mm-dcol"><b>' + escH(T('lib.social', st('好友与群组', 'Friends & groups'))) + '</b><i>' + escH(st('加好友、建群、互传组包', 'Add friends, create groups, exchange packs')) + '</i></span>' + CHEV + '</div>'
        +   srvHint
        +   '<div class="mm-div"></div>'
        +   '<div class="mm-drow" id="mmLogoutRow" role="button" tabindex="0"><span class="mm-dcol"><b>' + escH(T('profile.logout', st('退出登录', 'Sign out'))) + '</b><i>' + escH(st('退出后需重新登录；本机锦囊与 Key 不受影响', 'You will need to sign in again; local prompts & keys stay')) + '</i></span>' + CHEV + '</div>'
        + '</div>';
    }
    var sub = pending
      ? st('正在验证登录状态…', 'Verifying your session…')
      : st('登录后可加好友、建群、互传组包', 'Sign in to add friends, create groups and exchange packs');
    return '<div class="mm-gt">' + escH(st('账号', 'Account')) + '</div>'
      + '<div class="mm-card soc-mine-card">'
      +   '<div class="mm-drow" id="mmLoginRow" role="button" tabindex="0"><span class="mm-dcol"><b>' + escH(st('登录 / 注册', 'Sign in / Register')) + '</b><i>' + escH(sub) + '</i></span>' + CHEV + '</div>'
      +   '<div class="mm-div"></div>'
      +   '<div class="mm-row" id="mmSocialRow" role="button" tabindex="0"><span class="mm-rl">' + escH(T('lib.social', st('好友与群组', 'Friends & groups'))) + '</span><span class="mm-val">' + escH(st('登录后可用', 'Sign in to use')) + '</span>' + CHEV + '</div>'
      +   srvHint
      + '</div>';
  }

  var origViewMine = window.viewMine;
  window.viewMine = function () {
    var html = '';
    try { html = (typeof origViewMine === 'function') ? String(origViewMine() || '') : ''; } catch (e) { html = ''; }
    var block = '';
    try { block = '<div id="socMineAccount">' + mineBlockHtml() + '</div>'; } catch (e) { block = ''; }
    if (!block) return html;
    if (html.indexOf('<div class="mm-body">') >= 0) {
      return html.replace('<div class="mm-body">', '<div class="mm-body">' + block);
    }
    /* 兜底：my_mine.js 结构变化时，插到第一个分组标题前；再不行就拼在末尾 */
    if (/<div class="mm-gt"/.test(html)) return html.replace(/<div class="mm-gt"/, block + '<div class="mm-gt"');
    return html + block;
  };

  var origBindMine = window.bindMine;
  window.bindMine = function () {
    try { if (typeof origBindMine === 'function') origBindMine(); } catch (e) { /* 原页面绑定失败也继续绑我们的 */ }
    var on = function (id, fn) { var el = byId(id); if (el) el.onclick = fn; };
    on('mmLoginRow', function () { openLoginSheet({ from: 'mine' }); });
    on('mmSocialRow', function () {
      if (isFriendsPage()) { rerenderWhenReady(true); if (state.auth === 'ok' && !state.loading) loadSocial(); }
      else go('mine/friends');
    });
    on('mmAccountRow', function () { openLoginSheet({ from: 'mine', account: true }); });
    on('mmLogoutRow', confirmLogout);
    on('mmSrvHintRow', function () { openLoginSheet({ from: 'mine', focusServer: true }); });
  };

  /* ══════════════════════════════════════════════════════════════
   * ② 好友与群组页：SCREENS.friends / bindFriends
   * ══════════════════════════════════════════════════════════════ */
  function stateName() {
    if (state.conn === 'unknown') return 'connecting';
    if (state.conn !== 'ok' || state.auth === 'unreachable') return 'offline';
    if (state.auth === 'pending') return 'verifying';
    if (state.auth !== 'ok' || !state.user) return 'gate';
    return 'signedin';
  }

  function inlineMsgHtml(id, msg) {
    if (!msg || !msg.text) return '<div class="soc-inline-msg" id="' + id + '" role="status" hidden></div>';
    return '<div class="soc-inline-msg ' + (msg.kind === 'err' ? 'err' : 'ok') + '" id="' + id + '" role="status">' + escH(msg.text) + '</div>';
  }

  function skeletonHtml() {
    return '<div id="socSkeleton">'
      + '<div class="soc-gt"><span class="soc-skel sk-t"></span></div>'
      + '<div class="soc-card soc-pad"><div class="soc-skel sk-row"></div><div class="soc-skel sk-row short"></div></div>'
      + '<div class="soc-gt"><span class="soc-skel sk-t"></span></div>'
      + '<div class="soc-card soc-pad"><div class="soc-skel sk-row"></div><div class="soc-skel sk-row short"></div><div class="soc-skel sk-row"></div></div>'
      + '<div class="soc-skel-note">' + escH(st('正在加载好友与群组…', 'Loading friends & groups…')) + '</div>'
      + '</div>';
  }

  function connectingHtml() {
    return '<div class="soc-card soc-state" id="socConnecting">'
      + '<div class="soc-spin"></div>'
      + '<div class="soc-state-t">' + escH(st('正在连接服务器…', 'Connecting to the server…')) + '</div>'
      + '<div class="soc-state-s">' + escH(st('正在探测你配置的服务器地址', 'Checking the configured server URL')) + '</div>'
      + '</div>';
  }
  function verifyingHtml() {
    return '<div class="soc-card soc-state" id="socVerifying">'
      + '<div class="soc-spin"></div>'
      + '<div class="soc-state-t">' + escH(st('正在验证登录状态…', 'Verifying your session…')) + '</div>'
      + '<div class="soc-state-s">' + escH(st('正在向服务器确认你的账号', 'Confirming your account with the server')) + '</div>'
      + '</div>';
  }

  function offlineSub() {
    if (state.auth === 'unreachable' && state.token) {
      return st('已保留登录状态，但连不上服务器。请检查服务器地址或稍后重试。', 'Your session is kept, but the server is unreachable. Check the server URL or retry shortly.');
    }
    return st('好友与群组需要连接到 izyAether 服务器。请确认服务器已启动，或填写你自建 / 局域网 / 公网地址。', 'Friends & groups need the izyAether server. Make sure it is running, or enter your self-hosted / LAN / public URL.');
  }

  function offlineHtml() {
    var oauthBanner = state.oauthError ? '<div class="soc-banner err" id="socAuthErr">' + escH(state.oauthError) + '</div>' : '';
    return '<div class="soc-card soc-state" id="socOffline">'
      + '<div class="soc-state-ic">' + CLOUD_OFF_SVG + '</div>'
      + '<div class="soc-state-t">' + escH(st('未连接服务器', 'Server not connected')) + '</div>'
      + '<div class="soc-state-s">' + escH(offlineSub()) + '</div>'
      + srvBoxHtml().replace('id="lgSrv"', 'id="socSrvLine"').replace('id="lgServerInput"', 'id="socServerInput"').replace('id="lgServerSave"', 'id="socServerSave"').replace('id="lgLegacy"', 'id="socLegacy"')
      + '<div class="soc-inline-msg" id="socSrvMsg" role="status" hidden></div>'
      + '<div class="soc-state-row"><button class="soc-btn soc-btn-ghost" id="socRetry" type="button">' + escH(st('重试连接', 'Retry')) + '</button></div>'
      + oauthBanner
      + '<div class="soc-offline-note"><b>' + escH(st('连上服务器后即可登录、加好友、建群', 'Once connected: sign in, add friends, create groups')) + '</b>'
      +   '<span>' + escH(st('网页版不再只是说明页；填好服务器地址点「连接」，即可用手机号 / 短信 / QQ / 微信登录，加好友、建群、互传组包。', 'The web version is no longer just a help page. Connect a server to sign in (phone / SMS / QQ / WeChat), add friends, create groups and exchange packs.')) + '</span></div>'
      + '<div class="soc-offline-note"><b>' + escH(st('组包互传 / 扫码仍可用', 'Pack sharing / QR still work')) + '</b>'
      +   '<span>' + escH(st('即使暂时不连服务器，也可以用组包文件互传：多选分享导出组包 / 导入组包；也可继续在 App 内扫码互传。', 'Even offline, pack files still work: export a pack via multi-select share or import a pack; QR sharing in the App still works too.')) + '</span>'
      +   '<span class="soc-offline-old">' + escH(T('web.friends.note', st('网页版不连服务器，好友与群组请在 App 内使用；也可以用组包文件互传', 'The web version has no server; use Friends & Groups in the app. You can also share with pack files.'))) + '</span></div>'
      + '<div class="soc-state-row">'
      +   '<button class="soc-btn soc-btn-ghost" id="mmFrGo" type="button">' + escH(T('tab.library', st('锦囊', 'Library'))) + ' · ' + escH(T('lib.sel', st('多选分享', 'Select to share'))) + '</button>'
      +   '<button class="soc-btn soc-btn-ghost" id="mmFrPack" type="button">' + escH(T('pack.import', st('导入组包', 'Import a pack'))) + '</button>'
      + '</div>'
      + '</div>';
  }

  function gateHtml() {
    var feats = [
      [st('用 8 位 ID 加好友', 'Add friends by 8-character ID'), st('输入对方 ID 发请求，对方同意即成为好友', 'Send a request by ID; you become friends once accepted')],
      [st('建群 / 邀请码进群', 'Create groups / join by invite code'), st('建群后把 6 位邀请码发给好友；群主可解散，成员可退出', 'Share the 6-character invite code; owners can dissolve, members can leave')],
      [st('组包互传', 'Exchange prompt packs'), st('好友、群组内分享组包；也仍可用组包文件互传', 'Share packs with friends and groups; file-based pack sharing still works')]
    ];
    return '<div class="soc-card soc-hero" id="socGate">'
      + '<div class="soc-hero-ic">' + USERS_SVG + '</div>'
      + '<div class="soc-hero-t">' + escH(st('登录后即可加好友、建群', 'Sign in to add friends and create groups')) + '</div>'
      + '<div class="soc-hero-s">' + escH(T('lib.social.sub', st('用 8 位 ID 加好友、建群、互传组包', 'Add friends by ID, create groups, exchange packs'))) + '</div>'
      + (state.oauthError ? '<div class="soc-banner err" id="socAuthErr">' + escH(state.oauthError) + '</div>' : '')
      + '<div class="soc-feat">'
      +   feats.map(function (f) {
            return '<div class="soc-feat-row"><span class="soc-feat-ck">' + CHECK_SVG + '</span><span class="soc-feat-txt"><b>' + escH(f[0]) + '</b><span>' + escH(f[1]) + '</span></span></div>';
          }).join('')
      + '</div>'
      + '<button class="soc-btn soc-btn-primary soc-hero-btn" id="socLoginBtn" type="button">' + escH(st('登录 / 注册', 'Sign in / Register')) + '</button>'
      + '<div class="soc-srvline on" id="socSrvLine"><i class="soc-dot"></i><span>' + escH(srvStatusText()) + '</span></div>'
      + '<div class="soc-feat-note">' + escH(st('好友、群组与账号保存在你配置的服务器；API Key 永不上传。组包文件互传 / App 扫码互传仍可用。', 'Friends, groups and accounts live on your configured server; API keys are never uploaded. Pack files / App QR sharing still work.')) + '</div>'
      + '</div>';
  }

  function accountCardHtml() {
    var u = state.user || {};
    var nick = u.nickname || st('用户', 'User');
    var meta = methodText(u) + (u.phoneMasked ? ' · ' + u.phoneMasked : '');
    return '<div class="soc-card soc-account" id="socAccount">'
      + '<div class="soc-acct-top">'
      +   '<span class="soc-av">' + escH(initialOf(nick)) + '</span>'
      +   '<div class="soc-acct-txt"><div class="soc-nick" id="socNick">' + escH(nick) + '</div><div class="soc-meta" id="socMeta">' + escH(meta) + '</div></div>'
      +   '<button class="soc-logout" id="socLogout" type="button">' + escH(T('profile.logout', st('退出登录', 'Sign out'))) + '</button>'
      + '</div>'
      + '<div class="soc-idrow"><span class="soc-idlabel">' + escH(st('我的 ID', 'My ID')) + '</span><code class="soc-idval" id="socMyId">' + escH(u.publicId || '') + '</code>'
      +   '<button class="soc-copy" id="socCopyId" type="button">' + escH(st('复制', 'Copy')) + '</button></div>'
      + '<div class="soc-srvline on" id="socSrvLine"><i class="soc-dot"></i><span>' + escH(srvStatusText()) + '</span></div>'
      + '</div>';
  }

  function addFriendCardHtml() {
    var outN = (state.data.outgoing || []).length;
    var incN = (state.data.incoming || []).length;
    var outHtml = (outN > 0 && incN === 0)
      ? '<div class="soc-outgoing" id="socOutgoingNote">' + escH(st('已发送 ' + outN + ' 条好友请求，等待对方同意', outN + ' friend request(s) sent — waiting for approval')) + '</div>'
      : '';
    return '<div class="soc-gt">' + escH(st('加好友', 'Add a friend')) + '</div>'
      + '<div class="soc-card soc-pad" id="socAddCard">'
      +   '<div class="soc-formrow">'
      +     '<input class="soc-input" id="socAddId" type="text" inputmode="text" autocomplete="off" spellcheck="false" autocapitalize="characters" maxlength="12" placeholder="' + escH(st('输入对方 8 位 ID，如 ABCD-EFGH', 'Enter their 8-character ID, e.g. ABCD-EFGH')) + '" value="' + escH(state.addDraft || '') + '">'
      +     '<button class="soc-btn soc-btn-primary" id="socAddBtn" type="button">' + escH(st('添加', 'Add')) + '</button>'
      +   '</div>'
      +   '<div class="soc-hint">' + escH(st('对方同意后即成为好友；对方也可以先用你的 ID 加你。', 'You become friends once they accept; they can also add you by your ID first.')) + '</div>'
      +   inlineMsgHtml('socAddMsg', state.addMsg)
      +   outHtml
      + '</div>';
  }

  function requestsCardHtml() {
    var inc = state.data.incoming || [];
    if (!inc.length) return '';
    var outN = (state.data.outgoing || []).length;
    return '<div class="soc-gt">' + escH(st('好友请求', 'Friend requests')) + ' <span class="soc-count">' + inc.length + '</span></div>'
      + '<div class="soc-card soc-pad" id="socReqCard">'
      +   inc.map(function (r) {
            var u = (r && r.user) || {};
            var name = u.nickname || st('用户', 'User');
            var pid = u.publicId || '';
            return '<div class="soc-req" data-req-id="' + escH(r.id) + '">'
              + '<span class="soc-av sm">' + escH(initialOf(name)) + '</span>'
              + '<div class="soc-row-txt"><b>' + escH(name) + '</b><i>' + escH(pid) + '</i></div>'
              + '<div class="soc-req-btns">'
              +   '<button class="soc-btn soc-btn-primary soc-btn-sm" data-soc-accept="' + escH(r.id) + '" type="button">' + escH(st('同意', 'Accept')) + '</button>'
              +   '<button class="soc-btn soc-btn-ghost soc-btn-sm" data-soc-decline="' + escH(r.id) + '" type="button">' + escH(st('拒绝', 'Decline')) + '</button>'
              + '</div></div>';
          }).join('')
      +   (outN > 0 ? '<div class="soc-outgoing">' + escH(st('已发送 ' + outN + ' 条待同意', outN + ' sent · waiting for approval')) + '</div>' : '')
      + '</div>';
  }

  function friendsCardHtml() {
    var fr = state.data.friends || [];
    var rows = fr.map(function (u) {
      var name = (u && u.nickname) || st('用户', 'User');
      var pid = (u && u.publicId) || '';
      return '<div class="soc-row soc-frow">'
        + '<span class="soc-av sm">' + escH(initialOf(name)) + '</span>'
        + '<div class="soc-row-txt"><b>' + escH(name) + '</b><i>' + escH(pid) + '</i></div>'
        + '<button class="soc-copy soc-copy-sm" data-soc-copy-id="' + escH(pid) + '" type="button" aria-label="' + escH(st('复制 ID', 'Copy ID')) + '">' + escH(st('复制 ID', 'Copy ID')) + '</button>'
        + '</div>';
    }).join('');
    return '<div class="soc-gt">' + escH(st('好友', 'Friends')) + ' <span class="soc-count" id="socFriendCount">' + fr.length + '</span></div>'
      + '<div class="soc-card soc-pad" id="socFriendCard">'
      +   '<div class="soc-list" id="socFriendList">'
      +     (fr.length ? rows : '<div class="soc-empty" id="socFriendEmpty">' + escH(st('还没有好友，先加一个吧', 'No friends yet — add one above')) + '</div>')
      +   '</div>'
      + '</div>';
  }

  function membersHtml(g) {
    var id = g.id || '';
    var err = state.memberErr && state.memberErr[id];
    var loading = !!(state.memberLoading && state.memberLoading[id]);
    var list = state.memberCache && state.memberCache[id];
    var inner;
    if (loading) {
      inner = '<div class="soc-members-loading"><span class="soc-spin sm"></span>' + escH(st('正在加载成员…', 'Loading members…')) + '</div>';
    } else if (err) {
      inner = '<div class="soc-members-err">' + escH(err) + '</div>';
    } else if (!list) {
      inner = '<div class="soc-members-loading">' + escH(st('正在加载成员…', 'Loading members…')) + '</div>';
    } else if (!list.length) {
      inner = '<div class="soc-empty sm">' + escH(st('暂无成员', 'No members')) + '</div>';
    } else {
      inner = list.map(function (m) {
        var name = (m && (m.nickname || m.name)) || st('成员', 'Member');
        var pid = (m && m.publicId) || '';
        var isOwner = !!(m && (m.isOwner || m.role === 'owner' || (g.ownerId && m.id === g.ownerId)));
        return '<div class="soc-mrow">'
          + '<span class="soc-av xs">' + escH(initialOf(name)) + '</span>'
          + '<div class="soc-row-txt"><b>' + escH(name) + (isOwner ? '<span class="soc-owner soc-owner-sm">' + escH(st('群主', 'Owner')) + '</span>' : '') + '</b><i>' + escH(pid) + '</i></div>'
          + '</div>';
      }).join('');
    }
    return '<div class="soc-members" data-soc-members="' + escH(id) + '">' + inner + '</div>';
  }

  function groupRowHtml(g) {
    var id = (g && g.id) || '';
    var name = (g && g.name) || st('未命名群', 'Unnamed group');
    var isOwner = !!(g && g.isOwner);
    var code = (g && g.inviteCode) || '';
    var count = (g && g.memberCount != null) ? g.memberCount : 0;
    var open = !!(state.openGroups && state.openGroups[id]);
    var ownerMeta = (!isOwner && g && g.ownerName) ? ' · ' + st('群主：', 'Owner: ') + g.ownerName : '';
    return '<div class="soc-group' + (open ? ' open' : '') + '" data-group-id="' + escH(id) + '">'
      + '<div class="soc-grow-top">'
      +   '<div class="soc-grow-name"><b>' + escH(name) + '</b>' + (isOwner ? '<span class="soc-owner">' + escH(st('群主', 'Owner')) + '</span>' : '') + '</div>'
      +   '<div class="soc-grow-meta">' + escH(st('成员 ', 'Members ')) + escH(String(count)) + escH(ownerMeta) + '</div>'
      + '</div>'
      + '<div class="soc-grow-code"><span>' + escH(st('邀请码', 'Invite code')) + '</span><code>' + escH(code) + '</code>'
      +   '<button class="soc-copy soc-copy-sm" data-soc-copy-code="' + escH(code) + '" type="button">' + escH(st('复制', 'Copy')) + '</button></div>'
      + '<div class="soc-grow-acts">'
      +   '<button class="soc-btn soc-btn-ghost soc-btn-sm" data-soc-members-btn="' + escH(id) + '" type="button" aria-expanded="' + (open ? 'true' : 'false') + '">' + escH(open ? st('收起成员', 'Hide members') : st('查看成员', 'View members')) + '</button>'
      +   (isOwner
            ? '<button class="soc-btn soc-btn-warn soc-btn-sm" data-soc-dissolve="' + escH(id) + '" type="button">' + escH(st('解散', 'Dissolve')) + '</button>'
            : '<button class="soc-btn soc-btn-ghost soc-btn-sm" data-soc-leave="' + escH(id) + '" type="button">' + escH(st('退出', 'Leave')) + '</button>')
      + '</div>'
      + (open ? membersHtml(g) : '')
      + '</div>';
  }

  function groupsCardHtml() {
    var gs = state.data.groups || [];
    return '<div class="soc-gt">' + escH(st('群组', 'Groups')) + ' <span class="soc-count" id="socGroupCount">' + gs.length + '</span></div>'
      + '<div class="soc-card soc-pad" id="socGroupCard">'
      +   '<div class="soc-formrow">'
      +     '<input class="soc-input" id="socGroupName" type="text" maxlength="30" autocomplete="off" placeholder="' + escH(st('群名称（1~30 字）', 'Group name (1–30 chars)')) + '" value="' + escH(state.groupNameDraft || '') + '">'
      +     '<button class="soc-btn soc-btn-primary" id="socGroupCreate" type="button">' + escH(st('建群', 'Create')) + '</button>'
      +   '</div>'
      +   '<div class="soc-formrow">'
      +     '<input class="soc-input" id="socJoinCode" type="text" maxlength="8" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="' + escH(st('输入 6 位邀请码', 'Enter 6-character invite code')) + '" value="' + escH(state.joinDraft || '') + '">'
      +     '<button class="soc-btn soc-btn-ghost" id="socJoinBtn" type="button">' + escH(st('加入', 'Join')) + '</button>'
      +   '</div>'
      +   inlineMsgHtml('socGroupMsg', state.groupMsg)
      +   '<div class="soc-div"></div>'
      +   '<div class="soc-sublabel">' + escH(st('我的群组', 'My groups')) + '</div>'
      +   '<div class="soc-list" id="socGroupList">'
      +     (gs.length ? gs.map(groupRowHtml).join('') : '<div class="soc-empty" id="socGroupEmpty">' + escH(st('还没有群，建一个或输入邀请码加入', 'No groups yet — create one or join with an invite code')) + '</div>')
      +   '</div>'
      + '</div>';
  }

  function loggedInHtml() {
    var d = state.data;
    var html = accountCardHtml();
    if (d.error) {
      html += '<div class="soc-banner err" id="socDataErr"><span class="soc-banner-txt">' + escH(d.error) + '</span>'
        + '<button class="soc-btn soc-btn-ghost soc-btn-sm" id="socDataRetry" type="button">' + escH(st('重试', 'Retry')) + '</button></div>';
    }
    if (state.oauthError) {
      html += '<div class="soc-banner err" id="socAuthErr">' + escH(state.oauthError) + '</div>';
    }
    if (!d.loaded) {
      if (!d.error) html += skeletonHtml();
      return html;
    }
    html += addFriendCardHtml();
    html += requestsCardHtml();
    html += friendsCardHtml();
    html += groupsCardHtml();
    return html;
  }

  function friendsBodyHtml() {
    var s = stateName();
    if (s === 'connecting') return connectingHtml();
    if (s === 'offline') return offlineHtml();
    if (s === 'verifying') return verifyingHtml();
    if (s === 'gate') return gateHtml();
    return loggedInHtml();
  }

  window.SCREENS = window.SCREENS || {};
  window.SCREENS.friends = function () {
    var title = T('lib.social', st('好友与群组', 'Friends & groups'));
    var right = '<button id="socRefresh" class="topbar-act" type="button">' + escH(st('刷新', 'Refresh')) + '</button>';
    var top = '';
    try { top = (typeof hdrTitle === 'function') ? hdrTitle(title, right) : ''; } catch (e) { top = ''; }
    return '<div class="subpage socpage">'
      + top
      + '<div class="soc-wrap" id="socRoot" data-soc-state="' + stateName() + '">' + friendsBodyHtml() + '</div>'
      + '<div class="soc-bottom"></div>'
      + '</div>';
  };

  function onSocRootClick(ev) {
    var el = (ev.target && ev.target.closest)
      ? ev.target.closest('[data-soc-accept],[data-soc-decline],[data-soc-copy-id],[data-soc-copy-code],[data-soc-members-btn],[data-soc-leave],[data-soc-dissolve]')
      : null;
    if (!el) return;
    var v;
    if ((v = el.getAttribute('data-soc-accept'))) {
      if (state.reqBusy) return;
      el.disabled = true;
      answerRequest(v, true);
      return;
    }
    if ((v = el.getAttribute('data-soc-decline'))) {
      if (state.reqBusy) return;
      el.disabled = true;
      answerRequest(v, false);
      return;
    }
    if ((v = el.getAttribute('data-soc-copy-id'))) { copyWithToast(v, st('ID 已复制', 'ID copied')); return; }
    if ((v = el.getAttribute('data-soc-copy-code'))) { copyWithToast(v, st('邀请码已复制', 'Invite code copied')); return; }
    if ((v = el.getAttribute('data-soc-members-btn'))) { toggleMembers(v); return; }
    if ((v = el.getAttribute('data-soc-leave'))) { openLeaveDialog(v); return; }
    if ((v = el.getAttribute('data-soc-dissolve'))) { openDissolveDialog(v); return; }
  }

  async function submitAddFriend() {
    var inp = byId('socAddId');
    var raw = inp ? inp.value : (state.addDraft || '');
    state.addDraft = String(raw || '');
    state.addMsg = null;
    var id = normalizePublicId(raw);
    if (!id || !ID_RE.test(id)) {
      setAddMsg('err', st('请输入 8 位 ID（如 ABCD-EFGH）', 'Enter an 8-character ID (e.g. ABCD-EFGH)'));
      rerenderWhenReady(true);
      return { ok: false, code: 'BAD_ID' };
    }
    return addFriend(raw);
  }

  async function submitCreateGroup() {
    var inp = byId('socGroupName');
    var raw = inp ? inp.value : (state.groupNameDraft || '');
    state.groupNameDraft = String(raw || '');
    state.groupMsg = null;
    var name = String(raw || '').trim();
    if (!name) {
      setGroupMsg('err', st('请输入群名称', 'Enter a group name'));
      rerenderWhenReady(true);
      return { ok: false, code: 'BAD_NAME' };
    }
    var r = await createGroup(name);
    return r;
  }

  async function submitJoinGroup() {
    var inp = byId('socJoinCode');
    var raw = inp ? inp.value : (state.joinDraft || '');
    state.joinDraft = String(raw || '');
    state.groupMsg = null;
    var r = await joinGroup(raw);
    return r;
  }

  async function saveServerFromFriends() {
    var inp = byId('socServerInput');
    var raw = inp ? inp.value : '';
    var m = byId('socSrvMsg');
    if (m) { m.hidden = true; m.textContent = ''; }
    setBtnBusy('socServerSave', true, st('连接中…', 'Connecting…'));
    var res;
    try { res = await setServer(raw); } catch (e) { res = { ok: false, error: e }; }
    setBtnBusy('socServerSave', false);
    if (res && res.ok) {
      state.addMsg = null;
      state.groupMsg = null;
      state.autoPending = false;
      if (isFriendsPage()) rerenderWhenReady(true);
      if (state.auth === 'ok' && !state.loading) loadSocial();
    } else {
      var msg = (res && res.error) ? errText(res.error) : st('无法连接该服务器，请检查地址和服务器是否在运行', 'Cannot reach that server — check the URL and that the server is running');
      var box = byId('socSrvMsg');
      if (box) { box.hidden = false; box.className = 'soc-inline-msg err'; box.textContent = msg; }
      showToast(msg);
    }
  }

  window.bindFriends = function () {
    var root = byId('socRoot');
    if (!root) return;
    var on = function (id, fn) { var el = byId(id); if (el) el.onclick = fn; };

    on('socRefresh', onRefreshClick);
    on('socRetry', onRetryClick);
    on('socServerSave', saveServerFromFriends);
    var srvIn = byId('socServerInput');
    if (srvIn) {
      srvIn.addEventListener('input', function () { state.serverDraft = srvIn.value; });
      srvIn.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.keyCode === 13) { ev.preventDefault(); saveServerFromFriends(); }
      });
    }
    on('mmFrGo', function () { go('library'); });
    on('mmFrPack', function () {
      if (typeof window.pickPackFile === 'function') window.pickPackFile();
      else showToast(T('pack.import.hint', st('导入组包', 'Import a pack')));
    });
    on('socLoginBtn', function () { openLoginSheet({ from: 'social' }); });
    on('socLogout', confirmLogout);
    on('socCopyId', function () { copyWithToast((state.user && state.user.publicId) || '', st('ID 已复制', 'ID copied')); });
    on('socDataRetry', function () { loadSocial(); });

    var addIn = byId('socAddId');
    if (addIn) {
      addIn.value = state.addDraft || '';
      addIn.addEventListener('input', function () { state.addDraft = addIn.value; if (state.addMsg) { state.addMsg = null; var m = byId('socAddMsg'); if (m) { m.hidden = true; m.textContent = ''; } } });
      addIn.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.keyCode === 13) { ev.preventDefault(); submitAddFriend(); }
      });
    }
    on('socAddBtn', submitAddFriend);

    var gn = byId('socGroupName');
    if (gn) {
      gn.value = state.groupNameDraft || '';
      gn.addEventListener('input', function () { state.groupNameDraft = gn.value; if (state.groupMsg) { state.groupMsg = null; var m = byId('socGroupMsg'); if (m) { m.hidden = true; m.textContent = ''; } } });
      gn.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.keyCode === 13) { ev.preventDefault(); submitCreateGroup(); }
      });
    }
    on('socGroupCreate', submitCreateGroup);

    var jc = byId('socJoinCode');
    if (jc) {
      jc.value = state.joinDraft || '';
      jc.addEventListener('input', function () { state.joinDraft = jc.value; if (state.groupMsg) { state.groupMsg = null; var m = byId('socGroupMsg'); if (m) { m.hidden = true; m.textContent = ''; } } });
      jc.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.keyCode === 13) { ev.preventDefault(); submitJoinGroup(); }
      });
    }
    on('socJoinBtn', submitJoinGroup);

    root.addEventListener('click', onSocRootClick);

    /* 自动拉取：autoPending 由 init / hashchange / 登录成功 / 连接成功 置位，避免每次重渲染都重拉（死循环） */
    if (state.autoPending && state.conn === 'ok' && state.auth === 'ok' && !state.loading) {
      state.autoPending = false;
      loadSocial();
    }
  };

  /* ══════════════════════════════════════════════════════════════
   * 对外接口
   * ══════════════════════════════════════════════════════════════ */
  var SOCIAL = {
    ready: readyPromise,
    login: apiLogin,
    register: apiRegister,
    smsSend: apiSmsSend,
    smsLogin: apiSmsLogin,
    logout: function () { return apiLogout(); },
    refresh: refreshAll,
    retry: refreshAll,
    setServer: setServer,
    resolveBase: resolveBase,
    oauthStart: oauthStart,
    openLoginSheet: openLoginSheet,
    closeLoginSheet: closeLoginSheet,
    confirmLogout: confirmLogout,
    loadSocial: loadSocial,
    addFriend: addFriend,
    acceptRequest: function (id) { return answerRequest(id, true); },
    declineRequest: function (id) { return answerRequest(id, false); },
    createGroup: createGroup,
    joinGroup: joinGroup,
    groupMembers: toggleMembers,
    leaveGroup: doLeaveGroup,
    dissolveGroup: doDissolveGroup,
    copyWithToast: copyWithToast,
    errText: errText,
    snapshot: snapshot,
    stateName: stateName
  };
  /* 实时状态以 getter 暴露（SOCIAL.base / user / token / conn / auth … 永远读当前值） */
  ['base', 'providers', 'user', 'token', 'conn', 'auth', 'provider', 'loading', 'data', 'isReady', 'providersKnown', 'legacyServer'].forEach(function (k) {
    Object.defineProperty(SOCIAL, k, { get: function () { return state[k]; }, enumerable: true });
  });
  Object.defineProperty(SOCIAL, 'serverDraft', { get: function () { return serverInputValue(); }, enumerable: true });
  window.SOCIAL = SOCIAL;

  /* 启动：先同步读 auth/hash，再异步探测服务器 */
  try {
    init();
  } catch (e) {
    state.conn = 'down';
    finishReady();
    try { maybeRerender(); } catch (e2) { /* ignore */ }
  }
})();
