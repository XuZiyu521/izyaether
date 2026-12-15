/* izyAether 网页版 · 横向对比页（2026-12-14 对齐手机版 ComparePage.ets 当前）
 * 覆盖 window.SCREENS.compare（screens.js 旧实现）与 window.bindCompare；样式在 my_compare.css（.mcmp*）。
 * 口径（手机 ComparePage.ets 当前）：
 *   · 表格行只有 输入价 / 输出价 / 上下文 / 能力 / 场景 / 网络 —— 没有质量星级行；
 *   · 差异摘要只有 输入最低 / 输出最低 / 最长上下文：全部模型相同时该项不列；并列时把所有并列模型名用「、」连起来；
 *   · 并列高亮 isTop：并列第一都高亮；全部相同时无差别、不标；
 *   · 保留 备注卡、底部说明（price.disclaimer）、空态、返回圆钮；只用现有 key（9 语言齐全）。 */
(function () {
  'use strict';

  function mcmpField(m, f) {
    if (f === 'priceIn') return Number(m.priceIn);
    if (f === 'priceOut') return Number(m.priceOut);
    return Number(m.contextK) || 0;
  }
  /* 最优值下标：lower=true 取最小，false 取最大 */
  function mcmpBestIdx(ms, f, lower) {
    let best = 0;
    for (let i = 1; i < ms.length; i++) {
      const a = mcmpField(ms[i], f), b = mcmpField(ms[best], f);
      if (lower ? a < b : a > b) best = i;
    }
    return best;
  }
  /* 并列第一都高亮；全部相同时没有差别，不标（与手机 ComparePage.isTop 一致） */
  function mcmpIsTop(ms, f, mi, lower) {
    const best = mcmpField(ms[mcmpBestIdx(ms, f, lower)], f);
    const allSame = ms.every(function (m) { return mcmpField(m, f) === best; });
    return !allSame && mcmpField(ms[mi], f) === best;
  }
  const num = function (v) { return String(v); };
  const ctxText = function (k) { const v = Number(k) || 0; return v >= 1000 ? (v / 1000) + 'M' : v + 'K'; };
  const backSvg = function () {
    return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  };
  /* ids 按传入顺序取模型（最多 4 个；同手机 ComparePage.aboutToAppear） */
  function mcmpModels() {
    const ids = String(S.arg || '').split(',').filter(Boolean).slice(0, 4);
    const out = [];
    ids.forEach(function (id) {
      if (out.some(function (x) { return x.id === id; })) return;
      const m = (DATA.apiPrices || []).filter(function (x) { return x.id === id; })[0];
      if (m) out.push(m);
    });
    return out;
  }
  function headHTML(ms) {
    const updated = (DATA.meta || {}).priceUpdatedAt || PRICE_UPDATED_AT;
    return `<div class="mcmp-top"><button type="button" class="mcmp-back" id="mcmpBack" aria-label="${esc(t('web.back'))}">${backSvg()}</button></div>
      <div class="mcmp-h"><h1>${esc(t('cmp.title'))}</h1><div class="mcmp-sub">${esc(t('cmp.sub', ms.length, updated))}</div></div>`;
  }
  /* 表头：与下方行同一套列宽（62 标签列 + 等分模型列），彩色厂商卡 */
  function tableHead(ms) {
    return `<div class="mcmp-head"><span class="mcmp-headgap"></span>${ms.map(function (m) {
      return `<div class="mcmp-col" style="background:${barColor(m.vendor)}">${barIcon(m.vendor, 34)}<b>${esc(m.name || m.id)}</b></div>`;
    }).join('')}</div>`;
  }
  function priceLine(ms, labelKey, field) {
    return `<div class="mcmp-row mcmp-pline"><span class="mcmp-label">${esc(t(labelKey))}</span>${ms.map(function (m, mi) {
      const top = mcmpIsTop(ms, field, mi, true);
      return `<span class="mcmp-cell${top ? ' top' : ''}"><b>¥${num(m[field])}</b>${top ? `<i>${esc(t('cmp.best'))}</i>` : ''}</span>`;
    }).join('')}</div>`;
  }
  /* 通用属性行：valueOf 返回 { text(已转义 HTML), cls, mark } */
  function attrRow(ms, labelKey, valueOf) {
    return `<div class="mcmp-row"><span class="mcmp-label">${esc(t(labelKey))}</span>${ms.map(function (m, mi) {
      const v = valueOf(m, mi);
      return `<span class="mcmp-cell ${v.cls || ''}"><b>${v.text}</b>${v.mark ? `<i>${esc(v.mark)}</i>` : ''}</span>`;
    }).join('')}</div>`;
  }
  function rowsHTML(ms) {
    const caps = function (m) { return (m.caps || []).map(capLabel).join(' / ') || '—'; };
    const scenario = function (m) { return (m.scenarios || []).join(' · ') || '—'; };
    return `<div class="mcmp-table">
      <div class="mcmp-price">${priceLine(ms, 'cmp.row.in', 'priceIn')}<div class="mcmp-div"></div>${priceLine(ms, 'cmp.row.out', 'priceOut')}</div>
      ${attrRow(ms, 'cmp.row.ctx', function (m, mi) {
    const top = mcmpIsTop(ms, 'contextK', mi, false);
    return { text: esc(ctxText(m.contextK)), cls: top ? 'top-blue' : '', mark: top ? t('cmp.longest') : '' };
  })}
      ${attrRow(ms, 'cmp.row.caps', function (m) { return { text: esc(caps(m)), cls: 'sub' }; })}
      ${attrRow(ms, 'cmp.row.scenario', function (m) { return { text: esc(scenario(m)), cls: 'sub' }; })}
      ${attrRow(ms, 'cmp.row.region', function (m) {
    const cn = regionOf(m.vendor);
    return { text: esc(t(cn ? 'price.region.cn' : 'price.region.global')), cls: cn ? 'ok' : 'amber' };
  })}
    </div>`;
  }
  /* 差异摘要：每项并列时都列出（用「、」连接）；全部模型无差别的项不列（与手机 summaryLines 一致，无质量项） */
  function summaryLines(ms) {
    const names = function (field, lower) {
      return ms.filter(function (_m, i) { return mcmpIsTop(ms, field, i, lower); })
        .map(function (m) { return m.name || m.id; }).join('、');
    };
    const out = [];
    const add = function (key, field, lower, value) {
      const n = names(field, lower);
      if (n.length > 0) out.push([key, n, value]);
    };
    add('cmp.best.in', 'priceIn', true, '¥' + num(ms[mcmpBestIdx(ms, 'priceIn', true)].priceIn));
    add('cmp.best.out', 'priceOut', true, '¥' + num(ms[mcmpBestIdx(ms, 'priceOut', true)].priceOut));
    add('cmp.longest', 'contextK', false, ctxText(ms[mcmpBestIdx(ms, 'contextK', false)].contextK));
    return out;
  }
  function summaryHTML(ms) {
    const lines = summaryLines(ms);
    return `<div class="mcmp-sum">
      <div class="mcmp-sum-t">${esc(t('cmp.summary'))}</div>
      ${lines.map(function (ln) {
    return `<div class="mcmp-sumrow"><span>${esc(t(ln[0]))}</span><b>${esc(ln[1])}</b><em>${esc(ln[2])}</em></div>`;
  }).join('')}
    </div>`;
  }
  function notesHTML(ms) {
    return `<div class="mcmp-notes">${ms.map(function (m) {
      return `<div class="mcmp-note">
        <div class="mcmp-note-h">${barIcon(m.vendor, 22)}<b>${esc(m.name || m.id)}</b></div>
        <div class="mcmp-note-b">${esc(m.note || '')}</div>
        <div class="mcmp-note-u">${esc(m.baseUrl || '')}</div>
      </div>`;
    }).join('')}</div>`;
  }
  window.SCREENS = window.SCREENS || {};
  window.SCREENS.compare = function () {
    const ms = mcmpModels();
    const body = ms.length < 2
      ? `<div class="mcmp-empty">${esc(t('cmp.empty'))}</div>`
      : tableHead(ms) + rowsHTML(ms) + summaryHTML(ms) + notesHTML(ms) + `<div class="mcmp-foot">${esc(t('price.disclaimer'))}</div>`;
    return `<div class="subpage mcmp">${headHTML(ms)}<div class="mcmp-body">${body}</div></div>`;
  };
  /* 返回：从比价页对比模式进来的（S.cmpOn=true）走 history.back()，保留已选与模式；
   * 直接打开 / 刷新后（S.cmpOn=false）回比价页，避免退到站外或空白页。 */
  window.bindCompare = function () {
    const b = document.getElementById('mcmpBack');
    if (!b) return;
    b.onclick = function () {
      if (S.cmpOn) { history.back(); return; }
      if (typeof goHash === 'function') goHash('price');
      else location.hash = 'price';
    };
  };
})();
