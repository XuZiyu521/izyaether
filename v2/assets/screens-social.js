/* izyAether v2「纸与墨」· 好友与群聊（用户 2026-12-17：先做 v2 页面）
 *
 * 接 AIWorkbench/server/server.js 的 /api/v1（和鸿蒙 App SocialService、经典版 my_social.js 同一套接口）。
 * 服务器解析顺序（首个 /health 返回 {ok:true} 的胜出），与经典版一致：
 *   1) localStorage['izy.server']（用户手填） 2) ../data/server.json 的 base
 *   3) 同源 /api/v1  4) 仅本机打开时：http://127.0.0.1:8787/api/v1
 * 登录态：localStorage['izy.auth'] = { token, user, base, provider }（与经典版共用）。
 * token 只放 Authorization 头；任何提示文案都不带 token。
 * 没有实时推送：在聊天页每 3 秒、消息列表每 10 秒拉一次。
 */
(function () {
  'use strict';
  const V2 = window.V2;
  const esc = V2.esc;
  const LS_SERVER = 'izy.server';
  const LS_AUTH = 'izy.auth';

  /* ══════════ 数据层 ══════════ */
  const S = V2.state.social = V2.state.social || {
    status: 'idle', base: '', me: null, friends: [], groups: [], convs: [], requests: [],
    tab: 'msg', error: '', loadedAt: 0
  };
  const ERR = {
    NOT_FOUND: '没找到', SELF: '不能加自己', ALREADY_FRIENDS: '你们已经是好友了', ALREADY_MEMBER: '你已经在这个群里了',
    BAD_CODE: '邀请码是 6 位字母或数字', BAD_ID: 'ID 是 8 位大写字母或数字', ID_TAKEN: '这个 ID 已被占用',
    TOO_LATE: '超过 2 分钟，不能撤回了', ALREADY_RECALLED: '已经撤回过了', FORBIDDEN: '没有权限',
    OWNER_CANNOT_LEAVE: '群主不能直接退群，可以解散群', EMPTY: '消息是空的', TOO_LONG: '消息太长（最多 2000 字）',
    PHONE_TAKEN: '这个手机号已注册，请直接登录', BAD_PASSWORD: '密码 6–64 位', BAD_PHONE: '手机号格式不对',
    BAD_CREDENTIALS: '手机号或密码不对', UNAUTHORIZED: '登录已失效，请重新进入', BAD_PACK: '卡片内容不完整',
    BAD_MENTION: '@ 的人不在群里', TOO_FREQUENT: '操作太频繁，稍后再试'
  };

  function readServerPref() {
    let raw = '';
    try { raw = localStorage.getItem(LS_SERVER) || ''; } catch (e) { raw = ''; }
    if (raw && raw.charAt(0) === '"') { try { raw = JSON.parse(raw); } catch (e) { /* 原样 */ } }
    return normBase(raw);
  }
  function normBase(s) {
    s = String(s || '').trim().replace(/\/+$/, '');
    if (!s) return '';
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    if (!/\/api\/v1$/.test(s)) s += '/api/v1';
    return s;
  }
  function auth() {
    const a = V2.store.get(LS_AUTH, null);
    return a && typeof a === 'object' && a.token ? a : null;
  }
  function saveAuth(token, user, provider) {
    V2.store.set(LS_AUTH, { token: token, user: user, base: S.base, provider: provider || 'anon' });
  }
  function clearAuth() { try { localStorage.removeItem(LS_AUTH); } catch (e) { /* ignore */ } }

  function fetchT(url, opt, ms) {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const t = ctl ? setTimeout(function () { ctl.abort(); }, ms || 10000) : null;
    if (ctl) opt.signal = ctl.signal;
    return fetch(url, opt).finally(function () { if (t) clearTimeout(t); });
  }
  async function probe(base) {
    if (!base) return false;
    try {
      const r = await fetchT(base + '/health', { method: 'GET', cache: 'no-store' }, 4000);
      if (!r.ok) return false;
      const j = await r.json();
      return !!(j && j.ok === true);
    } catch (e) { return false; }
  }
  async function candidates() {
    const user = readServerPref();
    if (user) return [user];
    const list = [];
    try {
      const r = await fetchT('../data/server.json?ts=' + Date.now(), { cache: 'no-store' }, 3500);
      if (r.ok) { const j = await r.json(); const b = normBase(j && j.base); if (b) list.push(b); }
    } catch (e) { /* 没有配置文件就跳过 */ }
    if (!/github\.io$/i.test(location.hostname)) list.push(location.origin + '/api/v1');
    if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/.test(location.hostname)) list.push('http://127.0.0.1:8787/api/v1');
    return list.filter(function (x, i) { return list.indexOf(x) === i; });
  }
  async function resolveBase() {
    const a = auth();
    const list = await candidates();
    if (a && a.base && list.indexOf(a.base) < 0 && !readServerPref()) list.unshift(a.base);
    for (let i = 0; i < list.length; i++) {
      if (await probe(list[i])) { S.base = list[i]; return list[i]; }
    }
    S.base = '';
    return '';
  }
  async function request(method, path, body, opts) {
    opts = opts || {};
    if (!S.base) throw new Error('没连上服务器');
    const headers = { 'Accept': 'application/json' };
    if (body !== undefined && body !== null) headers['Content-Type'] = 'application/json';
    const a = auth();
    if (!opts.noAuth) {
      if (!a) { const e = new Error('还没登录'); e.code = 'NO_AUTH'; throw e; }
      headers['Authorization'] = 'Bearer ' + a.token;
    }
    let r;
    try {
      r = await fetchT(S.base + path, { method: method, headers: headers, body: body == null ? undefined : JSON.stringify(body), cache: 'no-store' }, opts.timeout || 10000);
    } catch (e) {
      const x = new Error('网络不通，稍后再试'); x.code = 'NETWORK'; throw x;
    }
    let j = {};
    try { j = await r.json(); } catch (e) { j = {}; }
    if (r.ok) return j;
    if (r.status === 401 && !opts.noAuth) { clearAuth(); S.me = null; S.status = 'nologin'; }
    const code = (j && j.error) || ('HTTP_' + r.status);
    const err = new Error(ERR[code] || (j && j.message) || ('服务器返回 ' + r.status));
    err.code = code; err.status = r.status;
    throw err;
  }
  const api = V2.socialApi = {
    me: function () { return request('GET', '/me'); },
    register: function (nick) { return request('POST', '/register', { nickname: nick, avatar: 0 }, { noAuth: true }); },
    phoneLogin: function (phone, pw) { return request('POST', '/auth/login', { phone: phone, password: pw }, { noAuth: true }); },
    phoneRegister: function (phone, pw, nick) { return request('POST', '/auth/register', { phone: phone, password: pw, nickname: nick }, { noAuth: true }); },
    setPublicId: function (id) { return request('POST', '/me/id', { publicId: id }); },
    setNick: function (nick) { return request('PATCH', '/me', { nickname: nick }); },
    findUser: function (id) { return request('GET', '/users/' + encodeURIComponent(id)); },
    requestFriend: function (id) { return request('POST', '/friends/requests', { publicId: id }); },
    requests: function () { return request('GET', '/friends/requests'); },
    answer: function (id, ok) { return request('POST', '/friends/requests/' + encodeURIComponent(id) + (ok ? '/accept' : '/decline')); },
    friends: function () { return request('GET', '/friends'); },
    groups: function () { return request('GET', '/groups'); },
    group: function (id) { return request('GET', '/groups/' + encodeURIComponent(id)); },
    createGroup: function (name) { return request('POST', '/groups', { name: name }); },
    joinGroup: function (code) { return request('POST', '/groups/join', { inviteCode: code }); },
    leaveGroup: function (id) { return request('POST', '/groups/' + encodeURIComponent(id) + '/leave'); },
    dissolveGroup: function (id) { return request('POST', '/groups/' + encodeURIComponent(id) + '/dissolve'); },
    convs: function () { return request('GET', '/conversations'); },
    messages: function (type, id, after) { return request('GET', '/messages?toType=' + type + '&toId=' + encodeURIComponent(id) + '&after=' + (after || 0)); },
    send: function (type, id, text) { return request('POST', '/messages', { toType: type, toId: id, text: text, mentions: [] }); },
    sendCard: function (type, id, pack) { return request('POST', '/messages', { toType: type, toId: id, kind: 'card', pack: pack }); },
    recall: function (id) { return request('POST', '/messages/' + encodeURIComponent(id) + '/recall'); },
    del: function (id) { return request('POST', '/messages/' + encodeURIComponent(id) + '/delete'); },
    read: function (type, id, seq) { return request('POST', '/read', { toType: type, toId: id, seq: seq }); },
    mute: function (type, id, on) { return request('POST', '/mutes', { toType: type, toId: id, muted: !!on }); }
  };

  /* 连接 + 校验登录；结果写进 S.status：offline / nologin / ready */
  async function connect(force) {
    if (!force && S.status === 'ready' && Date.now() - S.loadedAt < 8000) return S.status;
    if (!S.base || force) {
      S.status = 'connecting';
      await resolveBase();
    }
    if (!S.base) { S.status = 'offline'; return S.status; }
    if (!auth()) { S.status = 'nologin'; return S.status; }
    try {
      const r = await api.me();
      S.me = r.user || null;
      const a = auth();
      if (a && S.me) saveAuth(a.token, S.me, a.provider);
    } catch (e) {
      if (e.code === 'NETWORK') { S.status = 'offline'; return S.status; }
      if (e.status === 401) { S.status = 'nologin'; return S.status; }
      throw e;
    }
    await refreshLists();
    S.status = 'ready';
    return S.status;
  }
  async function refreshLists() {
    const res = await Promise.all([api.friends(), api.groups(), api.convs(), api.requests()]);
    S.friends = res[0].friends || [];
    S.groups = res[1].groups || [];
    S.convs = res[2].conversations || [];
    S.requests = res[3].incoming || [];
    S.loadedAt = Date.now();
    syncBadges();
  }
  function syncBadges() {
    const n = V2.socialUnread();
    document.querySelectorAll('.tb-badge').forEach(function (b) { b.hidden = !n; b.textContent = n > 99 ? '99+' : (n ? String(n) : ''); });
  }
  /* 登录过的人：后台安静地连一次，之后每 30 秒刷新未读，顶栏的聊天按钮就能亮红点 */
  let peekTimer = null;
  function startPeek() {
    if (peekTimer || !auth()) return;
    peekTimer = setInterval(function () {
      if (S.status !== 'ready' || document.hidden || V2.currentScreen === 'social' || V2.currentScreen === 'chat') return;
      refreshLists().catch(function () { /* 下一轮再试 */ });
    }, 30000);
    if (S.status !== 'ready') connect(false).then(syncBadges).catch(function () { /* 进好友页时会再试 */ });
  }
  setTimeout(startPeek, 1800);
  function nameOf(type, id) {
    if (type === 'group') { const g = S.groups.filter(function (x) { return x.id === id; })[0]; return g ? g.name : '群聊'; }
    const f = S.friends.filter(function (x) { return x.id === id; })[0];
    return f ? f.nickname : '好友';
  }
  V2.socialUnread = function () { return S.convs.reduce(function (a, c) { return a + (c.muted ? 0 : (c.unread || 0)); }, 0) + S.requests.length; };

  /* ══════════ 小部件 ══════════ */
  const AVA = ['#8c4f3a', '#4a6a8a', '#5d7a55', '#7a5a8c', '#8a7442', '#3f6f6c', '#8a4f63', '#5a5f6e'];
  function hashStr(s) { let h = 0; s = String(s || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function avatar(name, key, size, group) {
    const ch = String(name || '·').replace(/^[\s\p{P}\p{S}]+/u, '').charAt(0).toUpperCase() || '·';
    const c = AVA[hashStr(key || name) % AVA.length];
    return '<span class="so-ava' + (group ? ' grp' : '') + '" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.42) + 'px;background:' + c + '">' + esc(ch) + '</span>';
  }
  function when(ts) {
    if (!ts) return '';
    const d = new Date(ts), n = new Date();
    const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (d.toDateString() === n.toDateString()) return hm;
    const y = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return '昨天 ' + hm;
    return (d.getMonth() + 1) + '/' + d.getDate() + (d.getFullYear() !== n.getFullYear() ? '/' + d.getFullYear() : '');
  }
  function head(title, sub, right) {
    return '<header class="ext-top so-top"><button type="button" class="rb soft" data-act="soBack" aria-label="返回">' + V2.icon('back', 18, 2.4) + '</button>' +
      '<span class="so-titlebox"><span class="ext-title">' + esc(title) + '</span>' + (sub ? '<span class="so-sub">' + esc(sub) + '</span>' : '') + '</span>' +
      (right || '<span class="ext-spacer"></span>') + '</header>';
  }

  /* ══════════ 屏：好友与群聊 ══════════ */
  let listTimer = null, chatTimer = null;
  function stopTimers() { clearInterval(listTimer); listTimer = null; clearInterval(chatTimer); chatTimer = null; }

  V2.screens.social = function (ctx) {
    stopTimers();
    if (ctx && ctx.params && ['msg', 'friends', 'groups'].indexOf(ctx.params.tab) >= 0) S.tab = ctx.params.tab;
    if (ctx && ctx.params && ctx.params.add) S.pendingAdd = String(ctx.params.add).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    const plus = '<button type="button" class="rb soft" data-act="soPlus" aria-label="添加">' + V2.icon('plus', 18, 2.4) + '</button>';
    const html = '<div class="screen social" data-screen="social">' + head('好友与群聊', '', plus) +
      '<div class="ext-scroll" id="soBody">' + bodyHtml() + '</div></div>';
    return { html: html, bind: bindSocial };
  };
  function bindSocial() {
    connect(S.status !== 'ready').then(function () {
      paintSocial();
      if (S.status === 'ready') { startPeek(); takePendingAdd(); }
    }).catch(function (e) { S.status = 'error'; S.error = e.message; paintSocial(); });
    listTimer = setInterval(function () {
      if (V2.currentScreen !== 'social') { stopTimers(); return; }
      if (S.status !== 'ready' || document.hidden) return;
      refreshLists().then(paintSocial).catch(function () { /* 下一轮再试 */ });
    }, 10000);
  }
  function paintSocial() {
    if (V2.currentScreen !== 'social') return;
    const b = document.getElementById('soBody');
    if (!b) return;
    const keep = b.scrollTop;
    const ae = document.activeElement;
    if (ae && b.contains(ae) && /INPUT|TEXTAREA/.test(ae.tagName)) return;   /* 正在输入时不重画 */
    b.innerHTML = bodyHtml();
    b.scrollTop = keep;
  }
  function takePendingAdd() {
    const id = S.pendingAdd;
    if (!id) return;
    S.pendingAdd = '';
    if (S.me && String(S.me.publicId || '').replace(/[^A-Z0-9]/g, '') === id) { V2.toast('这是你自己的 ID'); return; }
    V2.actions.soAddFriend();
    setTimeout(function () { const f = document.getElementById('soFid'); if (f) f.value = id.slice(0, 4) + '-' + id.slice(4); }, 60);
  }
  function bodyHtml() {
    if (S.status === 'idle' || S.status === 'connecting') return '<div class="so-wait"><span class="so-spin"></span>正在连接服务器…</div>';
    if (S.status === 'offline') return offlineHtml();
    if (S.status === 'error') return '<div class="ext-empty"><div class="stk3">⚠️</div><b>出了点问题</b><span>' + esc(S.error) + '</span><button type="button" class="sheet-btn" data-act="soRetry">重试</button></div>';
    if (S.status === 'nologin') return loginHtml();
    return readyHtml();
  }
  function offlineHtml() {
    const cur = readServerPref();
    return '<div class="so-gate"><div class="so-gate-ic">' + V2.icon('link', 26, 2) + '</div><b>没连上服务器</b>' +
      '<p>好友和群聊需要 izyAether 服务器。填上服务器地址后连接；地址只存在这台设备上。</p>' +
      '<label class="field-label">服务器地址</label><input id="soServer" class="field" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://example.com" value="' + esc(cur ? cur.replace(/\/api\/v1$/, '') : '') + '">' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn" data-act="soConnect">连接</button></div>' +
      (cur ? '<button type="button" class="so-link" data-act="soServerReset">清空地址，改回自动查找</button>' : '') +
      '</div>';
  }
  function loginHtml() {
    const nick = (V2.store.get(V2.LS.profile, {}) || {}).nick || '';
    const phone = S.loginMode === 'phone';
    return '<div class="so-gate"><div class="so-gate-ic">' + V2.icon('chat', 26, 2) + '</div><b>' + (phone ? '用手机号登录' : '领取你的 ID') + '</b>' +
      (phone
        ? '<p>换设备也能找回好友和群。没有账号会自动帮你注册。</p>' +
          '<label class="field-label">手机号</label><input id="soPhone" class="field" type="tel" inputmode="numeric" maxlength="11" autocomplete="tel">' +
          '<label class="field-label" style="margin-top:10px">密码（6 位以上）</label><input id="soPw" class="field" type="password" maxlength="64" autocomplete="current-password">' +
          '<label class="field-label" style="margin-top:10px">昵称（注册时用）</label><input id="soNick" class="field" type="text" maxlength="24" value="' + esc(nick) + '">' +
          '<div class="sheet-btn-row"><button type="button" class="sheet-btn" data-act="soPhoneGo">登录</button></div>' +
          '<button type="button" class="so-link" data-act="soLoginMode" data-mode="anon">不用手机号，直接起名字开始</button>'
        : '<p>起个昵称，马上得到一个 8 位 ID。把 ID 发给朋友，互相输入 ID 就能加好友、拉群。只在这台设备上保留身份，清浏览器数据会丢；想换设备不丢就用手机号。</p>' +
          '<label class="field-label">昵称</label><input id="soNick" class="field" type="text" maxlength="24" value="' + esc(nick) + '" placeholder="朋友看到的名字">' +
          '<div class="sheet-btn-row"><button type="button" class="sheet-btn" data-act="soAnonGo">领取 ID</button></div>' +
          '<button type="button" class="so-link" data-act="soLoginMode" data-mode="phone">用手机号登录（换设备不丢）</button>') +
      '</div>';
  }
  function readyHtml() {
    const me = S.me || {};
    const unreadMsg = S.convs.reduce(function (a, c) { return a + (c.muted ? 0 : (c.unread || 0)); }, 0);
    const tabs = [['msg', '消息', unreadMsg], ['friends', '好友', S.requests.length], ['groups', '群组', 0]];
    let body = '';
    if (S.tab === 'friends') body = friendsHtml();
    else if (S.tab === 'groups') body = groupsHtml();
    else body = convsHtml();
    return '<div class="so-idcard">' +
      '<div class="so-idcard-top">' + avatar(me.nickname, me.id, 36) + '<b>' + esc(me.nickname || '') + '</b></div>' +
      '<span class="so-idcap">我的 ID</span>' +
      '<div class="so-idnum">' + esc(me.publicId || '') + '</div>' +
      '<div class="so-idbtns"><button type="button" class="chip" data-act="soCopyId">复制 ID</button>' +
      '<button type="button" class="chip" data-act="soShareId">发给朋友</button></div></div>' +
      '<div class="so-acts">' +
      '<button type="button" class="so-act" data-act="soAddFriend"><span>' + V2.icon('plus', 20, 2.2) + '</span>加好友</button>' +
      '<button type="button" class="so-act" data-act="soNewGroup"><span>' + V2.icon('chat', 19, 2.1) + '</span>建群</button>' +
      '<button type="button" class="so-act" data-act="soJoinGroup"><span>' + V2.icon('link', 19, 2.1) + '</span>进群</button></div>' +
      '<div class="segwrap so-tabs">' + tabs.map(function (t) {
        return '<button type="button" class="seg' + (S.tab === t[0] ? ' on' : '') + '" data-act="soTab" data-tab="' + t[0] + '">' + t[1] + (t[2] ? '<em class="so-dot">' + (t[2] > 99 ? '99+' : t[2]) + '</em>' : '') + '</button>';
      }).join('') + '</div>' + body;
  }
  function convsHtml() {
    const list = S.convs.slice().sort(function (a, b) { return (b.lastAt || 0) - (a.lastAt || 0); });
    if (!list.length) return emptyHtml('💬', '还没有会话', '加个好友或进个群，消息会出现在这里。');
    return '<div class="so-list">' + list.map(function (c) {
      const nm = nameOf(c.type, c.id);
      const g = c.type === 'group';
      const last = c.lastText ? (g && c.lastFrom ? c.lastFrom + '：' : '') + c.lastText : (g ? '群里还没人说话' : '打个招呼吧');
      return '<a class="so-row" href="#/chat/' + c.type + '/' + encodeURIComponent(c.id) + '" data-act="soOpen" data-type="' + c.type + '" data-id="' + esc(c.id) + '">' +
        avatar(nm, c.id, 46, g) +
        '<span class="so-row-m"><b>' + esc(nm) + (c.muted ? '<i class="so-mute">' + V2.icon('bellOff', 11, 2.2) + '</i>' : '') + '</b><span>' + (c.mentioned ? '<em class="so-at">[有人@我]</em>' : '') + esc(last) + '</span></span>' +
        '<span class="so-row-r"><i>' + when(c.lastAt) + '</i>' + (c.unread ? '<em class="so-badge' + (c.muted ? ' muted' : '') + '">' + (c.unread > 99 ? '99+' : c.unread) + '</em>' : '') + '</span></a>';
    }).join('') + '</div>';
  }
  function friendsHtml() {
    let h = '';
    if (S.requests.length) {
      h += '<div class="so-cap">好友申请</div><div class="so-list">' + S.requests.map(function (r) {
        const u = r.user || {};
        return '<div class="so-row">' + avatar(u.nickname, u.id, 46) + '<span class="so-row-m"><b>' + esc(u.nickname) + '</b><span>ID ' + esc(u.publicId) + ' · ' + when(r.createdAt) + '</span></span>' +
          '<span class="so-req"><button type="button" class="trash-btn" data-act="soAnswer" data-id="' + esc(r.id) + '" data-ok="1">同意</button>' +
          '<button type="button" class="trash-x" data-act="soAnswer" data-id="' + esc(r.id) + '" data-ok="0" aria-label="拒绝">' + V2.icon('close', 14, 2.4) + '</button></span></div>';
      }).join('') + '</div><div class="so-cap">我的好友</div>';
    }
    if (!S.friends.length) return h + emptyHtml('👋', '还没有好友', '点上面「加好友」，输入朋友的 8 位 ID；或者把你的 ID 发给朋友。');
    return h + '<div class="so-list">' + S.friends.map(function (f) {
      return '<a class="so-row" href="#/chat/friend/' + encodeURIComponent(f.id) + '" data-act="soOpen" data-type="friend" data-id="' + esc(f.id) + '">' + avatar(f.nickname, f.id, 46) +
        '<span class="so-row-m"><b>' + esc(f.nickname) + '</b><span>ID ' + esc(f.publicId) + '</span></span><span class="so-go">' + V2.icon('chev', 14, 2.2) + '</span></a>';
    }).join('') + '</div>';
  }
  function groupsHtml() {
    if (!S.groups.length) return emptyHtml('👥', '还没有群', '点上面「建群」，把 6 位邀请码发给大家；或者点「进群」输入邀请码。');
    return '<div class="so-list">' + S.groups.map(function (g) {
      return '<a class="so-row" href="#/chat/group/' + encodeURIComponent(g.id) + '" data-act="soOpen" data-type="group" data-id="' + esc(g.id) + '">' + avatar(g.name, g.id, 46, true) +
        '<span class="so-row-m"><b>' + esc(g.name) + (g.isOwner ? '<i class="so-owner">群主</i>' : '') + '</b><span>' + g.memberCount + ' 人 · 邀请码 ' + esc(g.inviteCode) + '</span></span><span class="so-go">' + V2.icon('chev', 14, 2.2) + '</span></a>';
    }).join('') + '</div>';
  }
  function emptyHtml(emoji, title, text, act, btn) {
    return '<div class="ext-empty so-empty"><div class="stk3">' + emoji + '</div><b>' + esc(title) + '</b><span>' + esc(text) + '</span>' +
      (act ? '<button type="button" class="sheet-btn" data-act="' + act + '">' + esc(btn) + '</button>' : '') + '</div>';
  }

  /* ══════════ 屏：聊天 ══════════ */
  const C = V2.state.chat = V2.state.chat || { type: '', id: '', msgs: [], lastSeq: 0, pinned: null, muted: false, sending: false };
  V2.screens.chat = function (ctx) {
    stopTimers();
    const type = ctx.args[0] === 'group' ? 'group' : 'friend';
    const id = ctx.args[1] || '';
    if (C.type !== type || C.id !== id) { C.type = type; C.id = id; C.msgs = []; C.lastSeq = 0; C.pinned = null; C.muted = false; }
    const nm = nameOf(type, id);
    const g = type === 'group' ? S.groups.filter(function (x) { return x.id === id; })[0] : null;
    const more = '<button type="button" class="rb soft" data-act="soChatInfo" aria-label="详情">' + V2.icon('more', 18, 2.4) + '</button>';
    const html = '<div class="screen chat" data-screen="chat">' + head(nm, g ? g.memberCount + ' 人' : '', more) +
      '<div class="chat-pin" id="chatPin" hidden></div>' +
      '<div class="chat-scroll" id="chatScroll"><div class="so-wait"><span class="so-spin"></span>正在载入…</div></div>' +
      '<div class="chat-bar"><button type="button" class="chat-card-btn" data-act="soPickCard" aria-label="发卡片">' + V2.icon('grid', 19, 2.2) + '</button>' +
      '<textarea id="chatInput" class="chat-input" rows="1" maxlength="2000" placeholder="" aria-label="输入消息" enterkeyhint="send"></textarea>' +
      '<button type="button" class="chat-send" data-act="soSend" aria-label="发送">' + V2.icon('send', 18, 2.4) + '</button></div>' +
      '</div>';
    return { html: html, bind: bindChat };
  };
  async function bindChat() {
    const input = document.getElementById('chatInput');
    if (input) {
      input.addEventListener('input', function () { input.style.height = 'auto'; input.style.height = Math.min(120, input.scrollHeight) + 'px'; });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !('ontouchstart' in window)) { e.preventDefault(); sendText(); }
      });
    }
    try {
      if (S.status !== 'ready') await connect(true);
      if (S.status !== 'ready') { V2.go('social'); return; }
      /* 标题和人数可能是旧缓存，连上后刷新一次再补正 */
      await refreshLists().catch(function () { /* 用旧缓存 */ });
      fixChatHead();
      await loadChat(true);
    } catch (e) {
      const sc = document.getElementById('chatScroll');
      if (sc) sc.innerHTML = '<div class="ext-empty"><div class="stk3">⚠️</div><b>载入失败</b><span>' + esc(e.message) + '</span></div>';
      return;
    }
    chatTimer = setInterval(function () {
      if (V2.currentScreen !== 'chat') { stopTimers(); return; }
      if (document.hidden) return;
      loadChat(false).catch(function () { /* 下一轮再试 */ });
    }, 3000);
  }
  function fixChatHead() {
    const t = document.querySelector('.chat .ext-title');
    if (t) t.textContent = nameOf(C.type, C.id);
    const g = C.type === 'group' ? S.groups.filter(function (x) { return x.id === C.id; })[0] : null;
    const box = document.querySelector('.chat .so-titlebox');
    if (box && g) {
      let sub = box.querySelector('.so-sub');
      if (!sub) { sub = document.createElement('span'); sub.className = 'so-sub'; box.appendChild(sub); }
      sub.textContent = g.memberCount + ' 人';
    }
  }
  async function loadChat(first) {
    const r = await api.messages(C.type, C.id, first ? 0 : C.lastSeq);
    const add = r.messages || [];
    C.pinned = r.pinned || null;
    C.muted = r.muted === true;
    if (first) C.msgs = add;
    else if (add.length) {
      const seen = {};
      C.msgs.forEach(function (m) { seen[m.id] = 1; });
      add.forEach(function (m) { if (!seen[m.id]) C.msgs.push(m); });
    }
    const prevSeq = C.lastSeq;
    C.msgs.forEach(function (m) { if (m.seq > C.lastSeq) C.lastSeq = m.seq; });
    if (first || add.length) paintChat(first || isNearBottom());
    if (C.lastSeq > prevSeq) api.read(C.type, C.id, C.lastSeq).catch(function () { /* 已读失败不影响 */ });
  }
  function isNearBottom() {
    const sc = document.getElementById('chatScroll');
    return !sc || sc.scrollHeight - sc.scrollTop - sc.clientHeight < 120;
  }
  function paintChat(toBottom) {
    if (V2.currentScreen !== 'chat') return;
    const sc = document.getElementById('chatScroll');
    if (!sc) return;
    const pin = document.getElementById('chatPin');
    if (pin) {
      pin.hidden = !C.pinned;
      pin.innerHTML = C.pinned ? '<b>置顶</b><span>' + esc(C.pinned.text) + '</span>' : '';
    }
    if (!C.msgs.length) {
      sc.innerHTML = '<div class="ext-empty so-empty"><div class="stk3">' + (C.type === 'group' ? '👥' : '👋') + '</div><b>还没有消息</b><span>说句话，或者点左下角发一张卡片。</span></div>';
      return;
    }
    let h = '', lastAt = 0;
    C.msgs.forEach(function (m) {
      if (m.createdAt - lastAt > 5 * 60000) h += '<div class="chat-time">' + when(m.createdAt) + '</div>';
      lastAt = m.createdAt;
      if (m.recalled) { h += '<div class="chat-sys">' + (m.isMine ? '你' : esc((m.from && m.from.nickname) || '对方')) + '撤回了一条消息</div>'; return; }
      const from = m.from || {};
      h += '<div class="chat-m' + (m.isMine ? ' mine' : '') + '">' + (m.isMine ? '' : avatar(from.nickname, from.id, 34)) +
        '<div class="chat-col">' + (C.type === 'group' && !m.isMine ? '<span class="chat-name">' + esc(from.nickname) + '</span>' : '') +
        (m.kind === 'card' ? cardBubble(m) : '<button type="button" class="chat-b" data-act="soMsg" data-id="' + esc(m.id) + '">' + esc(m.text).replace(/\n/g, '<br>') + '</button>') +
        '</div></div>';
    });
    sc.innerHTML = h;
    if (toBottom) sc.scrollTop = sc.scrollHeight;
  }
  function cardBubble(m) {
    const items = V2.packParse(m.pack) || [];
    const it = items[0] || { title: '卡片', content: '', category: '未分类', type: 'prompt' };
    const fake = { id: 'chat_' + m.id, title: it.title, content: it.content, category: it.category, type: it.type };
    const bg = V2.cardStyle() === 'photo' ? V2.photoBackground(fake, V2.catColor(it.category)) : V2.catGradient(it.category);
    return '<div class="chat-card" style="background:' + bg + '"><span class="chat-card-k">' + (it.type === 'skill' ? 'SKILL' : 'PROMPT') + (items.length > 1 ? ' · ' + items.length + ' 张' : '') + '</span>' +
      '<span class="chat-card-g"><b>' + esc(it.title) + '</b><span>' + esc(String(it.content || '').replace(/\s+/g, ' ').slice(0, 60)) + '</span>' +
      '<span class="chat-card-acts"><button type="button" data-act="soTakeCard" data-id="' + esc(m.id) + '">收进卡库</button>' +
      (m.isMine ? '' : '') + '<button type="button" class="ghost" data-act="soMsg" data-id="' + esc(m.id) + '">' + V2.icon('more', 14, 2.4) + '</button></span></span></div>';
  }
  async function sendText() {
    const input = document.getElementById('chatInput');
    if (!input || C.sending) return;
    const text = input.value.trim();
    if (!text) return;
    C.sending = true;
    try {
      const r = await api.send(C.type, C.id, text);
      input.value = ''; input.style.height = 'auto';
      if (r.message) { C.msgs.push(r.message); if (r.message.seq > C.lastSeq) C.lastSeq = r.message.seq; }
      paintChat(true);
    } catch (e) { V2.toast(e.message); }
    finally { C.sending = false; }
  }

  /* ══════════ 选卡发送（聊天页 ＋ 卡片菜单「发给好友」共用） ══════════ */
  function cardPickerSheet(onPick) {
    const all = V2.allPrompts();
    const rows = function (q) {
      q = String(q || '').trim().toLowerCase();
      const list = q ? all.filter(function (p) { return (p.title + ' ' + (p.category || '')).toLowerCase().indexOf(q) >= 0; }) : V2.homeRing(30);
      return list.slice(0, 40).map(function (p) {
        return '<button type="button" class="hs-row" data-act="soPickedCard" data-id="' + esc(p.id) + '"><span class="hs-emoji">' + V2.coverGlyph(p, true) + '</span>' +
          '<span class="hs-main"><b>' + esc(p.title) + '</b><i>' + esc(V2.typeLabelCn(p) + ' · ' + (p.category || '未分类')) + '</i></span><span class="hs-go">' + V2.icon('send', 14, 2.2) + '</span></button>';
      }).join('') || '<div class="hs-empty">没找到这张卡。</div>';
    };
    V2._soPick = onPick;
    V2.sheet('<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">发一张卡片</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<input id="soCardQ" class="field" type="search" placeholder="搜卡名或分类" data-input="soCardQ" autocomplete="off">' +
      '<div class="so-pick" id="soPickList">' + rows('') + '</div></div>', { label: '发一张卡片', focus: false });
    V2.inputs.soCardQ = function (el) { const l = document.getElementById('soPickList'); if (l) l.innerHTML = rows(el.value); };
  }
  V2.actions.soPickCard = function () {
    cardPickerSheet(async function (card) {
      try {
        const r = await api.sendCard(C.type, C.id, V2.packBuild([cardRec(card)]));
        V2.closeSheet();
        if (r.message) { C.msgs.push(r.message); if (r.message.seq > C.lastSeq) C.lastSeq = r.message.seq; }
        paintChat(true);
      } catch (e) { V2.toast(e.message); }
    });
  };
  V2.actions.soPickedCard = function (el) {
    const card = V2.cardById(el.dataset.id);
    if (card && V2._soPick) V2._soPick(card);
  };
  function cardRec(card) {
    return { title: card.title, content: card.content, type: card.type, tags: card.tags || [], targetModel: card.targetModel || '', note: card.note || '', category: card.category || '' };
  }
  /* 卡片菜单 → 发给好友 / 群 */
  V2.sendCardTo = async function (card) {
    V2.closeSheet();
    try { await connect(S.status !== 'ready'); } catch (e) { V2.toast(e.message); return; }
    if (S.status !== 'ready') { V2.toast(S.status === 'offline' ? '没连上服务器，先去「我 → 好友与群聊」设置' : '先去「我 → 好友与群聊」登录'); return; }
    const targets = S.groups.map(function (g) { return ['group', g.id, g.name, g.memberCount + ' 人']; })
      .concat(S.friends.map(function (f) { return ['friend', f.id, f.nickname, 'ID ' + f.publicId]; }));
    if (!targets.length) { V2.toast('还没有好友或群'); return; }
    V2._soSendCard = card;
    V2.sheet('<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">发给谁？</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">「' + esc(card.title) + '」会以卡片消息发过去，对方点一下就能收进卡库。</p><div class="so-pick">' +
      targets.map(function (t) {
        return '<button type="button" class="hs-row" data-act="soSendCardTo" data-type="' + t[0] + '" data-id="' + esc(t[1]) + '">' + avatar(t[2], t[1], 34, t[0] === 'group') +
          '<span class="hs-main"><b>' + esc(t[2]) + '</b><i>' + esc(t[3]) + '</i></span><span class="hs-go">' + V2.icon('send', 14, 2.2) + '</span></button>';
      }).join('') + '</div></div>', { label: '发给谁', focus: false });
  };
  V2.actions.soSendCardTo = async function (el) {
    const card = V2._soSendCard;
    if (!card) return;
    try {
      await api.sendCard(el.dataset.type, el.dataset.id, V2.packBuild([cardRec(card)]));
      V2.closeSheet();
      V2.toast('已发给「' + nameOf(el.dataset.type, el.dataset.id) + '」');
    } catch (e) { V2.toast(e.message); }
  };

  /* ══════════ 动作 ══════════ */
  V2.actions.soBack = function () {
    stopTimers();
    if (V2.currentScreen === 'chat') V2.go('social');
    else V2.go('me');
  };
  V2.actions.soRetry = function () { S.status = 'idle'; V2.render(); };
  V2.actions.soTab = function (el) { S.tab = el.dataset.tab; paintSocial(); };
  V2.actions.soOpen = function (el) { V2.go('chat/' + el.dataset.type + '/' + encodeURIComponent(el.dataset.id)); };
  V2.actions.soCopyId = function () {
    const id = S.me && S.me.publicId;
    if (id) V2.copyText(id, function (ok) { V2.toast(ok ? '已复制 ID：' + id : '复制失败'); });
  };
  V2.actions.soShareId = function () {
    const id = (S.me && S.me.publicId) || '';
    if (!id) return;
    const link = location.origin + location.pathname + '#/social?add=' + id.replace(/[^A-Za-z0-9]/g, '');
    const text = '在 izyAether 加我好友，我的 ID：' + id + '\n' + link;
    if (navigator.share) {
      navigator.share({ title: 'izyAether 加好友', text: text }).catch(function () { /* 用户取消 */ });
    } else {
      V2.copyText(text, function (ok) { V2.toast(ok ? '已复制邀请文字，发给朋友就行' : '复制失败'); });
    }
  };
  V2.actions.soLoginMode = function (el) { S.loginMode = el.dataset.mode === 'phone' ? 'phone' : 'anon'; paintSocial(); };
  V2.actions.soConnect = async function () {
    const el = document.getElementById('soServer');
    const v = normBase(el ? el.value : '');
    if (!v) { V2.toast('先填服务器地址'); return; }
    V2.toast('正在连接…');
    if (!(await probe(v))) { V2.toast('连不上这个地址'); return; }
    try { localStorage.setItem(LS_SERVER, v); } catch (e) { /* ignore */ }
    S.base = v; S.status = 'idle';
    V2.render();
  };
  V2.actions.soServerReset = function () {
    try { localStorage.removeItem(LS_SERVER); } catch (e) { /* ignore */ }
    S.base = ''; S.status = 'idle'; V2.render();
  };
  V2.actions.soAnonGo = async function (el) {
    const nick = ((document.getElementById('soNick') || {}).value || '').trim();
    if (!nick) { V2.toast('先起个昵称'); return; }
    el.setAttribute('disabled', '');
    try {
      const r = await api.register(nick);
      saveAuth(r.token, r.user, 'anon');
      S.status = 'idle'; V2.render();
      V2.toast('你的 ID 是 ' + r.user.publicId);
    } catch (e) { V2.toast(e.message); el.removeAttribute('disabled'); }
  };
  V2.actions.soPhoneGo = async function (el) {
    const phone = ((document.getElementById('soPhone') || {}).value || '').trim();
    const pw = (document.getElementById('soPw') || {}).value || '';
    const nick = ((document.getElementById('soNick') || {}).value || '').trim();
    if (!/^1[3-9]\d{9}$/.test(phone)) { V2.toast('手机号格式不对'); return; }
    if (pw.length < 6) { V2.toast('密码至少 6 位'); return; }
    el.setAttribute('disabled', '');
    try {
      let r;
      try { r = await api.phoneLogin(phone, pw); }
      catch (e) {
        if (e.status !== 401 && e.status !== 404 && e.code !== 'BAD_CREDENTIALS') throw e;
        try { r = await api.phoneRegister(phone, pw, nick || '新朋友'); }
        catch (e2) { if (e2.code === 'PHONE_TAKEN') throw new Error('密码不对'); throw e2; }
      }
      saveAuth(r.token, r.user, 'phone');
      S.status = 'idle'; V2.render();
    } catch (e) { V2.toast(e.message); el.removeAttribute('disabled'); }
  };
  V2.actions.soAnswer = async function (el) {
    try {
      await api.answer(el.dataset.id, el.dataset.ok === '1');
      V2.toast(el.dataset.ok === '1' ? '已加为好友' : '已拒绝');
      await refreshLists(); paintSocial();
    } catch (e) { V2.toast(e.message); }
  };
  function plainSheet(title, sub, field, btn, act, extra) {
    V2.sheet('<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">' + esc(title) + '</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      (sub ? '<p class="sheet-sub">' + esc(sub) + '</p>' : '') + field +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn" data-act="' + act + '">' + esc(btn) + '</button></div>' + (extra || '') + '</div>', { label: title });
  }
  V2.actions.soPlus = function () {
    if (S.status !== 'ready') { V2.toast('先连上服务器并登录'); return; }
    V2.sheet('<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">添加</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<button type="button" class="sheet-row" data-act="soAddFriend"><span class="sheet-row-ic">' + V2.icon('plus', 18, 2.2) + '</span>加好友<span class="sheet-row-sub">输入对方的 8 位 ID</span></button>' +
      '<button type="button" class="sheet-row" data-act="soNewGroup"><span class="sheet-row-ic">' + V2.icon('grid', 18, 2.2) + '</span>建一个群<span class="sheet-row-sub">建好后把邀请码发给大家</span></button>' +
      '<button type="button" class="sheet-row" data-act="soJoinGroup"><span class="sheet-row-ic">' + V2.icon('link', 18, 2.2) + '</span>用邀请码进群<span class="sheet-row-sub">6 位字母或数字</span></button>' +
      '<button type="button" class="sheet-row" data-act="soShareImport"><span class="sheet-row-ic">' + V2.icon('download', 18, 2.2) + '</span>导入分享码 / 组包<span class="sheet-row-sub">不需要服务器</span></button>' +
      '</div>', { label: '添加', focus: false });
  };
  V2.actions.soShareImport = function () { if (V2.openShareImport) V2.openShareImport(); };
  V2.actions.soAddFriend = function () {
    plainSheet('加好友', '对方点右上角的聊天按钮，就能看到自己的 ID。',
      '<input id="soFid" class="field so-code" type="text" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX">', '发送申请', 'soAddFriendGo');
  };
  V2.actions.soAddFriendGo = async function () {
    /* 服务器显示成 XXXX-XXXX，输入时带不带横杠、空格都行 */
    const id = ((document.getElementById('soFid') || {}).value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (id.length !== 8) { V2.toast('ID 是 8 位字母或数字'); return; }
    try {
      const r = await api.requestFriend(id);
      V2.closeSheet();
      V2.toast(r.status === 'accepted' ? '对方也加过你，已成为好友' : '申请已发出，等对方同意');
      await refreshLists(); paintSocial();
    } catch (e) { V2.toast(e.code === 'NOT_FOUND' ? '没有这个 ID 的用户' : e.message); }
  };
  V2.actions.soNewGroup = function () {
    plainSheet('建一个群', '', '<input id="soGname" class="field" type="text" maxlength="24" placeholder="群名，比如：组里的提示词">', '建群', 'soNewGroupGo');
  };
  V2.actions.soNewGroupGo = async function () {
    const name = ((document.getElementById('soGname') || {}).value || '').trim();
    if (!name) { V2.toast('先起个群名'); return; }
    try {
      const r = await api.createGroup(name);
      V2.closeSheet();
      await refreshLists();
      V2.toast('群已建好，邀请码 ' + r.group.inviteCode);
      V2.go('chat/group/' + encodeURIComponent(r.group.id));
    } catch (e) { V2.toast(e.message); }
  };
  V2.actions.soJoinGroup = function () {
    plainSheet('用邀请码进群', '', '<input id="soGcode" class="field so-code" type="text" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="6 位邀请码">', '进群', 'soJoinGroupGo');
  };
  V2.actions.soJoinGroupGo = async function () {
    const code = ((document.getElementById('soGcode') || {}).value || '').trim().toUpperCase();
    if (code.length !== 6) { V2.toast('邀请码是 6 位'); return; }
    try {
      const r = await api.joinGroup(code);
      V2.closeSheet();
      await refreshLists();
      V2.go('chat/group/' + encodeURIComponent(r.group.id));
    } catch (e) { V2.toast(e.code === 'NOT_FOUND' ? '没有这个邀请码的群' : e.message); }
  };
  V2.actions.soSend = function () { sendText(); };
  V2.actions.soTakeCard = function (el) {
    const m = C.msgs.filter(function (x) { return x.id === el.dataset.id; })[0];
    if (!m) return;
    const r = V2.importPack(m.pack);
    V2.toast(r && r.added ? '已收进卡库（' + r.added + ' 张）' : '这张卡读不出来');
  };
  V2.actions.soMsg = function (el) {
    const m = C.msgs.filter(function (x) { return x.id === el.dataset.id; })[0];
    if (!m) return;
    const canRecall = m.isMine && Date.now() - m.createdAt < 120000;
    V2._soMsg = m;
    V2.sheet('<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">这条消息</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      (m.kind === 'card' ? '' : '<button type="button" class="sheet-row" data-act="soMsgCopy"><span class="sheet-row-ic">' + V2.icon('link', 18, 2.2) + '</span>复制</button>') +
      (canRecall ? '<button type="button" class="sheet-row" data-act="soMsgRecall"><span class="sheet-row-ic">' + V2.icon('undo', 18, 2.2) + '</span>撤回<span class="sheet-row-sub">发出 2 分钟内可撤回</span></button>' : '') +
      '<button type="button" class="sheet-row" data-act="soMsgDel"><span class="sheet-row-ic">' + V2.icon('trash', 18, 2.2) + '</span>删除<span class="sheet-row-sub">只从你这边删掉</span></button>' +
      '</div>', { label: '这条消息', focus: false });
  };
  V2.actions.soMsgCopy = function () { const m = V2._soMsg; if (m) V2.copyText(m.text, function (ok) { V2.closeSheet(); V2.toast(ok ? '已复制' : '复制失败'); }); };
  V2.actions.soMsgRecall = async function () {
    const m = V2._soMsg; if (!m) return;
    try { await api.recall(m.id); m.recalled = true; V2.closeSheet(); paintChat(false); } catch (e) { V2.toast(e.message); }
  };
  V2.actions.soMsgDel = async function () {
    const m = V2._soMsg; if (!m) return;
    try { await api.del(m.id); C.msgs = C.msgs.filter(function (x) { return x.id !== m.id; }); V2.closeSheet(); paintChat(false); } catch (e) { V2.toast(e.message); }
  };
  V2.actions.soChatInfo = async function () {
    const isG = C.type === 'group';
    let body = '';
    if (isG) {
      let info;
      try { info = await api.group(C.id); } catch (e) { V2.toast(e.message); return; }
      const g = info.group || {};
      body = '<div class="me-kv"><span>邀请码</span><b>' + esc(g.inviteCode) + ' <button type="button" class="chip" data-act="soCopyCode" data-code="' + esc(g.inviteCode) + '">复制</button></b></div>' +
        '<div class="me-kv"><span>群主</span><b>' + esc(g.ownerName) + '</b></div>' +
        '<div class="so-cap" style="margin:14px 2px 6px">成员 ' + (info.members || []).length + ' 人</div><div class="so-members">' +
        (info.members || []).map(function (u) { return '<span class="so-mem">' + avatar(u.nickname, u.id, 40) + '<i>' + esc(u.nickname) + '</i></span>'; }).join('') + '</div>' +
        muteRow() +
        '<div class="sheet-btn-row"><button type="button" class="sheet-btn warn" data-act="' + (g.isOwner ? 'soDissolve' : 'soLeave') + '">' + (g.isOwner ? '解散群' : '退出群') + '</button></div>';
    } else {
      const f = S.friends.filter(function (x) { return x.id === C.id; })[0] || {};
      body = '<div class="so-info-u">' + avatar(f.nickname, f.id, 56) + '<b>' + esc(f.nickname || '') + '</b><i>ID ' + esc(f.publicId || '') + '</i></div>' + muteRow();
    }
    V2.sheet('<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">' + (isG ? '群信息' : '好友') + '</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' + body + '</div>', { label: '详情', focus: false });
  };
  function muteRow() {
    return '<div class="segwrap" style="margin-top:14px">' + [['0', '消息提醒'], ['1', '免打扰']].map(function (t) {
      return '<button type="button" class="seg' + ((C.muted ? '1' : '0') === t[0] ? ' on' : '') + '" data-act="soMute" data-on="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div>';
  }
  V2.actions.soMute = async function (el) {
    const on = el.dataset.on === '1';
    try {
      await api.mute(C.type, C.id, on); C.muted = on;
      document.querySelectorAll('[data-act="soMute"]').forEach(function (b) { b.classList.toggle('on', (b.dataset.on === '1') === on); });
    } catch (e) { V2.toast(e.message); }
  };
  V2.actions.soCopyCode = function (el) { V2.copyText(el.dataset.code, function (ok) { V2.toast(ok ? '已复制邀请码' : '复制失败'); }); };
  V2.actions.soLeave = function () {
    V2.dialog({ title: '退出这个群？', message: '退出后看不到群里的消息，可以再用邀请码进来。', okText: '退出', danger: true, onOk: async function () {
      try { await api.leaveGroup(C.id); V2.closeSheet(); await refreshLists(); V2.go('social?tab=groups'); } catch (e) { V2.toast(e.message); }
    } });
  };
  V2.actions.soDissolve = function () {
    V2.dialog({ title: '解散这个群？', message: '群成员和群里的消息会一起删掉，不能恢复。', okText: '解散', danger: true, onOk: async function () {
      try { await api.dissolveGroup(C.id); V2.closeSheet(); await refreshLists(); V2.go('social?tab=groups'); } catch (e) { V2.toast(e.message); }
    } });
  };
  V2.actions.soLogout = function () {
    V2.dialog({ title: '退出好友账号？', message: '只清掉这台设备上的登录。用昵称直接开始的账号退出后找不回，手机号账号可以再登录。', okText: '退出', danger: true, onOk: function () {
      clearAuth(); S.me = null; S.status = 'idle'; V2.render();
    } });
  };
})();
