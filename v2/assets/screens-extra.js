/* izyAether v2「纸与墨」· 旧功能换皮页：比价 / 账户 / 添加账户 / 回收站
 * 依据：交接说明 §2.1（旧功能 → 新位置）、§5.7 搜索条；数据口径 app-data.json
 */
(function () {
  'use strict';
  const V2 = window.V2, esc = V2.esc, store = V2.store, LS = V2.LS;
  V2.state = V2.state || {};
  const CAPS = { fn: '函数调用', vision: '视觉', reasoning: '推理', search: '搜索' };
  const cmpCtx = { task: 0, times: 600 };
  function st() {
    if (!V2.state.compare) V2.state.compare = { tab: 'api', ids: [], closed: {}, q: '' };
    return V2.state.compare;
  }
  function ledgerNow() {
    const ls = V2.state.ledger || { task: 0, times: 600 };
    return { index: ls.task || 0, task: V2.TASKS[ls.task || 0] || V2.TASKS[0], times: ls.times || 600 };
  }
  function capTxt(caps) { return (caps || []).map(function (c) { return CAPS[c] || c; }).join(' / ') || '—'; }
  function regionOf(vendor) {
    const o = ((V2.data && V2.data.vendorOrder) || []).filter(function (x) { return x.vendor === vendor; })[0];
    return !!(o && o.region === 'cn');
  }
  function ctxTxt(k) { const v = Number(k) || 0; return v >= 1000 ? (v / 1000) + 'M' : v + 'K'; }
  function hayOf(m) { return [m.name, m.vendor, capTxt(m.caps), (m.scenarios || []).join(' '), m.note].join(' ').toLowerCase(); }
  function subPrice(s, t) { return V2.parseTierMonthly(t, s); }
  function subBest(s) {
    let best = null;
    (s.tiers || []).forEach(function (t, i) {
      const p = subPrice(s, t);
      if (p && p.cny > 0 && (!best || p.cny < best.cny)) best = { tier: t, i: i, cny: p.cny, raw: t.month || t.year || '' };
    });
    return best;
  }
  function tierLabel(t) { return t.name + ' · ' + (t.month || t.year || '—'); }
  function subRecordName(s, t) { return String(s.product || s.vendor).split('（')[0] + ' ' + (t.name || ''); }
  function hasSub(s, t, p) {
    const name = subRecordName(s, t);
    return V2.mySubs().some(function (x) { return x.brand === s.vendor && x.name === name && Math.abs(Number(x.price) - p.cny) < 0.01; });
  }
  function groupsNow() {
    const now = ledgerNow();
    const map = {};
    V2.apiModels().forEach(function (m) {
      const cost = V2.taskCost(m, now.task, now.times);
      const v = m.vendor || '未分组';
      if (!map[v]) map[v] = { vendor: v, models: [], min: Infinity };
      map[v].models.push({ m: m, cost: cost });
    });
    const order = ((V2.data && V2.data.vendorOrder) || []).map(function (x) { return x.vendor; });
    const keys = Object.keys(map);
    keys.sort(function (a, b) {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      if (ia < 0 && ib < 0) return a.localeCompare(b);
      if (ia < 0) return 1; if (ib < 0) return -1; return ia - ib;
    });
    const out = keys.map(function (k) {
      const g = map[k];
      g.models.sort(function (a, b) { return a.cost - b.cost; });
      g.min = g.models[0].cost;
      return g;
    });
    out.sort(function (a, b) { return a.min - b.min; });
    return { groups: out, now: now };
  }
  function apiBody() {
    const s = st();
    const data = groupsNow();
    const q = String(s.q || '').trim().toLowerCase();
    const allClosed = data.groups.length > 0 && data.groups.every(function (g) { return s.closed[g.vendor] === true; });
    const tasks = V2.TASKS.map(function (t, i) {
      return '<button type="button" class="seg' + (i === data.now.index ? ' on' : '') + '" data-act="compareTask" data-task="' + i + '">' + esc(t.name) + '</button>';
    }).join('');
    const groupsHtml = data.groups.map(function (g) {
      const closed = s.closed[g.vendor] === true;
      const rows = g.models.map(function (x) {
        const m = x.m;
        const sel = s.ids.indexOf(m.id) >= 0;
        return '<div class="cm' + (sel ? ' sel' : '') + '" data-hay="' + esc(hayOf(m)) + '" data-id="' + esc(m.id) + '" data-act="comparePick">' +
          '<button type="button" class="cm-pick' + (sel ? ' on' : '') + '" data-act="comparePick" data-id="' + esc(m.id) + '" aria-pressed="' + (sel ? 'true' : 'false') + '" aria-label="加入对比">' + (sel ? V2.icon('check', 14, 2.6) : '') + '</button>' +
          '<div class="cm-main"><div class="cm-name">' + esc(m.name || m.id) + '</div><div class="cm-meta">' + esc(capTxt(m.caps)) + ' · ' + esc(ctxTxt(m.contextK)) + ' · ' + (regionOf(m.vendor) ? '国内直连' : '海外网络') + '</div></div>' +
          '<div class="cm-price"><b>¥' + V2.priceNum(m.priceIn) + ' / ¥' + V2.priceNum(m.priceOut) + '</b><span>输入 / 输出 每百万</span></div>' +
          '<div class="cm-month"><b>¥' + x.cost.toFixed(2) + '</b><span>/ 月</span></div></div>';
      }).join('');
      return '<section class="cg' + (closed ? ' closed' : '') + '" data-vendor="' + esc(g.vendor) + '">' +
        '<button type="button" class="cg-h" data-act="compareGroup" data-vendor="' + esc(g.vendor) + '" aria-expanded="' + (!closed) + '">' +
        '<span class="cg-dot" style="background:' + V2.vendorColor(g.vendor) + '"></span><span class="cg-name">' + esc(g.vendor) + '</span><span class="cg-count">' + g.models.length + ' 款</span>' +
        '<span class="cg-best">最低 ¥' + g.min.toFixed(2) + ' / 月</span><span class="cg-chev">' + (closed ? '▸' : '▾') + '</span></button>' +
        '<div class="cg-rows">' + rows + '</div></section>';
    }).join('');
    return '<div class="cmp-api">' +
      '<p class="cmp-owntask"><span>按「' + esc(data.now.task.name) + '」每月约 <b>' + data.now.times + '</b> 次估算（含输入+输出）</span></p>' +
      '<div class="segwrap cmp-tasks">' + tasks + '</div>' +
      '<div class="cmp-tools"><span class="cmp-count">' + V2.apiModels().length + ' 个模型 · 23 家厂商</span><button type="button" class="cmp-allbtn" data-act="compareAll">' + (allClosed ? '全部展开' : '全部收起') + '</button></div>' +
      '<div class="cmp-groups">' + groupsHtml + '</div>' +
      '<div class="cmp-empty" id="cmpEmpty" hidden>没有匹配的模型。换个词，或直接问「写代码哪个划算」。</div>' +
      '</div>';
  }
  function subBody() {
    const s = st();
    const list = V2.subscriptions();
    const html = list.map(function (sub) {
      const b = subBest(sub);
      const tiers = (sub.tiers || []).map(function (t, i) {
        const p = subPrice(sub, t);
        if (!p || p.cny <= 0) return '';
        const already = hasSub(sub, t, p);
        return '<button type="button" class="tier' + (already ? ' on' : '') + '" data-act="compareSubAdd" data-vendor="' + esc(sub.vendor) + '" data-product="' + esc(sub.product) + '" data-tier="' + i + '"' + (already ? ' disabled' : '') + '>' +
          '<span class="tier-n">' + esc(tierLabel(t)) + '</span><span class="tier-p">' + (already ? '已记' : '+ 记入我的订阅') + '</span></button>';
      }).join('');
      return '<article class="scard" data-hay="' + esc([sub.vendor, sub.product, sub.company, (sub.tiers || []).map(function (t) { return t.name + ' ' + (t.month || '') + ' ' + (t.year || '') + ' ' + (t.benefits || ''); }).join(' ')].join(' ').toLowerCase()) + '">' +
        '<div class="scard-h"><span class="cg-dot" style="background:' + V2.vendorColor(sub.vendor) + '"></span><div class="scard-t"><b>' + esc(sub.product || sub.vendor) + '</b><span>' + esc(sub.vendor) + (sub.company ? ' · ' + esc(sub.company) : '') + (sub.cnAvailable ? ' · ' + esc(sub.cnAvailable) : '') + '</span></div>' +
        (b ? '<span class="scard-best">' + esc(b.tier.name) + '<b>≈¥' + b.cny.toFixed(2) + '/月</b></span>' : '') + '</div>' +
        (tiers ? '<div class="scard-tiers">' + tiers + '</div>' : '<div class="scard-notiers">这一项没有可用的按月价格</div>') + '</article>';
    }).join('');
    return '<div class="cmp-subs">' +
      '<div class="cmp-subtop"><span>' + list.length + ' 个订阅</span><button type="button" class="my-subs-btn" data-act="compareMySubs">我的订阅 <b id="cmpMySubCount">' + V2.mySubs().length + '</b></button></div>' +
      '<div class="cmp-scards">' + html + '</div>' +
      '<div class="cmp-empty" id="cmpEmpty" hidden>没有匹配的订阅。</div></div>';
  }
  V2.screens.compare = function (ctx) {
    const s = st();
    const tab = s.tab === 'subs' ? 'subs' : 'api';
    const updated = V2.priceUpdatedLabel();
    const q = String(s.q || '');
    const body = tab === 'api' ? apiBody() : subBody();
    const html = '<div class="screen cmp" data-screen="compare">' +
      '<header class="ext-top" id="cmpTop"><button type="button" class="rb soft" data-act="extBack" data-to="ledger" aria-label="返回">' + V2.icon('close', 18, 2.4) + '</button>' +
      '<span class="ext-title">比价</span><span class="ext-spacer"></span></header>' +
      '<div class="cmp-scroll" id="cmpScroll">' +
      '<div class="cmp-searchrow"><span class="cmp-searchic">' + V2.icon('search', 18, 2) + '</span><input id="cmpSearch" class="cmp-search" type="search" autocomplete="off" spellcheck="false" placeholder="搜模型、厂商，或问「写代码哪个划算」" value="' + esc(q) + '" data-input="compareSearch"><button type="button" class="cmp-clear" data-act="compareClearSearch" aria-label="清空搜索">' + V2.icon('close', 13, 2.6) + '</button></div>' +
      '<div class="segwrap cmp-tabs"><button type="button" class="seg' + (tab === 'api' ? ' on' : '') + '" data-act="compareTab" data-tab="api">API 价格</button><button type="button" class="seg' + (tab === 'subs' ? ' on' : '') + '" data-act="compareTab" data-tab="subs">会员订阅</button></div>' +
      '<div class="cmp-meta"><span>' + V2.apiModels().length + ' 个模型 / 23 家厂商 · ' + V2.subscriptions().length + ' 个订阅 · 价格更新于 ' + esc(updated) + '</span></div>' +
      body +
      '</div>' +
      (tab === 'api' && s.ids.length ? '<div class="g cmp-bar"><span class="cmp-barcount">已选 <b>' + s.ids.length + '</b> / 4 个模型</span><button type="button" class="cmp-barc" data-act="compareClear">清空</button><button type="button" class="cmp-bargo" data-act="compareStart">开始对比</button></div>' : '') +
      '</div>';
    return { html: html, bind: bindCompare };
  };
  function bindCompare() {
    const sc = document.getElementById('cmpScroll');
    if (sc) sc.scrollTop = 0;
    applyCompareSearch();
    const input = document.getElementById('cmpSearch');
    if (input) {
      input.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const q = input.value.trim();
        const taskHit = /写代码|代码|编程/.test(q) ? 1 : (/长文档|读长|论文/.test(q) ? 2 : (/改写|短文|润色/.test(q) ? 0 : -1));
        if (taskHit >= 0) {
          if (!V2.state.ledger) V2.state.ledger = { task: 0, times: 600 };
          V2.state.ledger.task = taskHit;
          st().q = '';
          V2.render();
        }
      });
    }
  }
  function applyCompareSearch() {
    const s = st();
    const root = document.querySelector('.cmp');
    if (!root) return;
    const q = String(s.q || '').trim().toLowerCase();
    root.classList.toggle('searching', !!q);
    if (s.tab === 'subs') {
      let n = 0;
      root.querySelectorAll('.scard').forEach(function (el) {
        const hit = !q || (el.dataset.hay || '').indexOf(q) >= 0;
        el.classList.toggle('off', !hit);
        if (hit) n++;
      });
      const empty = document.getElementById('cmpEmpty');
      if (empty) empty.hidden = n > 0;
      return;
    }
    let groupsShown = 0;
    root.querySelectorAll('.cg').forEach(function (g) {
      const vendor = (g.dataset.vendor || '').toLowerCase();
      const vendorHit = !!q && vendor.indexOf(q) >= 0;
      let any = false;
      g.querySelectorAll('.cm').forEach(function (el) {
        const hit = !q || vendorHit || (el.dataset.hay || '').indexOf(q) >= 0;
        el.classList.toggle('off', !hit);
        if (hit) any = true;
      });
      const visible = !q || any;
      g.classList.toggle('hide', !visible);
      if (visible && any) groupsShown++;
    });
    const empty = document.getElementById('cmpEmpty');
    if (empty) empty.hidden = !q || groupsShown > 0;
  }
  V2.inputs.compareSearch = function (el) {
    st().q = el.value || '';
    applyCompareSearch();
  };
  V2.actions.compareSearch = function (el) {
    const s = st();
    const q = String((el && el.value) || '').trim();
    if (/写代码|代码|编程/.test(q)) { if (!V2.state.ledger) V2.state.ledger = { task: 0, times: 600 }; V2.state.ledger.task = 1; s.q = ''; V2.render(); return; }
    s.q = q; applyCompareSearch();
  };
  V2.actions.compareClearSearch = function () {
    const s = st(); s.q = '';
    const el = document.getElementById('cmpSearch'); if (el) el.value = '';
    applyCompareSearch();
  };
  V2.actions.compareTab = function (el) {
    const s = st(); s.tab = el.dataset.tab === 'subs' ? 'subs' : 'api'; s.q = ''; V2.render();
  };
  V2.actions.compareTask = function (el) {
    const i = Number(el.dataset.task);
    if (!(i >= 0 && i < V2.TASKS.length)) return;
    if (!V2.state.ledger) V2.state.ledger = { task: 0, times: 600 };
    V2.state.ledger.task = i;
    V2.render();
  };
  V2.actions.compareGroup = function (el) {
    const s = st(), v = el.dataset.vendor;
    s.closed[v] = s.closed[v] ? false : true;
    V2.render();
  };
  V2.actions.compareAll = function () {
    const s = st();
    const data = groupsNow();
    const allClosed = data.groups.length > 0 && data.groups.every(function (g) { return s.closed[g.vendor] === true; });
    s.closed = {};
    if (!allClosed) data.groups.forEach(function (g) { s.closed[g.vendor] = true; });
    V2.render();
  };
  V2.actions.comparePick = function (el) {
    const s = st(), id = el.dataset.id;
    const idx = s.ids.indexOf(id);
    if (idx >= 0) s.ids.splice(idx, 1);
    else {
      if (s.ids.length >= 4) { V2.toast('最多同时对比 4 个模型'); return; }
      s.ids.push(id);
    }
    V2.render();
  };
  V2.actions.compareClear = function () { st().ids = []; V2.render(); };
  V2.actions.compareStart = function () {
    const s = st();
    const ms = s.ids.map(function (id) { return V2.apiModels().filter(function (m) { return m.id === id; })[0]; }).filter(Boolean);
    if (ms.length < 2) { V2.toast('至少选 2 个模型'); return; }
    openCompareSheet(ms);
  };
  function bestVal(ms, field, lower) {
    let best = null;
    ms.forEach(function (m) {
      const v = field === 'ctx' ? (Number(m.contextK) || 0) : Number(m[field]);
      if (best === null || (lower ? v < best : v > best)) best = v;
    });
    return best;
  }
  function topCell(ms, field, lower, m) {
    const best = bestVal(ms, field, lower);
    const allSame = ms.every(function (x) { const v = field === 'ctx' ? (Number(x.contextK) || 0) : Number(x[field]); return v === best; });
    const v = field === 'ctx' ? (Number(m.contextK) || 0) : Number(m[field]);
    return !allSame && v === best;
  }
  function openCompareSheet(ms) {
    const now = ledgerNow();
    const head = '<div class="cth"></div>' + ms.map(function (m) {
      return '<div class="cth" style="background:' + V2.vendorColor(m.vendor) + '"><b>' + esc(m.name || m.id) + '</b><span>' + esc(m.vendor) + '</span></div>';
    }).join('');
    function row(label, fn, cls) {
      return '<div class="ctr"><span class="ctl">' + label + '</span>' + ms.map(function (m, i) { return '<span class="ctc ' + (cls || '') + '">' + fn(m, i) + '</span>'; }).join('') + '</div>';
    }
    const rows = row('输入价', function (m) { const top = topCell(ms, 'priceIn', true, m); return '<b>¥' + V2.priceNum(m.priceIn) + '</b><i>每百万</i>' + (top ? '<em>最低</em>' : ''); }, 'price') +
      row('输出价', function (m) { const top = topCell(ms, 'priceOut', true, m); return '<b>¥' + V2.priceNum(m.priceOut) + '</b><i>每百万</i>' + (top ? '<em>最低</em>' : ''); }, 'price') +
      row('估算月费', function (m) { return '<b>¥' + V2.taskCost(m, now.task, now.times).toFixed(2) + '</b><i>' + esc(now.task.name) + ' ' + now.times + ' 次</i>'; }, '') +
      row('上下文', function (m) { const top = topCell(ms, 'ctx', false, m); return '<b>' + ctxTxt(m.contextK) + '</b>' + (top ? '<em>最长</em>' : ''); }, '') +
      row('能力', function (m) { return esc(capTxt(m.caps)); }, 'sub') +
      row('场景', function (m) { return esc((m.scenarios || []).join(' · ') || '—'); }, 'sub') +
      row('网络', function (m) { return regionOf(m.vendor) ? '国内直连' : '海外网络'; }, 'sub');
    const lines = [];
    const names = function (field, lower) {
      const best = bestVal(ms, field, lower); const allSame = ms.every(function (x) { const v = field === 'ctx' ? (Number(x.contextK) || 0) : Number(x[field]); return v === best; });
      if (allSame) return '';
      return ms.filter(function (x) { const v = field === 'ctx' ? (Number(x.contextK) || 0) : Number(x[field]); return v === best; }).map(function (x) { return esc(x.name || x.id); }).join('、');
    };
    const ni = names('priceIn', true); if (ni) lines.push(['输入最低', ni, '¥' + V2.priceNum(bestVal(ms, 'priceIn', true))]);
    const no = names('priceOut', true); if (no) lines.push(['输出最低', no, '¥' + V2.priceNum(bestVal(ms, 'priceOut', true))]);
    const nc = names('ctx', false); if (nc) lines.push(['最长上下文', nc, ctxTxt(bestVal(ms, 'ctx', false))]);
    const summary = lines.length ? '<div class="cmp-sum"><div class="cmp-sum-t">差异摘要</div>' + lines.map(function (l) { return '<div class="cmp-sumrow"><span>' + l[0] + '</span><b>' + l[1] + '</b><em>' + l[2] + '</em></div>'; }).join('') + '</div>' : '';
    const notes = ms.map(function (m) { return '<div class="cmp-note"><b>' + esc(m.name || m.id) + '</b><span>' + esc(m.note || '') + '</span><span class="cmp-note-u">' + esc(m.baseUrl || '') + '</span></div>'; }).join('');
    const inner = '<div class="sheet-inner cmp-sheet"><div class="sheet-head"><span class="sheet-title">模型对比</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">同时看输入+输出价；估算按「' + esc(now.task.name) + '」每月 ' + now.times + ' 次。价格更新于 ' + esc(V2.priceUpdatedLabel()) + '。</p>' +
      '<div class="cmp-tablewrap"><div class="cmp-table" style="grid-template-columns:62px repeat(' + ms.length + ',118px)">' + head + rows + '</div></div>' +
      summary + '<div class="cmp-notes">' + notes + '</div>' +
      '<p class="sheet-note">未计缓存命中、批量折扣、限时优惠与会员额度；价格与能力以各厂商官网为准。</p></div>';
    V2.sheet(inner, { label: '模型对比' });
  }
  function openMySubsSheet() {
    const subs = V2.mySubs();
    const total = subs.reduce(function (a, s) { return a + V2.subMonthlyCny(s); }, 0);
    const rows = subs.length ? subs.map(function (s) {
      return '<div class="mysub"><div class="mysub-l"><b>' + esc(s.name || s.brand || '订阅') + '</b><span>' + esc(s.brand || '') + (s.day ? ' · 每月 ' + s.day + ' 日' : '') + '</span></div><span class="mysub-p">¥' + V2.subMonthlyCny(s).toFixed(2) + '</span><button type="button" class="mysub-del" data-act="compareMySubDel" data-id="' + esc(s.id) + '">删</button></div>';
    }).join('') : '<div class="hempty">还没有记入订阅。去会员订阅列表里点「+ 记入我的订阅」。</div>';
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">我的订阅</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">这些订阅会按月计入账本的「本月已花」。总计：¥' + total.toFixed(2) + ' / 月。</p>' +
      '<div class="mysubs">' + rows + '</div>' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn soft" data-act="compareTabSubs">← 回会员订阅</button></div></div>';
    V2.sheet(inner, { label: '我的订阅' });
  }
  V2.actions.compareMySubs = function () { openMySubsSheet(); };
  V2.actions.compareTabSubs = function () { V2.closeSheet(); st().tab = 'subs'; V2.render(); };
  V2.actions.compareMySubDel = function (el) {
    const id = el.dataset.id;
    const list = V2.mySubs().filter(function (x) { return String(x.id) !== String(id); });
    store.set(LS.mySubs, list);
    V2.closeSheet(); V2.toast('已删除订阅'); V2.render();
    setTimeout(function () { openMySubsSheet(); }, 60);
  };
  V2.actions.compareSubAdd = function (el) {
    const vendor = el.dataset.vendor, product = el.dataset.product, ti = Number(el.dataset.tier);
    const sub = V2.subscriptions().filter(function (s) { return s.vendor === vendor && s.product === product; })[0];
    if (!sub || !sub.tiers || !sub.tiers[ti]) return;
    const t = sub.tiers[ti], p = subPrice(sub, t);
    if (!p || p.cny <= 0) { V2.toast('这一档没有可用的月价格'); return; }
    if (hasSub(sub, t, p)) { V2.toast('已经记过这一档'); return; }
    const list = V2.mySubs();
    list.push({ id: 's' + Date.now(), brand: sub.vendor, name: subRecordName(sub, t), price: p.cny, currency: 'CNY', day: new Date().getDate() });
    store.set(LS.mySubs, list);
    el.classList.add('on'); el.disabled = true;
    const pspan = el.querySelector('.tier-p'); if (pspan) pspan.textContent = '已记';
    const c = document.getElementById('cmpMySubCount'); if (c) c.textContent = String(list.length);
    V2.toast('已记入我的订阅（¥' + p.cny.toFixed(2) + ' / 月）');
  };
  V2.actions.extBack = function (el) {
    const to = el.dataset.to || 'ledger';
    V2.go(to);
  };
  V2.changes = V2.changes || {};

  /* ══════════ 添加账户（旧 AddKeyPage 换皮） ══════════ */
  function vendorList() {
    const out = [], seen = {};
    V2.autoVendors.forEach(function (id) { seen[id] = 1; out.push({ id: id, name: V2.vendorName(id), auto: true }); });
    ((V2.data && V2.data.manualVendors) || []).forEach(function (v) {
      if (!v || !v.id || seen[v.id]) return;
      seen[v.id] = 1;
      out.push({ id: v.id, name: V2.vendorName(v.id), auto: V2.supportsAutoBalance(v.id) });
    });
    return out;
  }
  function addKeyCtx(ctx) {
    const list = vendorList();
    let vendor = (ctx && ctx.args && ctx.args[0]) || 'deepseek';
    if (!list.some(function (v) { return v.id === vendor; })) vendor = 'deepseek';
    const auto = V2.supportsAutoBalance(vendor);
    const mode = auto && !(ctx && ctx.params && ctx.params.mode === 'manual') ? 'auto' : 'manual';
    const from = (ctx && ctx.params && ctx.params.from) || 'ledger';
    return { vendor: vendor, auto: auto, mode: mode, from: from, list: list };
  }
  V2.screens.addkey = function (ctx) {
    const c = addKeyCtx(ctx);
    const opts = c.list.map(function (v) { return '<option value="' + esc(v.id) + '"' + (v.id === c.vendor ? ' selected' : '') + '>' + esc(v.name) + '（' + (v.auto ? '可自动读余额' : '手动记余额') + '）</option>'; }).join('');
    const modeTabs = c.auto ? '<div class="segwrap addkey-modes"><button type="button" class="seg' + (c.mode === 'auto' ? ' on' : '') + '" data-act="addKeyMode" data-mode="auto">API Key 自动读</button><button type="button" class="seg' + (c.mode === 'manual' ? ' on' : '') + '" data-act="addKeyMode" data-mode="manual">手动记余额</button></div>' : '';
    const form = c.mode === 'auto' ? (
      '<label class="field-label">API Key</label><input id="addKeySecret" class="field" type="password" autocomplete="off" spellcheck="false" placeholder="sk-... 或厂商的 key">' +
      '<p class="form-note">Key 只存在本浏览器；余额查询由浏览器直接发请求给厂商。部分厂商的接口会挡跨域（CORS），失败会在账户里显示原因，可改用手动记余额。</p>'
    ) : (
      '<label class="field-label">当前余额</label><input id="addKeyBalance" class="field" type="text" inputmode="decimal" autocomplete="off" placeholder="例如 100.00">' +
      '<div class="addkey-row"><div><label class="field-label">币种</label><select id="addKeyCur" class="field"><option value="CNY" selected>人民币 ¥</option><option value="USD">美元 $</option></select></div></div>' +
      '<p class="form-note">' + (c.auto ? '已选厂商支持自动读余额；这里改成手动记账后，余额不会自动刷新。' : '这个厂商需要到官网控制台看余额，手动填进来。账本只做本地记账。') + '</p>'
    );
    const html = '<div class="screen addkey" data-screen="addkey" data-vendor="' + esc(c.vendor) + '" data-mode="' + c.mode + '" data-from="' + esc(c.from) + '">' +
      '<header class="ext-top" id="addkeyTop"><button type="button" class="rb soft" data-act="extBack" data-to="' + esc(c.from) + '" aria-label="返回">' + V2.icon('close', 18, 2.4) + '</button><span class="ext-title">添加账户</span><span class="ext-spacer"></span></header>' +
      '<div class="ext-scroll">' +
      '<div class="ext-card"><label class="field-label">厂商</label><select id="addKeyVendor" class="field" data-change="addKeyVendor">' + opts + '</select>' +
      '<p class="form-note">自动读取：DeepSeek / Kimi / GLM；其余厂商手动记。</p></div>' +
      modeTabs +
      '<div class="ext-card">' + form +
      '<label class="field-label" style="margin-top:14px">别名（可选）</label><input id="addKeyAlias" class="field" type="text" maxlength="20" placeholder="默认">' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn" data-act="addKeySave">' + (c.mode === 'auto' ? '保存并读取余额' : '保存余额') + '</button></div></div>' +
      '<p class="form-note">添加后进入账户详情；账本会按余额下降估算本月花销。</p></div></div>';
    return { html: html, bind: function () { const sc = document.querySelector('.ext-scroll'); if (sc) sc.scrollTop = 0; } };
  };
  V2.actions.addKeyMode = function (el) {
    const root = document.querySelector('.addkey'); if (!root) return;
    const vendor = root.dataset.vendor, from = root.dataset.from;
    V2.go('addkey/' + encodeURIComponent(vendor) + '?mode=' + (el.dataset.mode === 'manual' ? 'manual' : 'auto') + '&from=' + encodeURIComponent(from));
  };
  V2.changes.addKeyVendor = function (el) {
    const root = document.querySelector('.addkey'); if (!root) return;
    const mode = root.dataset.mode, from = root.dataset.from;
    const v = el.value;
    const auto = V2.supportsAutoBalance(v);
    V2.go('addkey/' + encodeURIComponent(v) + '?' + (mode === 'manual' ? 'mode=manual&' : '') + 'from=' + encodeURIComponent(from));
    if (!auto) V2.toast('这个厂商手动记余额');
  };
  V2.actions.addKeySave = async function () {
    const root = document.querySelector('.addkey'); if (!root) return;
    const vendor = root.dataset.vendor, mode = root.dataset.mode, from = root.dataset.from || 'ledger';
    const alias = (document.getElementById('addKeyAlias') || {}).value || '';
    const al = String(alias || '').trim();
    if (mode === 'auto') {
      const secret = ((document.getElementById('addKeySecret') || {}).value || '').trim();
      if (!secret) { V2.toast('先填 API Key'); return; }
      const rec = V2.addAutoKey(vendor, secret, al);
      V2.toast('已保存，正在读余额…');
      let res = null;
      try { res = await V2.refreshKey(rec.id); } catch (e) { res = { ok: false, detail: '网络错误' }; }
      V2.go('account/' + encodeURIComponent(rec.id) + '?from=' + encodeURIComponent(from));
      if (res && res.ok) V2.toast('余额已读到');
      else V2.toast('余额读取失败：' + ((res && res.detail) || '见账户详情'));
    } else {
      const balEl = document.getElementById('addKeyBalance');
      const bal = Number(String((balEl && balEl.value) || '').replace(/[^0-9.]/g, ''));
      if (!isFinite(bal) || bal < 0) { V2.toast('填一个余额数字'); if (balEl) balEl.focus(); return; }
      const cur = (document.getElementById('addKeyCur') || {}).value || 'CNY';
      const rec = V2.addManualKey(vendor, bal, cur, al);
      V2.toast('已保存账户');
      V2.go('account/' + encodeURIComponent(rec.id) + '?from=' + encodeURIComponent(from));
    }
  };

  /* ══════════ 账户详情（旧 QuotaDetailPage） ══════════ */
  V2.screens.account = function (ctx) {
    const id = (ctx && ctx.args && ctx.args[0]) || '';
    const k = V2.accountById(id);
    const from = (ctx && ctx.params && ctx.params.from) || 'ledger';
    if (!k) {
      const html = '<div class="screen account" data-screen="account"><header class="ext-top" id="accountTop"><button type="button" class="rb soft" data-act="extBack" data-to="' + esc(from) + '" aria-label="返回">' + V2.icon('close', 18, 2.4) + '</button><span class="ext-title">账户</span><span class="ext-spacer"></span></header>' +
        '<div class="ext-empty"><div class="stk3">🗂️</div><b>这个账户不在了</b><span>可能已经删除。回账本再录入一个。</span><button type="button" class="sheet-btn" data-act="extBack" data-to="ledger">回账本</button></div></div>';
      return { html: html, bind: function () {} };
    }
    const vendor = V2.vendorName(k.vendorId);
    const bal = typeof k.bal === 'number' ? k.bal : null;
    const use = V2.monthUse(k) * V2.keyCny(k);
    const hist = (Array.isArray(k.hist) ? k.hist.slice().sort(function (a, b) { return b.t - a.t; }) : []).slice(0, 12);
    const histHtml = hist.length ? hist.map(function (h, i) {
      const prev = hist[i + 1];
      const drop = prev ? (prev.bal - h.bal) : 0;
      return '<div class="ah-row"><span>' + V2.dateTime(h.t) + '</span><b>' + (k.cur === 'USD' ? '$' : '¥') + V2.fmt2(h.bal) + '</b>' + (drop > 0 ? '<em>−' + (k.cur === 'USD' ? '$' : '¥') + V2.fmt2(drop) + '</em>' : '') + '</div>';
    }).join('') : '<div class="hempty">还没有余额记录。刷新一次就有了。</div>';
    const status = bal === null && k.msg ? '<span class="acc-err">' + esc(k.msg) + '</span>' : '';
    const html = '<div class="screen account" data-screen="account"><header class="ext-top" id="accountTop"><button type="button" class="rb soft" data-act="extBack" data-to="' + esc(from) + '" aria-label="返回">' + V2.icon('close', 18, 2.4) + '</button><span class="ext-title">账户</span><span class="ext-spacer"></span></header>' +
      '<div class="ext-scroll">' +
      '<div class="ext-card acc-hero"><div class="acc-top"><span class="cg-dot" style="background:' + V2.vendorColor(V2.PRICE_GROUP[k.vendorId] || k.vendorId) + '"></span><b>' + esc(k.alias && k.alias !== '默认' ? k.alias : V2.vendorName(k.vendorId)) + '</b>' + (k.alias && k.alias !== '默认' ? '<span class="acc-vendor">' + esc(V2.vendorName(k.vendorId)) + '</span>' : '') + '<span class="acc-kind">' + (k.manual ? '手动记账' : '自动读余额') + '</span></div>' +
      '<div class="acc-balance">' + (bal === null ? '—' : ((k.cur === 'USD' ? '$' : '¥') + V2.fmt2(bal))) + '</div>' + status +
      '<div class="acc-meta"><span>本月消耗 <b>¥' + use.toFixed(2) + '</b></span><span>最近更新 ' + (k.ts ? V2.dateTime(k.ts) : '—') + '</span></div>' +
      '<div class="acc-actions">' + (k.manual ? '' : '<button type="button" class="sheet-btn soft" data-act="accountRefresh">刷新余额</button>') + '<button type="button" class="sheet-btn soft" data-act="accountSheetAlias">改别名</button></div>' +
      '</div>' +
      (k.manual ? '<div class="ext-card"><label class="field-label">手动改余额</label><div class="acc-edit"><input id="accManualBal" class="field" type="text" inputmode="decimal" value="' + (bal === null ? '' : bal) + '"><select id="accManualCur" class="field"><option value="CNY"' + (k.cur !== 'USD' ? ' selected' : '') + '>¥</option><option value="USD"' + (k.cur === 'USD' ? ' selected' : '') + '>$</option></select><button type="button" class="sheet-btn" data-act="accountManualSave">保存</button></div></div>' : '') +
      '<div class="ext-card"><div class="sheet-head"><span class="sheet-title" style="font-size:16px">余额记录</span><span class="small-label">近 ' + hist.length + ' 条</span></div>' + histHtml + '</div>' +
      (k.manual ? '' : '<div class="ext-card"><label class="field-label">密钥</label><div class="mono acc-key">' + V2.maskKey(k.key) + '</div><p class="form-note">Key 只存在本机，不参与云同步。</p></div>') +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn warn" data-act="accountDelete">删除账户</button></div>' +
      '</div></div>';
    return { html: html, bind: function () { const sc = document.querySelector('.ext-scroll'); if (sc) sc.scrollTop = 0; } };
  };
  V2.actions.accountRefresh = async function (el) {
    const k = V2.accountById(V2.currentRoute.args[0]); if (!k) return;
    if (el) el.disabled = true;
    V2.toast('正在刷新余额…');
    let res = null;
    try { res = await V2.refreshKey(k.id); } catch (e) { res = { ok: false, detail: '网络错误' }; }
    V2.render();
    if (res && res.ok) V2.toast('余额已更新'); else V2.toast('获取失败：' + ((res && res.detail) || ''));
  };
  V2.actions.accountManualSave = function () {
    const k = V2.accountById(V2.currentRoute.args[0]); if (!k) return;
    const b = Number(String((document.getElementById('accManualBal') || {}).value || '').replace(/[^0-9.]/g, ''));
    if (!isFinite(b) || b < 0) { V2.toast('填一个余额数字'); return; }
    V2.updateManualKey(k.id, b, (document.getElementById('accManualCur') || {}).value || 'CNY');
    V2.toast('余额已更新'); V2.render();
  };
  V2.actions.accountSheetAlias = function () {
    const k = V2.accountById(V2.currentRoute.args[0]); if (!k) return;
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">改别名</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<label class="field-label">显示名</label><input id="accAliasInput" class="field" type="text" maxlength="20" value="' + esc(k.alias && k.alias !== '默认' ? k.alias : '') + '" placeholder="默认">' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn" data-act="accountAliasSave">保存</button></div></div>';
    V2.sheet(inner, { label: '改别名' });
  };
  V2.actions.accountAliasSave = function () {
    const k = V2.accountById(V2.currentRoute.args[0]); if (!k) return;
    const v = ((document.getElementById('accAliasInput') || {}).value || '').trim();
    const keys = V2.keys();
    keys.forEach(function (x) { if (String(x.id) === String(k.id)) { x.alias = v || '默认'; x.name = v || V2.vendorName(x.vendorId); } });
    V2.saveKeys(keys); V2.closeSheet(); V2.toast('别名已保存'); V2.render();
  };
  V2.actions.accountDelete = function () {
    const k = V2.accountById(V2.currentRoute.args[0]); if (!k) return;
    V2.dialog({ title: '删除账户？', message: '会删掉「' + V2.vendorName(k.vendorId) + '」的余额和记录；不影响卡片。', okText: '删除', danger: true, onOk: function () { V2.deleteKey(k.id); V2.toast('账户已删除'); V2.go('ledger'); } });
  };

  /* ══════════ 回收站 ══════════ */
  V2.screens.trash = function (ctx) {
    const swept = V2.trashSweep();
    const items = V2.trashRaw().filter(function (p) { return p && Date.now() - (p.deletedAt || 0) < V2.TRASH_DAYS * 864e5; });
    const from = (ctx && ctx.params && ctx.params.from) || 'me';
    const rows = items.length ? items.map(function (p) {
      const title = p.title || p.originTitle || p.origin_title || '未命名卡片';
      return '<div class="trash-item"><span class="stk trash-emoji">' + V2.coverGlyph(p, true) + '</span>' +
        '<div class="trash-main"><b>' + esc(title) + '</b><span>' + (p.builtin ? '内置卡' : '我的卡') + ' · 删除于 ' + (p.deletedAt ? V2.monthDay(p.deletedAt) : '—') + '</span></div>' +
        '<button type="button" class="trash-btn" data-act="trashRestore" data-id="' + esc(p.id) + '">恢复</button>' +
        '<button type="button" class="trash-x" data-act="trashPurge" data-id="' + esc(p.id) + '" aria-label="彻底删除">' + V2.icon('trash', 16, 2) + '</button></div>';
    }).join('') : '<div class="ext-empty"><div class="stk3">🗑️</div><b>回收站是空的</b><span>删掉的卡会在这里留 ' + V2.TRASH_DAYS + ' 天。</span></div>';
    const html = '<div class="screen trash" data-screen="trash"><header class="ext-top" id="trashTop"><button type="button" class="rb soft" data-act="extBack" data-to="' + esc(from) + '" aria-label="返回">' + V2.icon('close', 18, 2.4) + '</button><span class="ext-title">回收站</span><span class="ext-spacer"></span></header>' +
      '<div class="ext-scroll">' +
      '<div class="trash-head"><p>保留 ' + V2.TRASH_DAYS + ' 天，过会自动清掉。恢复了就回到卡库。</p><div class="trash-actions">' + (items.length ? '<button type="button" class="chip" data-act="trashRestoreAll">全部恢复</button><button type="button" class="chip" data-act="trashClear">清空</button>' : '') + '</div></div>' +
      '<div class="trash-list">' + rows + '</div>' +
      '</div></div>';
    return { html: html, bind: function () { const sc = document.querySelector('.ext-scroll'); if (sc) sc.scrollTop = 0; } };
  };
  V2.actions.trashRestore = function (el) {
    V2.restoreTrash(el.dataset.id); V2.toast('已恢复'); V2.render();
  };
  V2.actions.trashPurge = function (el) {
    V2.dialog({ title: '彻底删除？', message: '删掉后不可恢复。', okText: '彻底删除', danger: true, onOk: function () { V2.purgeTrash(el.dataset.id); V2.toast('已彻底删除'); V2.render(); } });
  };
  V2.actions.trashRestoreAll = function () {
    const items = V2.trashRaw().slice();
    items.forEach(function (p) { if (p && p.id) V2.restoreTrash(p.id); });
    V2.toast('已恢复 ' + items.length + ' 张'); V2.render();
  };
  V2.actions.trashClear = function () {
    V2.dialog({ title: '清空回收站？', message: '所有记录都会被删除，不可恢复。', okText: '清空', danger: true, onOk: function () { V2.emptyTrash(); V2.toast('回收站已清空'); V2.render(); } });
  };
})();
