/* izyAether v2「纸与墨」· 分享（三模板 / 五色板 / 二维码 / 存图 / .md）
 * 依据：交接说明 §4.2、§5.8；设计源码 V-Share
 */
(function () {
  'use strict';
  const V2 = window.V2, esc = V2.esc;
  const PALETTES = V2.SHARE_PALETTES = [
    { name: '番茄', c: '#e8573c', glow: 'rgba(232,87,60,.35)' },
    { name: '钴蓝', c: '#3550e8', glow: 'rgba(53,80,232,.38)' },
    { name: '薄荷', c: '#1aa37f', glow: 'rgba(26,163,127,.35)' },
    { name: '紫', c: '#6b5cf0', glow: 'rgba(107,92,240,.38)' },
    { name: '墨', c: '#2a2a30', glow: 'rgba(255,255,255,.1)' }
  ];
  /* 简约卡面用的低饱和色板（皮革、藏青、橄榄、灰紫、石墨） */
  const MUTED_PALETTES = [
    { name: '皮革', c: '#8c4f3a', glow: 'rgba(140,79,58,.32)' },
    { name: '藏青', c: '#2f3b55', glow: 'rgba(80,100,140,.3)' },
    { name: '橄榄', c: '#4e5944', glow: 'rgba(110,125,95,.3)' },
    { name: '灰紫', c: '#4b4763', glow: 'rgba(110,100,150,.3)' },
    { name: '石墨', c: '#2c2e33', glow: 'rgba(255,255,255,.1)' }
  ];
  function pals() { return V2.cardStyle() === 'minimal' ? MUTED_PALETTES : PALETTES; }
  V2.state = V2.state || {};
  V2.state.share = V2.state.share || { cardId: '', t: 0, c: 0 };

  function hexRgb(hex) {
    const s = String(hex || '#000').replace('#', '');
    const v = s.length === 3 ? s.split('').map(function (x) { return x + x; }).join('') : s;
    return { r: parseInt(v.slice(0, 2), 16), g: parseInt(v.slice(2, 4), 16), b: parseInt(v.slice(4, 6), 16) };
  }
  function rgbHex(o) {
    const f = function (x) { const s = Math.max(0, Math.min(255, Math.round(x))).toString(16); return s.length < 2 ? '0' + s : s; };
    return '#' + f(o.r) + f(o.g) + f(o.b);
  }
  function mixHex(a, b, t) {
    const x = hexRgb(a), y = hexRgb(b);
    return rgbHex({ r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t });
  }
  function baseColor(card) {
    const cat = card && card.category ? card.category : '';
    if (cat && cat !== '未分类' && (V2.CAT_COLORS[cat] || V2.MUTED_COLORS[cat] || V2.customCats().indexOf(cat) >= 0)) return V2.catColor(cat);
    const pal = V2.customColors();
    return pal[V2.hash(((card && card.id) || '') + '|' + ((card && card.title) || '')) % pal.length];
  }
  function nearestPalette(card) {
    const b = hexRgb(baseColor(card));
    let best = 0, bestD = Infinity;
    pals().forEach(function (p, i) {
      const q = hexRgb(p.c);
      const d = Math.pow(b.r - q.r, 2) + Math.pow(b.g - q.g, 2) + Math.pow(b.b - q.b, 2);
      if (d < bestD) { bestD = d; best = i; }
    });
    /* 太暗的颜色放在剧场黑上会融进背景，默认换成第一个亮色 */
    const q = hexRgb(pals()[best].c);
    if (0.299 * q.r + 0.587 * q.g + 0.114 * q.b < 70) return 0;
    return best;
  }
  let curShareCard = null, photoImg = null;
  function grad(c) {
    if (V2.cardStyle() === 'photo' && curShareCard) return V2.photoBackground(curShareCard, c);
    return 'linear-gradient(160deg,' + c + ',' + c + 'cc)';
  }
  function loadImg(src) {
    return new Promise(function (resolve) {
      const im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { resolve(null); };
      im.src = src;
    });
  }
  /* 照片铺满 (x,y,w,h)，等比裁切 */
  function drawPhoto(ctx, img, x, y, w, h) {
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
    const gr = ctx.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, 'rgba(10,9,8,.08)'); gr.addColorStop(0.38, 'rgba(10,9,8,0)'); gr.addColorStop(1, 'rgba(10,9,8,.62)');
    ctx.fillStyle = gr; ctx.fillRect(x, y, w, h);
  }
  function palette() {
    const st = V2.state.share;
    return pals()[st.c] || pals()[0];
  }
  function codeDisplay(code) {
    const s = String(code || '');
    if (s.length <= 30) return s;
    const pre = 'izy://p/';
    const body = s.slice(pre.length);
    return pre + body.slice(0, 5) + '…' + body.slice(-4);
  }
  function codeDisplayHtml(code) {
    const d = codeDisplay(code);
    const pre = 'izy://p/';
    if (String(code).length <= 30) return esc(d);
    return esc(pre + d.slice(pre.length, pre.length + 5)) + '<br>' + '…' + esc(d.slice(d.length - 4));
  }
  function qrObj(text) {
    if (!window.qrcode) return null;
    try { const qr = window.qrcode(0, 'L'); qr.addData(String(text)); qr.make(); return qr; }
    catch (e) { return null; }
  }
  function mountQr(el, text, cssPx, quiet) {
    if (!el) return null;
    const qr = qrObj(text);
    if (!qr) { el.innerHTML = '<span class="qr-fail">码<br>太长</span>'; return null; }
    const n = qr.getModuleCount();
    const q = quiet === undefined ? 2 : quiet;
    const total = n + q * 2;
    const cell = Math.max(2, Math.ceil(((cssPx || 44) * 3) / total));
    const cv = document.createElement('canvas');
    cv.width = total * cell; cv.height = total * cell;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#141414';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) ctx.fillRect((c + q) * cell, (r + q) * cell, cell, cell);
      }
    }
    cv.style.width = '100%'; cv.style.height = '100%'; cv.style.display = 'block';
    cv.style.imageRendering = 'pixelated';
    el.innerHTML = ''; el.appendChild(cv);
    return qr;
  }
  function shortTitle(card) {
    let t = String(card.title || '').split(/[：:（(]/)[0].trim();
    if (!t) t = '这张卡';
    if (t.length > 10) t = t.slice(0, 10) + '…';
    return t;
  }
  function varStep(card, v) {
    const opts = V2.varOptions(card.content, v);
    if (/^(原文|原句|文本|内容|文章|段落)/.test(v)) return { h: '贴' + v, t: '把要改的段落贴进来' };
    if (/语气|风格|口吻/.test(v)) return { h: '选语气', t: opts ? opts.join('、') : '选一个合适的说法' };
    if (/主题|题目|标题/.test(v)) return { h: '定' + v, t: '先给一个明确方向' };
    if (/平台|渠道|场景|受众/.test(v)) return { h: '选' + v, t: opts ? opts.join('、') : '按发布场合来' };
    return { h: '填' + v, t: '把「' + v + '」补上' };
  }
  function shareSteps(card) {
    const vars = V2.parseVars(card.content).slice(0, 2);
    const steps = vars.map(function (v) { return varStep(card, v); });
    if (steps.length < 2) {
      const lines = String(card.content || '').split('\n');
      const cands = [];
      lines.forEach(function (l) {
        const s = l.trim();
        if (/^#{1,3}\s+/.test(s)) { const h = s.replace(/^#{1,3}\s+/, ''); if (h && h.length <= 14) cands.push({ h: h, t: '照这一步做' }); }
        else if (/^([-*•]|\d+[.、)])\s+/.test(s)) { const h = s.replace(/^([-*•]|\d+[.、)])\s+/, ''); if (h.length >= 4) cands.push({ h: h.split(/[：:]/)[0].slice(0, 10), t: h.split(/[：:]/).slice(1).join('：').trim() || h.slice(0, 30) }); }
      });
      for (let i = 0; i < cands.length && steps.length < 2; i++) steps.push(cands[i]);
    }
    while (steps.length < 2) steps.push({ h: '读一遍', t: '看完全文，确认没有漏' });
    steps.push({ h: '复制，去用', t: '发给任意 AI' });
    return steps.slice(0, 3);
  }

  /* ══════════ 分享页 ══════════ */
  V2.screens.share = function (ctx) {
    const id = (ctx && ctx.args && ctx.args[0]) || '';
    const from = (ctx && ctx.params && ctx.params.from) || V2.lastSpace();
    const card = V2.cardById(id);
    if (!card) {
      return {
        html: '<div class="screen"><div class="notfound-box"><div class="stk3 notfound-emoji">🃏</div><b>要分享的卡不见了</b><span>可能已经移入回收站。</span><a class="sheet-btn" href="#/library" data-act="space" data-name="library">回卡库</a></div></div>'
      };
    }
    const st = V2.state.share;
    if (st.cardId !== card.id) { st.cardId = card.id; st.t = 0; st.c = nearestPalette(card); }
    const pal = palette();
    const code = V2.packCode(card);
    const steps = shareSteps(card);
    const type = V2.typeLabel(card), cat = card.category || '未分类';
    curShareCard = card;
    const g = grad(pal.c);
    const html = `
<div class="screen dark share-screen" data-screen="share">
  <div class="share-glow" id="shareGlow" aria-hidden="true" style="background:radial-gradient(circle,${pal.glow},transparent 62%)"></div>
  <header class="share-top">
    <button type="button" class="rb g" aria-label="返回" data-act="shareBack" data-id="${esc(card.id)}" data-from="${esc(from)}">${V2.icon('back', 20, 2.4)}</button>
    <span class="share-top-title">分享</span>
    <span class="share-top-spacer"></span>
  </header>
  <div class="share-heading"><div>选一种发出去</div><p>点两侧的卡切换模板</p></div>
  <div class="share-fan" id="shareFan">
    <button type="button" class="tp tpl-card" id="shareCardTpl" data-act="shareTpl" data-i="0" aria-label="卡片模板" style="background:${g}">
      <span class="tpl-card-inner">
        <span class="tp-kind">${esc(type)} · ${esc(cat)}</span>
        <span class="stk tp-emoji">${V2.coverGlyph(card)}</span>
        <span class="tp-title">${esc(card.title)}</span>
        <span class="tp-bottom">
          <span class="tp-hint">长按识别<br>存进你的卡库</span>
          <span class="share-qr" role="button" tabindex="0" data-act="shareQR" aria-label="放大二维码"><span class="qr-fallback">码</span></span>
        </span>
      </span>
    </button>
    <button type="button" class="tp tpl-long" data-act="shareTpl" data-i="1" aria-label="长图模板" style="background:#f6f4ef">
      <span class="tpl-long-inner">
        <span class="tl-head" id="shareLongHead" style="background:${g}">
          <b>${esc(shortTitle(card))}<br>怎么用</b>
          <span class="stk tl-emoji">${V2.coverGlyph(card)}</span>
        </span>
        ${steps.map(function (s, i) {
          return '<span class="tl-step"><b>' + (i + 1) + '</b><span class="tl-step-txt"><b>' + esc(s.h) + '</b><br><span>' + esc(s.t) + '</span></span></span>';
        }).join('')}
        <span class="tl-foot">izyAether · 竖版长图，适合发小红书</span>
      </span>
    </button>
    <button type="button" class="tp tpl-code" data-act="shareTpl" data-i="2" aria-label="分享码模板" style="background:#141416">
      <span class="tpl-code-inner">
        <span class="stk tp-key">🔑</span>
        <span class="tp-code-note">对方粘贴即可导入</span>
        <span class="tp-code">${codeDisplayHtml(code)}</span>
        <span class="tp-code-note">导入的是可编辑副本</span>
        <span class="tp-code-tip">完整码点「复制码」</span>
      </span>
    </button>
  </div>
  <div class="share-palette" id="sharePalette" role="group" aria-label="色板">
    ${pals().map(function (p, i) { return '<button type="button" class="sw" data-act="sharePalette" data-i="' + i + '" aria-label="' + esc(p.name) + '" style="background:' + p.c + '"></button>'; }).join('')}
  </div>
  <div class="share-bar g">
    <button type="button" class="tgt" data-act="shareSave"><span class="tgt-ic tgt-white">${V2.icon('download', 21, 2.2)}</span>存图</button>
    <button type="button" class="tgt" data-act="shareWechat"><span class="tgt-ic tgt-wechat">${V2.icon('wechat', 21, 2)}</span>微信</button>
    <button type="button" class="tgt" data-act="shareXhs"><span class="tgt-ic tgt-xhs">书</span>小红书</button>
    <button type="button" class="tgt" data-act="shareCopyCode"><span class="tgt-ic tgt-ghost">${V2.icon('link', 21, 2)}</span>复制码</button>
    <button type="button" class="tgt" data-act="shareMd"><span class="tgt-ic tgt-ghost"><b class="md">.md</b></span>导出</button>
  </div>
</div>`;
    return { html: html, bind: function () { bindShare(card, from, code); } };
  };
  function bindShare(card, from, code) {
    paintShare();
    const qrEl = document.querySelector('.share-qr');
    if (qrEl) mountQr(qrEl, code, 36, 2);
  }
  function paintShare() {
    const st = V2.state.share;
    const pal = pals()[st.c] || pals()[0];
    document.querySelectorAll('#shareFan .tp').forEach(function (el) {
      const i = Number(el.dataset.i);
      const d = ((i - st.t) % 3 + 3) % 3;
      const o = d === 0 ? 0 : (d === 1 ? 1 : -1);
      el.style.transform = o === 0 ? 'translateY(0) rotate(0deg) scale(1)' : 'translateY(18px) rotate(' + (o * 16) + 'deg) scale(.86)';
      el.style.zIndex = o === 0 ? '3' : '1';
      el.style.filter = o === 0 ? 'none' : 'brightness(.55)';
      el.setAttribute('aria-pressed', o === 0 ? 'true' : 'false');
    });
    const glow = document.getElementById('shareGlow');
    if (glow) glow.style.background = 'radial-gradient(circle,' + pal.glow + ',transparent 62%)';
    const ct = document.getElementById('shareCardTpl');
    if (ct) ct.style.background = grad(pal.c);
    const lh = document.getElementById('shareLongHead');
    if (lh) lh.style.background = grad(pal.c);
    document.querySelectorAll('#sharePalette .sw').forEach(function (el, i) {
      const on = i === st.c;
      el.style.scale = on ? '1.15' : '1';
      el.style.boxShadow = on ? '0 0 0 3px #050506,0 0 0 5px #f5f5f7' : 'inset 0 0 0 1px rgba(255,255,255,.2)';
    });
  }
  V2.actions.shareBack = function (el) {
    const id = el.dataset.id || V2.state.share.cardId;
    const from = el.dataset.from || V2.lastSpace();
    if (!id) return;
    V2.go('card/' + encodeURIComponent(id) + '?from=' + encodeURIComponent(from));
  };
  V2.actions.shareTpl = function (el) {
    const i = Number(el.dataset.i);
    if (!(i >= 0 && i <= 2)) return;
    const st = V2.state.share;
    if (st.t === i) return;
    st.t = i;
    paintShare();
  };
  V2.actions.sharePalette = function (el) {
    const i = Number(el.dataset.i);
    if (!(i >= 0 && i < pals().length)) return;
    V2.state.share.c = i;
    paintShare();
  };
  function shareCard() {
    const st = V2.state.share;
    return st.cardId ? V2.cardById(st.cardId) : null;
  }
  V2.actions.shareCopyCode = function () {
    const card = shareCard();
    if (!card) return;
    const code = V2.packCode(card);
    V2.copyText(code, function (ok) { V2.toast(ok ? '已复制完整分享码' : '复制失败，请长按选择'); });
  };
  V2.actions.shareMd = function () {
    const card = shareCard();
    if (!card) return;
    const md = '# ' + card.title + '\n\n' +
      '- 类型：' + V2.typeLabelCn(card) + '\n- 分类：' + (card.category || '未分类') + '\n' +
      '- 来源：' + V2.sourceLabel(card) + '\n' + (card.note ? '- 说明：' + card.note + '\n' : '') + '\n---\n\n' + (card.content || '') + '\n';
    const safe = String(card.title || 'card').replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
    const ok = V2.downloadText('izyAether_' + safe + '.md', md, 'text/markdown;charset=utf-8');
    V2.toast(ok ? '已导出 .md 文件' : '浏览器不允许下载，请检查权限');
  };
  V2.actions.shareQR = function () {
    const card = shareCard();
    if (!card) return;
    const code = V2.packCode(card);
    const qr = qrObj(code);
    const inner = '<div class="sheet-inner"><div class="sheet-head"><span class="sheet-title">扫码导入</span><button type="button" class="sheet-x" data-sheet-close aria-label="关闭">' + V2.icon('close', 15, 2.4) + '</button></div>' +
      (qr
        ? '<div class="bigqr-wrap" id="shareQrBig"></div><p class="sheet-note">二维码里是完整分享码（' + code.length + ' 字符）。卡片上的 44px 预览用于示意，真的扫码请用这一张；屏幕不够大时优先用「复制码」。</p>'
        : '<p class="sheet-note">分享码太长，二维码装不下（' + code.length + ' 字符）。请用「复制码」发送给对方。</p>') +
      '<label class="field-label share-code-label">完整分享码</label>' +
      '<textarea class="field share-code-area" readonly rows="4">' + esc(code) + '</textarea>' +
      '<div class="sheet-btn-row"><button type="button" class="sheet-btn" data-act="shareCopyCode">' + V2.icon('link', 16, 2) + '复制完整分享码</button></div>' +
      '</div>';
    V2.sheet(inner, {
      label: '扫码导入',
      onOpen: function (layer) {
        const box = layer.querySelector('#shareQrBig');
        if (box) mountQr(box, code, 300, 4);
      }
    });
  };

  /* ══════════ 导出画布 ══════════ */
  const EXPORT_SCALE = 6, CW = 220, CH = 300;
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function linGrad(ctx, x, y, w, h, c0, c1, angle) {
    const a = (angle || 160) * Math.PI / 180;
    const dx = Math.sin(a), dy = -Math.cos(a);
    const len = Math.abs(w * dx) + Math.abs(h * dy);
    const cx = x + w / 2, cy = y + h / 2;
    const g = ctx.createLinearGradient(cx - dx * len / 2, cy - dy * len / 2, cx + dx * len / 2, cy + dy * len / 2);
    g.addColorStop(0, c0); g.addColorStop(1, c1);
    return g;
  }
  function wrapText(ctx, text, maxW, maxLines) {
    const s = String(text || '');
    const lines = [];
    let cur = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s.charAt(i);
      if (ch === '\n') { lines.push(cur); cur = ''; if (lines.length >= maxLines) break; continue; }
      if (ctx.measureText(cur + ch).width > maxW && cur.length > 0) {
        lines.push(cur); cur = ch;
        if (lines.length >= maxLines) break;
      } else cur += ch;
    }
    if (lines.length < maxLines && cur) lines.push(cur);
    if (lines.length === maxLines) {
      const joined = lines.join('');
      if (joined.length < s.replace(/\n/g, '').length) lines[maxLines - 1] = lines[maxLines - 1].replace(/.$/, '…');
    }
    return lines;
  }
  function emojiFont(size) { return size + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Noto Sans SC",sans-serif'; }
  /* 简约卡面：细线圆环 + 衬线字，与页面上的 .mono 一致 */
  function drawCover(ctx, card, x, y, size) {
    if (V2.cardStyle() === 'photo') return;
    if (V2.cardStyle() !== 'minimal') { drawEmoji(ctx, V2.coverEmoji(card), x, y, size, true); return; }
    const r = size * 0.48;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath(); ctx.arc(x, y, r - 4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.font = '400 ' + Math.round(size * 0.5) + 'px "Songti SC","STSong","Noto Serif SC","Source Han Serif SC",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(V2.monoChar(card), x, y + size * 0.02);
    ctx.restore();
  }
  function drawEmoji(ctx, emoji, x, y, size, shadow) {
    ctx.save();
    if (shadow) ctx.filter = 'drop-shadow(3px 0 0 #fff) drop-shadow(-3px 0 0 #fff) drop-shadow(0 3px 0 #fff) drop-shadow(0 -3px 0 #fff) drop-shadow(0 12px 12px rgba(0,0,0,.3))';
    ctx.font = emojiFont(size);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(emoji || ''), x, y);
    ctx.restore();
  }
  function drawQR(ctx, code, x, y, size) {
    const qr = qrObj(code);
    ctx.save();
    rr(ctx, x, y, size, size, 8);
    ctx.fillStyle = '#fff'; ctx.fill();
    if (!qr) {
      ctx.fillStyle = '#141414'; ctx.font = '700 ' + (size * 0.22) + 'px "Noto Sans SC"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('码太长', x + size / 2, y + size / 2);
      ctx.restore(); return;
    }
    const n = qr.getModuleCount(); const pad = Math.max(2, size * 0.08); const inner = size - pad * 2;
    const cell = inner / n;
    ctx.fillStyle = '#141414';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(x + pad + c * cell, y + pad + r * cell, Math.ceil(cell), Math.ceil(cell));
    ctx.restore();
  }
  async function ensureFonts(text) {
    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      if (document.fonts && document.fonts.load) {
        const s = String(text || 'izyAether 纸与墨 0123').slice(0, 400);
        await Promise.all([
          document.fonts.load('400 14px "Noto Sans SC"', s),
          document.fonts.load('700 14px "Noto Sans SC"', s),
          document.fonts.load('900 26px "Noto Sans SC"', s),
          document.fonts.load('600 15px Geist', s),
          document.fonts.load('800 15px Geist', s),
          document.fonts.load('500 22px "Geist Mono"', s)
        ]).catch(function () { });
      }
    } catch (e) { /* ignore */ }
  }
  function cardTemplate(ctx, card, pal, code) {
    const c = pal.c;
    /* 圆角卡面。导出时不带页面黑底，颜色按黑底 80% 合成成不透明深色。 */
    ctx.save();
    rr(ctx, 0, 0, CW, CH, 22); ctx.clip();
    ctx.fillStyle = linGrad(ctx, 0, 0, CW, CH, c, mixHex(c, '#050506', 0.2), 160);
    ctx.fillRect(0, 0, CW, CH);
    if (photoImg) drawPhoto(ctx, photoImg, 0, 0, CW, CH);
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = 0.8; ctx.font = '700 10.5px Geist'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(V2.typeLabel(card) + ' · ' + (card.category || '未分类'), 16, 16);
    ctx.globalAlpha = 1;
    ctx.font = '900 26px "Noto Sans SC"'; ctx.textBaseline = 'alphabetic';
    const lines = wrapText(ctx, card.title, 188, 2);
    const baseY = 232;
    lines.forEach(function (line, i) { ctx.fillText(line, 16, baseY - (lines.length - 1 - i) * 27); });
    drawCover(ctx, card, 110, 112, 96);
    drawQR(ctx, code, 160, 240, 44);
    ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.85; ctx.font = '500 11px "Noto Sans SC"'; ctx.textBaseline = 'top';
    ctx.fillText('长按识别', 16, 240);
    ctx.fillText('存进你的卡库', 16, 255);
    ctx.globalAlpha = 1;
  }
  function longTemplate(ctx, card, pal) {
    ctx.save();
    rr(ctx, 0, 0, CW, CH, 22); ctx.clip();
    ctx.fillStyle = '#f6f4ef'; ctx.fillRect(0, 0, CW, CH);
    /* header */
    ctx.save();
    rr(ctx, 14, 14, 192, 92, 14); ctx.clip();
    ctx.fillStyle = linGrad(ctx, 14, 14, 192, 92, pal.c, mixHex(pal.c, '#f6f4ef', 0.2), 160);
    ctx.fillRect(14, 14, 192, 92);
    if (photoImg) { drawPhoto(ctx, photoImg, 14, 14, 192, 92); ctx.fillStyle = 'rgba(10,9,8,.28)'; ctx.fillRect(14, 14, 192, 92); }
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = '900 19px "Noto Sans SC"'; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    const hl = wrapText(ctx, shortTitle(card) + '\n怎么用', 128, 2);
    hl.forEach(function (l, i) { ctx.fillText(l, 26, 26 + i * 22); });
    drawCover(ctx, card, 174, 64, 44);
    /* steps */
    const steps = shareSteps(card);
    let y = 118;
    steps.forEach(function (s, i) {
      ctx.fillStyle = '#141414';
      ctx.beginPath(); ctx.arc(24, y + 10, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '700 10.5px Geist'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), 24, y + 10);
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = '#141414'; ctx.font = '700 11.5px "Noto Sans SC"';
      ctx.fillText(String(s.h).slice(0, 14), 42, y);
      ctx.fillStyle = '#7a756d'; ctx.font = '400 10.5px "Noto Sans SC"';
      const tl = wrapText(ctx, String(s.t), 158, 1);
      ctx.fillText(tl[0] || '', 42, y + 15);
      y += 44;
    });
    ctx.fillStyle = '#8a857d'; ctx.font = '400 10px "Noto Sans SC"'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('izyAether · 竖版长图，适合发小红书', 14, 286);
    ctx.restore();
  }
  function codeTemplate(ctx, card, pal, code) {
    ctx.save();
    rr(ctx, 0, 0, CW, CH, 22); ctx.clip();
    ctx.fillStyle = '#141416'; ctx.fillRect(0, 0, CW, CH);
    rr(ctx, 1, 1, CW - 2, CH - 2, 21); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
    drawEmoji(ctx, '🔑', 110, 88, 56, true);
    ctx.fillStyle = 'rgba(245,245,247,.6)'; ctx.font = '500 12px "Noto Sans SC"'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('对方粘贴即可导入', 110, 135);
    ctx.fillStyle = '#f5f5f7'; ctx.font = '500 22px "Geist Mono"'; ctx.textBaseline = 'middle';
    const d = codeDisplay(code);
    if (String(code).length <= 30) ctx.fillText(d, 110, 164);
    else {
      ctx.fillText('izy://p/' + d.slice(8, 13), 110, 155);
      ctx.fillText('…' + d.slice(d.length - 4), 110, 180);
    }
    ctx.fillStyle = 'rgba(245,245,247,.6)'; ctx.font = '400 11.5px "Noto Sans SC"'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('导入的是可编辑副本', 110, 218);
    ctx.fillStyle = 'rgba(245,245,247,.4)'; ctx.font = '400 10px "Noto Sans SC"';
    ctx.fillText('完整码点「复制码」', 110, 240);
  }
  async function exportShareCanvas(card, tpl, pal, code) {
    await ensureFonts((card.title || '') + (card.content || '').slice(0, 200) + ' izyAether 纸与墨');
    photoImg = V2.cardStyle() === 'photo' ? await loadImg(V2.photoFor(card)) : null;
    const cv = document.createElement('canvas');
    cv.width = CW * EXPORT_SCALE; cv.height = CH * EXPORT_SCALE;
    const ctx = cv.getContext('2d');
    ctx.scale(EXPORT_SCALE, EXPORT_SCALE);
    if (tpl === 0) cardTemplate(ctx, card, pal, code);
    else if (tpl === 1) longTemplate(ctx, card, pal);
    else codeTemplate(ctx, card, pal, code);
    return cv;
  }
  V2.shareExport = exportShareCanvas;
  function safeName(card, tpl) {
    const base = String(card && card.title || 'card').replace(/[\\/:*?"<>|]/g, '_').slice(0, 30);
    return 'izyAether_' + base + ['_card', '_long', '_code'][tpl || 0] + '.png';
  }
  async function doExport(tpl) {
    const card = shareCard();
    if (!card) throw new Error('没有卡片');
    const pal = palette();
    const code = V2.packCode(card);
    return exportShareCanvas(card, tpl, pal, code);
  }
  async function tryShareFile(cv, card, tpl, mode) {
    const name = safeName(card, tpl);
    const blob = await V2.canvasBlob(cv);
    if (navigator.share) {
      try {
        const file = new File([blob], name, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: card.title });
          return 'shared';
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return 'cancelled';
      }
    }
    const ok = V2.downloadBlob(name, blob);
    return ok ? 'saved' : 'failed';
  }
  V2.actions.shareSave = async function () {
    try {
      const cv = await doExport(V2.state.share.t || 0);
      const blob = await V2.canvasBlob(cv);
      const ok = V2.downloadBlob(safeName(shareCard(), V2.state.share.t || 0), blob);
      V2.toast(ok ? '图片已保存' : '浏览器不允许下载，请检查权限');
    } catch (e) { V2.toast('导出失败：' + ((e && e.message) || e)); }
  };
  V2.actions.shareWechat = async function () {
    try {
      const card = shareCard(); if (!card) return;
      const cv = await doExport(V2.state.share.t || 0);
      const r = await tryShareFile(cv, card, V2.state.share.t || 0, 'wechat');
      if (r === 'shared') V2.toast('已调起系统分享');
      else if (r === 'saved') V2.toast('图片已保存，去微信发给好友');
      else if (r === 'failed') V2.toast('保存失败，请检查浏览器权限');
    } catch (e) { V2.toast('导出失败：' + ((e && e.message) || e)); }
  };
  V2.actions.shareXhs = async function () {
    try {
      const card = shareCard(); if (!card) return;
      const cv = await doExport(1);
      const r = await tryShareFile(cv, card, 1, 'xhs');
      if (r === 'shared') V2.toast('已调起系统分享');
      else if (r === 'saved') V2.toast('长图已保存，去小红书发布');
      else if (r === 'failed') V2.toast('保存失败，请检查浏览器权限');
    } catch (e) { V2.toast('导出失败：' + ((e && e.message) || e)); }
  };
})();
