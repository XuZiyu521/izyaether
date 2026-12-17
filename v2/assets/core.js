/* izyAether v2「纸与墨」· 核心工具（数据加载 / token / 主题 / 玻璃 / 3D / 壳）
 * 依据：AIWorkbench 交接包 2026-12-16《交接说明》§3、§4.2、§5.9；设计源码 V-*.dc.html。
 * 本文件不渲染任何屏，不定义屏；只暴露 window.V2。
 */
(function () {
  'use strict';
  const V2 = window.V2 = window.V2 || {};
  V2.screens = V2.screens || {};
  V2.actions = V2.actions || {};
  V2.inputs = V2.inputs || {};
  V2.changes = V2.changes || {};

  /* ══════════ 存储（与旧站同口径：JSON 存 localStorage） ══════════ */
  const store = V2.store = {
    get(k, def) {
      try {
        const s = localStorage.getItem(k);
        return s === null ? def : JSON.parse(s);
      } catch (e) { return def; }
    },
    set(k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
    },
    remove(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
    raw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  };
  V2.LS = {
    prompts: 'izy.prompts', trash: 'izy.trash', keys: 'izy.keys', cats: 'izy.cats',
    theme: 'izy.theme', prefs: 'izy.prefs', profile: 'izy.profile', auth: 'izy.auth',
    server: 'izy.server', usage: 'izy.usage', bfav: 'izy.bfav', hidden: 'izy.hidden_builtin',
    pv: 'izy.pv', bvar: 'izy.bvar', budget: 'izy.budget', spendMonths: 'izy.spend_months', alert: 'izy.alert',
    mySubs: 'izy.my_subs', follow: 'izy.follow', gh: 'izy.v2gh', cardmeta: 'izy.v2meta',
    lang: 'izy.lang', pro: 'izy.pro', proUntil: 'izy.pro_until', cover: 'izy.cover',
    photos: 'izy.photos', photoPick: 'izy.photo_pick'
  };

  /* ══════════ 小工具 ══════════ */
  const esc = V2.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  };
  V2.attr = esc;
  V2.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  V2.uid = function (prefix) {
    let r = '';
    try { r = Math.random().toString(36).slice(2, 8); } catch (e) { r = String(Math.floor(Math.random() * 1e9)); }
    return (prefix || 'p') + Date.now() + r;
  };
  V2.hash = function (s) {
    let h = 2166136261;
    s = String(s == null ? '' : s);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  V2.clone = function (o) {
    try { return JSON.parse(JSON.stringify(o)); } catch (e) { return o; }
  };
  V2.pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  V2.cnNum = function (n) {
    const a = ['零', '一', '两', '三', '四', '五', '六', '七', '八', '九', '十'];
    n = Number(n) || 0;
    return (n >= 0 && n <= 10) ? a[n] : String(n);
  };
  V2.fmt2 = function (n) {
    return Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  V2.money2 = function (n) { return '¥' + V2.fmt2(n); };
  V2.moneyTrim = function (n) {
    const v = Number(n || 0);
    return '¥' + (Math.abs(v) < 1 ? v.toFixed(3) : v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  };
  V2.monthDay = function (ts) {
    const d = new Date(ts);
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  };
  V2.dateTime = function (ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + V2.pad2(d.getMonth() + 1) + '-' + V2.pad2(d.getDate()) + ' ' + V2.pad2(d.getHours()) + ':' + V2.pad2(d.getMinutes());
  };
  V2.ymLabel = function (ts) {
    const d = new Date(ts);
    return d.getFullYear() + '.' + V2.pad2(d.getMonth() + 1);
  };
  V2.weekday = function (ts) {
    const d = new Date(ts);
    return ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  };
  V2.reduced = function () {
    try { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  };
  V2.systemDark = function () {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) { return false; }
  };
  V2.isWide = function () { return (window.innerWidth || 0) > 600; };

  /* ══════════ 颜色：分类色（交接说明 §3.5，固定） ══════════ */
  V2.CAT_COLORS = {
    '写作': '#e8573c', '科研论文': '#3550e8', '改代码': '#3a3f55', 'AI 前沿': '#6b5cf0',
    '职场': '#232327', '学习': '#1f9fc4', '生活': '#1aa37f', '翻译': '#e05a95', '数据分析': '#d6a31c'
  };
  V2.CUSTOM_COLORS = ['#c9632a', '#2f7d5b', '#d8452f'];
  V2.customCats = function () {
    const cats = store.get(V2.LS.cats, []);
    return Array.isArray(cats) ? cats.filter(function (x) { return typeof x === 'string' && x; }) : [];
  };
  /* 「简约」卡面用的低饱和材质色：皮革、藏青、石墨、橄榄……（用户 2026-12-17：不要卡通贴纸，要写实、简约、高级） */
  V2.MUTED_COLORS = {
    '写作': '#8c4f3a', '科研论文': '#2f3b55', '改代码': '#2c2e33', 'AI 前沿': '#4b4763',
    '职场': '#1e1e21', '学习': '#35535e', '生活': '#4e5944', '翻译': '#74485a', '数据分析': '#86703f'
  };
  V2.MUTED_CUSTOM = ['#6d5848', '#475a50', '#7a4d3e'];
  /* 卡面三种：photo 照片（默认，用户 2026-12-17）、minimal 简约印章、sticker 贴纸 */
  V2.cardStyle = function () {
    const v = V2.getPrefs().cardStyle;
    return v === 'sticker' || v === 'minimal' ? v : 'photo';
  };
  V2.setCardStyle = function (v) {
    V2.patchPrefs({ cardStyle: v === 'sticker' || v === 'minimal' ? v : 'photo' });
    const stage = document.getElementById('stage');
    if (stage) stage.dataset.cards = V2.cardStyle();
  };
  V2.photoTone = function () { return V2.getPrefs().photoTone === 'mono' ? 'mono' : 'color'; };
  V2.customColors = function () { return V2.cardStyle() === 'sticker' ? V2.CUSTOM_COLORS : V2.MUTED_CUSTOM; };
  V2.catColor = function (cat) {
    const map = V2.cardStyle() === 'sticker' ? V2.CAT_COLORS : V2.MUTED_COLORS;
    if (map[cat]) return map[cat];
    const custom = V2.customCats();
    let i = custom.indexOf(cat);
    if (i < 0) i = 0;
    const pal = V2.customColors();
    return pal[i % pal.length];
  };
  /* 渐变尾部是半透明的；垫一层「主色混 20% 白」的实色，叠放时后面的卡不会透出来，单张看起来和原来一样 */
  V2.solidUnder = function (c) {
    const h = String(c || '#888').replace('#', '');
    const v = h.length === 3 ? h.split('').map(function (x) { return x + x; }).join('') : h.slice(0, 6);
    const ch = [0, 2, 4].map(function (k) { return Math.round(parseInt(v.slice(k, k + 2), 16) * 0.8 + 255 * 0.2); });
    return 'rgb(' + ch.join(',') + ')';
  };
  /* 简约卡面：左上微微受光、右下略压暗，像真实卡纸，不透明 */
  V2.materialGradient = function (c) {
    const h = String(c || '#888').replace('#', '');
    const mix = function (t, k) {
      return 'rgb(' + [0, 2, 4].map(function (j) { const v = parseInt(h.slice(j, j + 2), 16); return Math.round(v + (t - v) * k); }).join(',') + ')';
    };
    return 'linear-gradient(155deg,' + mix(255, 0.10) + ' 0%,' + c + ' 55%,' + mix(0, 0.12) + ' 100%)';
  };
  V2.catGradient = function (cat, alpha) {
    const c = V2.catColor(cat);
    if (V2.cardStyle() !== 'sticker') return V2.materialGradient(c);
    return 'linear-gradient(160deg,' + c + ',' + c + (alpha || 'cc') + '),' + V2.solidUnder(c);
  };
  /* 分类中文标签：与 app-data.json 一致；未分类统一 */
  V2.catLabel = function (cat) { return cat && cat !== '未分类' ? cat : '未分类'; };

  /* ══════════ 主题 / prefs / 玻璃 / 3D ══════════ */
  V2.getPrefs = function () {
    const p = store.get(V2.LS.prefs, {});
    return (p && typeof p === 'object' && !Array.isArray(p)) ? p : {};
  };
  V2.patchPrefs = function (patch) {
    const p = V2.getPrefs();
    Object.keys(patch || {}).forEach(function (k) { p[k] = patch[k]; });
    store.set(V2.LS.prefs, p);
    return p;
  };

  /* 旧版「我的偏好」：写一次，使用时自动附在正文末尾；不再改原文。
     与 v2 的外观参数共用 izy.prefs，保存时只合并这 7 个键，不能覆盖 glassLevel/depthLevel/libLayout。 */
  V2.PREF_KEYS = ['identity', 'domain', 'language', 'tone', 'length', 'format', 'avoid'];
  V2.PREF_LABELS = {
    identity: '我是谁', domain: '领域 / 研究方向', language: '输出语言', tone: '语气',
    length: '长度', format: '输出格式', avoid: '不要'
  };
  V2.prefsValues = function () {
    const p = V2.getPrefs();
    const out = {};
    V2.PREF_KEYS.forEach(function (k) {
      out[k] = String(p && p[k] != null ? p[k] : '').trim();
    });
    return out;
  };
  V2.hasPrefs = function () {
    const p = V2.prefsValues();
    return V2.PREF_KEYS.some(function (k) { return p[k].length > 0; });
  };
  V2.savePrefs = function (patch) {
    const p = V2.getPrefs();
    V2.PREF_KEYS.forEach(function (k) {
      if (patch && Object.prototype.hasOwnProperty.call(patch, k)) p[k] = String(patch[k] == null ? '' : patch[k]).trim();
    });
    store.set(V2.LS.prefs, p);
    return p;
  };
  V2.buildPrefBlock = function (p) {
    p = p || V2.prefsValues();
    const lines = ['## 我的偏好（回答时请遵守）'];
    V2.PREF_KEYS.forEach(function (k) {
      const v = String(p[k] == null ? '' : p[k]).trim();
      if (v) lines.push('- ' + V2.PREF_LABELS[k] + '：' + v);
    });
    return lines.length > 1 ? lines.join('\n') : '';
  };
  V2.applyPrefs = function (text, on) {
    if (on === false || !V2.hasPrefs()) return String(text == null ? '' : text);
    const block = V2.buildPrefBlock(V2.prefsValues());
    if (!block) return String(text == null ? '' : text);
    return String(text == null ? '' : text) + '\n\n' + block;
  };
  V2.prefsOn = function (card) {
    if (!card) return true;
    if (card.builtin) {
      const map = store.get(V2.LS.bvar, {});
      const rec = map && typeof map === 'object' ? map[card.id] : null;
      return !(rec && rec.prefsOn === false);
    }
    return card.prefsOn !== false;
  };
  V2.setPrefsOn = function (card, on) {
    if (!card) return;
    card.prefsOn = !!on;
    if (card.builtin) {
      const map = store.get(V2.LS.bvar, {});
      const cur = (map && typeof map === 'object' && map[card.id] && typeof map[card.id] === 'object') ? map[card.id] : {};
      cur.prefsOn = !!on;
      map[card.id] = cur;
      store.set(V2.LS.bvar, map);
      return;
    }
    const list = store.get(V2.LS.prompts, []);
    if (!Array.isArray(list)) return;
    for (let i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].id) === String(card.id)) {
        list[i].prefsOn = !!on;
        store.set(V2.LS.prompts, list);
        break;
      }
    }
  };
  V2.useText = function (card, values, opts) {
    const text = V2.renderWithVars(card && card.content || '', values || {}, { plain: true });
    return V2.applyPrefs(text, V2.prefsOn(card));
  };
  V2.glassLevel = function () {
    const v = Number(V2.getPrefs().glassLevel);
    return isFinite(v) ? V2.clamp(Math.round(v), 0, 100) : 45;
  };
  V2.depthLevel = function () {
    const v = Number(V2.getPrefs().depthLevel);
    return isFinite(v) ? V2.clamp(Math.round(v), 0, 3) : 2;
  };
  V2.libLayout = function () {
    const v = Number(V2.getPrefs().libLayout);
    return v === 3 ? 3 : 0;   /* 只留网格和展厅（用户 2026-12-17）；旧的斜列/扇形回到网格 */
  };
  /* 主题：两种底（纸面 / 深色）各带几种色调（用户 2026-12-17：主题多做几种） */
  V2.THEMES = [
    { id: 'paper', name: '纸面', base: 'paper', bg: '#efede8' },
    { id: 'sand', name: '暖砂', base: 'paper', bg: '#ebe2d3' },
    { id: 'mist', name: '雾蓝', base: 'paper', bg: '#e2e7ec' },
    { id: 'sage', name: '青瓷', base: 'paper', bg: '#e1e8df' },
    { id: 'dark', name: '剧场黑', base: 'dark', bg: '#050506' },
    { id: 'navy', name: '午夜蓝', base: 'dark', bg: '#0a1120' },
    { id: 'forest', name: '墨绿', base: 'dark', bg: '#0a130f' },
    { id: 'cocoa', name: '可可', base: 'dark', bg: '#140f0b' }
  ];
  V2.themeInfo = function (id) { return V2.THEMES.filter(function (t) { return t.id === id; })[0] || null; };
  V2.themeId = function () {
    const v = store.get(V2.LS.theme, null);
    if (v === 'light') return 'paper';
    if (v === 'system' || V2.themeInfo(v)) return v;
    return 'paper';
  };
  V2.themeRaw = function () {
    const id = V2.themeId();
    if (id === 'system') return 'system';
    const t = V2.themeInfo(id);
    if (t) return t.base;
    /* 用户 2026-12-17 改为默认纸面（此前 12-14 定的是深色）；深色仍可在「我」里切换 */
    return 'paper';
  };
  V2.themeFor = function (screenName) {
    /* 桌面跟随主题（用户 2026-12-17 要纸面）；导入弧墙和分享是「舞台」，固定深色 */
    if (screenName === 'import' || screenName === 'share') return 'dark';
    if (screenName === 'collection') return 'paper';
    const raw = V2.themeRaw();
    if (raw === 'dark') return 'dark';
    if (raw === 'paper') return 'paper';
    return V2.systemDark() ? 'dark' : 'paper';
  };
  V2.setThemeMode = function (stored) { store.set(V2.LS.theme, stored); };
  V2.setGlassLevel = function (g) {
    g = V2.clamp(Math.round(Number(g) || 0), 0, 100);
    V2.patchPrefs({ glassLevel: g });
    const stage = document.getElementById('stage');
    if (stage) stage.style.setProperty('--g', String(g));
    return g;
  };
  V2.setDepthLevel = function (d) {
    d = V2.clamp(Math.round(Number(d) || 0), 0, 3);
    V2.patchPrefs({ depthLevel: d });
    return d;
  };
  V2.applyStageChrome = function (theme) {
    const stage = document.getElementById('stage');
    if (!stage) return;
    stage.dataset.theme = theme === 'dark' ? 'dark' : 'paper';
    stage.dataset.cards = V2.cardStyle();
    /* 色调只在底色一致时生效：选「午夜蓝」时纸面屏仍是纸面，深色屏换成午夜蓝 */
    const t = V2.themeInfo(V2.themeId());
    const tint = t && t.base === stage.dataset.theme && t.id !== 'paper' && t.id !== 'dark' ? t : null;
    stage.dataset.tint = tint ? tint.id : '';
    stage.style.setProperty('--g', String(V2.glassLevel()));
    if (document.body) document.body.style.setProperty('--page-bg', tint ? tint.bg : (theme === 'dark' ? '#050506' : '#efede8'));
  };
  V2.depthAmp = function (d) { return [0, 4, 12, 24][d == null ? V2.depthLevel() : d] || 0; };
  V2.depthNotes = [
    '不倾斜，只留阴影层次。省电，也适合晕动敏感。',
    '只有高光跟着手机角度走，接近系统自带 App。',
    '约 12° 倾斜加前后视差，推荐默认。',
    '大角度翻转，桌面卡环和导入弧墙用实时 3D。'
  ];

  /* ══════════ 数据加载 ══════════ */
  V2.data = null;
  V2.extra = null;
  V2.dataError = '';
  V2.loadData = async function () {
    try {
      const [d, e, b] = await Promise.all([
        fetch('../data/app-data.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('app-data HTTP ' + r.status); return r.json(); }),
        fetch('../data/extra.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }),
        /* 原版的官方品牌图标表（assets/img/bn/*.png，与 App VendorIcon 同源） */
        fetch('../data/brand.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
      ]);
      V2.data = d; V2.extra = e || {}; V2.brand = b || {};
      V2.dataError = '';
      return true;
    } catch (err) {
      V2.dataError = String((err && err.message) || err);
      return false;
    }
  };

  /* ══════════ 图标（线性；设计源码路径） ══════════ */
  const IC_PATH = {
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    share: '<path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5"/>',
    arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    send: '<path d="M4 12l16-8-6 16-2-7z"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    wechat: '<path d="M4 5h16v11H9l-5 4z"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
    bellOff: '<path d="M9 18.5a3 3 0 0 0 6 0"/><path d="M6.5 9.5a5.5 5.5 0 0 1 9.6-3.6M18 10v3.5l1.8 3H8"/><path d="M3 3l18 18"/>',
    pin: '<path d="M12 17v5"/><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3z"/>',
    check: '<path d="M20 6.5L9.5 17L4.5 12"/>',
    checkCircle: '<circle cx="12" cy="12" r="8.5"/><path d="M8.4 12.3l2.5 2.5 4.8-5"/>',
    hall: '<path d="M3.5 9L12 4.5 20.5 9"/><path d="M6 10.5v7M10 10.5v7M14 10.5v7M18 10.5v7M3.5 20h17"/>',
    chev: '<path d="M9 5l7 7-7 7"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.34 5.66"/><path d="M20 4.8V11h-6.2"/>',
    trash: '<path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/>',
    diff: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M6 8.5v4a5 5 0 0 0 5 5h4.5"/>'
  };
  V2.icon = function (name, size, sw) {
    const p = IC_PATH[name] || '';
    return '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2.2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  };

  /* ══════════ 底部空间记录（关闭浮层回原处） ══════════ */
  V2.lastSpace = function () {
    let v = '';
    try { v = sessionStorage.getItem('v2.lastSpace') || ''; } catch (e) { /* ignore */ }
    return ['home', 'library', 'ledger'].indexOf(v) >= 0 ? v : 'home';
  };
  V2.setLastSpace = function (name) {
    if (['home', 'library', 'ledger'].indexOf(name) < 0) return;
    try { sessionStorage.setItem('v2.lastSpace', name); } catch (e) { /* ignore */ }
  };
  V2.spaceRoute = function (name) { return 'home' === name ? '/home' : ('/' + name); };
  V2.spaceHash = function (name) { return '#/' + name; };

  /* ══════════ 页内通用动作 ══════════ */
  V2.go = function (route) {
    route = String(route || '');
    if (route.charAt(0) === '#') route = route.slice(1);
    if (route.charAt(0) !== '/') route = '/' + route;
    location.hash = '#' + route;
  };
  V2.back = function (routeFallback) {
    if (history.length > 1) history.back();
    else V2.go(routeFallback || '/home');
    /* history.back 不触发渲染时（直接打开）由 main.js 的兜底处理 */
  };
  V2.actSpace = function (name) {
    if (['home', 'library', 'ledger'].indexOf(name) < 0) return;
    V2.setLastSpace(name);
    if (V2.actSpace._cur === name) return;
    V2.go(name);
  };
  V2.toast = function (msg, ms) {
    const el = document.getElementById('v2-toast');
    if (!el) return;
    el.textContent = String(msg == null ? '' : msg);
    el.classList.add('on');
    clearTimeout(V2._toastTimer);
    V2._toastTimer = setTimeout(function () { el.classList.remove('on'); }, ms || 1900);
  };

  /* ══════════ 底弹出层（实色底；规则 R161/R165 的 web 等价） ══════════ */
  V2._sheetOpen = null;
  V2.sheet = function (inner, opts) {
    opts = opts || {};
    const layer = document.getElementById('v2-layer');
    if (!layer) return null;
    layer.innerHTML = '<div class="sheet-mask" data-sheet-close></div>' +
      '<section class="sheet' + (opts.center ? ' center' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(opts.label || '') + '">' + inner + '</section>';
    layer.classList.add('on');
    const stage = document.getElementById('stage');
    if (stage) stage.classList.add('has-sheet');
    V2._sheetOpen = opts;
    const first = layer.querySelector('[autofocus],input,textarea,select,button');
    if (opts.focus !== false && first) {
      setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 30);
    }
    if (opts.onOpen) { try { opts.onOpen(layer); } catch (e) { console.error(e); } }
    return layer;
  };
  V2.closeSheet = function () {
    const layer = document.getElementById('v2-layer');
    if (layer) { layer.classList.remove('on'); layer.innerHTML = ''; }
    const stage = document.getElementById('stage');
    if (stage) stage.classList.remove('has-sheet');
    V2._sheetOpen = null;
  };

  /* 居中确认框（不遮两层 sheet：放 #v2-dialog） */
  V2.dialog = function (opt) {
    opt = opt || {};
    const layer = document.getElementById('v2-dialog');
    if (!layer) return;
    const title = esc(opt.title || '');
    const body = opt.html || ('<p class="dlg-body">' + esc(opt.message || '') + '</p>');
    layer.innerHTML = '<div class="dlg-mask" data-dlg-close></div><div class="dlg" role="alertdialog" aria-modal="true" aria-label="' + title + '">' +
      (title ? '<h3 class="dlg-title">' + title + '</h3>' : '') +
      '<div class="dlg-content">' + body + '</div>' +
      '<div class="dlg-btns">' +
      (opt.cancel !== false ? '<button type="button" class="dlg-btn" data-dlg-cancel>' + esc(opt.cancelText || '取消') + '</button>' : '') +
      '<button type="button" class="dlg-btn primary' + (opt.danger ? ' danger' : '') + '" data-dlg-ok>' + esc(opt.okText || '确定') + '</button>' +
      '</div></div>';
    layer.classList.add('on');
    V2._dlg = opt;
    const close = function () { layer.classList.remove('on'); layer.innerHTML = ''; V2._dlg = null; };
    layer.querySelector('[data-dlg-ok]').onclick = function () { close(); if (opt.onOk) opt.onOk(); };
    const cancel = layer.querySelector('[data-dlg-cancel]');
    if (cancel) cancel.onclick = cancelFn;
    function cancelFn() { close(); if (opt.onCancel) opt.onCancel(); }
    const mask = layer.querySelector('[data-dlg-close]');
    if (mask) mask.onclick = cancelFn;
  };

  /* ══════════ 通用事件委托（主程序调用一次） ══════════ */
  V2.bindDelegates = function () {
    const stage = document.getElementById('stage');
    if (!stage) return;
    stage.addEventListener('click', function (e) {
      const hitClose = e.target.closest && e.target.closest('[data-sheet-close]');
      if (hitClose && !e.target.closest('[data-act]')) { V2.closeSheet(); return; }
      const el = e.target.closest && e.target.closest('[data-act]');
      if (!el) return;
      if (el.hasAttribute('disabled')) return;
      const fn = V2.actions[el.dataset.act];
      if (fn) {
        e.preventDefault();
        try { fn(el, e); } catch (err) { console.error(err); V2.toast('出错了：' + (err && err.message || err)); }
      }
    }, false);
    stage.addEventListener('input', function (e) {
      const el = e.target.closest && e.target.closest('[data-input]');
      if (!el) return;
      const fn = V2.inputs[el.dataset.input];
      if (fn) { try { fn(el, e); } catch (err) { console.error(err); } }
    }, false);
    stage.addEventListener('change', function (e) {
      const el = e.target.closest && e.target.closest('[data-change]');
      if (!el) return;
      const fn = V2.changes[el.dataset.change];
      if (fn) { try { fn(el, e); } catch (err) { console.error(err); } }
    }, false);
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        const layer = document.getElementById('v2-layer');
        const dlg = document.getElementById('v2-dialog');
        if (dlg && dlg.classList.contains('on')) return;
        if (layer && layer.classList.contains('on')) { V2.closeSheet(); }
      }
    });
  };

  /* ══════════ 屏幕缩放：390×844 画布等比适配（交接说明 §1） ══════════ */
  V2.fit = function () {
    const stage = document.getElementById('stage');
    if (!stage) return;
    const vv = window.visualViewport;
    let vw = (vv && vv.width) || window.innerWidth || 390;
    let vh = (vv && vv.height) || window.innerHeight || 844;
    let ox = (vv && vv.offsetLeft) || 0;
    let oy = (vv && vv.offsetTop) || 0;
    const s = Math.min(vw / 390, vh / 844, 1.2);
    stage.style.transform = 'translate(-50%,-50%) scale(' + s.toFixed(4) + ')';
    stage.style.left = (ox + vw / 2) + 'px';
    stage.style.top = (oy + vh / 2) + 'px';
    V2.scale = s;
  };
  V2.applyFonts = function () {
    /* 保证 canvas 导出前本地字体已就绪；不阻塞启动 */
    try {
      if (document.fonts && document.fonts.ready) {
        Promise.all([
          document.fonts.load('900 34px "Noto Sans SC"'),
          document.fonts.load('700 16px "Noto Sans SC"'),
          document.fonts.load('800 28px "Geist"'),
          document.fonts.load('500 22px "Geist Mono"')
        ]).catch(function () { });
      }
    } catch (e) { /* ignore */ }
  };


  /* ══════════ 顶栏（三个空间 + A） ══════════ */
  V2.topBar = function (current) {
    const items = [['home', '桌面'], ['library', '卡库'], ['ledger', '账本']];
    return '<header class="topbar">' +
      '<nav class="spaces" aria-label="空间">' +
      items.map(function (x) {
        return '<a href="#/' + x[0] + '" class="sp' + (current === x[0] ? ' on' : '') + '" data-act="space" data-name="' + x[0] + '">' + x[1] + '</a>';
      }).join('') +
      '</nav>' +
      '<span class="tb-r">' +
      '<a href="#/social" class="tb-chat" data-act="openSocial" aria-label="好友与群聊">' + V2.icon('chat', 19, 2.1) + V2.socialBadgeHtml() + '</a>' +
      '<a href="#/me" class="ava" data-act="openMe" aria-label="我">' + V2.esc(V2.meInitial()) + '</a>' +
      '</span></header>';
  };
  V2.suppressClick = function (ms) { V2._suppressUntil = Date.now() + (ms || 250); };
  V2.clickSuppressed = function () { return Date.now() < (V2._suppressUntil || 0); };
  V2.actions.space = function (el) {
    const name = el && el.dataset ? el.dataset.name : '';
    if (['home', 'library', 'ledger'].indexOf(name) < 0) return;
    V2.setLastSpace(name);
    if (V2.currentScreen === name) return;
    V2.go(name);
  };
  /* 顶栏右上的聊天入口（用户 2026-12-17：好友和群聊放得太隐晦）；未读数由 screens-social.js 填 */
  V2.socialBadgeHtml = function () {
    const n = V2.socialUnread ? V2.socialUnread() : 0;
    return '<em class="tb-badge"' + (n ? '' : ' hidden') + '>' + (n > 99 ? '99+' : (n || '')) + '</em>';
  };
  V2.meInitial = function () {
    let nick = '';
    try { const a = JSON.parse(localStorage.getItem('izy.auth') || 'null'); nick = (a && a.user && a.user.nickname) || ''; } catch (e) { nick = ''; }
    const ch = String(nick).replace(/^[\s\p{P}\p{S}]+/u, '').charAt(0).toUpperCase();
    return ch || 'A';
  };
  V2.actions.openSocial = function () {
    V2.setLastSpace(V2.currentScreen || V2.lastSpace());
    V2.go('social');
  };
  V2.actions.openMe = function () {
    V2.setLastSpace(V2.currentScreen || V2.lastSpace());
    V2.go('me');
  };
  V2.actions.closeSheet = function () { V2.closeSheet(); };


  /* ══════════ 复制（旧站同款兜底） ══════════ */
  V2.copyText = function (text, done) {
    function fallback() {
      try {
        const ta = document.createElement('textarea');
        ta.value = String(text || '');
        ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
        document.body.appendChild(ta);
        ta.focus(); ta.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        ta.remove();
        if (done) done(ok);
        return ok;
      } catch (e) { if (done) done(false); return false; }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(String(text || '')).then(function () { if (done) done(true); }, function () { fallback(); });
    } else fallback();
  };
  V2.parentRoute = function (from) {
    const f = String(from || '');
    if (/^collection\//.test(f)) return f;
    if (['home', 'library', 'ledger', 'import'].indexOf(f) >= 0) return f;
    return V2.lastSpace();
  };
  V2.actions.goParent = function (el) {
    const from = el && el.dataset ? el.dataset.from : '';
    const target = V2.parentRoute(from);
    if (['home', 'library', 'ledger'].indexOf(target) >= 0) V2.setLastSpace(target);
    V2.go(target);
  };


  /* ══════════ 下载（导出 / 备份） ══════════ */
  V2.downloadBlob = function (name, blob) {
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 2500);
      return true;
    } catch (e) { return false; }
  };
  V2.downloadText = function (name, text, mime) {
    try { return V2.downloadBlob(name, new Blob([String(text == null ? '' : text)], { type: mime || 'text/plain;charset=utf-8' })); }
    catch (e) { return false; }
  };
  V2.canvasBlob = function (canvas) {
    return new Promise(function (res, rej) {
      try { canvas.toBlob(function (b) { b ? res(b) : rej(new Error('toBlob 失败')); }, 'image/png'); }
      catch (e) { rej(e); }
    });
  };

  /* ══════════ 数据加载后初始化（main 调用） ══════════ */
  V2.whenReady = function () {
    V2.applyFonts();
    const stage = document.getElementById('stage');
    if (stage) { stage.style.setProperty('--g', String(V2.glassLevel())); }
    V2.fit();
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', V2.fit);
      window.visualViewport.addEventListener('scroll', V2.fit);
    }
    window.addEventListener('resize', V2.fit);
    window.addEventListener('orientationchange', function () { setTimeout(V2.fit, 120); });
    try {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq && mq.addEventListener) mq.addEventListener('change', function () { if (V2.themeRaw() === 'system' && V2.onSystemTheme) V2.onSystemTheme(); });
      const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (rm && rm.addEventListener) rm.addEventListener('change', function () { if (V2.onReducedMotion) V2.onReducedMotion(); });
    } catch (e) { /* ignore */ }
  };
})();
