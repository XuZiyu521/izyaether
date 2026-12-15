/* izyAether 网页版 · 比价长条与额度月消耗（2026-12-14 对齐手机版 PriceBarsPage / QuotaPage）
 * 在 app.js 之后加载，覆盖 viewPrice / bindPrice / viewQuota / bindQuota。
 * 2026-12-14 websync2：
 *   · 比价页：页头右侧「计算器 / 搜索」两枚玻璃圆钮；分段 API 价格 / 会员订阅；
 *     筛选行 全部 / 国内可用 / 对比 / 排序；去掉旧「我要 / 看单价」大卡（pbWant / pbAsk）与 PB.cmp；
 *     对比模式统一走 S.cmpOn / S.cmpIds：列表项与厂商弹层模型行出勾选圆（2–4 个），
 *     底部条「已选 N 个模型 · 开始对比 N」→ goHash('price/compare/<ids>')。
 *   · 额度页：页头右上「刷新 / 添加」两枚玻璃圆钮（替代旧文字胶囊）；
 *     「手动记录余额 / 月度预算」一行组 + 预算条（存 izy.budget）；其余数据口径/模块不动。
 * 本文件只负责结构与交互；新组件样式在 assets/my_compare.css。 */
const BAR_COLORS = { GPT: '#3C9E73', Claude: '#C9714F', DeepSeek: '#4A6FCB', Kimi: '#7B62C4', GLM: '#2B93A6', Gemini: '#B95C8C', Grok: '#6F7787' };
const BAR_OTHER = '#6E6C82';
const BAR_FILES = { GPT: 'openai', Claude: 'claude', Gemini: 'gemini', Grok: 'grok', DeepSeek: 'deepseek', Kimi: 'kimi', GLM: 'glm', Qwen: 'qwen', '豆包': 'doubao', '混元': 'hunyuan', ERNIE: 'ernie', MiniMax: 'minimax', '星火': 'spark', MiMo: 'mimo', Muse: 'meta', '阶跃星辰': 'stepfun', '商汤': 'sensetime', '百川': 'baichuan', Mistral: 'mistral', Cohere: 'cohere', Amazon: 'amazon', NVIDIA: 'nvidia', Perplexity: 'perplexity' };
const BAR_COMMON = ['GPT', 'Claude', 'Gemini', 'Grok', 'DeepSeek', 'Kimi', 'GLM'];
const LS_BARS = { pins: 'izy.pb_pins', sort: 'izy.pb_sort', subs: 'izy.my_subs', months: 'izy.spend_months', budget: 'izy.budget' };
const USD_CNY = 7.2;
const BAR_MIN = 78;
const MAX_CMP = 4;
/* PB：公开状态（保持全局对象兼容；对比状态统一走 app.js 的 S.cmpOn / S.cmpIds，PB.cmp 已清理） */
const PB = { sort: null, searching: false, query: '', win: null, openId: '' };

