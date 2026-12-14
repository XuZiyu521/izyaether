/* izyAether Web · 详情页 v2（同步手机版 PromptDetailPage；契约 websync_contract §5）
 *
 * 只做两件事：覆盖 SCREENS.detail 与 window.bindDetail；共享数据/逻辑全部调 window.MY（web-core 实现），
 * 本文件不实现 MY、不改其它文件。
 *
 * 对齐手机版 PromptDetailPage 的能力：
 *   · 取记录：MY.byId(id)；内置已 fork → 直接展示我的版（hash 仍指内置也顺：byId 去重查不到时用 MY.findFork 兜底）；
 *   · 我的版 / 原版 / 改动对照 三态 + 「已改 N 处 / 未改动」+ 还原原版（立即落库，先存历史）；
 *   · 来源：内置用 srcShort/sourceUrl，自建/我的版用 MY.sourceShort/MY.sourceUrl；fork 保留原出处；
 *   · 我的偏好行（MY.hasPrefs 时）：套用我的偏好 + 摘要 + Toggle；未设置显示「还没设置偏好 · 去设置」；
 *   · 使用：有变量 → 填变量弹层（回显 varValues→varDefaults、本次附加偏好开关、最终文本预览实时、
 *           写回 MY.saveVarValues、确认复制/发送）；无变量 → MY.useText(p,{}) 直接复制；
 *   · 编辑入口：顶栏「编辑」与底栏左侧「改成我的/改一版」同一套——内置先 MY.forkBuiltin 再进改造台；
 *   · 上游检查（仅导入单条且 originUrl 非空）：检查更新/检查中/暂无更新/失败/对照弹层/保留现状/更新原版，
 *           autoMine 时我的版跟着更新，已改的我的版绝不被覆盖（MY.updateOrigin autoMine=false 只换 origin_*）；
 *   · 保留现有：分享菜单（发送/文本/长图兜底）、删除（回收站）、成本计算器、会员锁、mdLite、标签/备注/变量胶囊、
 *           深/浅/玻璃样式（新组件样式在 my_detail.css，复用 app.css/glass.css 的 token 与 .mask/.sheet/.tsw）。
 */
