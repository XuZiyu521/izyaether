/* izyAether Web · web-aux（偏好页 / 链接导入 / 组包导入）
 * 对应 websync 契约 §7；只写 assets/my_aux.js + my_aux.css，不改 app.js / screens.js。
 * 依赖：window.MY（my_core.js，按契约 §2 调用，不在这里实现）；现有全局
 *       SCREENS / BINDER / IMP / t / esc / toast / dlg / render / hdrTitle / IC /
 *       paintImportItems / refreshImportFoot / splitText / selfPrompts / isPro / LIMIT_PROMPT
 *
 * 入口：
 *   ① #mine/prefs → SCREENS.prefs + window.bindPrefs（加载时写 BINDER.prefs='bindPrefs'）
 *   ② 导入页包装：SCREENS.import / window.bindImport 加「链接导入」卡+弹层+来源行+导入写 origin*
 *   ③ window.pickPackFile（Mine → 数据 → 导入组包 调用）
 */
(function () {
  'use strict';

  function myApi() {
    return window.MY || null;
  }

  /* ══════════════════════════════════════════════════════════════
   * ① 偏好页（路由 #mine/prefs）
   *   7 个字段全部选填：留着空保存 = 清空该字段；全部为空即「未设置」。
   * ══════════════════════════════════════════════════════════════ */
  var PREF_FIELDS = [
    ['identity', 'pref.identity', 'pref.identity.hint'],
    ['domain', 'pref.domain', 'pref.domain.hint'],
    ['language', 'pref.language', 'pref.language.hint'],
    ['tone', 'pref.tone', 'pref.tone.hint'],
    ['length', 'pref.length', 'pref.length.hint'],
    ['format', 'pref.format', 'pref.format.hint'],
    ['avoid', 'pref.avoid', 'pref.avoid.hint']
  ];

  function currentPrefs() {
    try {
      var M = myApi();
      if (M && typeof M.prefs === 'function') return M.prefs() || {};
    } catch (e) { }
    return {};
  }

  SCREENS.prefs = function () {
    var p = currentPrefs();
    var fields = PREF_FIELDS.map(function (f) {
      return '<label class="pref-field" for="pref_' + f[0] + '">'
        + '<span class="pref-l">' + esc(t(f[1])) + '</span>'
        + '<input type="text" id="pref_' + f[0] + '" class="einput" value="' + esc(p[f[0]] || '')
        + '" placeholder="' + esc(t(f[2])) + '" autocomplete="off" spellcheck="false">'
        + '</label>';
    }).join('');
    return '<div class="subpage prefs">'
      + hdrTitle(t('pref.title'),
        '<button class="topbar-act primary" id="prefSave" type="button">' + esc(t('common.save')) + '</button>')
      + '<div class="iwrap prefs-wrap">'
      + '<div class="imp-lead pref-lead">'
      + '<div class="imp-lead-t">' + esc(t('pref.sub')) + '</div>'
      + '<div class="imp-lead-s">' + esc(t('pref.note')) + '</div>'
      + '</div>'
      + '<div class="pref-fields">' + fields + '</div>'
      + '</div></div>';
  };

  window.bindPrefs = function () {
    var save = document.getElementById('prefSave');
    if (!save) return;
    save.onclick = function () {
      var p = {};
      PREF_FIELDS.forEach(function (f) {
        var el = document.getElementById('pref_' + f[0]);
        p[f[0]] = el ? String(el.value || '').trim() : '';
      });
      var M = myApi();
      if (M && typeof M.savePrefs === 'function') {
        try { M.savePrefs(p); } catch (e) { }
      }
      toast(t('pref.saved'));
      /* 从「我的」进来就 history.back() 回「我的」；深链直达（无历史）时回 Mine 路由 */
      if (history.length > 1) history.back();
      else goHash('mine');
    };
  };

  /* BINDER 由 app.js 定义（render() 里 BINDER[S.sub] 分派）：加载时登记 prefs 屏 */
  if (typeof BINDER !== 'undefined' && BINDER) BINDER.prefs = 'bindPrefs';

  /* ══════════════════════════════════════════════════════════════
   * ② 链接导入（包装导入页；不改 screens.js / app.js）
   *   · 入口卡插在 2×2 来源卡下方、原文卡上方；
   *   · 弹层：标题 imp.link.title / 说明 imp.link.sub / 输入框 placeholder imp.link.hint / 读取按钮；
   *   · 来源：IMP.url=pageUrl、IMP.src=label、IMP.raw=本次拉到的原文（只记录/清理，判定单条看 items.length）；
   *   · 非链接路径清来源；手改原文保留来源；整段清空原文清来源；导入完成清来源。
   * ══════════════════════════════════════════════════════════════ */
  var LINK_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M10 13a5 5 0 0 0 7.07 0l2.12-2.12a5 5 0 0 0-7.07-7.07L11 4.93"/>'
    + '<path d="M14 11a5 5 0 0 0-7.07 0L4.81 13.12a5 5 0 0 0 7.07 7.07L13 19.07"/></svg>';

  /* 弹层表单状态：关闭再开保留上次输入；成功读取后清空 */
  var LINK = { input: '', loading: false, err: '' };

  /** 来源行文案（tInN 口径：imp.link.from 的 {0}=label） */
  function linkSourceText() {
    return IMP.src ? t('imp.link.from', IMP.src) : '';
  }

  /** 只刷新原文框下方的来源行（空串时由 CSS :empty 隐藏） */
  function syncLinkFrom() {
    var el = document.getElementById('imLinkFrom');
    if (el) el.textContent = linkSourceText();
  }

  /** 清空链接来源（非链接路径 / 清空原文 / 导入完成） */
  function clearLinkSource() {
    IMP.url = '';
    IMP.src = '';
    IMP.raw = '';
    syncLinkFrom();
  }

  function linkCardHtml() {
    return '<button class="imp-src imp-link" id="impLink" type="button">'
      + '<span class="imp-src-ic">' + LINK_ICON + '</span>'
      + '<span class="imp-src-txt"><b>' + esc(t('imp.link')) + '</b><i>' + esc(t('imp.link.sub')) + '</i></span>'
      + '<span class="imp-link-chev">' + IC.chevR() + '</span>'
      + '</button>';
  }

  function linkFromHtml() {
    return '<div class="imp-link-from" id="imLinkFrom">' + esc(linkSourceText()) + '</div>';
  }

  function closeLinkMask() {
    var m = document.getElementById('linkMask');
    if (m) m.remove();
  }

  /* 浏览器返回/前进、地址栏 hash 切页（app.js 的 hashchange → render）时收起链接弹层：
     closeMask() 列表不含 linkMask，否则报错后按返回，弹层会残留在新页面上（2026-12-14 web-light 实测报告）。
     弹层无 body 滚动锁，只需移除节点；无未保存表单状态（输入缓存在 LINK.input，重开还在）。 */
  window.addEventListener('hashchange', function () {
    var m = document.getElementById('linkMask');
    if (m) m.remove();
  });

  function linkErr(text) {
    LINK.err = text || '';
    var el = document.getElementById('linkErr');
    if (el) el.textContent = LINK.err;
  }

  function linkBusy(on) {
    var btn = document.getElementById('linkRead');
    var inp = document.getElementById('linkUrl');
    if (btn) {
      btn.disabled = !!on;
      btn.textContent = on ? t('imp.link.reading') : t('imp.link.read');
      btn.classList.toggle('is-busy', !!on);
    }
    if (inp) inp.disabled = !!on;
  }

  function openLinkModal() {
    closeLinkMask();
    LINK.err = '';
    var m = document.createElement('div');
    m.className = 'mask';
    m.id = 'linkMask';
    m.innerHTML = '<div class="sheet aux-link-sheet" role="dialog" aria-modal="true">'
      + '<div class="sh-h aux-link-h">' + esc(t('imp.link.title')) + '</div>'
      + '<div class="aux-link-sub">' + esc(t('imp.link.sub')) + '</div>'
      + '<input type="text" class="einput aux-link-in" id="linkUrl" placeholder="' + esc(t('imp.link.hint'))
      + '" value="' + esc(LINK.input) + '" autocomplete="off" autocapitalize="off" spellcheck="false">'
      + '<div class="aux-link-err" id="linkErr" aria-live="polite"></div>'
      + '<div class="aux-link-btns">'
      + '<button class="btn" id="linkCancel" type="button">' + esc(t('common.cancel')) + '</button>'
      + '<button class="btn primary" id="linkRead" type="button">' + esc(t('imp.link.read')) + '</button>'
      + '</div></div>';
    document.body.appendChild(m);
    var inp = document.getElementById('linkUrl');
    var cancel = document.getElementById('linkCancel');
    var read = document.getElementById('linkRead');
    if (cancel) cancel.onclick = function () { closeLinkMask(); };
    if (read) read.onclick = function () { readLink(); };
    if (inp) {
      inp.oninput = function () {
        LINK.input = inp.value;
        if (LINK.err) linkErr('');
      };
      inp.onkeydown = function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          readLink();
        }
      };
    }
    m.onclick = function (e) { if (e.target === m) closeLinkMask(); };
    /* 关着弹层时 fetch 还在飞：重开也保持「正在读取…」并禁用，避免并发两次读取 */
    if (LINK.loading) linkBusy(true);
    setTimeout(function () {
      if (inp) {
        try { inp.focus(); } catch (e) { }
      }
    }, 30);
  }

  /** 从链接读取：MY.ghFetch → 成功回填原文并重跑拆条、记录来源、关弹层；失败按 error toast（bad/fail）并保留输入 */
  function readLink() {
    if (LINK.loading) return;
    var inp = document.getElementById('linkUrl');
    var rawInput = inp ? inp.value : LINK.input;
    LINK.input = rawInput;
    var input = String(rawInput || '').trim();
    if (!input) {
      var bad = t('imp.link.bad');
      linkErr(bad);
      toast(bad);
      return;
    }
    var M = myApi();
    if (!M || typeof M.ghFetch !== 'function') {
      var noFetch = t('imp.link.fail');
      linkErr(noFetch);
      toast(noFetch);
      return;
    }
    LINK.loading = true;
    linkErr('');
    linkBusy(true);
    Promise.resolve().then(function () {
      return M.ghFetch(input);
    }).then(function (res) {
      LINK.loading = false;
      linkBusy(false);
      if (!res || !res.ok || !res.text) {
        var msg = t(res && res.error === 'bad' ? 'imp.link.bad' : 'imp.link.fail');
        linkErr(msg);
        toast(msg);
        return;
      }
      /* 先记来源（pageUrl 仅单条导入落 originUrl；label 多条也记；raw 只留作记录），
         再回填原文并重跑拆条（复用现有 splitText 入口），最后关弹层 + toast 字数 */
      IMP.url = res.pageUrl || '';
      IMP.src = res.label || '';
      IMP.raw = res.text || '';
      IMP.text = res.text || '';
      var ta = document.getElementById('imText');
      if (ta) ta.value = IMP.text;
      IMP.items = splitText(IMP.text, IMP.split);
      paintImportItems();
      refreshImportFoot();
      syncLinkFrom();
      LINK.input = '';
      LINK.err = '';
      closeLinkMask();
      toast(t('imp.link.ok', IMP.text.length));
    }).catch(function () {
      LINK.loading = false;
      linkBusy(false);
      var msg = t('imp.link.fail');
      linkErr(msg);
      toast(msg);
    });
  }

  /* 剪贴板粘贴：沿用原 bindImport 的 impClip 逻辑，仅多一步「非链接路径清来源」（原函数没留钩子，这里等价接回） */
  function pasteClipboard() {
    if (!navigator.clipboard || !navigator.clipboard.readText) return toast(t('imp.clipEmpty'));
    navigator.clipboard.readText().then(function (txt) {
      if (txt && txt.trim()) {
        IMP.text = IMP.text.trim() ? IMP.text.trim() + '\n\n---\n\n' + txt.trim() : txt.trim();
        IMP.url = '';
        IMP.src = '';
        IMP.raw = '';
        var ta = document.getElementById('imText');
        if (ta) ta.value = IMP.text;
        IMP.items = splitText(IMP.text, IMP.split);
        paintImportItems();
        refreshImportFoot();
        syncLinkFrom();
      } else toast(t('imp.clipEmpty'));
    }, function () { toast(t('imp.clipEmpty')); });
  }

  /**
   * 导入（接管 #imGo）：保留原配额/拆条/文案；链接来源落库：
   *   · 所有条目写 originSrc = IMP.src（多条也标注出处）；
   *   · originUrl = IMP.url 仅当 IMP.items.length === 1（多条共用同一来源页，逐条写 URL 会误对上游）；
   *   · originTitle/originContent 由 MY.saveMine 自动补（首次保存 = 当前内容）。
   */
  function importWithOrigin() {
    if (!IMP.items.length) return;
    var M = myApi();
    var mine = (M && typeof M.selfPrompts === 'function') ? M.selfPrompts() : selfPrompts();
    /* 免费额度只数非 fork 自建（对齐手机 countUser：fork 不占额度） */
    var owned = mine.filter(function (x) { return !x.originId; }).length;
    var left = isPro() ? 999 : Math.max(0, LIMIT_PROMPT - owned);
    var total = IMP.items.length;
    var can = Math.min(total, left);
    if (can <= 0) return toast(t('imp.limit', LIMIT_PROMPT));
    var src = IMP.src || '';
    var url = IMP.url || '';
    var single = total === 1;
    var ok = 0;
    for (var i = 0; i < can; i++) {
      var it = IMP.items[i];
      var rec = {
        id: (M && typeof M.id === 'function') ? M.id('p') : ('p' + Date.now() + '_' + i),
        title: it.title,
        content: it.content,
        type: it.type,
        tags: (it.tags || []).slice(),
        category: '未分类',
        targetModel: '通用',
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        useCount: 0,
        lastUsedAt: 0,
        fav: false,
        originId: '',
        originTitle: '',
        originContent: '',
        originSrc: src,
        originUrl: (single && url) ? url : '',
        varDefaults: {},
        varValues: {},
        prefsOn: true
      };
      try {
        if (M && typeof M.saveMine === 'function') {
          M.saveMine(rec, true);
        } else {
          var cur = selfPrompts();
          cur.unshift(rec);
          store.set(LS.prompts, cur);
        }
        ok++;
      } catch (e) { /* 单条失败不打断整批 */ }
    }
    toast(ok < total ? t('imp.partial', ok, total) : t('imp.done', ok));
    IMP.items = [];
    IMP.text = '';
    clearLinkSource();
    history.back();
  }

  /* ── 包装 SCREENS.import：在 2×2 入口卡下方插「链接导入」卡；原文框后插来源行 ── */
  var origImportScreen = SCREENS.import;
  SCREENS.import = function () {
    var html = origImportScreen();
    var card = linkCardHtml();
    if (html.indexOf('<input type="file" id="imFile"') >= 0) {
      html = html.replace('<input type="file" id="imFile"', function () {
        return card + '\n      <input type="file" id="imFile"';
      });
    } else if (html.indexOf('<div class="imp-editor">') >= 0) {
      html = html.replace('<div class="imp-editor">', function () {
        return card + '\n      <div class="imp-editor">';
      });
    }
    if (html.indexOf('</textarea>') >= 0) {
      html = html.replace('</textarea>', function () {
        return '</textarea>' + linkFromHtml();
      });
    }
    return html;
  };

  /* ── 包装 window.bindImport：先跑原绑定，再接链接卡/来源同步/导入接管 ── */
  var origBindImport = window.bindImport;
  window.bindImport = function () {
    if (typeof origBindImport === 'function') {
      try { origBindImport(); } catch (e) { }
    }
    var lk = document.getElementById('impLink');
    if (lk) lk.onclick = function () { openLinkModal(); };

    syncLinkFrom();

    /* 手改原文：保留链接来源（同一来源，导入后仍可在详情对照上游）；整段清空则清来源 */
    var ta = document.getElementById('imText');
    if (ta) {
      var origInput = ta.oninput;
      ta.oninput = function (e) {
        if (typeof origInput === 'function') origInput.call(this, e);
        if (!String(IMP.text || '').trim()) clearLinkSource();
        syncLinkFrom();
      };
    }

    /* 粘贴剪贴板 = 非链接路径：沿用原逻辑 + 成功时清来源 */
    var clip = document.getElementById('impClip');
    if (clip) clip.onclick = function () { pasteClipboard(); };

    /* 选文件 = 非链接路径：先清来源再走原逻辑（原逻辑会 render，来源行随之隐藏） */
    var fl = document.getElementById('imFile');
    if (fl) {
      var origFile = fl.onchange;
      fl.onchange = function (e) {
        clearLinkSource();
        if (typeof origFile === 'function') return origFile.call(this, e);
      };
    }

    /* 手动新建 = 非链接路径：导航前清来源（原逻辑仍走 goHash('library/edit/new')） */
    var manual = document.getElementById('impManual');
    if (manual) {
      var origManual = manual.onclick;
      manual.onclick = function (e) {
        clearLinkSource();
        if (typeof origManual === 'function') return origManual.call(this, e);
      };
    }

    /* 导入：接管 #imGo，补 originSrc/originUrl，导入完清来源 */
    var go = document.getElementById('imGo');
    if (go) go.onclick = function () { importWithOrigin(); };
  };

  /* ══════════════════════════════════════════════════════════════
   * ③ 组包导入：window.pickPackFile（Mine → 数据 → 导入组包）
   *   .json → MY.packParse（校验+条数）→ 确认 dlg → MY.packImport → toast（含 limited）→ render()
   * ══════════════════════════════════════════════════════════════ */
  function packItemCount(parsed) {
    if (Array.isArray(parsed)) return parsed.length;
    if (parsed && Array.isArray(parsed.items)) return parsed.items.length;
    if (parsed && typeof parsed.count === 'number') return parsed.count;
    return 0;
  }

  function handlePackText(text) {
    var M = myApi();
    if (!M || typeof M.packParse !== 'function' || typeof M.packImport !== 'function') {
      toast(t('pack.import.bad'));
      return;
    }
    var parsed = null;
    try { parsed = M.packParse(text); } catch (e) { parsed = null; }
    if (!parsed) { toast(t('pack.import.bad')); return; }
    var n = packItemCount(parsed);
    if (!(n > 0)) { toast(t('pack.import.bad')); return; }
    dlg(t('pack.import'), t('pack.import.confirm', n), t('pack.import'), t('common.cancel'), function () {
      var res = null;
      try { res = M.packImport(text); } catch (e) { res = null; }
      if (!res) { toast(t('pack.import.bad')); return; }
      var added = typeof res.added === 'number' ? res.added : 0;
      var limited = typeof res.limited === 'number' ? res.limited : 0;
      var msg = t('pack.import.done', added);
      if (limited > 0) msg += ' ' + t('pack.import.limited', limited);
      toast(msg);
      render();
    });
  }

  window.pickPackFile = function () {
    /* 隐藏 input 挂到 body 上，便于浏览器/自动化（CDP DOM.setFileInputFiles）定位 */
    var old = document.getElementById('packFileInput');
    if (old) old.remove();
    var input = document.createElement('input');
    input.id = 'packFileInput';
    input.type = 'file';
    input.accept = '.json,application/json';
    /* 不 display:none（部分浏览器/自动化对隐藏 input 的 click 支持差）；挪出视口 + 透明 */
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    input.style.top = '0';
    input.style.width = '1px';
    input.style.height = '1px';
    input.style.opacity = '0';
    document.body.appendChild(input);
    var cleanup = function () { try { input.remove(); } catch (e) { } };
    input.onchange = function () {
      var f = input.files && input.files[0];
      if (!f) { cleanup(); return; }
      var reader = new FileReader();
      reader.onload = function () {
        cleanup();
        handlePackText(String(reader.result || ''));
      };
      reader.onerror = function () { cleanup(); toast(t('pack.import.bad')); };
      reader.readAsText(f);
    };
    /* 不监听 cancel 就清理：无头浏览器/自动化设文件前可能触发 cancel，提前移除 input 会让设文件失败；
       用户取消选择时留着这个隐藏 input 无害，下次调用 pickPackFile 开头会先移除旧的。 */
    input.click();
  };
})();