function barColor(v) { return BAR_COLORS[v] || BAR_OTHER; }
function barIcon(v, size) {
  const f = BAR_FILES[v];
  return f ? `<img class="pbicon" src="assets/img/brand/${f}.png" alt="${esc(v)}" style="width:${size}px;height:${size}px">` : brandMark(v, size);
}
function barTint(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  const f = function (c) { return Math.round(a < 0 ? c * (1 + a) : c + (255 - c) * a); };
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
/* 页头 / 弹层内联图标：统一 currentColor，深浅玻璃跟随文字色 */
function pbSvg(inner, size, sw) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw || 1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}
const PB_IC = {
  calc: function () { return pbSvg('<rect x="5.6" y="3" width="12.8" height="18" rx="2.6"/><path d="M8.6 7.4h6.8"/><path d="M8.7 11.2h.01M12 11.2h.01M15.3 11.2h.01M8.7 14.7h.01M12 14.7h.01M15.3 14.7h.01M8.7 18.2h.01M12 18.2h.01M15.3 18.2h.01"/>', 20, 1.8); },
  search: function () { return pbSvg('<circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8L20 20"/>', 20, 1.9); },
  refresh: function () { return pbSvg('<path d="M20 11a8 8 0 1 0-2.34 5.66"/><path d="M20 4.8V11h-6.2"/>', 20, 1.9); },
  plus: function () { return pbSvg('<path d="M12 5.5v13M5.5 12h13"/>', 20, 1.9); },
  pin: function () { return pbSvg('<path d="M9 3.6h6l-.75 5.2 2.75 2.4v1.6H7v-1.6l2.75-2.4L9 3.6z"/><path d="M12 12.8v6.6"/>', 18, 1.8); },
  check: function () { return pbSvg('<path d="M5 12.2l4.6 4.6L19 6.8"/>', 16, 2.4); },
  close: function () { return pbSvg('<path d="M6 6l12 12M18 6L6 18"/>', 16, 2); },
  back: function () { return pbSvg('<path d="M15 5l-7 7 7 7"/>', 20, 2.2); }
};
function pbHdrHTML(kind, api) {
  const btns = kind === 'quota'
    ? `<button type="button" class="pbhbtn" id="qHdrRefresh" aria-label="${esc(t('common.refresh'))}">${PB_IC.refresh()}</button><button type="button" class="pbhbtn" id="qHdrAdd" aria-label="${esc(t('common.add'))}">${PB_IC.plus()}</button>`
    /* 比价：计算器只在 API 轨（订阅轨没有「按量算花费」），搜索两轨都有（同手机 PriceBarsPage.header） */
    : `${api === false ? '' : `<button type="button" class="pbhbtn" id="pbHdrCalc" aria-label="${esc(t('price.calc.title'))}">${PB_IC.calc()}</button>`}<button type="button" class="pbhbtn" id="pbHdrSearch" aria-label="${esc(t('pb.searchPh'))}">${PB_IC.search()}</button>`;
  return `<div class="pbhdr">${btns}</div>`;
}
function pbCtxText(k) { const v = Number(k) || 0; return v >= 1000 ? (v / 1000) + 'M' : v + 'K'; }
function pbPickHTML(p) {
  const count = p.count || 0;
  return `<button type="button" class="pbpick${count > 0 ? ' on' : ''}" data-pick="${esc(p.id)}"${p.group ? ` data-group="${esc(p.group)}"` : ''} aria-label="${esc(t('cmp.entry'))}" aria-pressed="${count > 0 ? 'true' : 'false'}">${count > 1 ? '<em>' + count + '</em>' : (count === 1 ? PB_IC.check() : '')}</button>`;
}
function barHTML(o) {
  return `<div class="pbbar ${o.cls || ''}" ${o.attrs || ''} style="width:${o.pct}%;background:linear-gradient(90deg,${barTint(o.color, o.bright ? -0.22 : -0.5)},${barTint(o.color, o.bright ? 0.1 : -0.28)})">
    ${barIcon(o.vendor, 36)}
    <span class="pbtxt"><b>${esc(o.title)}${o.pinned ? `<i class="pbpini">${PB_IC.pin()}</i>` : ''}</b><strong>${esc(o.big)}</strong></span>
    ${o.pick ? pbPickHTML(o.pick) : ''}
  </div>`;
}
/* 单价口径（2026-12-14 去掉「我要/看单价」大卡后只剩单价口径；PB.task 不再写入） */
function pbMetric(m) { return Number(m.priceOut); }
function pbLabel(m) { return '¥' + m.priceIn + ' / ¥' + m.priceOut; }
function pbMax() {
  return (DATA.apiPrices || []).reduce(function (v, m) { return Math.max(v, Math.min(pbMetric(m), 144)); }, 1);
}
function pbPct(v) { return Math.round(BAR_MIN + (100 - BAR_MIN) * Math.sqrt(Math.min(1, v / pbMax()))); }
function pbCheapest(g) { return g.models.slice().sort(function (a, b) { return pbMetric(a) - pbMetric(b); })[0]; }
function pbGroups() {
  let list = apiGroups();
  if (S.cnOnly) list = list.filter(function (g) { return regionOf(g.vendor); });
  const sort = store.get(LS_BARS.sort, 0);
  if (sort === 1) list = list.slice().sort(function (a, b) { return pbMetric(pbCheapest(a)) - pbMetric(pbCheapest(b)); });
  if (sort === 2) {
    const c = function (g) { return Math.max.apply(null, g.models.map(function (m) { return Number(m.contextK); })); };
    list = list.slice().sort(function (a, b) { return c(b) - c(a); });
  }
  return list;
}
function tierNum(t0) { const m = String(t0.month).match(/[0-9]+(\.[0-9]+)?/); return m ? parseFloat(m[0]) : 0; }
function minTier(s) { return (s.tiers || []).filter(function (x) { return tierNum(x) > 0; })[0]; }
function pbSubs() {
  return orderedSubs().filter(function (s) { return minTier(s) && (!S.cnOnly || s.cnAvailable === '直连'); });
}
function subPct(s) {
  const x = minTier(s);
  const cny = tierNum(x) * (x.month.indexOf('$') >= 0 ? USD_CNY : 1);
  return Math.round(BAR_MIN + (100 - BAR_MIN) * Math.sqrt(Math.min(1, cny / 144)));
}
function pbPins() { return store.get(LS_BARS.pins, []); }
function pbPinned() {
  return pbPins().map(function (id) { return (DATA.apiPrices || []).filter(function (m) { return m.id === id; })[0]; })
    .filter(function (m) { return m && (!S.cnOnly || regionOf(m.vendor)); });
}
/* 对比勾选：S.cmpIds 是唯一数据源（最多 4 个；跨分组/置顶/搜索共用） */
function pbInCmp(id) { return S.cmpIds.indexOf(id) >= 0; }
function pbToggleModel(id) {
  if (pbInCmp(id)) S.cmpIds = S.cmpIds.filter(function (x) { return x !== id; });
  else {
    if (S.cmpIds.length >= MAX_CMP) { toast(t('cmp.max')); return false; }
    S.cmpIds = S.cmpIds.concat([id]);
  }
  return true;
}
function pbGroupSel(g) {
  return g.models.filter(function (m) { return pbInCmp(m.id); });
}
/* 长条上的勾选圆：已选该组任一模型则亮；点一下整组取消 / 选该组「起」价模型（更多型号进弹层勾） */
function pbToggleGroup(g, cheapestId) {
  const sel = pbGroupSel(g);
  if (sel.length) {
    S.cmpIds = S.cmpIds.filter(function (id) { return !g.models.some(function (m) { return m.id === id; }); });
    return true;
  }
  if (S.cmpIds.length >= MAX_CMP) { toast(t('cmp.max')); return false; }
  S.cmpIds = S.cmpIds.concat([cheapestId]);
  return true;
}
function viewPrice() {
  const meta = DATA.meta || {};
  const api = S.priceTab !== 'sub';
  const sub = t(api ? 'pb.models' : 'pb.subsN', (api ? DATA.apiPrices : DATA.subscriptions).length) + ' · ' + String(meta.priceUpdatedAt || PRICE_UPDATED_AT).slice(5);
  return coverHTML(t('price.title'), sub) + `<div class="page pricepage pbpage${S.cmpOn ? ' cmpmode' : ''}">
    ${pbHdrHTML('price', api)}
    <div class="pbseg" role="tablist">${['api', 'sub'].map(function (k) { const on = (k === 'api') === api; return `<button type="button" role="tab" data-tab="${k}" aria-selected="${on ? 'true' : 'false'}" class="${on ? 'on' : ''}">${esc(t(k === 'api' ? 'pb.api' : 'pb.sub'))}</button>`; }).join('')}</div>
    <div class="pbfilter">
      <button type="button" data-cn="0" class="${S.cnOnly ? '' : 'on'}">${esc(t('pb.all'))}</button>
      <button type="button" data-cn="1" class="${S.cnOnly ? 'on' : ''}">${esc(t('pb.cn'))}</button>
      <i></i>
      ${api ? `<button type="button" class="pbcmpbtn${S.cmpOn ? ' on' : ''}" id="pbCmpToggle" aria-pressed="${S.cmpOn ? 'true' : 'false'}">${esc(t('cmp.entry'))}</button>` : ''}
      <button type="button" class="pbsort" id="pbSort">${esc(t('pb.sortT'))} ›</button>
    </div>
    ${api ? `<div class="pbunit">${esc(t('pb.perM'))}</div>` : ''}
    <div id="pbPinned" class="pblist"></div>
    <div id="pbList" class="pblist"></div>
    <div id="pbCmp"></div>
  </div>`;
}
function pbPaint() {
  const box = document.getElementById('pbList');
  if (!box) return;
  const api = S.priceTab !== 'sub';
  const cmpOn = api && S.cmpOn;
  const pins = pbPins();
  const pinBox = document.getElementById('pbPinned');
  /* 对比模式下不单列置顶区：模型都在各自厂商长条/弹层里勾，避免同一模型出现两个勾选圆 */
  pinBox.innerHTML = api && !cmpOn ? pbPinned().map(function (m) {
    return barHTML({ vendor: m.vendor, title: m.name, big: pbLabel(m), color: barColor(m.vendor), pct: pbPct(pbMetric(m)), bright: true, pinned: true, attrs: `data-fam="${esc(m.vendor)}" data-key="${esc(m.id)}"` });
  }).join('') : '';
  pinBox.style.marginBottom = pinBox.innerHTML ? '14px' : '0';
  if (api) {
    const gs = pbGroups();
    box.innerHTML = gs.length ? gs.map(function (g) {
      const c = pbCheapest(g);
      const sel = cmpOn ? pbGroupSel(g) : [];
      return barHTML({ vendor: g.vendor, title: g.vendor + ' · ' + t('pb.models', g.models.length), big: pbLabel(c) + ' ' + t('pb.from'), color: barColor(g.vendor), pct: pbPct(pbMetric(c)), bright: false, attrs: `data-fam="${esc(g.vendor)}" data-key="${esc(g.vendor)}"`, pick: cmpOn ? { id: c.id, group: g.vendor, count: sel.length } : null });
    }).join('') : `<div class="pbempty">${esc(t('price.search.empty'))}</div>`;
  } else {
    const ss = pbSubs();
    box.innerHTML = ss.length ? ss.map(function (s) {
      return barHTML({ vendor: s.vendor, title: s.product, big: minTier(s).month + ' ' + t('pb.from'), color: barColor(s.vendor), pct: subPct(s), bright: true, attrs: `data-sub="${esc(subKey(s))}" data-key="${esc(subKey(s))}"` });
    }).join('') : `<div class="pbempty">${esc(t('price.search.empty'))}</div>`;
  }
  /* 点长条：弹厂商/会员窗（对比模式下弹层里出勾选圆，同手机 PriceBarsPage picking） */
  const root = box.closest('.pbpage') || document;
  const go = function (e) {
    if (DRAG.on || Date.now() - DRAG.endedAt < 300) return;
    const el = e.currentTarget;
    PB.win = el.dataset.fam ? { fam: el.dataset.fam } : { sub: el.dataset.sub };
    PB.win.y = e.clientY; PB.openId = '';
    pbWin();
  };
  root.querySelectorAll('.pbbar').forEach(function (b) { b.onclick = go; });
  /* 长条右侧勾选圆：直接勾/取消（组 = 整组取消 / 选「起」价模型；单模型 = 该模型） */
  root.querySelectorAll('.pbpick').forEach(function (b) {
    b.onclick = function (e) {
      e.stopPropagation(); e.preventDefault();
      if (DRAG.on || Date.now() - DRAG.endedAt < 300) return;
      if (b.dataset.group) {
        const g = apiGroups().filter(function (x) { return x.vendor === b.dataset.group; })[0];
        if (g) pbToggleGroup(g, b.dataset.pick);
      } else pbToggleModel(b.dataset.pick);
      pbPaint();
    };
  });
  /* 长按拖动排序：搜索/对比模式下不拖（对比模式点选优先，同手机） */
  if (!cmpOn) {
    const commit = function (key, all) {
      return function (vis) {
        let k = 0;
        store.set(key, all.map(function (id) { return vis.indexOf(id) >= 0 ? vis[k++] : id; }));
        if (key === LS_PRICE.api) store.set(LS_BARS.sort, 0);
        pbPaint();
      };
    };
    const all = api ? apiGroups().map(function (g) { return g.vendor; }) : orderedSubs().map(subKey);
    attachDrag(box, '.pbbar', commit(api ? LS_PRICE.api : LS_PRICE.sub, all));
    attachDrag(pinBox, '.pbbar', commit(LS_BARS.pins, pins));
  }
  /* 底部对比条（同手机 PriceBarsPage picking 浮栏：左「已选 N 个模型」+ 右「开始对比 N」→ #price/compare/<ids>） */
  const cb = document.getElementById('pbCmp');
  if (!cb) return;
  if (cmpOn) {
    cb.innerHTML = `<div class="pbcmpbar" role="region" aria-label="${esc(t('cmp.entry'))}">
      <span class="pbcmpn">${esc(t('pb.picked', S.cmpIds.length))}</span>
      <button type="button" class="pbcmpgo${S.cmpIds.length >= 2 ? '' : ' off'}" id="pbCmpGo">${esc(t('cmp.start', S.cmpIds.length))}</button>
    </div>`;
    document.getElementById('pbCmpGo').onclick = function () {
      if (S.cmpIds.length < 2) return toast(t('cmp.need2'));
      goHash('price/compare/' + encodeURIComponent(S.cmpIds.join(',')));
    };
  } else {
    cb.innerHTML = '';
  }
}
function pbLayer(html, cls) {
  pbClose();
  const d = document.createElement('div');
  d.id = 'pbLayer'; d.className = 'pblayer ' + (cls || '');
  d.innerHTML = html;
  document.body.appendChild(d);
  return d;
}
function pbClose() { const d = document.getElementById('pbLayer'); if (d) d.remove(); }
function pbWin() {
  const w = PB.win;
  const h = window.innerHeight;
  const picking = S.cmpOn && S.priceTab !== 'sub';
  let head = '', rows = '', foot = '';
  if (w.fam) {
    const g = apiGroups().filter(function (x) { return x.vendor === w.fam; })[0];
    if (!g) { pbClose(); return; }
    head = `<div class="pbwh" style="background:linear-gradient(135deg,${barTint(barColor(g.vendor), -0.15)},${barTint(barColor(g.vendor), 0.14)})">${barIcon(g.vendor, 50)}<span><b>${esc(g.vendor)}</b><i>${esc(t('pb.models', g.models.length))}</i></span><button type="button" class="pbx" aria-label="${esc(t('common.cancel'))}">${PB_IC.close()}</button><strong>${esc(pbLabel(pbCheapest(g)))} ${esc(t('pb.from'))}</strong></div>`;
    rows = g.models.map(function (m) {
      const open = !picking && PB.openId === m.id;
      const pinnedOn = pbPins().indexOf(m.id) >= 0;
      const picked = pbInCmp(m.id);
      return `<div class="pbrow${picking ? ' picking' : ''}" data-id="${esc(m.id)}"${picking ? ` role="checkbox" aria-checked="${picked ? 'true' : 'false'}" tabindex="0"` : ''}>
        <div class="pbrh"><span><b>${esc(m.name)}</b><i>${esc(pbCtxText(m.contextK))}</i></span><strong>${esc(pbLabel(m))}</strong>
          ${picking
    ? `<button type="button" class="pbpick${picked ? ' on' : ''}" data-rowpick="${esc(m.id)}" aria-label="${esc(t('cmp.entry'))}" aria-pressed="${picked ? 'true' : 'false'}">${picked ? PB_IC.check() : ''}</button>`
    : `<button type="button" class="pbpin${pinnedOn ? ' on' : ''}" data-pin="${esc(m.id)}" aria-label="pin">${PB_IC.pin()}</button>`}
        </div>
        ${open ? `<div class="pbnote">${esc(m.note || '')}</div>` : ''}
      </div>`;
    }).join('');
  } else {
    const s = (DATA.subscriptions || []).filter(function (x) { return subKey(x) === w.sub; })[0];
    if (!s) { pbClose(); return; }
    head = `<div class="pbwh" style="background:linear-gradient(135deg,${barTint(barColor(s.vendor), -0.15)},${barTint(barColor(s.vendor), 0.14)})">${barIcon(s.vendor, 50)}<span><b>${esc(s.product)}</b><i>${esc(s.cnAvailable || '')}</i></span><button type="button" class="pbx" aria-label="${esc(t('common.cancel'))}">${PB_IC.close()}</button><strong>${esc(minTier(s).month)} ${esc(t('pb.from'))}</strong></div>`;
    rows = s.tiers.map(function (x, i) {
      return `<div class="pbrow"><div class="pbrh"><span><b>${esc(x.name)}</b><i>${esc(x.benefits || '')}</i></span><strong>${esc(String(x.month).replace('/月', '') + (tierNum(x) > 0 ? '/月' : ''))}</strong>${tierNum(x) > 0 ? `<button type="button" class="pbpin pbplus" data-tier="${i}" aria-label="${esc(t('common.add'))}">${PB_IC.plus()}</button>` : ''}</div></div>`;
    }).join('');
    foot = `<div class="pbwf">${esc(t('pb.subHint'))}</div>`;
  }
  const again = !!document.getElementById('pbLayer');
  const d = pbLayer(`<div class="pbshade"></div><div class="pbwin ${again ? 'still' : ''}${picking ? ' picking' : ''}" style="--oy:${Math.round((w.y || h / 2) - h / 2)}px">${head}<div class="pbrows">${rows}</div>${foot}</div>`, 'center');
  d.querySelector('.pbshade').onclick = pbClose;
  d.querySelector('.pbx').onclick = pbClose;
  /* 勾选刷新（弹层内模型行 + 底部条 + 页面长条同步） */
  const refreshPicks = function () {
    d.querySelectorAll('[data-rowpick]').forEach(function (b) {
      const on = pbInCmp(b.dataset.rowpick);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.innerHTML = on ? PB_IC.check() : '';
    });
    d.querySelectorAll('.pbrow[data-id]').forEach(function (r) {
      r.setAttribute('aria-checked', pbInCmp(r.dataset.id) ? 'true' : 'false');
    });
    pbPaint();
  };
  const toggleRow = function (id) { pbToggleModel(id); refreshPicks(); };
  d.querySelectorAll('.pbrow[data-id]').forEach(function (r) {
    r.onclick = function (e) {
      if (picking) { toggleRow(r.dataset.id); return; }
      if (e.target.closest('[data-pin]')) return;
      PB.openId = PB.openId === r.dataset.id ? '' : r.dataset.id;
      pbWin();
    };
  });
  d.querySelectorAll('[data-rowpick]').forEach(function (b) {
    b.onclick = function (e) { e.stopPropagation(); toggleRow(b.dataset.rowpick); };
  });
  d.querySelectorAll('[data-pin]').forEach(function (b) {
    b.onclick = function (e) {
      e.stopPropagation();
      const p = pbPins(), id = b.dataset.pin;
      store.set(LS_BARS.pins, p.indexOf(id) >= 0 ? p.filter(function (x) { return x !== id; }) : p.concat([id]));
      pbWin(); pbPaint();
    };
  });
  d.querySelectorAll('[data-tier]').forEach(function (b) {
    b.onclick = function (e) {
      e.stopPropagation();
      const s = (DATA.subscriptions || []).filter(function (x) { return subKey(x) === w.sub; })[0];
      const x = s.tiers[Number(b.dataset.tier)];
      const list = store.get(LS_BARS.subs, []);
      list.push({ id: 's' + Date.now(), brand: s.vendor, name: s.product.split('（')[0] + ' ' + x.name, price: tierNum(x), currency: x.month.indexOf('$') >= 0 ? 'USD' : 'CNY', day: new Date().getDate() });
      store.set(LS_BARS.subs, list);
      toast(t('pb.added'));
    };
  });
}
function pbSearch() {
  PB.query = '';
  const d = pbLayer(`<div class="pbsr"><div class="pbsh"><button type="button" class="pbback" aria-label="${esc(t('web.back'))}">${PB_IC.back()}</button><input type="search" id="pbQ" placeholder="${esc(t('pb.searchPh'))}"></div><div id="pbRes" class="pbres"></div></div>`, 'full');
  d.querySelector('.pbback').onclick = pbClose;
  const q = d.querySelector('#pbQ');
  const paint = function () {
    PB.query = q.value;
    const picking = S.cmpOn && S.priceTab !== 'sub';
    const s = q.value.trim().toLowerCase(), res = d.querySelector('#pbRes');
    if (!s) {
      res.innerHTML = `<div class="pbhot">${BAR_COMMON.map(function (v) { return `<button type="button" data-hot="${v}">${v}</button>`; }).join('')}</div>`;
      res.querySelectorAll('[data-hot]').forEach(function (b) { b.onclick = function () { q.value = b.dataset.hot; paint(); q.focus(); }; });
      return;
    }
    const ms = (DATA.apiPrices || []).filter(function (m) { return (m.name + ' ' + m.vendor).toLowerCase().indexOf(s) >= 0; }).slice(0, 30);
    const ss = picking ? [] : (DATA.subscriptions || []).filter(function (x) { return minTier(x) && hitSub(x, s); }).slice(0, 30);
    res.innerHTML = (!ms.length && !ss.length) ? `<div class="pbnone">${esc(t('pb.none', q.value))}</div>` :
      (ms.length ? `<div class="pbgl">${esc(t('pb.api'))}</div><div class="pblist">${ms.map(function (m) {
        return picking
          ? barHTML({ vendor: m.vendor, title: m.name, big: pbLabel(m), color: barColor(m.vendor), pct: pbPct(pbMetric(m)), bright: true, attrs: `data-pick="${esc(m.id)}" data-key="${esc(m.id)}"`, pick: { id: m.id, count: pbInCmp(m.id) ? 1 : 0 } })
          : barHTML({ vendor: m.vendor, title: m.name, big: pbLabel(m), color: barColor(m.vendor), pct: pbPct(pbMetric(m)), bright: true, attrs: `data-fam="${esc(m.vendor)}"` });
      }).join('')}</div>` : '') +
      (ss.length ? `<div class="pbgl">${esc(t('pb.sub'))}</div><div class="pblist">${ss.map(function (x) { return barHTML({ vendor: x.vendor, title: x.product, big: minTier(x).month + ' ' + t('pb.from'), color: barColor(x.vendor), pct: subPct(x), bright: true, attrs: `data-sub="${esc(subKey(x))}"` }); }).join('')}</div>` : '');
    res.querySelectorAll('.pbbar').forEach(function (b) {
      b.onclick = function (e) {
        if (picking && b.dataset.pick) {
          /* 搜索层内直接勾/取消（保持搜索层打开，可连续选） */
          pbToggleModel(b.dataset.pick);
          pbPaint();
          paint();
          q.focus();
          return;
        }
        PB.win = b.dataset.fam ? { fam: b.dataset.fam } : { sub: b.dataset.sub };
        PB.win.y = e.clientY; PB.openId = ''; pbClose(); pbWin();
      };
    });
  };
  q.oninput = paint; paint(); q.focus();
}
function pbSortPanel() {
  const cur = store.get(LS_BARS.sort, 0);
  const d = pbLayer(`<div class="pbshade"></div><div class="pbsheet"><h3>${esc(t('pb.sortT'))}</h3>${[0, 1, 2].map(function (i) { return `<button type="button" data-s="${i}" class="${cur === i ? 'on' : ''}">${esc(t('pb.sort' + i))}${cur === i ? '<i>✓</i>' : ''}</button>`; }).join('')}</div>`, 'bottom');
  d.querySelector('.pbshade').onclick = pbClose;
  d.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { store.set(LS_BARS.sort, Number(b.dataset.s)); pbClose(); pbPaint(); }; });
}
function bindPrice() {
  document.querySelectorAll('.pbseg button[data-tab]').forEach(function (b) {
    b.onclick = function () {
      const tab = b.dataset.tab;
      S.priceTab = tab;
      if (tab === 'sub' && S.cmpOn) { S.cmpOn = false; S.cmpIds = []; }
      pbClose();
      render();
    };
  });
  document.querySelectorAll('[data-cn]').forEach(function (b) { b.onclick = function () { S.cnOnly = b.dataset.cn === '1'; S.open = {}; render(); }; });
  /* 页头两枚玻璃圆钮：计算器 → #price/calc；搜索 → 现有搜索层 */
  const hc = document.getElementById('pbHdrCalc'); if (hc) hc.onclick = function () { goHash('price/calc'); };
  const hs = document.getElementById('pbHdrSearch'); if (hs) hs.onclick = pbSearch;
  /* 筛选行「对比」开关：开=选 2–4 个模型；关=清空已选 */
  const ct = document.getElementById('pbCmpToggle');
  if (ct) ct.onclick = function () { S.cmpOn = !S.cmpOn; S.cmpIds = []; PB.openId = ''; render(); };
  const s = document.getElementById('pbSort'); if (s) s.onclick = pbSortPanel;
  pbPaint();
}
/* ══════════ 额度：圆环 + 会员 + 月消耗 ══════════ */
function mySubs() { return store.get(LS_BARS.subs, []); }
function subCny(s) { return s.currency === 'USD' ? s.price * USD_CNY : s.price; }
function subNext(day) {
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const at = function (y, m) { return new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate())); };
  const d = at(now.getFullYear(), now.getMonth());
  return d >= today ? d : at(now.getFullYear(), now.getMonth() + 1);
}
function subDays(d) { const n = new Date(); return Math.round((d - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); }
function spendSegs() {
  const m = {};
  mySubs().forEach(function (s) { m[s.brand] = (m[s.brand] || 0) + subCny(s); });
  store.get(LS.keys, []).forEach(function (k) {
    const v = monthUse(k) * (k.cur === 'USD' ? USD_CNY : 1), b = brandOf(k.vendor || k.vendorId);
    if (v > 0) m[b] = (m[b] || 0) + v;
  });
  return Object.keys(m).map(function (k) { return { label: k, value: m[k] }; }).sort(function (a, b) { return b.value - a.value; });
}
function ringSVG(segs) {
  const R = 110, r = 64, c = 120, total = segs.reduce(function (a, s) { return a + s.value; }, 0);
  if (!total) return `<circle cx="120" cy="120" r="87" fill="none" stroke="var(--pbtrack)" stroke-width="46"/>`;
  if (segs.length === 1) return `<circle cx="120" cy="120" r="87" fill="none" stroke="${barColor(segs[0].label)}" stroke-width="46"/>`;
  let a = -Math.PI / 2;
  const P = function (rad, ang) { return (c + rad * Math.cos(ang)).toFixed(2) + ' ' + (c + rad * Math.sin(ang)).toFixed(2); };
  return segs.map(function (s) {
    const sw = s.value / total * Math.PI * 2, gapO = Math.min(0.03, sw * 0.3), gapI = Math.min(0.05, sw * 0.3);
    const a1 = a + gapO, a2 = a + sw - gapO, b1 = a + gapI, b2 = a + sw - gapI, big = sw > Math.PI ? 1 : 0;
    a += sw;
    return `<path d="M${P(R, a1)}A${R} ${R} 0 ${big} 1 ${P(R, a2)}L${P(r, b2)}A${r} ${r} 0 ${big} 0 ${P(r, b1)}Z" fill="${barColor(s.label)}" stroke="${barColor(s.label)}" stroke-width="5" stroke-linejoin="round"/>`;
  }).join('');
}
function spendMonths(api, sub) {
  const now = new Date(), ym = function (y, m) { return y + '-' + (m + 1 < 10 ? '0' : '') + (m + 1); };
  const rec = store.get(LS_BARS.months, {});
  rec[ym(now.getFullYear(), now.getMonth())] = [api, sub];
  store.set(LS_BARS.months, rec);
  const first = Object.keys(rec).sort()[0].split('-');
  const span = (now.getFullYear() - Number(first[0])) * 12 + now.getMonth() + 1 - Number(first[1]);
  const out = [];
  for (let i = Math.max(6, span); i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1), v = rec[ym(d.getFullYear(), d.getMonth())];
    out.push({ y: d.getFullYear(), m: d.getMonth() + 1, api: v ? v[0] : 0, sub: v ? v[1] : 0 });
  }
  return out;
}
function spendChart() {
  const sub = mySubs().reduce(function (a, s) { return a + subCny(s); }, 0);
  const api = store.get(LS.keys, []).reduce(function (a, k) { return a + monthUse(k) * (k.cur === 'USD' ? USD_CNY : 1); }, 0);
  const ms = spendMonths(api, sub);
  if (S.spendPos === undefined || S.spendPos >= ms.length) S.spendPos = ms.length - 1;
  const end = Math.max(S.spendPos, 6), win = ms.slice(end - 6, end + 1), cur = ms[S.spendPos];
  const max = Math.max.apply(null, win.map(function (x) { return x.api + x.sub; }).concat([1]));
  return `<div class="spcard" id="spCard">
    <div class="sph"><b>${esc(t('spend.trend'))}</b><span><i class="a"></i>API<i class="s"></i>${esc(t('spend.sub'))}</span></div>
    <div class="spn"><div><em>${esc(t('spend.ym', cur.y, cur.m))}</em><strong>¥${money(cur.api + cur.sub)}</strong></div>
      <p><span>API<b>¥${money(cur.api)}</b></span><span>${esc(t('spend.sub'))}<b>¥${money(cur.sub)}</b></span></p></div>
    <div class="spbars">${win.map(function (x, i) {
    const on = ms.indexOf(x) === S.spendPos;
    return `<button type="button" data-mi="${end - 6 + i}" class="${on ? 'on' : ''}"><i><u class="a" style="height:${x.api / max * 100}%"></u><u class="s" style="height:${x.sub / max * 100}%"></u></i>${x.m}月</button>`;
  }).join('')}</div></div>`;
}
const viewQuotaOld = window.viewQuota;
/* ── 月度预算（手机 QuotaPage / BudgetService）：存 izy.budget；0=未设置；已用 = 本月消耗（不改口径） ── */
const BUD_PRESETS = [100, 300, 500, 1000];
const BUD_WARN = 80;
function budVal() { const v = Number(store.get(LS_BARS.budget, 0)); return (isFinite(v) && v > 0) ? v : 0; }
function budUsed() {
  try { return Number(quotaStats().use) || 0; } catch (e) { return 0; }
}
function budPct(used, bud) { return bud > 0 ? Math.round(used / bud * 100) : 0; }
function budCls(p) { return p >= 100 ? 'danger' : (p >= BUD_WARN ? 'warn' : ''); }
function budBarHTML(used, bud) {
  if (!bud) return '';
  const pct = budPct(used, bud);
  return `<div class="qbudbar ${budCls(pct)}" id="qBudBar">
    <div class="qbbh"><span>${esc(t('budget.title'))}</span><b>¥${money(used)} / ¥${bud.toFixed(0)} · ${pct}%</b></div>
    <div class="qbbtrack"><i style="width:${Math.min(100, Math.max(0, pct))}%"></i></div>
  </div>`;
}
function spendTop() {
  const segs = spendSegs(), total = segs.reduce(function (a, s) { return a + s.value; }, 0), subs = mySubs();
  const tickets = subs.slice().sort(function (a, b) { return subNext(a.day) - subNext(b.day); }).map(function (s) {
    const d = subDays(subNext(s.day)), n = subNext(s.day);
    return `<div class="sptk" data-sid="${esc(s.id)}" style="background:linear-gradient(100deg,${barTint(barColor(s.brand), -0.25)},${barTint(barColor(s.brand), 0.12)})">
      ${barIcon(s.brand, 44)}<span class="spti"><b>${esc(s.name)}</b><i>${esc(t('spend.next'))} · ${n.getMonth() + 1}/${n.getDate()}</i><strong>${s.currency === 'USD' ? '$' : '¥'}${s.price.toFixed(2)}</strong></span>
      <span class="sptd">${d === 0 ? `<b>${esc(t('spend.today'))}</b>` : `<strong>${d}</strong><i>${esc(t('spend.days'))}</i>`}</span></div>`;
  }).join('');
  return `<div class="spring"><svg viewBox="0 0 240 240">${ringSVG(segs)}</svg><div><i>${esc(t('spend.month', new Date().getMonth() + 1))}</i><b>¥${money(total)}</b></div></div>
    ${segs.length ? `<div class="splg">${segs.map(function (s) { return `<span><i style="background:${barColor(s.label)}"></i>${esc(s.label)}</span>`; }).join('')}</div>` : ''}
    ${budBarHTML(budUsed(), budVal())}
    <div class="sptitle">${esc(t('spend.sub'))}</div>${tickets}
    <button type="button" class="spadd" id="spAdd">＋ ${esc(t('spend.add'))}</button>${spendChart()}`;
}
/* 找到包含 marker 的 `<div class="card qcard">` 整块（按 div 深度配对） */
function pbCardAt(html, marker) {
  const mi = html.indexOf(marker);
  if (mi < 0) return null;
  const open = html.lastIndexOf('<div class="card qcard">', mi);
  if (open < 0) return null;
  let depth = 0, i = open;
  const re = /<\/?div\b[^>]*>/g;
  re.lastIndex = open;
  let m;
  while ((m = re.exec(html))) {
    if (m[0].indexOf('</div') === 0) depth--; else depth++;
    if (depth === 0) return { start: open, end: re.lastIndex };
  }
  return null;
}
/* 「手动记录余额 / 月度预算」一行组（替换旧的「手动查看的厂商」卡；保留 22 家厂商展开列表） */
function quotaGroupHTML() {
  const manual = DATA.manualVendors || [];
  const bud = budVal();
  const rows = manual.map(function (v) {
    const note = (['doubao', 'qwen', 'aliyun', 'ernie'].indexOf(v.id) >= 0) ? t('quota.err.manualHint') : t('quota.err.noApi');
    return `<button type="button" class="qmrow" data-vid="${esc(v.id)}">
      ${brandMark(v.id, 32)}
      <span class="qmtxt"><b>${esc(vendorLabel(v.id) !== v.id ? vendorLabel(v.id) : v.name)}</b><i>${esc(note)}</i></span>
      <span class="qmgo">›</span>
    </button>`;
  }).join('');
  return `<div class="card qcard qgroup" id="qGroup">
    <div class="qgrow" id="manualEntry" role="button" tabindex="0" aria-expanded="${S.manualOpen ? 'true' : 'false'}">
      <span class="qgt">${esc(t('manual.entry'))}</span>
      <span class="qgs">${esc(t('quota.manual.sub', manual.length))}</span>
      <span class="qgchev${S.manualOpen ? ' open' : ''}">›</span>
    </div>
    <div class="qgdiv"></div>
    <div class="qgrow" id="budgetRow" role="button" tabindex="0">
      <span class="qgt">${esc(t('budget.title'))}</span>
      <span class="qgv${bud > 0 ? ' on' : ''}">${bud > 0 ? '¥' + bud.toFixed(0) : esc(t('budget.unset'))}</span>
      <span class="qgchev">›</span>
    </div>
    <div class="qmanual${S.manualOpen ? '' : ' hide'}" id="manualList">
      <button type="button" class="qmrow qmrow-go" id="manualGo">
        <span class="qmtxt"><b>${esc(t('manual.title'))}</b><i>${esc(t('manual.sub'))}</i></span>
        <span class="qmgo">›</span>
      </button>
      ${rows}
    </div>
  </div>`;
}
window.viewQuota = function () {
  let html = viewQuotaOld();
  /* 页头圆钮（绝对定位压在封面上）+ 页面定位类；去掉旧文字胶囊 toolrow */
  html = html.replace('<div class="page">', '<div class="page qpage">' + pbHdrHTML('quota'));
  html = html.replace(/\s*<div class="toolrow">[\s\S]*?<\/div>/, '');
  /* 旧「手动查看的厂商」卡 → 手动记录余额 / 月度预算 一行组；挪到「省钱账本」之前（对齐手机 toolsGroup 位于账本上方） */
  const loc = pbCardAt(html, 'id="manualHead"');
  if (loc) {
    const gcard = quotaGroupHTML();
    const before = html.slice(0, loc.start), after = html.slice(loc.end);
    const rest = before + after;
    const sav = pbCardAt(rest, '<span>' + esc(t('save.title')) + '</span>');
    html = sav ? rest.slice(0, sav.start) + gcard + rest.slice(sav.start) : before + gcard + after;
  }
  /* 月消耗/圆环/会员/省钱/预警/Key/添加 原样放在最上（spendTop），数据口径不变 */
  return html.replace('<div class="page qpage">', '<div class="page qpage">' + spendTop());
};
const bindQuotaOld = window.bindQuota;
/* 预算弹层：预设 ¥100/300/500/1000 + 自定义 + 关闭预算（budget.off） */
function budgetSheet() {
  const bud = budVal(), used = budUsed();
  const d = pbLayer(`<div class="pbshade"></div><div class="qsheet">
    <h3>${esc(t('budget.title'))}</h3>
    <div class="qshint">${esc(t('budget.hint'))}</div>
    <div class="qbpresets">${BUD_PRESETS.map(function (n) { return `<button type="button" data-bud="${n}" class="${bud === n ? 'on' : ''}">¥${n}</button>`; }).join('')}</div>
    <div class="qbedit"><span>¥</span><input id="qBudIn" inputmode="decimal" autocomplete="off" placeholder="${esc(t('budget.hint'))}" value="${bud > 0 ? String(bud) : ''}"><button type="button" id="qBudOk">${esc(t('common.confirm'))}</button></div>
    <div class="qbsub">${bud > 0 ? `${esc(t('spend.month', new Date().getMonth() + 1))} · ¥${money(used)} / ¥${bud.toFixed(0)} · ${budPct(used, bud)}%` : ''}</div>
    <button type="button" class="qboff" id="qBudOff">${esc(t('budget.off'))}</button>
  </div>`, 'bottom');
  d.querySelector('.pbshade').onclick = pbClose;
  const save = function (n) { store.set(LS_BARS.budget, n > 0 ? n : 0); pbClose(); render(); };
  d.querySelectorAll('[data-bud]').forEach(function (b) { b.onclick = function () { save(Number(b.dataset.bud)); }; });
  d.querySelector('#qBudOff').onclick = function () { save(0); };
  const inp = d.querySelector('#qBudIn');
  const commit = function () {
    const raw = Number(String(inp.value).trim());
    if (!isFinite(raw) || raw <= 0) { toast(t('alert.custom.bad')); inp.focus(); return; }
    save(Math.min(999999, Math.round(raw)));
  };
  d.querySelector('#qBudOk').onclick = commit;
  inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); commit(); } };
  setTimeout(function () { try { inp.focus(); } catch (e) { } }, 80);
}
window.bindQuota = function () {
  bindQuotaOld();
  /* 页头圆钮：刷新 / 添加 */
  const rf = document.getElementById('qHdrRefresh');
  if (rf) rf.onclick = function () {
    if (rf.classList.contains('on')) return;
    rf.classList.add('on');
    try { const p = (typeof refreshAll === 'function') ? refreshAll() : null; if (p && p.then) p.then(function () { rf.classList.remove('on'); }, function () { rf.classList.remove('on'); }); else rf.classList.remove('on'); }
    catch (e) { rf.classList.remove('on'); }
  };
  const ad = document.getElementById('qHdrAdd');
  if (ad) ad.onclick = function () { goHash('quota/addkey'); };
  /* 手动记录余额 / 月度预算 */
  const me = document.getElementById('manualEntry');
  if (me) me.onclick = function () { S.manualOpen = !S.manualOpen; render(); };
  const mg = document.getElementById('manualGo');
  if (mg) mg.onclick = function (e) { e.stopPropagation(); goHash('quota/manual'); };
  const br = document.getElementById('budgetRow');
  if (br) br.onclick = budgetSheet;
  const a = document.getElementById('spAdd');
  if (a) a.onclick = function () { S.priceTab = 'sub'; goHash('price'); };
  document.querySelectorAll('[data-mi]').forEach(function (b) { b.onclick = function () { S.spendPos = Number(b.dataset.mi); render(); }; });
  document.querySelectorAll('.sptk').forEach(function (el) {
    let tm = 0;
    el.onpointerdown = function () {
      tm = setTimeout(function () {
        const s = mySubs().filter(function (x) { return x.id === el.dataset.sid; })[0];
        if (s && confirm(t('spend.del') + '\n' + s.name)) { store.set(LS_BARS.subs, mySubs().filter(function (x) { return x.id !== s.id; })); render(); }
      }, 500);
    };
    el.onpointerup = el.onpointerleave = el.onpointercancel = function () { clearTimeout(tm); };
  });
  const c = document.getElementById('spCard');
  if (c) {
    let sx = 0, on = false;
    c.onpointerdown = function (e) { sx = e.clientX; on = true; };
    c.onpointerup = function (e) {
      if (!on) return; on = false;
      const dx = e.clientX - sx, n = spendMonths(0, 0).length;
      if (Math.abs(dx) > 40) { const p = S.spendPos + (dx > 0 ? -1 : 1); if (p >= 0 && p < n) { S.spendPos = p; render(); } }
    };
  }
};
/* 浏览器返回：先关浮层 */
window.addEventListener('hashchange', pbClose);