(function () {
  'use strict';

  /* ═════════════════════════ 基础小工具 ═════════════════════════ */

  function my() { return window.MY || {}; }
  /* 网页内置条目标记是 builtin:true（兼容 1） */
  function isBuiltin(p) { return !!(p && (p.builtin === true || p.builtin === 1)); }
  /* 兼容 MY 的同步返回 / Promise 返回（契约里 ghRefetch 是 Promise，其余是同步；都兜住） */
  function asPromise(x) { return (x && typeof x.then === 'function') ? x : Promise.resolve(x); }
  function elOf(id) { return document.getElementById(id); }
  function removeEl(id) { var el = elOf(id); if (el && el.parentNode) el.parentNode.removeChild(el); }
  /* 当前 hash 落点：异步回调里判断用户是否还停在本详情（避免在别的页面弹层/跳转/toast） */
  function atDetail(arg) { return S.sub === 'detail' && S.arg === arg; }

  /* 每次读改后把页面重绘一遍，但保留内容区滚动位（还原/更新原版后不跳回顶部） */
  function rerenderKeepScroll() {
    var c = elOf('content');
    var top = c ? c.scrollTop : 0;
    render();
    var c2 = elOf('content');
    if (c2) c2.scrollTop = top;
  }

  /* ═════════════════════════ 取记录 / 会员锁 ═════════════════════════ */

  /**
   * 详情要展示的记录：
   *   · 普通 id / 我的版 id / 内置 id（未 fork）→ MY.byId(id)；
   *   · 内置 id 但已有我的版 → 展示我的版（MY.allPrompts 去重后 byId 可能查不到内置，再 MY.findFork(id) 兜底）；
   *   · 找不到 → null（页面显示 lib.deleted）。
   * hash 保持原样不 replace：从改造台 back 回来仍按 hash 解析，天然重新取到最新我的版。
   */
  function resolveRec(id) {
    var m = my();
    var p = m.byId ? m.byId(id) : (typeof findPrompt === 'function' ? findPrompt(id) : null);
    if (p && isBuiltin(p)) {
      var f = m.findFork ? m.findFork(p.id)
        : (typeof selfPrompts === 'function' ? (selfPrompts().filter(function (x) { return x.originId === p.id; })[0] || null) : null);
      if (f) return f;
    }
    if (!p && m.findFork) {
      var f2 = m.findFork(id);
      if (f2) return f2;   // id 是「已有我的版」的内置 id：内置行被去重隐藏了
    }
    return p || null;
  }

  /**
   * 会员锁（对齐手机 PromptMeta.memberLocked：内置会员 Skill 或它的 fork；fork 不绕过会员锁）。
   * 网页 PAYWALL_ENABLED=false 时 isPro() 恒 true → 不拦；开关打开后口径与手机一致。
   */
  function mdLocked(p) {
    if (isPro()) return false;
    if (isMemberItem(p)) return true;
    if (!isBuiltin(p) && p.originId) {
      if (isMemberItem({ builtin: true, id: p.originId, type: p.type })) return true;
    }
    return false;
  }

  /* ═════════════════════════ MY 只读兜底（并行开发期防白屏；正式环境都有 MY） ═════════════════════════ */

  function H_hasOrigin(p) {
    var m = my();
    if (m.hasOrigin) return !!m.hasOrigin(p);
    return !isBuiltin(p) && !!(p && p.originContent);
  }
  function H_originOf(p) {
    var m = my();
    if (m.originOf) {
      var o = m.originOf(p);
      if (o && (o.title !== undefined || o.content !== undefined)) return { title: o.title || '', content: o.content || '' };
    }
    if (isBuiltin(p)) return { title: p.title || '', content: p.content || '' };
    return { title: p.originTitle || p.title || '', content: p.originContent || p.content || '' };
  }
  function H_isEdited(p) {
    var m = my();
    if (m.isEdited) return !!m.isEdited(p);
    if (isBuiltin(p)) return false;
    var o = H_originOf(p);
    return !!p.originContent && ((p.title || '') !== o.title || (p.content || '') !== o.content);
  }
  function H_diff(p) {
    var m = my();
    var o = H_originOf(p);
    if (m.diff) {
      var d = m.diff(o.title, o.content, p.title || '', p.content || '');
      if (d && d.blocks) return d;
    }
    return { count: 0, blocks: [], titleChanged: false, contentChanged: false };
  }
  function H_srcShort(p) {
    var m = my();
    if (isBuiltin(p)) {
      var s = srcShort(p);
      if (s) return s;
      return m.sourceShort ? (m.sourceShort(p) || '') : '';
    }
    if (m.sourceShort) return m.sourceShort(p) || '';
    return p.originSrc || '';
  }
  function H_srcUrl(p) {
    if (isBuiltin(p) && p.sourceUrl) return p.sourceUrl;
    var m = my();
    if (m.sourceUrl) return m.sourceUrl(p) || '';
    return isBuiltin(p) ? (p.sourceUrl || '') : (p.originUrl || '');
  }
  function H_prefs() { var m = my(); return m.prefs ? (m.prefs() || {}) : {}; }
  function H_hasPrefs() { var m = my(); return m.hasPrefs ? !!m.hasPrefs() : false; }
  function H_prefsSummary() { var m = my(); return m.prefsSummary ? (m.prefsSummary() || '') : ''; }
  function H_prefsOn(p) {
    var m = my();
    if (m.prefsOn) return !!m.prefsOn(p);
    if (isBuiltin(p)) return true;
    return p.prefsOn !== false;
  }
  /* 末尾附加「我的偏好」：与 MY.applyPrefs 同口径（预览与最终文本同源） */
  function H_applyPrefs(text, on) {
    var m = my();
    if (m.applyPrefs) return m.applyPrefs(text, !!on, H_prefs());
    return text;
  }
  function H_useText(p, values) {
    var m = my();
    if (m.useText) return m.useText(p, values || {});
    return renderVars(p.content || '', values || {});
  }
  function H_varValues(p) { var m = my(); return m.varValues ? (m.varValues(p) || {}) : {}; }
  function H_varDefaults(p) { var m = my(); return m.varDefaults ? (m.varDefaults(p) || {}) : {}; }

  /* ═════════════════════════ 偏好 / 变量 / 文本 ═════════════════════════ */

  /* 填变量回显：上次填写值 varValues 优先，其次默认值 varDefaults；只取当前变量清单，空值不填 */
  function prefillValues(p, vars) {
    var last = H_varValues(p) || {};
    var defs = H_varDefaults(p) || {};
    var out = {};
    (vars || []).forEach(function (v) {
      var a = last[v], b = defs[v];
      if (a !== undefined && a !== null && String(a).length > 0) out[v] = String(a);
      else if (b !== undefined && b !== null && String(b).length > 0) out[v] = String(b);
    });
    return out;
  }
  /* 只保留非空值（写回 MY.saveVarValues 用） */
  function nonEmpty(values) {
    var out = {};
    Object.keys(values || {}).forEach(function (k) {
      var v = values[k];
      if (v !== undefined && v !== null && String(v).trim().length > 0) out[k] = String(v);
    });
    return out;
  }
  /* 最终文本 = 变量代入 → 本次偏好附加（预览与确认同源；默认开关下等价于 MY.useText(p, values)） */
  function previewText(p, values, usePrefs) {
    var rendered = renderVars(p.content || '', values || {});
    return H_applyPrefs(rendered, !!(usePrefs && H_hasPrefs()));
  }

  /* ═════════════════════════ 对照渲染（我的版 / 上游 共用） ═════════════════════════ */

  /**
   * 改动对照块：原版侧弱红底 + edit.mode.orig；另一侧弱蓝底 + mineLabelKey（edit.mode.mine 或 upstream.new）。
   * 标题改动用 edit.diff.titleLine 的原/新两行；无差异显示 edit.diff.none。
   */
  function diffHTML(d, origTitle, mineTitle, mineLabelKey) {
    var tOrig = t('edit.mode.orig');
    var tMine = t(mineLabelKey);
    if (!d || (d.count === 0 && !d.titleChanged)) {
      return '<div class="ddif-none">' + esc(t('edit.diff.none')) + '</div>';
    }
    var out = '';
    if (d.titleChanged) {
      out += '<div class="ddif-ttl"><span class="ddif-ttl-l">' + esc(t('edit.diff.titleLine')) + '</span>'
        + '<div class="ddif-blk ddif-orig"><span class="ddif-lb">' + esc(tOrig) + '</span><div class="ddif-tx">' + esc(origTitle || '') + '</div></div>'
        + '<div class="ddif-blk ddif-new"><span class="ddif-lb">' + esc(tMine) + '</span><div class="ddif-tx">' + esc(mineTitle || '') + '</div></div>'
        + '</div>';
    }
    (d.blocks || []).forEach(function (b) {
      if (b.kind !== 'add' && b.orig) {
        out += '<div class="ddif-blk ddif-orig"><span class="ddif-lb">' + esc(tOrig) + '</span><div class="ddif-tx">' + esc(b.orig) + '</div></div>';
      }
      if (b.kind !== 'del' && b.mine) {
        out += '<div class="ddif-blk ddif-new"><span class="ddif-lb">' + esc(tMine) + '</span><div class="ddif-tx">' + esc(b.mine) + '</div></div>';
      }
    });
    return out;
  }

  /* ═════════════════════════ 弹层收尾 / 提示 ═════════════════════════ */

  function mdCloseMasks() {
    removeEl('fillMask');
    removeEl('upMask');
  }
  /* 包装 app.js 的 closeMask：其它流程（dlg / 切页等）关遮罩时，把本文件的上游弹层一起收掉 */
  (function wrapCloseMask() {
    var prev = window.closeMask;
    window.closeMask = function () {
      if (typeof prev === 'function') prev();
      removeEl('upMask');
      removeEl('fillMask');
    };
  })();
  /* 浏览器返回 / 切 hash 时收起本文件的弹层（填变量 / 上游对照） */
  window.addEventListener('hashchange', function () { mdCloseMasks(); });

  function mdShowLocked(p) {
    dlg(t('detail.locked'), t('detail.locked.msg', p.title || ''), t('detail.locked.cta'), t('common.cancel'), function () {
      goHash('mine');
      setTimeout(function () { if (typeof openPlans === 'function') openPlans(); }, 60);
    });
  }

  /**
   * 复制文本并在复制动作之后触发回调。
   * 不直接用 copyText 的 toast：它会在 Promise 完成后弹通用 web.copied，把详情要说的文案盖掉；
   * 这里成功/兜底都回调，保证 detail.copied / detail.shareFail 是最后出现的提示（对齐手机款待）。
   */
  function mdCopy(text, after) {
    var fire = function () { if (after) after(); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(fire, function () { fallbackCopy(text); fire(); });
      } else {
        fallbackCopy(text); fire();
      }
    } catch (e) {
      fallbackCopy(text); fire();
    }
  }

  /* 复制 + markUsed + toast detail.copied（详情页统一复制口径） */
  function mdCopyAndCount(p, text) {
    markUsed(p);
    mdCopy(text, function () { toast(t('detail.copied')); });
  }

  /* 发送到 AI App：网页走系统分享面板；不可用/失败 → 复制兜底 + detail.shareFail（对齐手机与卡片 send） */
  function mdSend(p, text) {
    if (navigator.share) {
      navigator.share({ title: p.title || '', text: text }).catch(function () {
        mdCopy(text, function () { toast(t('detail.shareFail')); });
      });
    } else {
      mdCopy(text, function () { toast(t('detail.shareFail')); });
    }
  }

  /* ═════════════════════════ 编辑入口 / 还原原版 ═════════════════════════ */

  /**
   * 顶栏「编辑」与底栏左侧按钮共用：
   *   locked → 会员提示；内置（未 fork）→ MY.forkBuiltin → toast edit.forked → 进改造台 fork；其它 → 直接 edit。
   * 内置绝不直接改原条目（fork 由 MY 负责落库；detail 的 hash 仍是内置 id，back 回来 resolveRec 会取到 fork）。
   */
  function mdEditOrFork(p, locked) {
    if (locked) { mdShowLocked(p); return; }
    if (isBuiltin(p)) {
      var m = my();
      var argAt = S.arg;
      asPromise(m.forkBuiltin ? m.forkBuiltin(p) : null).then(function (f) {
        if (!atDetail(argAt)) return;
        if (f && f.id) {
          toast(t('edit.forked'));
          goHash('library/edit/' + encodeURIComponent(f.id));
        } else {
          goHash('library/edit/' + encodeURIComponent(p.id));
        }
      }).catch(function () {
        if (atDetail(argAt)) goHash('library/edit/' + encodeURIComponent(p.id));
      });
      return;
    }
    goHash('library/edit/' + encodeURIComponent(p.id));
  }

  /**
   * 还原原版（立即落库，对齐手机 v2）：确认 → MY.restoreToOrigin（先存一条 restore 历史）→ 重绘 + toast。
   * 标题 edit.restore.title（手机版实际口径；手机字典无 detail.restore.title）+ 正文 detail.restore.msg + 确认钮 edit.restore。
   */
  function mdRestore(p) {
    var argAt = S.arg;
    dlg(t('edit.restore.title'), t('detail.restore.msg'), t('edit.restore'), t('common.cancel'), function () {
      asPromise(my().restoreToOrigin ? my().restoreToOrigin(p) : null).then(function () {
        if (!atDetail(argAt)) return;
        toast(t('detail.restore.done'));
        rerenderKeepScroll();
      }).catch(function () { /* 写库失败：不弹成功提示，页面保持原样 */ });
    }, 'warn');
  }

  /* ═════════════════════════ 上游更新（检查 / 对照弹层 / 更新原版） ═════════════════════════ */

  /**
   * 检查上游：MY.ghRefetch(originUrl) →
   *   失败/坏链接 → toast upstream.err；标题+正文与当前原版一致 → toast upstream.none；
   *   有差异 → 算「原版 vs 上游」对照并弹层。检查中按钮转 upstream.checking 并禁用（防连点）。
   */
  function mdCheckUpstream(p, btn) {
    var m = my();
    if (!m.ghRefetch || !p.originUrl) return;
    if (btn.getAttribute('data-busy') === '1') return;
    var argAt = S.arg;
    btn.setAttribute('data-busy', '1');
    btn.disabled = true;
    btn.textContent = t('upstream.checking');
    var reset = function () {
      btn.removeAttribute('data-busy');
      btn.disabled = false;
      btn.textContent = t('upstream.check');
    };
    asPromise(m.ghRefetch(p.originUrl)).then(function (up) {
      if (!atDetail(argAt)) return;
      reset();
      if (!up || !up.ok) { toast(t('upstream.err')); return; }
      var oTitle = p.originTitle || '';
      var oContent = p.originContent || '';
      if (up.text === oContent && up.title === oTitle) { toast(t('upstream.none')); return; }
      openUpstream(p, up);
    }).catch(function () {
      if (!atDetail(argAt)) return;
      reset();
      toast(t('upstream.err'));
    });
  }

  /**
   * 上游更新弹层：原版 vs 上游对照 + 保留现状 / 更新原版。
   * autoMine = 我的版未改（title===originTitle && content===originContent）→ 我的版一起跟到上游；
   * 已改的我的版绝不被覆盖：autoMine=false 时 MY.updateOrigin 只换 origin_*，title/content 原样。
   */
  function openUpstream(p, up) {
    if (typeof closeMask === 'function') closeMask();
    mdCloseMasks();
    var m = my();
    var argAt = S.arg;
    var autoMine = (p.title || '') === (p.originTitle || '') && (p.content || '') === (p.originContent || '');
    var upTitle = up.title || '';
    var upText = up.text || '';
    var d = m.diff ? m.diff(p.originTitle || '', p.originContent || '', upTitle, upText)
      : { count: 0, blocks: [], titleChanged: false };
    var box = document.createElement('div');
    box.className = 'mask upmask';
    box.id = 'upMask';
    box.innerHTML = '<div class="sheet upd" role="dialog" aria-modal="true">'
      + '<div class="upd-t">' + esc(t('upstream.title')) + '</div>'
      + '<div class="upd-sum">' + esc(t('upstream.summary', d.count)) + '</div>'
      + '<div class="upd-note ' + (autoMine ? 'auto' : 'keep') + '">' + esc(t(autoMine ? 'upstream.note.auto' : 'upstream.note.keepMine')) + '</div>'
      + '<div class="upd-scroll">'
      + '<div class="ddif-h">' + esc(t('edit.diff.title')) + '</div>'
      + diffHTML(d, p.originTitle || '', upTitle, 'upstream.new')
      + '</div>'
      + '<div class="fill-b">'
      + '<button class="btn" id="upKeep" type="button">' + esc(t('upstream.keep')) + '</button>'
      + '<button class="btn primary" id="upApply" type="button">' + esc(t('upstream.apply')) + '</button>'
      + '</div></div>';
    document.body.appendChild(box);
    var close = function () { if (box.parentNode) box.parentNode.removeChild(box); };
    box.onclick = function (e) { if (e.target === box) close(); };
    var keepBtn = elOf('upKeep');
    if (keepBtn) keepBtn.onclick = close;
    var applyBtn = elOf('upApply');
    var busy = false;
    if (applyBtn) applyBtn.onclick = function () {
      if (busy) return;
      busy = true;
      applyBtn.disabled = true;
      asPromise(m.updateOrigin ? m.updateOrigin(p.id, upTitle, upText, autoMine) : null).then(function (fresh) {
        if (fresh === null) {   // 记录已不存在 → 不冒充成功
          busy = false;
          applyBtn.disabled = false;
          return;
        }
        close();
        if (!atDetail(argAt)) return;
        toast(t(autoMine ? 'upstream.updated.mine' : 'upstream.updated'));
        rerenderKeepScroll();
      }).catch(function () {
        busy = false;
        applyBtn.disabled = false;
      });
    };
  }

  /* ═════════════════════════ 填变量弹层（回显 + 本次偏好开关 + 最终文本预览） ═════════════════════════ */

  /**
   * 填变量弹层（自定义，复用 .mask/.sheet/.fill-* 样式 + 预览块）：
   *   · 每个变量输入框预填 MY.varValues(p) → 无则 MY.varDefaults(p)；
   *   · MY.hasPrefs() 时显示「本次附加我的偏好」(pref.temp) 开关，初始 = MY.prefsOn(p)，
   *     开时附小字 pref.attached.short；
   *   · 最终文本预览（detail.preview）：MY.applyPrefs(renderVars(content, values), usePrefs && hasPrefs, prefs)，
   *     监听 input/change 与开关实时刷新；
   *   · 确认（detail.gen / detail.gen.send）：MY.saveVarValues(p, 非空 values)、复制/发送（与预览同源）、
   *     markUsed、toast detail.copied；取消/点遮罩关闭。
   */
  function openFill(p, vars, action) {
    if (typeof closeMask === 'function') closeMask();
    mdCloseMasks();
    var hasPrefs = H_hasPrefs();
    var usePrefs = !!(H_prefsOn(p) && hasPrefs);
    var init = prefillValues(p, vars);
    var box = document.createElement('div');
    box.className = 'mask fillmask';
    box.id = 'fillMask';
    box.innerHTML = '<div class="sheet fill" role="dialog" aria-modal="true">'
      + '<div class="fill-t">' + esc(t('detail.fill')) + '</div>'
      + '<div class="fill-scroll">'
      + vars.map(function (v) {
        return '<div class="fill-item"><span class="fill-v">' + esc(v) + '</span>'
          + '<input type="text" class="fill-in" data-fv="' + esc(v) + '" value="' + esc(init[v] || '') + '" placeholder="' + esc(t('detail.fill.hint', v)) + '"></div>';
      }).join('')
      + '</div>'
      + (hasPrefs
        ? '<div class="fill-pref"><div class="fill-pref-col">'
          + '<span class="fill-pref-t">' + esc(t('pref.temp')) + '</span>'
          + '<span class="fill-pref-s' + (usePrefs ? '' : ' hide') + '" id="fillPrefHint">' + esc(t('pref.attached.short')) + '</span>'
          + '</div><button class="tsw' + (usePrefs ? ' on' : '') + '" id="fillPrefSw" type="button" role="switch" aria-checked="' + (usePrefs ? 'true' : 'false') + '"><i></i></button></div>'
        : '')
      + '<div class="dprev"><span class="dprev-l">' + esc(t('detail.preview')) + '</span>'
      + '<div class="dprev-box"><p class="dprev-tx" id="fillPrev"></p></div></div>'
      + '<div class="fill-b">'
      + '<button class="btn" id="fillNo" type="button">' + esc(t('common.cancel')) + '</button>'
      + '<button class="btn primary" id="fillYes" type="button">' + esc(action === 'send' ? t('detail.gen.send') : t('detail.gen')) + '</button>'
      + '</div></div>';
    document.body.appendChild(box);

    var prevEl = elOf('fillPrev');
    var collect = function () {
      var o = {};
      box.querySelectorAll('[data-fv]').forEach(function (el) { o[el.getAttribute('data-fv')] = el.value; });
      return o;
    };
    var refresh = function () {
      if (!prevEl) return;
      prevEl.textContent = previewText(p, collect(), usePrefs);
    };
    box.querySelectorAll('[data-fv]').forEach(function (el) {
      el.addEventListener('input', refresh);
      el.addEventListener('change', refresh);
    });
    var sw = elOf('fillPrefSw');
    var hint = elOf('fillPrefHint');
    if (sw) sw.onclick = function () {
      usePrefs = !usePrefs;
      sw.classList.toggle('on', usePrefs);
      sw.setAttribute('aria-checked', usePrefs ? 'true' : 'false');
      if (hint) hint.classList.toggle('hide', !usePrefs);
      refresh();
    };
    var close = function () { if (box.parentNode) box.parentNode.removeChild(box); };
    var noBtn = elOf('fillNo');
    if (noBtn) noBtn.onclick = close;
    box.onclick = function (e) { if (e.target === box) close(); };
    refresh();
    var yesBtn = elOf('fillYes');
    if (yesBtn) yesBtn.onclick = function () {
      var vals = collect();
      var keep = nonEmpty(vals);
      var finalText = previewText(p, vals, usePrefs);   // 与预览同源
      close();
      if (Object.keys(keep).length > 0) {
        try { if (my().saveVarValues) my().saveVarValues(p, keep); } catch (e) { /* 记不住只影响下次预填 */ }
      }
      if (action === 'send') {
        markUsed(p);
        mdSend(p, finalText);
      } else {
        mdCopyAndCount(p, finalText);
      }
    };
  }

  /* ═════════════════════════ 页面 HTML ═════════════════════════ */

  function detailHTML() {
    var p = resolveRec(S.arg);
    if (!p) {
      return '<div class="subpage"><div class="empty"><div class="e1">' + esc(t('lib.deleted')) + '</div></div></div>';
    }
    var isSkill = p.type === 'skill';
    var locked = mdLocked(p);
    var vars = parseVars(p.content || '');
    var srcLabel = H_srcShort(p);
    var srcUrl = H_srcUrl(p);
    var canCheck = !isBuiltin(p) && !p.originId && !!p.originUrl;
    var hasOrigin = H_hasOrigin(p);
    var edited = H_isEdited(p);
    /* 我的版/原版 控制区：非内置 + 有原版 +（fork 或已改）+ 未锁（锁定态不露原版全文） */
    var showTabs = !isBuiltin(p) && hasOrigin && (!!p.originId || edited) && !locked;
    var origin = H_originOf(p);
    var d = hasOrigin ? H_diff(p) : { count: 0, blocks: [], titleChanged: false };
    var cnt = showTabs ? d.count : 0;
    var hasPrefs = H_hasPrefs();
    var prefOn = H_prefsOn(p);
    var prefSum = hasPrefs ? H_prefsSummary() : '';
    var meta = realCatLabel(p)
      + (p.targetModel && p.targetModel !== '通用' ? ' · ' + p.targetModel : '')
      /* 有来源的条目（内置 / fork / 导入）来源只在来源卡里写一次；来源为空的才显示使用统计 */
      + (srcLabel ? '' : ' · ' + t('detail.used', p.useCount || 0) + ' · ' + daysAgoIn(p.lastUsedAt || p.lastUsed || 0));

    /* 正文三态：我的版（现状）/ 原版（只读）/ 改动对照 */
    var mineHTML = '<div class="dv-view" id="dvMine">' + mdLite(p.content || '') + '</div>';
    var origHTML = '<div class="dv-view hide" id="dvOrig">'
      + '<div class="dorig-hint">' + esc(t('edit.orig.readonly')) + '</div>'
      + (d.titleChanged && origin.title
        ? '<div class="dorig-ttl"><span>' + esc(t('edit.diff.titleLine')) + '</span><b>' + esc(origin.title) + '</b></div>'
        : '')
      + '<div class="dorig-md">' + mdLite(origin.content || '') + '</div>'
      + '</div>';
    var diffHTMLView = '<div class="dv-view hide" id="dvDiff">'
      + '<div class="ddif-h">' + esc(t('edit.diff.title')) + '</div>'
      + diffHTML(d, origin.title || '', p.title || '', 'edit.mode.mine')
      + '</div>';

    /* 控制区：分段 [我的版][原版] + 已改 N 处 / 未改动（有差异时可点切对照）+ 改动对照 / 还原原版 pill */
    var ctlHTML = '';
    if (showTabs) {
      ctlHTML = '<div class="dctl" id="dCtl">'
        + '<div class="dctl-row">'
        + '<div class="dseg" id="dSeg">'
        + '<button class="dseg-b on" type="button" data-view="mine">' + esc(t('edit.mode.mine')) + '</button>'
        + '<button class="dseg-b" type="button" data-view="orig">' + esc(t('edit.mode.orig')) + '</button>'
        + '</div>'
        + '<button class="dchip' + (cnt > 0 ? '' : ' off') + '" id="dChip" type="button">'
        + esc(cnt > 0 ? t('edit.changed', cnt) : t('edit.changed.none')) + '</button>'
        + '</div>'
        + (cnt > 0
          ? '<div class="dctl-row dctl-row2">'
            + '<button class="dpill" id="dDiffPill" type="button">' + esc(t('edit.diff.title')) + '</button>'
            + '<button class="dpill dpill-warn" id="dRestorePill" type="button">' + esc(t('edit.restore')) + '</button>'
            + '</div>'
          : '')
        + '</div>';
    }

    /* 我的偏好行：已设置 → 套用我的偏好 + 已附加/摘要 + Toggle；未设置 → 还没设置偏好 + 去设置 */
    var prefHTML;
    if (hasPrefs) {
      prefHTML = '<div class="dpref" id="dPref">'
        + '<div class="dpref-col">'
        + '<div class="dpref-t">' + esc(t('pref.apply'))
        + '<i class="dpref-tag' + (prefOn ? '' : ' hide') + '" id="dPrefTag">' + esc(t('pref.attached')) + '</i></div>'
        + (prefSum ? '<div class="dpref-sum">' + esc(prefSum) + '</div>' : '')
        + '</div>'
        + '<button class="tsw' + (prefOn ? ' on' : '') + '" id="dPrefSw" type="button" role="switch" aria-checked="' + (prefOn ? 'true' : 'false') + '"><i></i></button>'
        + '</div>';
    } else {
      prefHTML = '<div class="dpref" id="dPref">'
        + '<div class="dpref-col"><div class="dpref-t">' + esc(t('pref.empty')) + '</div></div>'
        + '<button class="dpref-go" id="dPrefGo" type="button">' + esc(t('pref.go')) + '</button>'
        + '</div>';
    }

    /* 底栏：锁定态只「解锁」；否则左「改成我的/改一版」+ 右「使用」 */
    var footHTML;
    if (locked) {
      footHTML = '<div class="dfoot">'
        + '<button class="duse locked" id="dUse" type="button">' + esc(t('detail.unlock')) + '</button>'
        + '<div class="dlocked-hint">' + esc(t('detail.locked.hint')) + '</div>'
        + '</div>';
    } else {
      footHTML = '<div class="dfoot"><div class="dfoot-row">'
        + '<button class="dsub" id="dEdit2" type="button">' + esc(isBuiltin(p) ? t('edit.fork') : t('edit.change')) + '</button>'
        + '<button class="duse" id="dUse" type="button">' + esc(t('detail.use')) + '</button>'
        + '</div></div>';
    }

    return '<div class="subpage detail">'
      + '<div class="subtop ops">'
      + hdrBack()
      + '<span class="subtop-blank"></span>'
      + '<span class="shwrap">'
      + '<button class="topbar-act" id="dShare" type="button">' + esc(t('detail.share')) + '</button>'
      + '<span class="shmenu hide" id="shMenu">'
      + '<button data-sm="send" type="button">' + esc(t('share.send')) + '</button>'
      + '<button data-sm="text" type="button">' + esc(t('share.text')) + '</button>'
      + '<button data-sm="image" type="button">' + esc(t('share.image')) + '</button>'
      + '</span>'
      + '</span>'
      + '<button class="topbar-act" id="dEdit" type="button">' + esc(t('detail.edit')) + '</button>'
      + '<button class="topbar-act warn" id="dDel" type="button">' + esc(t('detail.delete')) + '</button>'
      + '</div>'
      + '<div class="dwrap">'
      + '<div class="dtitle-row">'
      + '<span class="dtitle">' + esc(p.title || '') + '</span>'
      + '<span class="dtype' + (isSkill ? ' skill' : '') + '">' + (isSkill ? 'Skill' : 'Prompt') + '</span>'
      + (locked ? '<span class="dmember">' + esc(t('detail.member')) + '</span>' : '')
      + '</div>'
      + '<div class="dmeta">' + esc(meta) + '</div>'
      + ((p.tags || []).length
        ? '<div class="dtags">' + (p.tags || []).map(function (x) { return '<span class="dtag">#' + esc(x) + '</span>'; }).join('') + '</div>'
        : '')
      + (srcLabel
        ? '<div class="dsrc">'
          + '<div class="dsrc-col"><span class="dsrc-l">' + esc(t('detail.source')) + '</span><span class="dsrc-v">' + esc(srcLabel) + '</span></div>'
          + '<div class="dsrc-btns">'
          + (srcUrl ? '<button class="dsrc-open" id="dSrcOpen" type="button">' + esc(t('detail.source.open')) + IC.arrowUR() + '</button>' : '')
          + (canCheck ? '<button class="upd-check" id="dUpdCheck" type="button">' + esc(t('upstream.check')) + '</button>' : '')
          + '</div>'
          + '</div>'
        : '')
      + ctlHTML
      + '<div class="dbody-card" id="dBody">' + mineHTML + origHTML + diffHTMLView + '</div>'
      + (p.note
        ? '<div class="dnote-card" id="dNote"><span class="dnote-l">' + esc(t('detail.note')) + '</span><span class="dnote-v">' + esc(p.note) + '</span></div>'
        : '')
      + (vars.length
        ? '<div class="dvars-card" id="dVars"><span class="dvars-l">' + esc(t('detail.vars')) + '</span>'
          + '<div class="dvars-row">' + vars.map(function (v) { return '<span class="dvar">' + esc(v) + '</span>'; }).join('') + '</div></div>'
        : '')
      + prefHTML
      + '<button class="dcost" id="dCost" type="button"><span>' + esc(t('detail.cost')) + '</span>' + IC.chevRP() + '</button>'
      + '<button class="ddel2" id="dDel2" type="button">' + esc(t('detail.delete')) + '</button>'
      + '</div>'
      + footHTML
      + '</div>';
  }

  /* ═════════════════════════ 事件绑定 ═════════════════════════ */

  function bindDetail() {
    var p = resolveRec(S.arg);
    if (!p) return;
    var m = my();
    var locked = mdLocked(p);
    var vars = parseVars(p.content || '');
    var srcUrl = H_srcUrl(p);
    var hasOrigin = H_hasOrigin(p);
    var edited = H_isEdited(p);
    var showTabs = !isBuiltin(p) && hasOrigin && (!!p.originId || edited) && !locked;
    var d = hasOrigin ? H_diff(p) : { count: 0, blocks: [], titleChanged: false };
    var view = 'mine';

    /* ── 分享菜单：发送到 AI App / 分享文本 / 分享长图（网页做不到长图 → 复制兜底） ── */
    var shBtn = elOf('dShare');
    var shMenu = elOf('shMenu');
    var doShare = function (kind) {
      if (kind !== 'image' && locked) { mdShowLocked(p); return; }
      var text = H_useText(p, {});   // 分享/发送同样套用「我的偏好」（对齐网页契约 §5.5）
      if (kind === 'send') { mdSend(p, text); return; }
      var code = packCode(p);
      var share = '【' + (p.title || '') + '】(' + (p.targetModel || '通用') + ')\n\n' + text;
      if (code) share += '\n\n————\n把整段复制进 App「锦囊」页即可一键导入：\n' + code;
      if (kind === 'image') {
        /* 分享长图依赖原生组件截图（网页做不到）→ 复制文本兜底（沿用现有提示） */
        mdCopy(share, function () { toast(t('detail.shareFail')); });
        return;
      }
      if (navigator.share) navigator.share({ title: p.title || '', text: share }).catch(function () { copyText(share); });
      else copyText(share);
    };
    if (shBtn && shMenu) {
      shBtn.onclick = function (e) {
        e.stopPropagation();
        shMenu.classList.toggle('hide');
      };
      document.addEventListener('click', function closeSh(e) {
        if (!shMenu.contains(e.target) && e.target !== shBtn) { shMenu.classList.add('hide'); document.removeEventListener('click', closeSh); }
      });
    }
    if (shMenu) shMenu.querySelectorAll('[data-sm]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); shMenu.classList.add('hide'); doShare(b.getAttribute('data-sm')); };
    });

    /* ── 来源链接（内置 sourceUrl / 我的版与导入 originUrl） ── */
    var srcOpen = elOf('dSrcOpen');
    if (srcOpen) srcOpen.onclick = function () {
      if (srcUrl) window.open(srcUrl, '_blank', 'noopener');
      else toast(t('guide.fail'));
    };

    /* ── 上游检查（仅导入单条 + originUrl） ── */
    var upBtn = elOf('dUpdCheck');
    if (upBtn) upBtn.onclick = function () { mdCheckUpstream(p, upBtn); };

    /* ── 用哪个模型跑最便宜（带字数进成本计算器） ── */
    var cost = elOf('dCost');
    if (cost) cost.onclick = function () { calcPrefill((p.content || '').length); goHash('price/calc'); };

    /* ── 编辑入口：顶栏「编辑」+ 底栏左侧「改成我的/改一版」 ── */
    var ed = elOf('dEdit');
    if (ed) ed.onclick = function () { mdEditOrFork(p, locked); };
    var ed2 = elOf('dEdit2');
    if (ed2) ed2.onclick = function () { mdEditOrFork(p, locked); };

    /* ── 删除（进回收站，与现有 delPrompt/history.back 一致） ── */
    var delFn = function () {
      dlg(t('detail.del.title'), t('detail.del.msg', p.title), t('common.delete'), t('common.cancel'), function () {
        delPrompt(p.id);
        history.back();
      }, 'warn');
    };
    var dl = elOf('dDel');
    if (dl) dl.onclick = delFn;
    var dl2 = elOf('dDel2');
    if (dl2) dl2.onclick = delFn;

    /* ── 我的版 / 原版 / 改动对照：纯 DOM 切视图（不重绘 → 不跳滚动；不触发 fetch） ── */
    var chip = elOf('dChip');
    var seg = elOf('dSeg');
    var applyView = function () {
      var mv = elOf('dvMine');
      var ov = elOf('dvOrig');
      var dv = elOf('dvDiff');
      if (mv) mv.classList.toggle('hide', view !== 'mine');
      if (ov) ov.classList.toggle('hide', view !== 'orig');
      if (dv) dv.classList.toggle('hide', view !== 'diff');
      /* 原版只读视图：备注/变量/偏好行都不显示（契约 §5.3：pref 不显示；变量/备注同手机版） */
      ['dNote', 'dVars', 'dPref'].forEach(function (id) {
        var el = elOf(id);
        if (el) el.classList.toggle('hide', view === 'orig');
      });
      if (seg) seg.querySelectorAll('.dseg-b').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-view') === view);
      });
      if (chip) {
        chip.classList.toggle('on-diff', view === 'diff');
        chip.classList.toggle('off', d.count === 0 && view !== 'diff');
      }
      var dp = elOf('dDiffPill');
      if (dp) dp.classList.toggle('on-diff', view === 'diff');
    };
    if (seg) seg.querySelectorAll('.dseg-b').forEach(function (b) {
      b.onclick = function () { view = b.getAttribute('data-view') === 'orig' ? 'orig' : 'mine'; applyView(); };
    });
    if (chip) chip.onclick = function () {
      /* 有改动 → diff ↔ mine；没改动但正停在 diff（如改回原版后）→ 点一下回 mine */
      if (d.count > 0 || view === 'diff') { view = view === 'diff' ? 'mine' : 'diff'; applyView(); }
    };
    var dpill = elOf('dDiffPill');
    if (dpill) dpill.onclick = function () { view = view === 'diff' ? 'mine' : 'diff'; applyView(); };
    var rpill = elOf('dRestorePill');
    if (rpill) rpill.onclick = function () { mdRestore(p); };

    /* ── 我的偏好行：开关写 MY.setPrefsOn；未设置 → 去设置 ── */
    var prefOn = H_prefsOn(p);
    var prefSw = elOf('dPrefSw');
    if (prefSw) prefSw.onclick = function () {
      prefOn = !prefOn;
      prefSw.classList.toggle('on', prefOn);
      prefSw.setAttribute('aria-checked', prefOn ? 'true' : 'false');
      var tag = elOf('dPrefTag');
      if (tag) tag.classList.toggle('hide', !prefOn);
      /* 同步本页快照：随后的「使用 / 填变量」读到的就是刚切的值 */
      p.prefsOn = prefOn;
      try { if (my().setPrefsOn) my().setPrefsOn(p, prefOn); } catch (e) { /* 写失败不影响本次运行态 */ }
    };
    var prefGo = elOf('dPrefGo');
    if (prefGo) prefGo.onclick = function () { goHash('mine/prefs'); };

    /* ── 使用：有变量 → 填变量弹层（复制模式）；无变量 → MY.useText 直接复制 + markUsed ── */
    var use = elOf('dUse');
    if (use) use.onclick = function () {
      if (locked) { mdShowLocked(p); return; }
      if (vars.length) openFill(p, vars, 'copy');
      else mdCopyAndCount(p, H_useText(p, {}));
    };
  }

  /* ═════════════════════════ 覆盖导出 ═════════════════════════ */

  window.SCREENS = window.SCREENS || {};
  window.SCREENS.detail = function () { return detailHTML(); };
  window.bindDetail = bindDetail;
  try { if (typeof BINDER !== 'undefined' && BINDER) BINDER.detail = 'bindDetail'; } catch (e) { /* 路由表已指向 bindDetail */ }
})();
