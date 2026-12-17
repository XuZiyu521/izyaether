/* izyAether v2「纸与墨」· 卡片详情（上图下文 / 变量 / 复制发送 / 滑动收起）
 * 依据：交接说明 §4.2、§5.3；设计源码 V-Detail
 */
(function () {
  'use strict';
  const V2 = window.V2, esc = V2.esc;
  V2.state = V2.state || {};

  V2.actions.openCard = function (el) {
    if (V2.clickSuppressed()) return;
    const id = el && el.dataset ? el.dataset.id : '';
    if (!id) return;
    /* 展厅：点墙上的卡先把它请到前面，再点前面的大卡才打开 */
    if (V2.currentScreen === 'library' && V2.state.library && V2.state.library.layout === 3 && !V2.state.library.select &&
        el.classList && el.classList.contains('lib-card') && V2.hallFeature && V2.hallFeature(id)) return;
    if (V2.currentScreen === 'library' && V2.state.library && V2.state.library.select) {
      V2.libSelectToggle(id);
      return;
    }
    /* 记住卡库在网格里的滚动位置（关闭详情时回原处） */
    if (V2.currentScreen === 'library') {
      const area = document.getElementById('libArea');
      if (area) V2.state.library.scrollTop = area.scrollTop;
    }
    let from = (el.dataset.from || '');
    if (!from) {
      if (V2.currentScreen === 'collection') from = 'collection/' + V2.state.collection.curCat;
      else from = V2.currentScreen || 'home';
    }
    V2.go('card/' + encodeURIComponent(id) + '?from=' + encodeURIComponent(from));
  };
  V2.actions.detailShare = function (el) {
    const id = el.dataset.id || '';
    const from = el.dataset.from || V2.lastSpace();
    if (!id) return;
    V2.go('share/' + encodeURIComponent(id) + '?from=' + encodeURIComponent(from));
  };
  V2.actions.detailEdit = function (el) {
    const id = el.dataset.id || '';
    const from = el.dataset.from || V2.lastSpace();
    if (!id) return;
    V2.go('edit/' + encodeURIComponent(id) + '?from=' + encodeURIComponent(from));
  };

  function missingVars(card, values, vars) {
    const out = [];
    vars.forEach(function (v) {
      const opts = V2.varOptions(card.content, v);
      if (opts) return;
      if (!String(values[v] == null ? '' : values[v]).trim()) out.push(v);
    });
    return out;
  }
  function useBadge(card) {
    const c = typeof card.useCount === 'number' ? card.useCount : 0;
    return '<span class="use-badge" id="detailUseBadge"' + (c > 0 ? '' : ' hidden') + '><span id="detailUseNum">' + c + '</span><span class="use-unit"> 次</span></span>';
  }

  V2.screens.card = function (ctx) {
    const id = (ctx && ctx.args && ctx.args[0]) || '';
    const from = (ctx && ctx.params && ctx.params.from) || V2.lastSpace();
    const card = V2.cardById(id);
    if (!card) {
      return {
        html: '<div class="screen"><div class="notfound-box"><div class="stk3 notfound-emoji">🃏</div><b>这张卡不在卡库里</b><span>可能已经移入回收站，或旧链接指向了被删掉的内置卡。</span><a class="sheet-btn" href="#/library" data-act="space" data-name="library">回卡库</a></div></div>'
      };
    }
    const vars = V2.parseVars(card.content);
    const values = V2.valuesFor(card);
    const stats = V2.statOfCard(card);
    const cheapest = V2.cheapestModel(V2.TASKS[0], 1);
    const cost = cheapest ? cheapest.cost : null;
    const edited = !card.builtin && V2.isEdited(card);
    const version = V2.versionOf(card);
    const source = V2.sourceLabel(card) || '我的卡';
    const type = V2.typeLabelCn(card);
    const cat = card.category || '未分类';
    const prefsSet = V2.hasPrefs(), prefOn = V2.prefsOn(card);
    const emoji = V2.coverEmoji(card);
    const varHtml = vars.map(function (v) {
      const opts = V2.varOptions(card.content, v);
      const val = values[v] == null ? '' : String(values[v]);
      if (opts) {
        return '<div class="var-card" data-varcard="' + esc(v) + '">' +
          '<div class="var-head"><b>' + esc(v) + '</b></div>' +
          '<div class="var-options" role="group" aria-label="' + esc(v) + '">' +
          opts.map(function (o, i) {
            return '<button type="button" class="tone' + (o === val ? ' on' : '') + '" data-tone="' + esc(v) + '" data-opt="' + i + '">' + esc(o) + '</button>';
          }).join('') +
          '</div></div>';
      }
      const long = V2.isLongVar(v);
      const inputHtml = long
        ? '<textarea class="field var-input" data-var="' + esc(v) + '" rows="3" aria-label="' + esc(v) + '" placeholder="填「' + esc(v) + '」">' + esc(val) + '</textarea>'
        : '<input class="field var-input" data-var="' + esc(v) + '" type="text" autocomplete="off" aria-label="' + esc(v) + '" placeholder="填「' + esc(v) + '」" value="' + esc(val) + '">';
      return '<div class="var-card" data-varcard="' + esc(v) + '">' +
        '<div class="var-head"><b>' + esc(v) + '</b><span class="var-req">必填</span></div>' + inputHtml + '</div>';
    }).join('');
    const fillLabel = vars.length ? ('填 ' + V2.cnNum(vars.length) + ' 个 空') : '没 有 要 填 的 空';
    const fillSection = vars.length ? varHtml : '<div class="var-card var-empty"><b>这张卡没有要填的空</b><span>直接看下面的正文，复制或发送就可以用。</span></div>';
    const statsHtml =
      '<div class="detail-stats">' +
      '<div class="detail-stat"><b>' + stats.vars + '</b><i> 个</i><span>要填的空</span></div>' +
      (stats.bad > 0
        ? '<div class="detail-stat"><b>' + stats.bad + '</b><i> 类</i><span>会改的毛病</span></div>'
        : '<div class="detail-stat"><b>' + stats.chars + '</b><i> 字</i><span>正文长度</span></div>') +
      '<div class="detail-stat"><b>' + (cost === null ? '—' : cost.toFixed(3)) + '</b><i> 元</i><span>每次约</span></div>' +
      '</div>';
    const html = `
<div class="screen detail" data-screen="card">
  <div id="detailScroll" class="detail-scroll scroll">
    <div class="detail-hero">
      <div class="detail-hero-obj" id="detailHero">
        <span class="stk-detail detail-emoji">${V2.coverGlyph(card, true)}</span>
        ${useBadge(card)}
        ${edited ? '<span class="detail-edit-badge">我改过 · v' + version + '</span>' : ''}
      </div>
    </div>
    <div class="detail-title-wrap">
      <h1 class="detail-title">${esc(card.title)}</h1>
      <span class="detail-source-pill"><i class="dot-green"></i><span>${esc(type)} · ${esc(cat)} · ${esc(source)}</span></span>
      ${statsHtml}
    </div>
    <div class="detail-section-label section-label"><i></i><u></u><span>${esc(fillLabel)}</span></div>
    <div class="detail-vars">${fillSection}</div>
    <div class="detail-prefbar" id="detailPrefBar">
      <span class="detail-prefic" aria-hidden="true">✍️</span>
      <span class="detail-preftxt" id="detailPrefsTxt">${prefsSet ? ('我的偏好 · ' + (prefOn ? '已开启，复制 / 发送时附加' : '本次不附加')) : '我的偏好 · 未设置（我 → 我的偏好）'}</span>
      ${prefsSet ? '<button type="button" class="detail-prefbtn' + (prefOn ? ' on' : '') + '" id="detailPrefsBtn" data-act="detailPrefs" data-id="' + esc(card.id) + '" role="switch" aria-checked="' + (prefOn ? 'true' : 'false') + '" aria-label="本次附加我的偏好"><i></i></button>' : ''}
    </div>
    <div class="detail-section-label section-label"><i></i><u></u><span>将 发 送 的 内 容</span></div>
    <div class="detail-preview" id="detailPreview">${V2.renderWithVars(card.content, values)}</div>
    <button type="button" class="detail-editlink" data-act="detailEdit" data-id="${esc(card.id)}" data-from="${esc(from)}">＋ 按块编辑这张卡</button>
    <p class="detail-foot">${cheapest ? '费用按' + esc(cheapest.m.vendor) + '起步价估算（600/900 token），仅供参考' : '费用估算暂无价格数据'}</p>
  </div>
  <header class="detail-bar" id="detailBar">
    <button type="button" class="rb g" aria-label="关闭" data-act="goParent" data-from="${esc(from)}">${V2.icon('close', 18, 2.4)}</button>
    <span class="detail-mini" id="detailMini">${esc(emoji)} ${esc(card.title)}</span>
    <div class="detail-tools">
      <button type="button" class="rb g detail-fav${card.fav ? ' on' : ''}" id="detailFavBtn" data-act="detailFav" data-id="${esc(card.id)}" aria-label="${card.fav ? '取消收藏' : '收藏'}">${card.fav ? '★' : '☆'}</button>
      <button type="button" class="rb g" aria-label="分享" data-act="detailShare" data-id="${esc(card.id)}" data-from="${esc(from)}">${V2.icon('share', 19, 2.2)}</button>
    </div>
  </header>
  <div class="detail-actions g">
    <button type="button" class="detail-copy" id="detailCopy">复制，去用</button>
    <button type="button" class="detail-send" id="detailSend" aria-label="发给 AI">${V2.icon('send', 20, 2.2)}</button>
  </div>
</div>`;
    return { html: html, bind: function () { bindDetail(card, from); } };
  };

  function bindDetail(card, from) {
    const sc = document.getElementById('detailScroll');
    const hero = document.getElementById('detailHero');
    const bar = document.getElementById('detailBar');
    if (!sc || !hero || !bar) return;
    const vars = V2.parseVars(card.content);
    const values = V2.valuesFor(card);
    const optMap = {};
    vars.forEach(function (v) {
      const o = V2.varOptions(card.content, v);
      if (o) {
        optMap[v] = o;
        if (!values[v] || o.indexOf(values[v]) < 0) values[v] = o[0];
      }
    });
    const preview = document.getElementById('detailPreview');
    const copyBtn = document.getElementById('detailCopy');
    const sendBtn = document.getElementById('detailSend');
    let copyTimer = null;

    function paint() {
      if (!preview) return;
      let html = V2.renderWithVars(card.content, values);
      if (V2.hasPrefs() && V2.prefsOn(card)) {
        const block = V2.buildPrefBlock(V2.prefsValues());
        if (block) html += '<span class="detail-prefappend">' + V2.esc('\n\n' + block) + '</span>';
      }
      preview.innerHTML = html;
    }
    V2._detailPrefsRefresh = paint;
    function resetCopy() {
      if (!copyBtn) return;
      clearTimeout(copyTimer);
      copyBtn.textContent = '复制，去用';
      copyBtn.classList.remove('done');
    }
    function persist() { try { V2.saveVars(card, values); } catch (e) { /* ignore */ } }
    function markUse() {
      const n = V2.markUsed(card);
      card.useCount = n;
      const num = document.getElementById('detailUseNum');
      if (num) num.textContent = String(n);
      const badge = document.getElementById('detailUseBadge');
      if (badge && n > 0) badge.hidden = false;
    }
    sc.addEventListener('scroll', function () {
      const y = Math.max(0, sc.scrollTop);
      const k = Math.min(y / 220, 1);
      hero.style.transform = 'translateY(' + (y * 0.45).toFixed(1) + 'px) scale(' + (1 - k * 0.45).toFixed(3) + ')';
      hero.style.opacity = String(Math.max(0, 1 - k * 0.9));
      bar.classList.toggle('collapsed', k > 0.85);
    }, { passive: true });

    document.querySelectorAll('.detail .var-input').forEach(function (el) {
      el.addEventListener('input', function () {
        const v = el.dataset.var;
        values[v] = el.value;
        persist();
        paint();
        resetCopy();
      });
    });
    document.querySelectorAll('.detail .tone').forEach(function (el) {
      el.addEventListener('click', function () {
        const v = el.dataset.tone;
        const opts = optMap[v] || [];
        const idx = Number(el.dataset.opt);
        if (!(idx >= 0 && idx < opts.length)) return;
        values[v] = opts[idx];
        persist();
        el.parentElement.querySelectorAll('.tone').forEach(function (b) { b.classList.toggle('on', b === el); });
        paint();
        resetCopy();
      });
    });

    function checkMissing() {
      const miss = missingVars(card, values, vars);
      if (miss.length) {
        V2.toast('还有 ' + miss.length + ' 个空没填');
        const first = document.querySelector('.detail .var-input[data-var="' + (window.CSS && CSS.escape ? CSS.escape(miss[0]) : miss[0]) + '"]');
        if (first) {
          first.focus();
          try { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { first.scrollIntoView(); }
        }
        return false;
      }
      return true;
    }
    function labelCopied() {
      if (!copyBtn) return;
      copyBtn.textContent = '已复制 ✓';
      copyBtn.classList.add('done');
      clearTimeout(copyTimer);
      copyTimer = setTimeout(function () { copyBtn.textContent = '复制，去用'; copyBtn.classList.remove('done'); }, 2000);
    }
    if (copyBtn) copyBtn.addEventListener('click', function () {
      if (!checkMissing()) return;
      const text = V2.useText(card, values);
      V2.copyText(text, function (ok) {
        if (!ok) { V2.toast('复制失败，请长按正文手动复制'); return; }
        labelCopied();
        markUse();
      });
    });
    if (sendBtn) sendBtn.addEventListener('click', async function () {
      if (!checkMissing()) return;
      const text = V2.useText(card, values);
      if (navigator.share) {
        try {
          await navigator.share({ title: card.title, text: text });
          markUse();
          return;
        } catch (e) {
          if (e && e.name === 'AbortError') return;
        }
      }
      V2.copyText(text, function (ok) {
        if (ok) { V2.toast('已复制，去 AI 里粘贴'); markUse(); }
        else V2.toast('发送失败，请手动复制');
      });
    });
    paint();
  }
  V2.actions.detailPrefs = function (el) {
    const id = el.dataset.id || '';
    const card = V2.cardById(id);
    if (!card) return;
    if (!V2.hasPrefs()) { V2.toast('还没设置偏好，去「我 → 我的偏好」'); return; }
    const next = !V2.prefsOn(card);
    V2.setPrefsOn(card, next);
    el.classList.toggle('on', next);
    el.setAttribute('aria-checked', next ? 'true' : 'false');
    const txt = document.getElementById('detailPrefsTxt');
    if (txt) txt.textContent = next ? '我的偏好 · 已开启，复制 / 发送时附加' : '我的偏好 · 本次不附加';
    if (V2._detailPrefsRefresh) V2._detailPrefsRefresh();
    V2.toast(next ? '已附加我的偏好' : '本次不附加偏好');
  };
  V2.actions.detailFav = function (el) {
    const card = V2.cardById(el.dataset.id || '');
    if (!card) return;
    const on = !card.fav;
    V2.setFav(card, on);
    el.classList.toggle('on', on);
    el.textContent = on ? '★' : '☆';
    el.setAttribute('aria-label', on ? '取消收藏' : '收藏');
    V2.toast(on ? '已收藏' : '已取消收藏');
  };
})();
