/* izyAether v2「纸与墨」· 会计 / 额度 / 模型价格 / 订阅 / 按月用量比价
 * 依据：交接说明 §5.7、§3.5；真实数据 data/app-data.json（107 模型 / 49 订阅）
 * 旧数据兼容：izy.keys / izy.budget / izy.spend_months / izy.my_subs
 */
(function () {
  'use strict';
  const V2 = window.V2;
  const LS = V2.LS;
  const store = V2.store;
  const USD_CNY = 7.2;

  /* ══════════ 厂商显示名（额度 key 的 vendorId → 中文短名） ══════════ */
  const VENDOR_NAME = V2.VENDOR_NAME = {
    deepseek: 'DeepSeek', moonshot: 'Kimi', zhipu: 'GLM', glm: 'GLM',
    doubao: '豆包', qwen: 'Qwen', aliyun: '阿里云', ernie: '文心 ERNIE',
    hunyuan: '混元', minimax: 'MiniMax', spark: '星火', xinghuo: '星火',
    mimo: 'MiMo', stepfun: '阶跃星辰', sensetime: '商汤', baichuan: '百川',
    siliconflow: '硅基流动', openai: 'OpenAI', anthropic: 'Claude', claude: 'Claude',
    gemini: 'Gemini', grok: 'Grok', muse: 'Muse', amazon: 'Amazon', nvidia: 'NVIDIA',
    perplexity: 'Perplexity', mistral: 'Mistral', cohere: 'Cohere', baidu: '百度',
    'openai-gpt': 'GPT'
  };
  V2.PRICE_GROUP = {
    deepseek: 'DeepSeek', moonshot: 'Kimi', zhipu: 'GLM', glm: 'GLM', openai: 'GPT', anthropic: 'Claude', claude: 'Claude',
    doubao: '豆包', qwen: 'Qwen', aliyun: 'Qwen', ernie: 'ERNIE', hunyuan: '混元', minimax: 'MiniMax', spark: '星火',
    xinghuo: '星火', mimo: 'MiMo', stepfun: '阶跃星辰', sensetime: '商汤', baichuan: '百川', mistral: 'Mistral',
    cohere: 'Cohere', amazon: 'Amazon', nvidia: 'NVIDIA', perplexity: 'Perplexity', gemini: 'Gemini', grok: 'Grok', muse: 'Muse'
  };
  V2.vendorName = function (id) {
    if (!id) return '';
    if (VENDOR_NAME[id]) return VENDOR_NAME[id];
    const list = (V2.data && V2.data.manualVendors) || [];
    const hit = list.filter(function (x) { return x.id === id; })[0];
    if (hit) {
      const n = String(hit.name || '');
      return n.replace(/\s*\(.*?\)\s*/g, '').trim() || id;
    }
    return String(id);
  };
  V2.autoVendors = ['deepseek', 'moonshot', 'zhipu'];

  /* ══════════ 额度 Key ══════════ */
  V2.keys = function () {
    const k = store.get(LS.keys, []);
    return Array.isArray(k) ? k.filter(function (x) { return x && typeof x === 'object'; }) : [];
  };
  V2.saveKeys = function (keys) { store.set(LS.keys, keys || []); };
  const AUTO = {
    deepseek: { url: 'https://api.deepseek.com/user/balance', currency: 'CNY' },
    moonshot: { url: 'https://api.moonshot.cn/v1/users/me/balance', currency: 'CNY' },
    zhipu: { url: 'https://open.bigmodel.cn/api/paas/finance/balance', currency: 'CNY' }
  };
  function balNum(o, keys) {
    for (let i = 0; i < keys.length; i++) {
      const v = o && o[keys[i]];
      if (typeof v === 'number' && isFinite(v)) return v;
      if (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v))) return Number(v);
    }
    return null;
  }
  const BAL_PICK = {
    deepseek: function (o) {
      const infos = (o && o.balance_infos) || [];
      for (let i = 0; i < infos.length; i++) {
        if (infos[i].currency === 'CNY' || infos[i].currency === 'USD' || infos.length === 1) {
          const v = balNum(infos[i], ['total_balance', 'balance']);
          if (v !== null) return v;
        }
      }
      return null;
    },
    moonshot: function (o) { const k = ['available_balance', 'balance', 'total_balance']; return balNum(o, k) !== null ? balNum(o, k) : balNum(o && o.data, k); },
    zhipu: function (o) { const k = ['balance', 'total_balance', 'available_balance']; return balNum(o, k) !== null ? balNum(o, k) : balNum(o && o.data, k); }
  };
  V2.supportsAutoBalance = function (vendorId) { return !!AUTO[vendorId]; };
  V2.queryBalance = async function (vendor, apiKey) {
    const cfg = AUTO[vendor];
    if (!cfg) return { ok: false, detail: '这个厂商不支持自动读取余额，请手动填写' };
    let r, json = null;
    try {
      const ctl = new AbortController();
      const tm = setTimeout(function () { ctl.abort(); }, 12000);
      r = await fetch(cfg.url, { headers: { Authorization: 'Bearer ' + String(apiKey || '').trim(), Accept: 'application/json' }, signal: ctl.signal });
      clearTimeout(tm);
    } catch (e) { return { ok: false, detail: '网络错误，或浏览器被厂商 CORS 拦截' }; }
    try { json = await r.json(); } catch (e) { /* ignore */ }
    if (r.status >= 400) {
      const msg = json && (json.error && (json.error.message || json.error.code) || json.message);
      return { ok: false, detail: String(msg || ('HTTP ' + r.status)).slice(0, 200) };
    }
    if (!json) return { ok: false, detail: '没有读到余额字段' };
    const biz = typeof json.code === 'number' ? json.code : (typeof json.code === 'string' && /^\d+$/.test(json.code) ? Number(json.code) : null);
    if (json.success === false || (biz !== null && biz >= 400)) {
      return { ok: false, detail: String(json.msg || json.message || ('code ' + biz)).slice(0, 200) };
    }
    const v = BAL_PICK[vendor](json);
    if (v === null || v === undefined) return { ok: false, detail: '没有读到余额字段' };
    return { ok: true, balance: v, currency: cfg.currency, detail: '' };
  };
  V2.maskKey = function (k) {
    const s = String(k || '');
    if (s.length <= 8) return s.replace(/./g, '•');
    return s.slice(0, 4) + '••••' + s.slice(-4);
  };
  function monthKeyOf(d) { return d.getFullYear() + '-' + V2.pad2(d.getMonth() + 1); }
  V2.monthKeyOf = monthKeyOf;
  V2.monthUse = function (k) {
    if (!k || k.manual) return 0;
    const hist = Array.isArray(k.hist) ? k.hist.filter(function (h) { return h && typeof h.t === 'number' && typeof h.bal === 'number'; }) : [];
    if (!hist.length) return 0;
    const now = new Date();
    const cur = hist.filter(function (h) { const d = new Date(h.t); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); });
    if (!cur.length) return 0;
    return Math.max(0, cur[0].bal - cur[cur.length - 1].bal);
  };
  V2.monthUseOffset = function (k, offset) {
    if (!k || k.manual) return 0;
    const hist = Array.isArray(k.hist) ? k.hist.filter(function (h) { return h && typeof h.t === 'number' && typeof h.bal === 'number'; }) : [];
    if (!hist.length) return 0;
    const now = new Date();
    const d0 = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const cur = hist.filter(function (h) { const d = new Date(h.t); return d.getFullYear() === d0.getFullYear() && d.getMonth() === d0.getMonth(); });
    if (!cur.length) return 0;
    return Math.max(0, cur[0].bal - cur[cur.length - 1].bal);
  };
  V2.keyCny = function (k) { return k && k.cur === 'USD' ? USD_CNY : 1; };
  V2.alertSettings = function () {
    const a = store.get(LS.alert, null);
    const obj = (a && typeof a === 'object' && !Array.isArray(a)) ? a : {};
    const th = Number(obj.th);
    return { on: obj.on !== false, th: (isFinite(th) && th > 0) ? th : 10 };
  };
  V2.setAlertSettings = function (patch) {
    const cur = V2.alertSettings();
    const next = Object.assign({}, cur, patch || {});
    next.on = next.on !== false;
    const th = Number(next.th);
    next.th = (isFinite(th) && th > 0) ? th : 10;
    store.set(LS.alert, { on: next.on, th: next.th });
    return next;
  };
  V2.quotaStats = function () {
    const keys = V2.keys();
    const alarm = V2.alertSettings();
    let cny = 0, usd = 0, low = 0, fail = 0, use = 0, usdUse = 0;
    keys.forEach(function (k) {
      const b = (typeof k.bal === 'number') ? k.bal : null;
      if (b === null) { if (k.msg) fail++; return; }
      const useMonth = V2.monthUse(k);
      if (k.cur === 'USD') { usd += b; usdUse += useMonth; } else { cny += b; use += useMonth; }
      if (alarm.on && b < alarm.th) low++;
    });
    return { cny: cny, usd: usd, low: low, fail: fail, use: use, usdUse: usdUse, count: keys.length };
  };
  V2.refreshKey = async function (id) {
    const keys = V2.keys();
    const k = keys.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!k) return { ok: false, detail: '找不到账户' };
    if (k.manual) return { ok: false, detail: '手动记录的余额不会自动刷新' };
    const o = await V2.queryBalance(k.vendorId, k.key);
    k.ts = Date.now();
    if (o.ok) {
      k.bal = o.balance; k.cur = o.currency || 'CNY'; k.msg = '';
      k.hist = (Array.isArray(k.hist) ? k.hist : []).concat([{ t: Date.now(), bal: k.bal }]).slice(-400);
    } else {
      k.bal = null; k.msg = o.detail || '获取失败';
    }
    V2.saveKeys(keys.map(function (x) { return String(x.id) === String(k.id) ? k : x; }));
    return o;
  };
  V2.refreshAllKeys = async function () {
    const keys = V2.keys();
    let ok = 0, fail = 0;
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].manual) continue;
      const o = await V2.queryBalance(keys[i].vendorId, keys[i].key);
      const k = keys[i]; k.ts = Date.now();
      if (o.ok) { k.bal = o.balance; k.cur = o.currency || 'CNY'; k.msg = ''; k.hist = (Array.isArray(k.hist) ? k.hist : []).concat([{ t: Date.now(), bal: k.bal }]).slice(-400); ok++; }
      else { k.bal = null; k.msg = o.detail || '获取失败'; fail++; }
    }
    V2.saveKeys(keys);
    return { ok: ok, fail: fail };
  };
  V2.addAutoKey = function (vendorId, apiKey, alias) {
    const keys = V2.keys();
    const now = Date.now();
    const key = String(apiKey || '').trim();
    const rec = {
      id: 'k' + now, vendorId: vendorId, key: key,
      name: alias || V2.vendorName(vendorId), alias: alias || '默认', org: '',
      bal: null, cur: (AUTO[vendorId] && AUTO[vendorId].currency) || 'CNY', ts: now, msg: '',
      hist: []
    };
    keys.push(rec);
    V2.saveKeys(keys);
    return rec;
  };
  V2.addManualKey = function (vendorId, balance, currency, alias) {
    const keys = V2.keys();
    const now = Date.now();
    const rec = {
      id: 'm' + now, vendorId: vendorId, manual: true, key: '',
      name: alias || V2.vendorName(vendorId), alias: alias || '默认', org: '',
      bal: Number(balance) || 0, cur: currency || 'CNY', ts: now, msg: '',
      hist: [{ t: now, bal: Number(balance) || 0 }]
    };
    keys.push(rec);
    V2.saveKeys(keys);
    return rec;
  };
  V2.updateManualKey = function (id, balance, currency, alias) {
    const keys = V2.keys();
    for (let i = 0; i < keys.length; i++) {
      if (String(keys[i].id) !== String(id)) continue;
      keys[i].bal = Number(balance) || 0;
      if (currency) keys[i].cur = currency;
      if (alias !== undefined) { keys[i].alias = alias || '默认'; keys[i].name = alias || V2.vendorName(keys[i].vendorId); }
      keys[i].ts = Date.now();
      keys[i].hist = (Array.isArray(keys[i].hist) ? keys[i].hist : []).concat([{ t: Date.now(), bal: keys[i].bal }]).slice(-400);
      V2.saveKeys(keys);
      return keys[i];
    }
    return null;
  };
  V2.deleteKey = function (id) {
    V2.saveKeys(V2.keys().filter(function (x) { return String(x.id) !== String(id); }));
  };
  V2.accountById = function (id) {
    return V2.keys().filter(function (x) { return String(x.id) === String(id); })[0] || null;
  };
  /* 账本余额胶囊：已有账户优先；缺的自动读取厂商给「去填写」入口 */
  V2.accountCapsules = function () {
    const keys = V2.keys();
    const out = [];
    const have = {};
    keys.forEach(function (k) {
      have[String(k.vendorId)] = true;
      out.push({
        kind: 'key', id: k.id, vendorId: k.vendorId, manual: !!k.manual,
        label: (k.alias && k.alias !== '默认' ? k.alias + ' · ' : '') + V2.vendorName(k.vendorId),
        short: V2.vendorName(k.vendorId),
        bal: typeof k.bal === 'number' ? k.bal : null,
        cur: k.cur || 'CNY',
        msg: k.msg || '',
        ok: typeof k.bal === 'number'
      });
    });
    /* 设计稿里 DeepSeek / 豆包 / Claude 三格是「常用」：没录入也给出入口；
       其余自动读取厂商继续补在后面，超过 3 个横向滑动（§5.7）。 */
    ['deepseek', 'doubao', 'anthropic'].forEach(function (v) {
      if (have[v]) return;
      have[v] = true;
      out.push({ kind: 'add', vendorId: v, label: V2.vendorName(v), short: V2.vendorName(v), bal: null, cur: 'CNY', msg: '', ok: false });
    });
    V2.autoVendors.forEach(function (v) {
      if (have[v]) return;
      have[v] = true;
      out.push({ kind: 'add', vendorId: v, label: V2.vendorName(v), short: V2.vendorName(v), bal: null, cur: 'CNY', msg: '', ok: false });
    });
    return out;
  };

  /* ══════════ 预算 / 花销 / 上月 ══════════ */
  V2.getBudget = function () {
    const v = Number(store.get(LS.budget, 0));
    return isFinite(v) && v > 0 ? v : 0;
  };
  V2.setBudget = function (n) {
    const v = Number(n);
    store.set(LS.budget, (isFinite(v) && v > 0) ? v : 0);
  };
  V2.mySubs = function () {
    const s = store.get(LS.mySubs, []);
    return Array.isArray(s) ? s : [];
  };
  V2.subMonthlyCny = function (s) {
    if (!s) return 0;
    const p = Number(s.price) || 0;
    return (s.currency === 'USD' ? p * USD_CNY : p);
  };
  V2.spendRecord = function () {
    const r = store.get(LS.spendMonths, {});
    return (r && typeof r === 'object' && !Array.isArray(r)) ? r : {};
  };
  V2.writeSpendRecord = function (apiCny, subCny) {
    const rec = V2.spendRecord();
    const now = new Date();
    const key = monthKeyOf(now);
    rec[key] = [Number(apiCny) || 0, Number(subCny) || 0];
    store.set(LS.spendMonths, rec);
    return rec;
  };
  V2.ledgerSpend = function () {
    const keys = V2.keys();
    let api = 0;
    keys.forEach(function (k) { api += V2.monthUse(k) * V2.keyCny(k); });
    const sub = V2.mySubs().reduce(function (a, s) { return a + V2.subMonthlyCny(s); }, 0);
    const total = api + sub;
    const now = new Date();
    const monthKey = monthKeyOf(now);
    const rec = V2.spendRecord();
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevKey = monthKeyOf(prevDate);
    let prev = null;
    if (Array.isArray(rec[prevKey])) prev = Number(rec[prevKey][0] || 0) + Number(rec[prevKey][1] || 0);
    if (prev === null) {
      let prevApi = 0;
      keys.forEach(function (k) { prevApi += V2.monthUseOffset(k, -1) * V2.keyCny(k); });
      prev = prevApi > 0 ? prevApi : null;
    }
    V2.writeSpendRecord(api, sub);
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const day = Math.max(1, now.getDate());
    const forecast = total / day * daysInMonth;
    const budget = V2.getBudget();
    let delta = null;
    if (prev !== null) {
      const d = prev - total;
      if (Math.abs(d) >= 0.005) delta = d;
    }
    return {
      api: api, sub: sub, total: total, budget: budget, forecast: forecast,
      delta: delta, prev: prev, month: now.getMonth() + 1, monthKey: monthKey,
      daysInMonth: daysInMonth, day: day
    };
  };
  /* 每日 API 花销（当月 1 日到今天；来自各 key 的余额快照下降；USD 折算 CNY） */
  V2.dailySpend = function () {
    const keys = V2.keys();
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth();
    const today = now.getDate();
    const days = [];
    for (let i = 1; i <= today; i++) days.push(0);
    keys.forEach(function (k) {
      if (k.manual) return;
      const hist = Array.isArray(k.hist) ? k.hist.slice().sort(function (a, b) { return a.t - b.t; }) : [];
      if (hist.length < 2) return;
      const rate = V2.keyCny(k);
      for (let i = 1; i < hist.length; i++) {
        const prev = hist[i - 1], cur = hist[i];
        if (!prev || !cur || typeof prev.bal !== 'number' || typeof cur.bal !== 'number') continue;
        const cd = new Date(cur.t);
        if (cd.getFullYear() !== y || cd.getMonth() !== m) continue;
        const drop = prev.bal - cur.bal;
        if (drop > 0) {
          const idx = cd.getDate() - 1;
          if (idx >= 0 && idx < days.length) days[idx] += drop * rate;
        }
      }
    });
    return { days: days, month: m + 1, today: today };
  };

  /* ══════════ 价格库（107 模型 / 49 订阅） ══════════ */
  V2.apiModels = function () { return (V2.data && Array.isArray(V2.data.apiPrices)) ? V2.data.apiPrices : []; };
  V2.subscriptions = function () { return (V2.data && Array.isArray(V2.data.subscriptions)) ? V2.data.subscriptions : []; };
  V2.priceUpdatedAt = function () {
    const s = (V2.data && V2.data.meta && V2.data.meta.priceUpdatedAt) || '';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
  };
  V2.priceUpdatedLabel = function () {
    const p = V2.priceUpdatedAt();
    return p ? (p.m + ' 月 ' + p.d + ' 日') : '—';
  };
  V2.priceNum = function (n) {
    const v = Number(n);
    if (!isFinite(v)) return '—';
    if (Math.abs(v) >= 10) return v.toFixed(0);
    return String(Math.round(v * 100) / 100);
  };
  V2.TASKS = [
    { name: '改写短文', pin: 600, pout: 900 },
    { name: '写代码', pin: 3000, pout: 2000 },
    { name: '读长文档', pin: 20000, pout: 800 }
  ];
  V2.taskCost = function (m, task, times) {
    const t = task || V2.TASKS[0];
    return (Number(times) || 0) * ((t.pin * Number(m.priceIn)) + (t.pout * Number(m.priceOut))) / 1e6;
  };
  V2.cheapestModel = function (task, times) {
    const models = V2.apiModels();
    if (!models.length) return null;
    let best = null;
    models.forEach(function (m) {
      const c = V2.taskCost(m, task || V2.TASKS[0], (times === undefined ? 600 : times));
      if (!best || c < best.cost) best = { m: m, cost: c };
    });
    return best;
  };
  V2.cheapestByMillion = function () {
    let best = null;
    V2.apiModels().forEach(function (m) {
      const s = Number(m.priceIn) + Number(m.priceOut);
      if (!best || s < best.s) best = { m: m, s: s };
    });
    return best ? best.m : null;
  };
  /* 最低付费模型：按默认任务 600/900 算，与首页「现在最省」口径一致 */
  V2.cheapestVendor = function () {
    const b = V2.cheapestModel(V2.TASKS[0], 600);
    return b ? b.m.vendor : '';
  };
  V2.vendorModels = function (vendor) { return V2.apiModels().filter(function (m) { return m.vendor === vendor; }); };
  V2.vendorCheapestModel = function (vendor, task, times) {
    const list = V2.vendorModels(vendor);
    if (!list.length) return null;
    let best = null;
    list.forEach(function (m) {
      const c = V2.taskCost(m, task || V2.TASKS[0], (times === undefined ? 600 : times));
      if (!best || c < best.cost) best = { m: m, cost: c };
    });
    return best;
  };
  /* 官方品牌图标：平台 id（deepseek / moonshot / anthropic…）或分组名（Kimi / GPT / 豆包…）都能认 */
  V2.brandLogo = function (x) {
    const B = V2.brand || {}, logo = B.logo || {}, fg = B.fromGroup || {};
    if (!x) return '';
    const raw = String(x).trim();
    const cands = [V2.PRICE_GROUP[raw], raw, V2.vendorName(raw), raw.split(/[\s（(·]/)[0]];
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i]; if (!c) continue;
      const k = fg[c] || (logo[c.toLowerCase()] ? c.toLowerCase() : '');
      if (k && logo[k]) return '../assets/img/bn/' + logo[k] + '.png';
    }
    return '';
  };
  V2.brandIc = function (x, size, cls) {
    const url = V2.brandLogo(x), s = size || 36;
    const st = 'width:' + s + 'px;height:' + s + 'px;border-radius:' + Math.round(s * 0.26) + 'px';
    if (url) return '<span class="bic' + (cls ? ' ' + cls : '') + '" style="' + st + '"><img src="' + url + '" alt="" loading="lazy" decoding="async"></span>';
    const name = V2.PRICE_GROUP[x] || V2.vendorName(x) || String(x || '?');
    return '<span class="bic txt' + (cls ? ' ' + cls : '') + '" style="' + st + ';font-size:' + Math.round(s * 0.42) + 'px;background:' + V2.vendorColor(name) + '">' + V2.esc(String(name).charAt(0).toUpperCase()) + '</span>';
  };
  V2.vendorColor = function (vendor) {
    const map = {
      'DeepSeek': '#3550e8', 'Claude': '#e8573c', '豆包': '#1aa37f', 'Kimi': '#7b62c4', 'GLM': '#2b93a6',
      'GPT': '#3c9e73', 'Gemini': '#b95c8c', 'Grok': '#6f7787', 'Qwen': '#e05a95', 'ERNIE': '#3550e8',
      '混元': '#1f9fc4', 'MiniMax': '#6b5cf0', '星火': '#d6a31c', 'MiMo': '#c9632a',
      'Amazon': '#d6a31c', 'NVIDIA': '#2f7d5b', 'Cohere': '#3a3f55', 'Mistral': '#e05a95'
    };
    return map[vendor] || '#6e6c82';
  };
  /* 订阅：取最便宜的付费档（月等效，USD→CNY 7.2）；跳过免费/按量 */
  V2.parseTierMonthly = function (tier, sub) {
    if (!tier) return null;
    function parseMoney(str) {
      const txt = String(str || '');
      const m = /([0-9]+(?:\.[0-9]+)?)\s*(万|千)?/.exec(txt);
      if (!m) return null;
      let v = Number(m[1]);
      if (m[2] === '万') v *= 10000; else if (m[2] === '千') v *= 1000;
      const usd = /\$|USD|美元/i.test(txt);
      if (usd) v *= USD_CNY;
      let months = 1;
      if (/\/\s*月|每月|per\s*month|\/mo\b/i.test(txt)) months = 1;
      else if (/\/\s*季|每季|quarter/i.test(txt)) months = 3;
      else if (/\/\s*年|每年|按年|year|\/yr/i.test(txt)) months = 12;
      return { cny: v / months, usd: usd };
    }
    const monthStr = String(tier.month || '').trim();
    if (/按量/i.test(monthStr)) return null;
    if (monthStr && !/免费|议价/i.test(monthStr)) {
      const p = parseMoney(monthStr);
      if (p && p.cny > 0) return { cny: p.cny, raw: monthStr, usd: p.usd };
    }
    const yearStr = String(tier.year || '').trim();
    if (yearStr && !/按量|免费|议价/i.test(yearStr)) {
      const p = parseMoney(yearStr);
      if (p && p.cny > 0) {
        /* year 字段按年计价；若字符串没写周期，强制按 12 个月折算 */
        const annual = /\/\s*年|每年|按年|year|\/yr/i.test(yearStr);
        return { cny: annual ? p.cny : p.cny / 12, raw: yearStr, usd: p.usd };
      }
    }
    return null;
  };
  V2.subMinTier = function (s) {
    let best = null;
    (s && s.tiers || []).forEach(function (t) {
      const p = V2.parseTierMonthly(t, s);
      if (p && (!best || p.cny < best.cny)) best = { tier: t, cny: p.cny, raw: t.month || t.year || '' };
    });
    return best;
  };
  V2.cheapestSubscription = function () {
    /* 账本「按你的用量比价」的订阅基线：只取月付的 AI 模型厂商订阅档，
       避免拿年付办公套件/按量资源包/企业议价档去和一个 API 用量比。
       如果找不到月付版，再退回全库最便宜的付费月等效档。 */
    const apiVendors = {};
    V2.apiModels().forEach(function (m) { apiVendors[m.vendor] = 1; });
    function pick(monthOnly, vendorOnly) {
      let best = null;
      V2.subscriptions().forEach(function (s) {
        if (vendorOnly && !apiVendors[s.vendor]) return;
        (s.tiers || []).forEach(function (t) {
          const ms = String(t.month || '');
          if (monthOnly && !/\/\s*月|每月|per\s*month|\/mo\b/i.test(ms)) return;
          const p = V2.parseTierMonthly(t, s);
          if (!p) return;
          if (!best || p.cny < best.cny) {
            best = {
              sub: s, tier: t, cny: p.cny, usd: p.usd, raw: t.month || t.year || '',
              vendor: s.vendor, product: s.product, tierName: t.name || '付费档'
            };
          }
        });
      });
      return best;
    }
    return pick(true, true) || pick(true, false) || pick(false, true) || pick(false, false);
  };
  V2.subLabel = function (s) {
    if (!s) return '';
    return s.vendor + (s.product && s.product !== s.vendor ? ' ' + s.product : '');
  };
  V2.ledgerPricing = function (taskIndex, times) {
    const task = V2.TASKS[taskIndex] || V2.TASKS[0];
    const n = Number(times) || 600;
    const keys = V2.keys();
    const vendors = [];
    keys.forEach(function (k) {
      const g = V2.PRICE_GROUP[k.vendorId];
      if (g && vendors.indexOf(g) < 0) vendors.push(g);
    });
    const rows = [];
    vendors.forEach(function (v) {
      const best = V2.vendorCheapestModel(v, task, n);
      if (best) rows.push({ kind: 'api', vendor: v, model: best.m, cost: best.cost, color: V2.vendorColor(v) });
    });
    const cheapest = V2.cheapestModel(task, n);
    if (cheapest && !rows.some(function (r) { return r.model.id === cheapest.m.id; })) {
      rows.push({ kind: 'api', vendor: cheapest.m.vendor, model: cheapest.m, cost: cheapest.cost, color: V2.vendorColor(cheapest.m.vendor) });
    }
    rows.sort(function (a, b) { return a.cost - b.cost; });
    const sub = V2.cheapestSubscription();
    const all = rows.map(function (r) { return r.cost; });
    if (sub) all.push(sub.cny);
    const max = Math.max.apply(null, all.concat([0.000001]));
    let subRow = null;
    if (sub) {
      subRow = {
        kind: 'sub', name: '订阅会员', label: '订阅会员（' + sub.vendor + ' ' + sub.tierName + '）',
        cost: sub.cny, color: '#c9c4ba', plan: sub, width: Math.max(3, Math.min(100, sub.cny / max * 100))
      };
    }
    rows.forEach(function (r) { r.width = Math.max(3, Math.min(100, r.cost / max * 100)); });
    const bestApi = rows.length ? rows[0] : null;
    let tip = '';
    if (bestApi) {
      const name = bestApi.model.name;
      if (sub) {
        tip = bestApi.cost < sub.cny
          ? ('按量付费更划算：' + name + ' 每月约 ¥' + bestApi.cost.toFixed(2) + '，比订阅（' + sub.vendor + ' ' + sub.tierName + '）省 ¥' + (sub.cny - bestApi.cost).toFixed(2))
          : ('这个用量订阅会员更划算（' + sub.vendor + ' ' + sub.tierName + ' ¥' + sub.cny.toFixed(2) + '/月）');
      } else {
        tip = '按量付费约 ¥' + bestApi.cost.toFixed(2) + ' 每月（' + name + '）';
      }
    }
    return { task: task, times: n, rows: rows, subRow: subRow, tip: tip, cheapest: cheapest, subscription: sub };
  };
  /* 模型/订阅搜索（比价页） */
  V2.modelHay = function (m) {
    let alias = '';
    try {
      const a = (V2.extra && V2.extra.vendorAlias) || {};
      alias = a[m.vendor] || '';
    } catch (e) { /* ignore */ }
    return [m.id, m.name, m.vendor, alias, m.note || '', (m.scenarios || []).join(' '), (m.caps || []).join(' ')].join(' ').toLowerCase();
  };
  V2.searchModels = function (query) {
    const q = String(query || '').trim().toLowerCase();
    const list = V2.apiModels();
    if (!q) return list;
    const terms = q.split(/[\s,，、;；]+/).filter(Boolean);
    return list.filter(function (m) {
      const hay = V2.modelHay(m);
      return terms.every(function (t) {
        if (hay.indexOf(t) >= 0) return true;
        if (Array.isArray(m.scenarios) && m.scenarios.some(function (s) { return String(s).toLowerCase().indexOf(t) >= 0; })) return true;
        return false;
      });
    });
  };
  V2.searchSubs = function (query) {
    const q = String(query || '').trim().toLowerCase();
    const list = V2.subscriptions();
    if (!q) return list;
    const terms = q.split(/[\s,，、;；]+/).filter(Boolean);
    return list.filter(function (s) {
      const hay = [s.vendor, s.product, s.company, s.cnAvailable || '', (s.tiers || []).map(function (t) { return t.name + ' ' + (t.benefits || ''); }).join(' ')].join(' ').toLowerCase();
      return terms.every(function (t) { return hay.indexOf(t) >= 0; });
    });
  };
  V2.modelsByVendor = function (list) {
    const groups = [];
    const map = {};
    (list || []).forEach(function (m) {
      if (!map[m.vendor]) { map[m.vendor] = { vendor: m.vendor, models: [] }; groups.push(map[m.vendor]); }
      map[m.vendor].models.push(m);
    });
    groups.forEach(function (g) {
      g.models.sort(function (a, b) { return (Number(a.priceIn) + Number(a.priceOut)) - (Number(b.priceIn) + Number(b.priceOut)); });
    });
    return groups;
  };
})();
