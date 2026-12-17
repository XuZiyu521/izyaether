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
  function budgetLine(s) {
    let t = '';
    if (s.budget > 0) t += '预算 ¥' + Math.round(s.budget) + ' · ';
    t += '月底约 ¥' + Math.round(s.forecast || 0);
    return t;
  }
  function badgeHtml(s, budget) {
    if (s.delta === null) return '';
    const save = s.delta > 0;
    const v = Math.abs(s.delta);
    return '<span class="led-badge' + (save ? '' : ' more') + '" aria-hidden="true">' + (save ? '比上月省' : '比上月多') + ' ¥' + Math.round(v) + '</span>';
  }
  function rowsHtml(p) {
    let html = '';
    p.rows.forEach(function (r) {
      html += '<div class="led-prow">' +
        '<div class="led-prow-top"><span class="led-pmodel">' + esc(r.model.name) + '</span><span class="led-pval">¥' + r.cost.toFixed(2) + '<span class="led-punit"> / 月</span></span></div>' +
        '<div class="led-ptrack"><span class="led-pbar" style="width:' + r.width.toFixed(1) + '%;background:' + r.color + '"></span></div></div>';
    });
    if (p.subRow) {
      const sr = p.subRow;
      html += '<div class="led-prow">' +
        '<div class="led-prow-top"><span class="led-pmodel">' + esc(sr.label) + '</span><span class="led-pval">¥' + sr.plan.cny.toFixed(2) + '<span class="led-punit"> / 月</span></span></div>' +
        '<div class="led-ptrack"><span class="led-pbar" style="width:' + sr.width.toFixed(1) + '%;background:' + sr.color + '"></span></div></div>';
    }
    return html;
  }
  function paintPricing() {
    const st = ledgerState();
    const p = V2.ledgerPricing(st.task, st.times);
    const rows = document.getElementById('ledgerRows');
    if (rows) rows.innerHTML = rowsHtml(p);
    const tip = document.getElementById('ledgerTip');
    if (tip) tip.textContent = p.tip || '';
    const lab = document.getElementById('ledgerTimesLabel');
    if (lab) lab.textContent = st.times + ' 次';
    document.querySelectorAll('.led-tasks .seg').forEach(function (b) { b.classList.toggle('on', Number(b.dataset.task) === st.task); });
  }
  V2.screens.ledger = function () {
    const st = ledgerState();
    const spend = V2.ledgerSpend();
    const daily = V2.dailySpend();
    const pricing = V2.ledgerPricing(st.task, st.times);
    const maxDay = Math.max.apply(null, daily.days.concat([1]));
    const bars = daily.days.map(function (v, i) {
      const today = i === daily.days.length - 1;
      const h = v > 0 ? Math.max(2, v / maxDay * 100) : 0;
      return '<span class="led-bar' + (today ? ' today' : '') + '" style="height:' + h.toFixed(1) + '%;' + (today ? 'background:var(--orange);' : 'background:var(--bar-off);') + 'animation-delay:' + (i * 25) + 'ms"></span>';
    }).join('');
    const allZero = daily.days.every(function (v) { return v === 0; });
    const caps = V2.accountCapsules();
    const quota = V2.quotaStats();
    const alarm = V2.alertSettings();
    const autoN = V2.keys().filter(function (k) { return !k.manual; }).length;
    const quotaSummary = '<div class="led-quota">' +
      '<div class="led-quota-main">' +
      '<span class="led-quota-item"><i>余额合计</i><b>¥' + V2.fmt2(quota.cny) + '</b></span>' +
      '<span class="led-quota-item"><i>本月消耗</i><b>¥' + V2.fmt2(spend.api) + '</b></span>' +
      '<span class="led-quota-item"><i>账户</i><b>' + quota.count + '</b></span>' +
      '</div>' +
      '<div class="led-quota-actions">' +
      '<button type="button" class="led-quota-btn" id="ledRefreshAll" data-act="ledgerRefreshAll"' + (autoN ? '' : ' disabled') + '>刷新</button>' +
      '<button type="button" class="led-quota-btn" data-act="ledgerAlert">预警 ' + (alarm.on ? alertThLabel(alarm.th) : '关') + '</button>' +
      '</div>' +
      (quota.usd ? '<div class="led-quota-note">美元账户另计 $' + V2.fmt2(quota.usd) + '</div>' : '') +
      ((quota.low || quota.fail) ? '<div class="led-quota-badges">' +
        (quota.low ? '<span class="low">' + quota.low + ' 个账户偏低</span>' : '') +
        (quota.fail ? '<span class="fail">' + quota.fail + ' 个查询失败</span>' : '') + '</div>' : '') +
      '</div>';
    const capsHtml = caps.map(function (c) {
      const isKey = c.kind === 'key';
      const label = isKey ? (c.short + ' 余额') : c.short;
      let value, valueCls = '';
      if (isKey && typeof c.bal === 'number') {
        value = (c.cur === 'USD' ? '$' : '¥') + V2.fmt2(c.bal);
      } else if (isKey) {
        value = c.msg ? '获取失败 ›' : '去刷新 ›';
        valueCls = ' orange';
      } else {
        value = '去填写 ›';
        valueCls = ' orange';
      }
      return '<button type="button" class="led-cap" data-act="ledgerAccount" data-kind="' + (isKey ? 'key' : 'add') + '" data-id="' + esc(c.id || '') + '" data-vendor="' + esc(c.vendorId || '') + '">' +
        '<span class="led-cap-l">' + esc(label) + '</span><span class="led-cap-v' + valueCls + '">' + esc(value) + '</span></button>';
    }).join('');
    const tasks = V2.TASKS.map(function (t, i) {
      return '<button type="button" class="seg' + (i === st.task ? ' on' : '') + '" data-act="ledgerTask" data-task="' + i + '">' + esc(t.name) + '</button>';
    }).join('');
    const monthLabel = spend.month + ' 月已花';
    const amountStr = V2.fmt2(spend.total);
    const dot = amountStr.indexOf('.');
    const intPart = amountStr.slice(0, dot), decPart = amountStr.slice(dot);
    const updated = V2.priceUpdatedLabel();
    const nModels = V2.apiModels().length;
    const html = '<div class="screen ledger" data-screen="ledger">' +
      V2.topBar('ledger') +
      '<div class="ledger-scroll" id="ledgerScroll">' +
      '<section class="led-amount-sec">' +
      '<span class="led-month">' + monthLabel + '</span>' +
      '<div class="led-amount">¥<span class="led-int">' + esc(intPart) + '</span><span class="led-dec">' + esc(decPart) + '</span></div>' +
      '<button type="button" class="led-budget" data-act="ledgerBudget">' + esc(budgetLine(spend)) + '</button>' +
      '<span class="stk3 led-coin" aria-hidden="true">🪙</span>' +
      badgeHtml(spend) +
      '</section>' +
      '<section class="card led-card1">' +
      quotaSummary +
      '<div class="led-bars" aria-label="每日花销">' + bars + '</div>' +
      (allZero ? '<div class="led-emptyhint">' + (spend.sub > 0 ? '还没有 API 用量记录；订阅仍计入本月花销。' : '还没有用量记录，录入账户后开始记账。') + '</div>' : '') +
      '<div class="led-caps hscroll"><div class="led-caps-in">' + capsHtml + '</div></div>' +
      '</section>' +
      '<section class="card led-card2">' +
      '<div class="led-phead"><span class="led-ptitle">按你的用量比价</span><span class="led-pdate">价格更新于 ' + esc(updated) + '</span></div>' +
      '<div class="segwrap led-tasks">' + tasks + '</div>' +
      '<label class="led-times"><span class="led-timelbl"><span>每月大约用几次</span><b id="ledgerTimesLabel">' + st.times + ' 次</b></span>' +
      '<input id="ledgerTimes" type="range" min="50" max="3000" step="50" value="' + st.times + '" data-input="ledgerTimes" aria-label="每月大约用几次"></label>' +
      '<div class="led-rows" id="ledgerRows">' + rowsHtml(pricing) + '</div>' +
      '<p class="led-tip" id="ledgerTip">' + esc(pricing.tip || '') + '</p>' +
      '</section>' +
      '</div>' +
      '<button type="button" class="g led-search" data-act="ledgerCompare"><span class="led-search-ic">' + V2.icon('search', 20, 2) + '</span><span class="led-search-txt">搜 ' + nModels + ' 个模型，或问"写代码哪个划算"</span></button>' +
      '</div>';
    return { html: html, bind: bindLedger };
  };
  function bindLedger() {
    const sc = document.getElementById('ledgerScroll');
    if (sc) sc.scrollTop = 0;
  }
  V2.inputs.ledgerTimes = function (el) {
    const st = ledgerState();
    const v = Number(el.value);
    st.times = Math.max(50, Math.min(3000, isFinite(v) ? v : 600));
    paintPricing();
  };
  V2.actions.ledgerTask = function (el) {
    const st = ledgerState();
    const i = Number(el.dataset.task);
    if (!(i >= 0 && i < V2.TASKS.length)) return;
    st.task = i;
    paintPricing();
  };
  V2.actions.ledgerAccount = function (el) {
    const kind = el.dataset.kind || 'key';
    if (kind === 'add') {
      V2.go('addkey/' + encodeURIComponent(el.dataset.vendor || '') + '?from=ledger');
    } else {
      V2.go('account/' + encodeURIComponent(el.dataset.id || '') + '?from=ledger');
    }
  };
  V2.actions.ledgerCompare = function () { V2.go('compare?from=ledger'); };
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
