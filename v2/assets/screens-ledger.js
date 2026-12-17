/* izyAether v2「纸与墨」· 账本（本月花销 / 每日柱 / 余额胶囊 / 按用量比价）
 * 依据：交接说明 §5.7；设计源码 V-Ledger
 */
(function () {
  'use strict';
  const V2 = window.V2, esc = V2.esc;
  V2.state = V2.state || {};
  V2.state.ledger = V2.state.ledger || { task: 0, times: 600 };

  function ledgerState() {
    if (!V2.state.ledger) V2.state.ledger = { task: 0, times: 600 };
    return V2.state.ledger;
  }
  /* 比价结论：一句话 + 一行小字 */
  /* ══ 账本 · 参照 Apple Wallet / Apple Card 首页（用户 2026-12-17：参照优秀设计重做）══
     ① 一叠写实账户卡（点后面的卡把它换到前面，点前面的卡进账户详情）
     ② 两块小卡：本月已花 / 最先要处理的事
     ③ 近 7 天花销柱（按平台分色）
     ④ 最近记录（扣费、充值、订阅扣款）
     只放用户自己的数据；比价从底部搜索进入。 */
  const DAY = 86400000;
  function money(v, cur) { return (cur === 'USD' ? '$' : '¥') + V2.fmt2(v); }
  function vendorColorOf(k) { return V2.vendorColor(V2.PRICE_GROUP[k.vendorId] || V2.vendorName(k.vendorId)); }
  function keyName(k) { return k.alias && k.alias !== '默认' ? k.alias : V2.vendorName(k.vendorId); }
  function dayStart(t) { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
  function relDay(t) {
    const d0 = dayStart(Date.now()), d = dayStart(t), n = Math.round((d0 - d) / DAY);
    if (n === 0) return '今天';
    if (n === 1) return '昨天';
    if (n < 7) return n + ' 天前';
    const x = new Date(t); return (x.getMonth() + 1) + '/' + x.getDate();
  }
  /* 余额变化 → 记录（下降 = 花掉，上升 = 充值）；订阅按扣费日记一笔 */
  function events(keys) {
    const out = [];
    keys.forEach(function (k) {
      const h = (Array.isArray(k.hist) ? k.hist : []).filter(function (x) { return x && typeof x.t === 'number' && typeof x.bal === 'number'; }).sort(function (a, b) { return a.t - b.t; });
      for (let i = 1; i < h.length; i++) {
        const d = h[i].bal - h[i - 1].bal;
        if (Math.abs(d) < 0.005) continue;
        out.push({ t: h[i].t, kind: d < 0 ? 'spend' : 'topup', amt: Math.abs(d), cur: k.cur || 'CNY', cny: Math.abs(d) * V2.keyCny(k), name: keyName(k), color: vendorColorOf(k), id: k.id, vid: k.vendorId });
      }
    });
    const now = new Date();
    V2.mySubs().forEach(function (sub) {
      const day = Number(sub.day) || 1;
      const t = new Date(now.getFullYear(), now.getMonth(), Math.min(day, 28), 9).getTime();
      if (t <= Date.now()) out.push({ t: t, kind: 'sub', amt: V2.subMonthlyCny(sub), cur: 'CNY', cny: V2.subMonthlyCny(sub), name: sub.name || sub.brand || '订阅', color: V2.vendorColor(sub.brand), vid: sub.brand || sub.name });
    });
    return out.sort(function (a, b) { return b.t - a.t; });
  }
  function perDay(k) { return V2.monthUse(k) / Math.max(1, new Date().getDate()); }
  function runway(k) {
    if (typeof k.bal !== 'number' || k.manual) return null;
    const pd = perDay(k);
    return pd > 0.0001 ? Math.floor(k.bal / pd) : null;
  }
  function nextCharge(sub) {
    const now = new Date(), day = Math.min(Number(sub.day) || 1, 28);
    let d = new Date(now.getFullYear(), now.getMonth(), day);
    if (dayStart(d.getTime()) < dayStart(Date.now())) d = new Date(now.getFullYear(), now.getMonth() + 1, day);
    return d.getTime();
  }
  function inDays(t) { const n = Math.round((dayStart(t) - dayStart(Date.now())) / DAY); return n === 0 ? '今天' : (n === 1 ? '明天' : n + ' 天后'); }

  /* ══ 账本 v5（用户 2026-12-17：参照优秀设计、组合成整体最佳；尺寸按本 App 定，不照抄）══
     ① 照片玻璃卡：本月花销（大数字细字重、小数减淡）+ 阶梯日花销图 + 月底预测刻度   ← g1_15 玻璃 / g2_03 数据呈现
     ② 卡包：账户卡插在卡包里只露卡头，卡包上是余额合计                              ← g6_08
     ③ 提醒小卡：只在有事时出现，带「去充值 / 忽略」                                ← zero.（g4_14）
     ④ 花在哪：分段条 + 虚线引导行                                                  ← g2_03 Breakdown
     ⑤ 最近记录：干净列表                                                           ← g6_03 */
  function amtHtml(v, cur, cls) {
    const t = V2.fmt2(Math.abs(v)), i = t.lastIndexOf('.');
    const sym = cur === 'USD' ? '$' : '¥';
    return '<span class="lv-amt' + (cls ? ' ' + cls : '') + '"><i>' + sym + '</i>' + (i < 0 ? t : t.slice(0, i) + '<small>' + t.slice(i) + '</small>') + '</span>';
  }
  /* ── ① 照片玻璃卡 ── */
  function heroHtml(spend) {
    const now = new Date(), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), today = now.getDate();
    /* 图里只画按量扣费（订阅是每月固定一笔，画进去会变成一根把其他天压扁的高柱） */
    const daily = V2.dailySpend().days.slice();
    const B = spend.budget > 0 ? spend.budget : 0, total = spend.total;
    const fc = (spend.sub || 0) + (spend.api || 0) / Math.max(1, today) * dim;
    /* 阶梯图：每天一级台阶，未来几天不画 */
    const W = 326, H = 96, max = Math.max.apply(null, daily.concat([1])) * 1.18;
    const X = function (d) { return d / dim * W; }, Y = function (v) { return H - v / max * H; };
    let line = '', mi = 0;
    daily.forEach(function (v, i) {
      const x0 = X(i).toFixed(1), x1 = X(i + 1).toFixed(1), y = Y(v).toFixed(1);
      line += (i ? ' L' + x0 + ' ' + y : 'M0 ' + y) + ' L' + x1 + ' ' + y;
      if (v > daily[mi]) mi = i;
    });
    const area = line + ' L' + X(today).toFixed(1) + ' ' + H + ' L0 ' + H + ' Z';
    let grid = [0.5, 1].map(function (f) { const y = (H - f * (H / 1.18)).toFixed(1); return '<path d="M0 ' + y + 'H' + W + '" class="lv-gl"/><text x="' + W + '" y="' + (Number(y) - 4) + '" text-anchor="end">' + Math.round(max / 1.18 * f) + '</text>'; }).join('');
    const hasSpend = daily[mi] > 0;
    if (!hasSpend) grid = '';
    const pill = hasSpend ? '<span class="lv-pill" style="left:' + ((X(mi) + X(mi + 1)) / 2 / W * 100).toFixed(2) + '%;top:' + (Y(daily[mi]) / H * 100).toFixed(2) + '%">' + (mi + 1) + ' 日 ¥' + V2.fmt2(daily[mi]) + '</span>' : '';
    const chart = '<div class="lv-chart"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><defs><linearGradient id="lvg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>' +
      grid + (hasSpend ? '<path d="' + area + '" fill="url(#lvg)"/><path d="' + line + '" class="lv-step"/>' : '<path d="M0 ' + (H - 1) + 'H' + X(today).toFixed(1) + '" class="lv-step"/>') +
      '<path d="M' + X(today).toFixed(1) + ' 0V' + H + '" class="lv-now"/></svg>' + pill + '</div>' +
      '<div class="lv-x"><span>1</span><span>8</span><span>15</span><span>22</span><span>' + dim + '</span></div>';
    /* 月底预测刻度：每天一根，已过的亮、今天最亮、未来暗；有预算时，预计花完预算的那天标橙 */
    let hit = -1;
    if (B && fc > B && total < B) hit = Math.min(dim, Math.ceil(today + (B - total) / Math.max(0.01, (spend.api || 0) / Math.max(1, today))));
    let ticks = '';
    for (let d = 1; d <= dim; d++) ticks += '<i class="' + (d < today ? 'p' : (d === today ? 't' : 'f')) + (d === hit ? ' h' : '') + (B && total > B && d <= today ? ' o' : '') + '"></i>';
    let fcText;
    if (!total) fcText = '这个月还没有花销';
    else if (!B) fcText = '照现在的花法，月底约 ¥' + Math.round(fc);
    else if (total > B) fcText = '已超出预算 ¥' + Math.round(total - B);
    else if (fc > B) fcText = '月底约 ¥' + Math.round(fc) + '，' + (hit > 0 ? hit + ' 日左右用完预算' : '会超预算');
    else fcText = '月底约 ¥' + Math.round(fc) + '，预算内还剩 ¥' + Math.round(B - fc);
    const warn = B && (total > B || fc > B);
    return '<section class="lv-hero" style="background-image:url(' + V2.photoUrl('data-2') + ')"><div class="lv-glass">' +
      '<div class="lv-top"><span class="lv-cap">' + spend.month + ' 月 AI 花销</span><button type="button" class="lv-chip" data-act="ledgerBudget">' + (B ? '预算 ¥' + Math.round(B) : '设预算') + '</button><button type="button" class="lv-chip lv-more" data-act="ledgerMore" aria-label="账本设置">' + V2.icon('more', 16, 2.4) + '</button></div>' +
      amtHtml(total, 'CNY', 'big') +
      (spend.sub > 0 ? '<div class="lv-sub">按量 ¥' + V2.fmt2(spend.api || 0) + ' · 订阅 ¥' + V2.fmt2(spend.sub) + '</div>' : '<div class="lv-sub">' + (B ? '已用预算 ' + Math.round(total / B * 100) + '%' : '每天的花销') + '</div>') +
      (total > 0 ? chart +
      '<div class="lv-fc"><div class="lv-fc-t' + (warn ? ' warn' : '') + '"><span>月底预测</span><b>' + esc(fcText) + '</b></div><div class="lv-ticks">' + ticks + '</div><div class="lv-fc-x"><span>今天</span><span>' + spend.month + '/' + dim + '</span></div></div>' : '') +
      '</div></section>';
  }
  /* ── ② 卡包 ── */
  function pocketHtml(keys, quota) {
    const list = keys.slice(0, 5);
    const n = list.length;
    const cards = list.map(function (k, i) {
      const has = typeof k.bal === 'number';
      return '<button type="button" class="lv-card" data-act="ledgerAccount" data-kind="key" data-id="' + esc(k.id) + '" style="--vc:' + vendorColorOf(k) + ';top:' + (i * 40) + 'px;z-index:' + (i + 1) + '">' +
        V2.brandIc(k.vendorId, 24, 'on-card') + '<b>' + esc(keyName(k)) + '</b><span>' + (has ? money(k.bal, k.cur) : (k.msg ? '读取失败' : '—')) + '</span></button>';
    }).join('');
    const tot = (quota.cny ? amtHtml(quota.cny, 'CNY') : '') + (quota.usd ? (quota.cny ? '<em>+</em>' : '') + amtHtml(quota.usd, 'USD') : '') || amtHtml(0, 'CNY');
    return '<section class="lv-pocket-wrap"><div class="lv-sec-h"><b>账户</b><span>' + keys.length + ' 个</span>' +
      '<button type="button" class="lv-ib" data-act="ledgerAccount" data-kind="add" data-vendor="deepseek" aria-label="添加账户">' + V2.icon('plus', 17, 2.3) + '</button></div>' +
      '<div class="lv-pocket" style="height:' + (n * 40 + 118) + 'px">' + cards +
      '<div class="lv-pk" style="top:' + (n * 40 + 4) + 'px"><span class="lv-pk-l">余额合计</span><div class="lv-pk-v">' + tot + '</div>' +
      (keys.length > 5 ? '<span class="lv-pk-more">另有 ' + (keys.length - 5) + ' 个账户</span>' : '') + '</div></div></section>';
  }
  /* ── ③ 提醒小卡 ── */
  const DISMISS = 'izy.led_dismiss';
  function dismissed() { try { return JSON.parse(localStorage.getItem(DISMISS) || '{}') || {}; } catch (e) { return {}; } }
  function issueSig(k) { return String(k.bal) + '|' + (k.msg || ''); }
  function notes(keys) {
    const al = V2.alertSettings(), dis = dismissed(), out = [];
    keys.forEach(function (k) {
      if (dis[k.id] === issueSig(k)) return;
      const rw = runway(k), nm = keyName(k);
      if (typeof k.bal !== 'number' && k.msg) out.push({ lv: 3, ic: k.vendorId, id: k.id, t: nm + ' 的余额读不出来', d: String(k.msg).slice(0, 36), go: '看原因' });
      else if (rw !== null && rw <= 7) out.push({ lv: 2, ic: k.vendorId, id: k.id, t: nm + (rw <= 1 ? ' 明天前就会用完' : ' 约 ' + rw + ' 天后用完'), d: '余额 ' + money(k.bal, k.cur) + '，这个月每天约 ' + money(perDay(k), k.cur), go: '去充值' });
      else if (al.on && typeof k.bal === 'number' && k.cur !== 'USD' && k.bal < al.th) out.push({ lv: 1, ic: k.vendorId, id: k.id, t: nm + ' 低于预警线 ¥' + al.th, d: '余额 ' + money(k.bal, k.cur), go: '去充值' });
    });
    V2.mySubs().forEach(function (sub) {
      const t = nextCharge(sub), n = Math.round((dayStart(t) - dayStart(Date.now())) / DAY);
      const sid = 'sub:' + sub.id;
      if (n <= 3 && dis[sid] !== String(t)) out.push({ lv: 1, ic: sub.brand || sub.name, sub: sid, sig: String(t), t: (sub.name || sub.brand) + ' ' + inDays(t) + '续费', d: '¥' + V2.subMonthlyCny(sub).toFixed(2) + ' / 月', go: '管理订阅' });
    });
    return out.sort(function (x, y) { return y.lv - x.lv; });
  }
  function notesHtml(keys) {
    const list = notes(keys);
    if (!list.length) return '';
    return '<div class="lv-notes">' + list.slice(0, 4).map(function (x) {
      const go = x.sub ? '<button type="button" class="lv-nb" data-act="ledgerSubs">' + x.go + '</button>' : '<button type="button" class="lv-nb" data-act="ledgerAccount" data-kind="key" data-id="' + esc(x.id) + '">' + x.go + '</button>';
      return '<div class="lv-note' + (x.lv >= 2 ? ' hot' : '') + '"><div class="lv-note-t">' + V2.brandIc(x.ic, 28) + '<b>' + esc(x.t) + '</b></div><p>' + esc(x.d) + '</p>' +
        '<div class="lv-note-b">' + go + '<button type="button" class="lv-nb soft" data-act="ledgerDismiss" data-id="' + esc(x.id || x.sub) + '" data-sig="' + esc(x.sig || '') + '">忽略</button></div></div>';
    }).join('') + '</div>';
  }
  /* ── ④ 花在哪 ── */
  function splitHtml(keys) {
    const map = {};
    keys.forEach(function (k) { const v = V2.monthUse(k) * V2.keyCny(k); if (v > 0.005) { const n = V2.vendorName(k.vendorId); map[n] = map[n] || { v: 0, c: vendorColorOf(k), id: k.vendorId, n: 0 }; map[n].v += v; map[n].n++; } });
    const subs = V2.mySubs(), subT = subs.reduce(function (a, s) { return a + V2.subMonthlyCny(s); }, 0);
    if (subT > 0) map['会员订阅'] = { v: subT, c: 'var(--faint)', id: '', n: subs.length, sub: true };
    const rows = Object.keys(map).map(function (n) { return Object.assign({ name: n }, map[n]); }).sort(function (a, b) { return b.v - a.v; });
    if (!rows.length) return '';
    const T = rows.reduce(function (a, r) { return a + r.v; }, 0);
    return '<section class="lv-sec"><div class="lv-sec-h"><b>花在哪</b><span>' + rows.length + ' 项</span></div>' +
      '<div class="lv-seg">' + rows.map(function (r) { return '<i style="flex:' + r.v.toFixed(3) + ';background:' + r.c + '"></i>'; }).join('') + '</div>' +
      rows.map(function (r) {
        return '<div class="lv-br">' + (r.sub ? '<span class="bic txt sub" style="width:28px;height:28px;border-radius:8px">' + V2.icon('refresh', 14, 2.3) + '</span>' : V2.brandIc(r.id, 28)) +
          '<span class="lv-br-n"><b>' + esc(r.name) + '</b><small>' + (r.sub ? r.n + ' 个订阅' : '按量扣费') + '</small></span><span class="lv-dots"></span>' +
          '<span class="lv-br-v">¥' + V2.fmt2(r.v) + '</span><span class="lv-br-p">' + Math.round(r.v / T * 100) + '%</span></div>';
      }).join('') + '</section>';
  }
  /* ── ⑤ 最近记录 ── */
  function recentHtml(evs) {
    const list = evs.slice(0, 8);
    if (!list.length) return '';
    return '<section class="lv-sec"><div class="lv-sec-h"><b>最近记录</b></div>' + list.map(function (e) {
      const what = e.kind === 'sub' ? '订阅扣款' : (e.kind === 'topup' ? '充值' : '使用扣费');
      const tm = new Date(e.t);
      return '<div class="lv-rr">' + V2.brandIc(e.vid, 36) + '<span class="lv-rr-n"><b>' + esc(e.name) + '</b><small>' + what + ' · ' + relDay(e.t) + ' ' + String(tm.getHours()).padStart(2, '0') + ':' + String(tm.getMinutes()).padStart(2, '0') + '</small></span>' +
        '<span class="lv-rr-v' + (e.kind === 'topup' ? ' up' : '') + '">' + (e.kind === 'topup' ? '+' : '−') + money(e.amt, e.cur) + '</span></div>';
    }).join('') + '</section>';
  }
  V2.screens.ledger = function () {
    const keys = V2.keys();
    const spend = V2.ledgerSpend();
    const quota = V2.quotaStats();
    const evs = events(keys);
    const nModels = V2.apiModels().length;
    const body = keys.length
      ? heroHtml(spend) + notesHtml(keys) + pocketHtml(keys, quota) + splitHtml(keys) + recentHtml(evs)
      : heroHtml(spend) +
        '<button type="button" class="lv-empty" data-act="ledgerAccount" data-kind="add" data-vendor="deepseek"><span class="lv-empty-ics">' + ['deepseek', 'moonshot', 'zhipu', 'anthropic', 'openai'].map(function (v) { return V2.brandIc(v, 34); }).join('') + '</span>' +
        '<b>添加第一个 AI 账户</b><span>DeepSeek、Kimi、GLM 填 API Key 自动读余额；其他平台手动记。</span><em>添加账户</em></button>' +
        '<button type="button" class="lv-empty-sub" data-act="ledgerSubs">只想记会员订阅 ›</button>';
    const html = '<div class="screen ledger" data-screen="ledger">' + V2.topBar('ledger') +
      '<div class="ledger-scroll" id="ledgerScroll">' + body + '</div>' +
      '<button type="button" class="g led-search" data-act="ledgerCompare"><span class="led-search-ic">' + V2.icon('search', 20, 2) + '</span><span class="led-search-txt">搜 ' + nModels + ' 个模型、比价格</span></button>' +
      '</div>';
    return { html: html, bind: bindLedger };
  };
  function bindLedger() {
    const sc = document.getElementById('ledgerScroll');
    if (sc) sc.scrollTop = 0;
  }
  /* 点后面的卡：换到前面（钱包的手感） */
  V2.actions.ledgerDismiss = function (el) {
    const id = el.dataset.id, d = dismissed();
    if (id.indexOf('sub:') === 0) d[id] = el.dataset.sig;
    else { const k = V2.accountById(id); if (!k) return; d[k.id] = issueSig(k); }
    try { localStorage.setItem(DISMISS, JSON.stringify(d)); } catch (e) {}
    V2.render();
  };
  V2.actions.ledgerSubs = function () {
    V2.state.compare = V2.state.compare || { tab: 'api', ids: [], closed: {}, q: '' };
    V2.state.compare.tab = 'subs';
    V2.go('compare?from=ledger');
  };
  V2.actions.ledgerMore = function () {
    const autoN = V2.keys().filter(function (k) { return !k.manual; }).length;
    const a = V2.alertSettings(), b = V2.getBudget();
    const row = function (act, title, sub) { return '<button type="button" class="sheet-row wl-set" data-act="' + act + '"><span class="wl-set-m"><b>' + title + '</b><i>' + esc(sub) + '</i></span>' + V2.icon('chev', 14, 2.2) + '</button>'; };
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">账本设置</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      (autoN ? row('ledgerRefreshAll', '刷新全部余额', autoN + ' 个账户自动读取') : '') +
      row('ledgerBudget', '月度预算', b > 0 ? '¥' + Math.round(b) : '未设置') +
      row('ledgerAlert', '余额预警', a.on ? '低于 ' + alertThLabel(a.th) + ' 时提醒' : '已关闭') +
      row('ledgerSubs', '会员订阅', V2.mySubs().length ? V2.mySubs().length + ' 个，按月计入花销' : '还没记') + '</div>';
    V2.sheet(inner, { label: '账本设置' });
  };
  V2.actions.ledgerAccount = function (el) {
    const kind = el.dataset.kind || 'key';
    if (kind === 'add') {
      V2.go('addkey/' + encodeURIComponent(el.dataset.vendor || '') + '?from=ledger');
    } else {
      V2.go('account/' + encodeURIComponent(el.dataset.id || '') + '?from=ledger');
    }
  };
  V2.actions.ledgerCompare = function () { V2.closeSheet && V2.closeSheet(); V2.go('compare?from=ledger'); };
  V2.actions.ledgerBudget = function () {
    const cur = V2.getBudget();
    const presets = [100, 300, 500, 1000].map(function (n) {
      return '<button type="button" class="bud-chip' + (cur === n ? ' on' : '') + '" data-act="ledgerBudgetPreset" data-v="' + n + '">¥' + n + '</button>';
    }).join('');
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">月度预算</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">预算只存在本机；账本用它算月底预测和对比。没设预算时只显示预测。</p>' +
      '<div class="bud-presets">' + presets + '</div>' +
      '<div class="bud-custom"><span>¥</span><input id="ledgerBudgetInput" type="text" inputmode="decimal" autocomplete="off" placeholder="自定义金额" value="' + (cur > 0 ? String(cur) : '') + '"><button type="button" class="sheet-btn" data-act="ledgerBudgetSave">保存</button></div>' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn soft" data-act="ledgerBudgetOff">关闭预算</button></div>' +
      '</div>';
    V2.sheet(inner, { label: '月度预算' });
  };
  V2.actions.ledgerBudgetPreset = function (el) {
    V2.setBudget(Number(el.dataset.v));
    V2.closeSheet();
    V2.toast('预算已设为 ¥' + el.dataset.v);
    V2.render();
  };
  V2.actions.ledgerBudgetSave = function () {
    const input = document.getElementById('ledgerBudgetInput');
    const v = Number(input ? input.value.replace(/[^0-9.]/g, '') : 0);
    if (!isFinite(v) || v <= 0) { V2.toast('填一个大于 0 的金额'); if (input) input.focus(); return; }
    V2.setBudget(v);
    V2.closeSheet();
    V2.toast('预算已设为 ¥' + Math.round(v));
    V2.render();
  };
  V2.actions.ledgerBudgetOff = function () {
    V2.setBudget(0);
    V2.closeSheet();
    V2.toast('已关闭预算');
    V2.render();
  };
  function alertThLabel(th) { return '¥' + (Math.round(Number(th) * 10) / 10); }
  let ledgerRefreshing = false;
  V2.actions.ledgerRefreshAll = async function (el) {
    if (ledgerRefreshing) return;
    const autoKeys = V2.keys().filter(function (k) { return !k.manual; });
    if (!autoKeys.length) { V2.toast('没有可自动刷新的密钥账户'); return; }
    ledgerRefreshing = true;
    if (el) { el.disabled = true; el.textContent = '刷新中…'; }
    try {
      const r = await V2.refreshAllKeys();
      V2.toast('刷新完成：' + r.ok + ' 成功' + (r.fail ? '，' + r.fail + ' 失败' : ''));
    } catch (e) {
      V2.toast('刷新失败：' + ((e && e.message) || e));
    }
    ledgerRefreshing = false;
    if (V2.currentScreen === 'ledger') V2.render();
  };
  V2.actions.ledgerAlert = function () {
    const alarm = V2.alertSettings();
    const presets = [5, 10, 50, 100].map(function (n) {
      return '<button type="button" class="bud-chip' + (alarm.th === n ? ' on' : '') + '" data-act="ledgerAlertTh" data-v="' + n + '">¥' + n + '</button>';
    }).join('');
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">余额预警</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      '<p class="sheet-sub">余额低于阈值时，账本里的账户标为偏低并计数。设置只存本机。</p>' +
      '<div class="led-alert-row"><span><b>开启余额预警</b><i>' + (alarm.on ? '当前低于 ' + alertThLabel(alarm.th) + ' 时提醒' : '已关闭，只显示余额与消耗') + '</i></span>' +
      '<button type="button" class="detail-prefbtn' + (alarm.on ? ' on' : '') + '" data-act="ledgerAlertToggle" role="switch" aria-checked="' + (alarm.on ? 'true' : 'false') + '" aria-label="开启余额预警"><i></i></button></div>' +
      '<div class="sheet-seg">余额阈值</div>' +
      '<div class="bud-presets">' + presets + '</div>' +
      '<div class="bud-custom"><span>¥</span><input id="ledAlertCustom" type="text" inputmode="decimal" autocomplete="off" placeholder="自定义金额" value="' + esc(alarm.th) + '"><button type="button" class="sheet-btn" data-act="ledgerAlertCustom">保存</button></div>' +
      '</div>';
    V2.sheet(inner, { label: '余额预警' });
  };
  V2.actions.ledgerAlertToggle = function () {
    const a = V2.alertSettings();
    V2.setAlertSettings({ on: !a.on });
    V2.closeSheet();
    V2.toast(!a.on ? '余额预警已开启' : '余额预警已关闭');
    V2.render();
  };
  V2.actions.ledgerAlertTh = function (el) {
    const v = Number(el.dataset.v);
    if (!(v > 0)) return;
    V2.setAlertSettings({ th: v });
    V2.closeSheet();
    V2.toast('余额预警阈值：¥' + v);
    V2.render();
  };
  V2.actions.ledgerAlertCustom = function () {
    const el = document.getElementById('ledAlertCustom');
    const v = Number(el ? el.value.replace(/[^0-9.]/g, '') : 0);
    if (!isFinite(v) || v <= 0) { V2.toast('填一个大于 0 的金额'); if (el) el.focus(); return; }
    V2.setAlertSettings({ th: v });
    V2.closeSheet();
    V2.toast('余额预警阈值：¥' + v);
    V2.render();
  };
})();
