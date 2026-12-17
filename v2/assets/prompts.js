/* izyAether v2「纸与墨」· 卡片 / 变量 / 原版与我的版本 / 历史 / 回收站 / 分享码 / GitHub 导入
 * 依据：交接说明 §2.1、§3.4–3.5、§4.2、§5.1–5.6、§7。
 * 旧数据兼容：izy.prompts / izy.trash / izy.hidden_builtin / izy.usage / izy.bfav / izy.bvar / izy.pv
 */
(function () {
  'use strict';
  const V2 = window.V2;
  const LS = V2.LS;
  const store = V2.store;

  /* ══════════ 临时封面库（交接包 §4.1：正式 3D 物件 PNG 未随包提供，先用 emoji） ══════════ */
  const COVER_POOL = V2.COVER_POOL = [
    '✍️', '🎨', '📊', '🌀', '🎓', '🧪', '🧳', '📅', '👆', '🏋️',
    '🔍', '💡', '📄', '📚', '🧠', '🤖', '🐛', '⚙️', '💼', '✉️',
    '📈', '🌐', '🍳', '🧬', '📰', '💌', '🗣️', '🔬', '🧮', '🧩',
    '🪄', '📝', '🚀', '🧭', '🎯', '🎧', '🛠️', '🧵', '🔔', '🎼',
    '📖', '📍', '🎒', '💪', '🥗', '🏃', '💰', '🧘', '🌿', '📋',
    '🗂️', '✅', '📌', '📆', '📉', '📨', '🖌️', '🧑‍💻', '🛒', '🎬'
  ];
  /* 关键词顺序：具体的（健身、旅行、日历、Skill）排在泛词（计划、设计）前面，否则「健身计划」会配到周报图标 */
  const KEYWORD_COVERS = [
    [/改写|去 ?AI ?味|润色|改得像人/, ['✍️']],
    [/动画|动效|过渡|手势|跟手|弹簧|编排/, ['🌀', '👆', '🎼', '🪄']],
    [/健身|增肌|减脂|运动|跑步/, ['🏋️', '💪', '🥗', '🏃']],
    [/旅行|行程|旅游|路线/, ['🧳', '📍', '🎒', '🧭']],
    [/内容日历|日历|排期|选题|内容计划/, ['📅', '📆', '📌']],
    [/skill|Skill|生成器|工作流|SOP|清单/, ['🧪', '🧩', '⚙️', '🛠️', '📋']],
    [/代码|编程|开发|审查|调试|Bug|重构|测试|仓库|commit|git/i, ['🔍', '🐛', '⚙️', '🧑‍💻', '🛠️']],
    [/前端|界面|网页|UI|logo|海报|插画|设计/, ['🎨', '🖌️']],
    [/费曼|讲解|教学|学习|学会|课程|导师|老师|出题|考试/, ['🎓', '🧠', '📚', '💡']],
    [/论文|科研|文献|实验|审稿|学术|期刊/, ['📄', '🔬', '🧬', '📚']],
    [/邮件|简历|面试|求职|岗位|JD/, ['💌', '💼', '📨', '✉️']],
    [/翻译|英文|英语|日语|多语言/, ['🌐', '🗣️', '📖']],
    [/数据|统计|图表|可视化/, ['📈', '📉', '🧮', '📊']],
    [/食谱|做饭|理财|情绪|睡眠|健康|生活/, ['🍳', '💰', '🧘', '🌿', '🛒']],
    [/标题|文案|写作|文章|改写|笔记|公众号|小红书|故事|口播/, ['✍️', '💡', '📝', '📰', '📖']],
    [/周报|汇报|PPT|总结|计划|复盘|分析/, ['📊', '📈', '📋', '🎯']]
  ];
  const CAT_FALLBACK = {
    '写作': ['✍️', '📝', '📰', '💡', '💌', '📖'],
    '科研论文': ['🔬', '📄', '🧬', '📊', '🧪', '📚'],
    '改代码': ['📄', '🔍', '🐛', '⚙️', '🧪', '🛠️'],
    'AI 前沿': ['🤖', '🌀', '🧠', '💡', '🚀', '🧬'],
    '职场': ['💼', '📊', '📅', '✉️', '🎯', '📈'],
    '学习': ['🎓', '📚', '🧠', '💡', '📝', '🧭'],
    '生活': ['🧳', '🍳', '🏋️', '🌿', '🧘', '💰'],
    '翻译': ['🌐', '🗣️', '📖', '✉️'],
    '数据分析': ['📊', '📈', '🧮', '📉']
  };
  function coverIndexOf(emoji) {
    const i = COVER_POOL.indexOf(emoji);
    return i < 0 ? null : i;
  }
  V2.defaultCoverIndex = function (card) {
    /* 先只看标题；标题匹配不到再看简介和标签（简介里常有「代码」「测试」这类泛词） */
    const title = String((card && card.title) || '');
    const text = [title, card && card.note, card && (card.tags || []).join(' ')].join(' ');
    let hit = -1;
    for (let i = 0; i < KEYWORD_COVERS.length && hit < 0; i++) if (KEYWORD_COVERS[i][0].test(title)) hit = i;
    for (let i = 0; i < KEYWORD_COVERS.length && hit < 0; i++) if (KEYWORD_COVERS[i][0].test(text)) hit = i;
    const seed = V2.hash(String((card && card.id) || '') + '|' + title);
    const pick = function (list) {
      const arr = (list || []).filter(function (e) { return coverIndexOf(e) !== null; });
      return arr.length ? coverIndexOf(arr[seed % arr.length]) : null;
    };
    if (hit >= 0) {
      const ix = pick(KEYWORD_COVERS[hit][1]);
      if (ix !== null) return ix;
    }
    const fbIx = pick(CAT_FALLBACK[(card && card.category) || '']);
    if (fbIx !== null) return fbIx;
    const used = (card && card.useCount) || 0;
    return V2.hash(((card && card.id) || (card && card.title) || '') + '|' + (card && card.category) + '|' + used) % COVER_POOL.length;
  };
  V2.cardMeta = function (id) {
    const map = store.get(LS.cardmeta, {});
    return (map && typeof map === 'object' && map[id]) ? map[id] : {};
  };
  V2.patchCardMeta = function (id, patch) {
    const map = store.get(LS.cardmeta, {});
    const cur = (map && typeof map === 'object') ? map : {};
    cur[id] = Object.assign({}, cur[id] || {}, patch || {});
    store.set(LS.cardmeta, cur);
    return cur[id];
  };
  V2.coverIndex = function (card) {
    let key;
    if (card && !card.builtin && card.coverKey !== undefined) key = card.coverKey;
    if (key === undefined) key = V2.cardMeta(card && card.id).coverKey;
    if (typeof key === 'number' && isFinite(key)) {
      const n = COVER_POOL.length;
      return ((Math.round(key) % n) + n) % n;
    }
    if (typeof key === 'string' && key) {
      const ix = coverIndexOf(key);
      if (ix !== null) return ix;
      return V2.hash(key) % COVER_POOL.length;
    }
    return V2.defaultCoverIndex(card);
  };
  V2.coverEmoji = function (card) {
    return COVER_POOL[V2.coverIndex(card) % COVER_POOL.length];
  };
  /* 简约卡面的印章字：取标题第一个字（跳过空格和标点，英文转大写）；同一分类里每张卡也能区分开 */
  V2.monoChar = function (card) {
    const src = String((card && card.title) || (card && card.category) || '·');
    const m = src.replace(/^[\s\p{P}\p{S}]+/u, '');
    const ch = Array.from(m)[0] || '·';
    return ch.toUpperCase();
  };
  /* ══════════ 照片封面（内置 36 张 Unsplash 免费授权照片，统一调成暖调黑白；也可用自己的照片） ══════════ */
  const PHOTO_COUNTS = { write: 4, paper: 3, code: 3, ai: 3, work: 3, study: 1, life: 3, translate: 2, data: 3, travel: 2, fit: 2, design: 2, mail: 1, cal: 1, idea: 2, film: 1 };
  V2.PHOTO_FILES = [];
  Object.keys(PHOTO_COUNTS).forEach(function (k) { for (let i = 1; i <= PHOTO_COUNTS[k]; i++) V2.PHOTO_FILES.push(k + '-' + i); });
  /* 先看标题，再看简介/标签，最后按分类；顺序是「越具体越靠前」 */
  const PHOTO_RULES = [
    ['fit', /健身|运动|减脂|增肌|跑步|饮食/], ['travel', /旅行|行程|出行|攻略|旅游/],
    ['cal', /日历|日程|排期|计划表/], ['mail', /邮件|信件|email/i],
    ['translate', /翻译|双语|英译|中译|译文/], ['paper', /论文|科研|文献|学术|综述|审稿|摘要/],
    ['write', /改写|润色|文案|写作|作文|标题|公众号|文章|故事|小说|去 ?AI ?味|长文/],
    ['code', /代码|编程|前端|后端|调试|bug|测试|开发|API|SQL|正则|git|Skill/i],
    ['design', /设计|界面|UI|海报|排版|logo|配色/i], ['data', /数据|分析|表格|Excel|图表|统计|报表/i],
    ['film', /视频|拍摄|脚本|小红书|直播|播客|自媒体/], ['study', /学习|费曼|讲解|考试|复习|课程|教学|笔记/],
    ['work', /周报|职场|会议|汇报|PPT|简历|面试|OKR|项目|总结/i], ['idea', /灵感|点子|头脑风暴|创意|起名|命名/],
    ['ai', /AI|模型|提示词|Prompt|Agent|GPT|Claude/i], ['life', /生活|咖啡|菜谱|做饭|家务|购物|育儿|健康|睡眠/]
  ];
  const PHOTO_CAT = { '写作': 'write', '科研论文': 'paper', '改代码': 'code', 'AI 前沿': 'ai', '职场': 'work', '学习': 'study', '生活': 'life', '翻译': 'translate', '数据分析': 'data' };
  V2.photoUrl = function (file) { return 'assets/covers/' + (V2.photoTone() === 'mono' ? 'mono/' : '') + file + '.webp'; };
  V2.customPhoto = function (id) {
    const m = store.get(LS.photos, {});
    return (id && m && typeof m === 'object' && typeof m[id] === 'string' && /^data:image\//.test(m[id])) ? m[id] : '';
  };
  V2.photoAuto = function (card) {
    const title = String((card && card.title) || '');
    const text = [title, card && card.note, card && (card.tags || []).join(' ')].join(' ');
    let tag = '';
    for (let i = 0; i < PHOTO_RULES.length && !tag; i++) if (PHOTO_RULES[i][1].test(title)) tag = PHOTO_RULES[i][0];
    for (let i = 0; i < PHOTO_RULES.length && !tag; i++) if (PHOTO_RULES[i][1].test(text)) tag = PHOTO_RULES[i][0];
    if (!tag) tag = PHOTO_CAT[(card && card.category) || ''] || '';
    const seed = V2.hash(String((card && card.id) || '') + '|' + title);
    const pool = tag ? V2.PHOTO_FILES.filter(function (f) { return f.indexOf(tag + '-') === 0; }) : V2.PHOTO_FILES;
    return pool[seed % pool.length];
  };
  V2.photoFile = function (card) {
    const id = String((card && card.id) || '');
    const pick = id ? store.get(LS.photoPick, {})[id] : null;
    if (typeof pick === 'string' && V2.PHOTO_FILES.indexOf(pick) >= 0) return pick;
    return V2.photoAuto(card);
  };
  /* 卡面用的照片地址：自己上传的优先 */
  V2.photoFor = function (card) {
    const id = String((card && card.id) || '');
    return V2.customPhoto(id) || V2.photoUrl(V2.photoFile(card));
  };
  V2.setPhotoPick = function (id, file) {
    const m = store.get(LS.photoPick, {}); m[id] = file; store.set(LS.photoPick, m);
  };
  V2.setCustomPhoto = function (id, dataUrl) {
    const m = store.get(LS.photos, {});
    if (dataUrl) m[id] = dataUrl; else delete m[id];
    return store.set(LS.photos, m);
  };
  /* 照片卡面的背景：照片 + 底部压暗（标题可读）；照片没加载出来时露出材质色 */
  V2.photoBackground = function (card, fallback) {
    /* 放在 style="..." 里，所以 url 用单引号，并去掉可能破坏属性的字符 */
    const url = V2.photoFor(card).replace(/["'\\()<>]/g, '');
    return 'linear-gradient(180deg,rgba(10,9,8,.08) 0%,rgba(10,9,8,0) 38%,rgba(10,9,8,.55) 100%),url(\'' + url + '\') center/cover no-repeat,' + fallback;
  };
  /* 卡面图标：贴纸风格给 emoji；简约风格给细线圆环 + 衬线字。solid=true 时自带卡色底（放在纸面/空白处用） */
  V2.coverGlyph = function (card, solid) {
    const style = V2.cardStyle();
    if (style === 'sticker') return V2.esc(V2.coverEmoji(card));
    if (style === 'photo') {
      if (!solid) return '';
      return '<i class="mono photo" style="background:url(&quot;' + V2.esc(V2.photoFor(card).replace(/["\\()]/g, '')) + '&quot;) center/cover"></i>';
    }
    const bg = solid ? ' style="background:' + V2.cardGradient(card) + '"' : '';
    return '<i class="mono' + (solid ? ' solid' : '') + '"' + bg + '><b>' + V2.esc(V2.monoChar(card)) + '</b></i>';
  };
  V2.setCoverIndex = function (card, idx) {
    const n = COVER_POOL.length;
    idx = ((Math.round(Number(idx) || 0) % n) + n) % n;
    if (!card) return idx;
    if (card.builtin) {
      V2.patchCardMeta(card.id, { coverKey: idx });
    } else {
      const list = V2.selfPrompts();
      for (let i = 0; i < list.length; i++) {
        if (String(list[i].id) === String(card.id)) {
          list[i].coverKey = idx;
          list[i].updatedAt = Date.now();
          store.set(LS.prompts, list);
          card.coverKey = idx;
          break;
        }
      }
      V2.patchCardMeta(card.id, { coverKey: idx });
    }
    return idx;
  };
  V2.nextCover = function (card) {
    const nxt = (V2.coverIndex(card) + 1) % COVER_POOL.length;
    V2.setCoverIndex(card, nxt);
    return COVER_POOL[nxt];
  };


  /* 卡面底色：分类色优先；未分类/未知分类轮流用 3 个自建分类色（§3.5） */
  V2.cardGradient = function (card, index) {
    const cat = card && card.category ? card.category : '';
    const known = !!(V2.CAT_COLORS[cat]) || (cat && V2.customCats().indexOf(cat) >= 0);
    if (V2.cardStyle() === 'photo') {
      const c = cat && cat !== '未分类' && known ? V2.catColor(cat) : V2.customColors()[V2.hash((card && card.title) || (card && card.id) || 'uncat') % 3];
      return V2.photoBackground(card, c);
    }
    if (cat && cat !== '未分类' && known) return V2.catGradient(cat);
    const pal = V2.customColors();
    const ix = (index === undefined || index === null) ? (V2.hash((card && card.title) || (card && card.id) || 'uncat') % pal.length) : (Math.abs(Number(index)) % pal.length);
    if (V2.cardStyle() !== 'sticker') return V2.materialGradient(pal[ix]);
    return 'linear-gradient(160deg,' + pal[ix] + ',' + pal[ix] + 'cc),' + V2.solidUnder(pal[ix]);
  };

  /* ══════════ 卡片集合（内置 + 自建/我的版） ══════════ */
  V2.builtinRaw = function () { return (V2.data && Array.isArray(V2.data.builtinPrompts)) ? V2.data.builtinPrompts : []; };
  V2.selfPrompts = function () {
    const list = store.get(LS.prompts, []);
    return Array.isArray(list) ? list.filter(function (x) { return x && typeof x === 'object'; }) : [];
  };
  V2.hiddenBuiltins = function () {
    const h = store.get(LS.hidden, []);
    return Array.isArray(h) ? h.filter(function (x) { return typeof x === 'string'; }) : [];
  };
  V2.usageMap = function () {
    const u = store.get(LS.usage, {});
    return (u && typeof u === 'object' && !Array.isArray(u)) ? u : {};
  };
  V2.bfavList = function () {
    const b = store.get(LS.bfav, []);
    return Array.isArray(b) ? b : [];
  };
  function normalizeType(t) { return t === 'skill' ? 'skill' : 'prompt'; }
  V2.typeLabel = function (p) { return normalizeType(p && p.type) === 'skill' ? 'SKILL' : 'PROMPT'; };
  V2.typeLabelCn = function (p) { return normalizeType(p && p.type) === 'skill' ? 'Skill' : 'Prompt'; };

  V2.decorateBuiltin = function (b) {
    const id = b.id || ('b_' + b.title);
    const u = V2.usageMap()[id] || {};
    const fav = V2.bfavList().indexOf(id) >= 0;
    return Object.assign({}, b, {
      id: id, builtin: true, type: normalizeType(b.type), category: b.category || '未分类',
      tags: Array.isArray(b.tags) ? b.tags : [], targetModel: b.targetModel || '通用',
      note: b.note || '', source: b.source || '', sourceUrl: b.sourceUrl || '', srcLabel: b.srcLabel || '',
      useCount: typeof u.n === 'number' ? u.n : 0,
      lastUsedAt: typeof u.t === 'number' ? u.t : 0,
      fav: fav, originId: '', originTitle: '', originContent: '', originSrc: '', originUrl: '',
      coverKey: V2.cardMeta(id).coverKey, pinned: !!V2.cardMeta(id).pinned,
      pinnedAt: V2.cardMeta(id).pinnedAt || 0
    });
  };
  V2.decorateSelf = function (r) {
    const out = Object.assign({}, r, {
      id: r.id || V2.uid('p'), builtin: false, type: normalizeType(r.type),
      category: r.category || '未分类',
      tags: Array.isArray(r.tags) ? r.tags : [],
      targetModel: r.targetModel || '通用',
      note: r.note || '',
      useCount: typeof r.useCount === 'number' ? r.useCount : 0,
      lastUsedAt: (typeof r.lastUsedAt === 'number') ? r.lastUsedAt : (typeof r.lastUsed === 'number' ? r.lastUsed : 0),
      fav: r.fav === true, originId: r.originId || '',
      originTitle: typeof r.originTitle === 'string' ? r.originTitle : '',
      originContent: typeof r.originContent === 'string' ? r.originContent : '',
      originSrc: typeof r.originSrc === 'string' ? r.originSrc : '',
      originUrl: typeof r.originUrl === 'string' ? r.originUrl : '',
      source: typeof r.source === 'string' ? r.source : '',
      sourceUrl: typeof r.sourceUrl === 'string' ? r.sourceUrl : '',
      srcLabel: typeof r.srcLabel === 'string' ? r.srcLabel : '',
      version: typeof r.version === 'number' ? r.version : 1,
      pinned: r.pinned === true || r.pinned === 1,
      pinnedAt: typeof r.pinnedAt === 'number' ? r.pinnedAt : 0
    });
    if (out.lastUsedAt && !r.lastUsed) out.lastUsed = out.lastUsedAt;
    return out;
  };

  /* 全量列表（含内置去重：有 fork 时隐藏内置原行；顺序沿用 defaultOrder，fork 占原位置） */
  V2.allPrompts = function () {
    const hidden = V2.hiddenBuiltins();
    const self = V2.selfPrompts();
    const forkByOrigin = {};
    self.forEach(function (x) {
      if (x && x.originId) forkByOrigin[String(x.originId)] = x;
    });
    const builtinById = {};
    V2.builtinRaw().forEach(function (b) { if (b && b.id) builtinById[b.id] = b; });
    const rec = (V2.data && Array.isArray(V2.data.defaultRecommend)) ? V2.data.defaultRecommend : [];
    const def = (V2.data && Array.isArray(V2.data.defaultOrder)) ? V2.data.defaultOrder : [];
    const order = [];
    const orderSeen = {};
    rec.concat(def).forEach(function (id) { if (!orderSeen[id]) { orderSeen[id] = 1; order.push(id); } });
    const seen = {};
    const out = [];
    const pushBuiltin = function (b) {
      if (!b || seen[String(b.id)]) return;
      seen[String(b.id)] = 1;
      if (hidden.indexOf(b.id) >= 0) return;
      const fork = forkByOrigin[String(b.id)];
      if (fork) {
        seen['s_' + String(fork.id)] = 1;
        out.push(V2.decorateSelf(fork));
      } else {
        out.push(V2.decorateBuiltin(b));
      }
    };
    order.forEach(function (id) { if (builtinById[id]) pushBuiltin(builtinById[id]); });
    Object.keys(builtinById).forEach(function (id) { pushBuiltin(builtinById[id]); });
    const selfOut = [];
    self.forEach(function (x) {
      if (x && x.originId && forkByOrigin[String(x.originId)] === x) {
        if (!seen['s_' + String(x.id)] && !seen[String(x.id)]) {
          /* origin 指向的内置不存在时，仍按自建显示 */
          seen['s_' + String(x.id)] = 1;
          selfOut.push(V2.decorateSelf(x));
        }
        return;
      }
      if (seen[String(x.id)] || seen['s_' + String(x.id)]) return;
      seen['s_' + String(x.id)] = 1;
      selfOut.push(V2.decorateSelf(x));
    });
    selfOut.sort(function (a, b) { return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0); });
    return out.concat(selfOut);
  };

  V2.cardById = function (id, opts) {
    opts = opts || {};
    const want = String(id == null ? '' : id);
    if (!want) return null;
    const self = V2.selfPrompts();
    for (let i = 0; i < self.length; i++) {
      if (String(self[i].id) === want) return V2.decorateSelf(self[i]);
    }
    const hidden = opts.includeHidden ? [] : V2.hiddenBuiltins();
    const b = V2.builtinRaw().filter(function (x) { return String(x.id) === want; })[0];
    /* 旧深链 / 内置 id：已被我的版 fork 接管时，返回我的版（与卡库去重口径一致） */
    if (b) {
      const fork = self.filter(function (x) { return String(x.originId) === want; })[0];
      if (fork) return V2.decorateSelf(fork);
      if (hidden.indexOf(b.id) < 0) return V2.decorateBuiltin(b);
    }
    return null;
  };

  V2.libraryList = function () { return V2.allPrompts(); };

  /* ══════════ 原版 / 我的版本 ══════════ */
  V2.originOf = function (card) {
    if (!card) return { title: '', content: '' };
    if (card.builtin) return { title: card.title || '', content: card.content || '' };
    const o = (card.original && typeof card.original === 'object') ? card.original : null;
    let title = o && typeof o.title === 'string' ? o.title : '';
    let content = o && typeof o.content === 'string' ? o.content : '';
    if (!title && typeof card.originTitle === 'string' && card.originTitle) title = card.originTitle;
    if (!content && typeof card.originContent === 'string' && card.originContent) content = card.originContent;
    return { title: title || card.title || '', content: content || card.content || '' };
  };
  V2.isEdited = function (card) {
    if (!card || card.builtin) return false;
    const o = V2.originOf(card);
    return (o.title !== (card.title || '')) || (o.content !== (card.content || ''));
  };
  V2.versionOf = function (card) {
    if (!card || card.builtin) return 1;
    const hist = V2.historyOf(card.id);
    if (typeof card.version === 'number' && card.version > 0) return card.version;
    const edited = V2.isEdited(card);
    if (!edited) return 1;
    return hist.length > 1 ? hist.length + 1 : 2;
  };
  V2.sourceLabel = function (card) {
    if (!card) return '';
    if (card.builtin) return card.srcLabel || (card.source ? String(card.source).replace(/^改编自\s*/, '') : 'izyAether 原创');
    if (card.originSrc) return card.originSrc;
    if (card.srcLabel) return card.srcLabel;
    if (card.source) return String(card.source).replace(/^改编自\s*/, '');
    if (card.originId) {
      const b = V2.builtinRaw().filter(function (x) { return x.id === card.originId; })[0];
      if (b) return b.srcLabel || (b.source || '').replace(/^改编自\s*/, '') || 'izyAether 原创';
    }
    return card.importedFrom ? '分享码' : '我的卡';
  };
  V2.sourceLine = function (card) {
    const s = V2.sourceLabel(card);
    if (!s) return '';
    return s.indexOf('来自 ') === 0 ? s : ('来自 ' + s);
  };
  V2.isOrig = function (card) { return !card || card.builtin; };

  /* 内置卡编辑：基于它创建一份“我的版”记录（不覆盖 builtin） */
  V2.forkRecord = function (card, patch) {
    const o = V2.originOf(card);
    const now = Date.now();
    let originId = card.originId || '';
    let originTitle = card.originTitle || '';
    let originContent = card.originContent || '';
    let originSrc = card.originSrc || '';
    let originUrl = card.originUrl || '';
    if (card.builtin) {
      originId = card.id;
      originTitle = card.title;
      originContent = card.content;
      originSrc = V2.sourceLabel(card);
      originUrl = card.sourceUrl || '';
    } else if (!card.originContent) {
      originTitle = o.title; originContent = o.content;
      originSrc = originSrc || V2.sourceLabel(card);
    }
    const rec = {
      id: V2.uid('p'),
      title: card.title, content: card.content,
      type: normalizeType(card.type), category: card.category || '未分类',
      tags: V2.clone(card.tags || []), targetModel: card.targetModel || '通用', note: card.note || '',
      source: card.source || '', sourceUrl: card.sourceUrl || '', srcLabel: card.srcLabel || '',
      builtin: false, originId: originId, originTitle: originTitle, originContent: originContent,
      originSrc: originSrc, originUrl: originUrl,
      original: { title: originTitle || card.title, content: originContent || card.content, note: card.note || '', category: card.category || '未分类', type: normalizeType(card.type) },
      mine: null,
      version: 1,
      useCount: card.useCount || 0, lastUsedAt: card.lastUsedAt || 0, fav: card.fav === true,
      createdAt: now, updatedAt: now,
      varValues: V2.clone(card.varValues || {}), varDefaults: V2.clone(card.varDefaults || {}), prefsOn: V2.prefsOn(card),
      coverKey: V2.coverIndex(card), pinned: card.pinned === true, pinnedAt: card.pinnedAt || 0,
      importedFrom: card.importedFrom || '', ghRepo: card.ghRepo || ''
    };
    /* 内置条目的变量记忆：fork 时带到我的版，避免用户填的值消失 */
    if (card.builtin) {
      try { rec.varValues = V2.clone(V2.savedVars(card)); } catch (e) { /* ignore */ }
    }
    if (patch) Object.keys(patch).forEach(function (k) { rec[k] = patch[k]; });
    return rec;
  };
  V2.saveMine = function (rec, opts) {
    if (!rec || typeof rec !== 'object') return null;
    const list = V2.selfPrompts();
    let idx = -1;
    if (rec.id) for (let i = 0; i < list.length; i++) if (String(list[i].id) === String(rec.id)) { idx = i; break; }
    const now = Date.now();
    const out = idx >= 0 ? Object.assign({}, list[idx]) : {};
    Object.keys(rec).forEach(function (k) { if (rec[k] !== undefined) out[k] = rec[k]; });
    if (!out.id) out.id = V2.uid('p');
    out.builtin = false;
    out.title = String(out.title == null ? '' : out.title);
    out.content = String(out.content == null ? '' : out.content);
    out.type = normalizeType(out.type);
    out.category = out.category || '未分类';
    out.tags = Array.isArray(out.tags) ? out.tags : [];
    out.targetModel = out.targetModel || '通用';
    out.note = String(out.note || '');
    out.originTitle = out.originTitle != null ? String(out.originTitle) : out.title;
    out.originContent = out.originContent != null ? String(out.originContent) : out.content;
    if (!out.original || typeof out.original !== 'object') {
      out.original = { title: out.originTitle, content: out.originContent, note: out.note, category: out.category, type: out.type };
    }
    if (out.mine === undefined) out.mine = null;
    out.version = typeof out.version === 'number' && out.version > 0 ? out.version : 1;
    out.updatedAt = now;
    if (!out.createdAt) out.createdAt = now;
    out.useCount = typeof out.useCount === 'number' ? out.useCount : 0;
    out.lastUsedAt = typeof out.lastUsedAt === 'number' ? out.lastUsedAt : 0;
    out.coverKey = typeof out.coverKey === 'number' ? out.coverKey : V2.coverIndex(out);
    if (idx >= 0) list[idx] = out; else list.unshift(out);
    store.set(LS.prompts, list);
    return out;
  };
  V2.deleteRecord = function (id) {
    const list = V2.selfPrompts().filter(function (x) { return String(x.id) !== String(id); });
    store.set(LS.prompts, list);
  };

  /* ══════════ 变量解析 / 渲染 / 记忆 ══════════ */
  V2.parseVars = function (content) {
    const out = [];
    const re = /\{\{([^{}]+)\}\}/g;
    let m;
    const s = String(content || '');
    while ((m = re.exec(s)) !== null) {
      const v = m[1].trim();
      if (v && out.indexOf(v) < 0) out.push(v);
    }
    return out;
  };
  V2.varOptions = function (content, name) {
    const s = String(content || '');
    const reName = String(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp('\\{\\{\\s*' + reName + '\\s*\\}\\}\\s*(?:（|\\()\\s*(?:如|例如|比如)[：:]?\\s*([^）)]+)', 'g');
    const m = re.exec(s);
    if (!m) return null;
    const parts = String(m[1]).split(/[、,，/／|；;]/).map(function (x) { return x.trim().replace(/[。.!！?？]+$/, ''); }).filter(function (x) { return x && x.length <= 24; });
    const uniq = [];
    parts.forEach(function (x) { if (uniq.indexOf(x) < 0) uniq.push(x); });
    return uniq.length >= 2 && uniq.length <= 12 ? uniq : null;
  };
  V2.isLongVar = function (name) {
    return /(原文|内容|文本|文章|论文|简历|代码|报错|材料|数据|记录|摘抄|描述|情况|问题|需求|段落|话术|面试|JD|经历|故事|笔记|摘录|细节|背景|目标|计划|大纲|清单|原句|句子|全文|上下文|资料|素材|想法|观点|过程|示例|案例|经历)/i.test(String(name || ''));
  };
  V2.savedVars = function (card) {
    if (!card) return {};
    if (card.builtin) {
      const b = store.get(LS.bvar, {});
      const rec = b && b[card.id];
      return (rec && rec.values && typeof rec.values === 'object') ? V2.clone(rec.values) : {};
    }
    if (card.originId) {
      /* 旧数据的 fork 可能只有 varValues；同时兼容 izy.bvar[originId]（不混写） */
      return V2.clone(card.varValues || {});
    }
    return V2.clone(card.varValues || {});
  };
  V2.saveVars = function (card, values) {
    if (!card) return;
    const vals = values && typeof values === 'object' ? values : {};
    if (card.builtin) {
      const b = store.get(LS.bvar, {});
      const map = (b && typeof b === 'object') ? b : {};
      map[card.id] = Object.assign({}, map[card.id] || {}, { values: V2.clone(vals) });
      store.set(LS.bvar, map);
      return;
    }
    const list = V2.selfPrompts();
    for (let i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(card.id)) {
        list[i].varValues = V2.clone(vals);
        store.set(LS.prompts, list);
        break;
      }
    }
  };
  V2.valuesFor = function (card) {
    const stored = V2.savedVars(card);
    const vars = V2.parseVars(card && card.content);
    const out = {};
    vars.forEach(function (v) {
      if (stored[v] !== undefined && stored[v] !== null) { out[v] = stored[v]; return; }
      const opts = V2.varOptions(card.content, v);
      out[v] = opts ? opts[0] : '';
    });
    return out;
  };
  V2.renderWithVars = function (content, values, opts) {
    opts = opts || {};
    const vals = values || {};
    const plain = !!opts.plain;
    const s = String(content || '');
    const re = /\{\{([^{}]+)\}\}/g;
    let out = '', idx = 0, m;
    while ((m = re.exec(s)) !== null) {
      const lit = s.slice(idx, m.index);
      out += plain ? lit : V2.esc(lit);
      const name = m[1].trim();
      const v = vals[name];
      if (v === undefined || v === null || String(v).length === 0) {
        out += plain ? m[0] : '<span class="var-miss">' + V2.esc(m[0]) + '</span>';
      } else {
        out += plain ? String(v) : '<span class="fill">' + V2.esc(v) + '</span>';
      }
      idx = re.lastIndex;
    }
    out += plain ? s.slice(idx) : V2.esc(s.slice(idx));
    return out;
  };
  V2.escapeVarText = function (s) { return V2.esc(s); };

  /* 统计「会改的毛病」：找“常见毛病”下的列表；算不出回退字数 */
  V2.statOfCard = function (card) {
    const vars = V2.parseVars(card && card.content);
    const content = String((card && card.content) || '');
    const lines = content.split('\n');
    let bad = 0;
    for (let i = 0; i < lines.length; i++) {
      if (/常见毛病|常见问题/.test(lines[i])) {
        for (let j = i + 1; j < lines.length; j++) {
          const s = lines[j].trim();
          if (s === '') { if (bad > 0) break; continue; }
          if (/^[-*•·]\s+/.test(s)) { bad++; continue; }
          if (/^#{1,6}\s+/.test(s) || /^[^\s]/.test(s)) break;
        }
        break;
      }
    }
    return { vars: vars.length, bad: bad, chars: content.replace(/\s/g, '').length };
  };

  /* ══════════ 使用次数 / 置顶 / 收藏（兼容旧口径） ══════════ */
  V2.markUsed = function (card) {
    if (!card) return 0;
    const now = Date.now();
    if (card.builtin) {
      const use = V2.usageMap();
      const u = use[card.id] || { n: 0, t: 0 };
      u.n = (Number(u.n) || 0) + 1; u.t = now;
      use[card.id] = u;
      store.set(LS.usage, use);
      return u.n;
    }
    const list = V2.selfPrompts();
    for (let i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(card.id)) {
        list[i].useCount = (Number(list[i].useCount) || 0) + 1;
        list[i].lastUsedAt = now; list[i].lastUsed = now;
        store.set(LS.prompts, list);
        return list[i].useCount;
      }
    }
    return 0;
  };
  V2.setPinned = function (card, on) {
    if (!card) return;
    const now = Date.now();
    if (card.builtin) {
      V2.patchCardMeta(card.id, { pinned: !!on, pinnedAt: on ? now : 0 });
      return;
    }
    const list = V2.selfPrompts();
    for (let i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(card.id)) {
        list[i].pinned = !!on; list[i].pinnedAt = on ? now : 0;
        store.set(LS.prompts, list);
        break;
      }
    }
    V2.patchCardMeta(card.id, { pinned: !!on, pinnedAt: on ? now : 0 });
  };
  V2.setFav = function (card, on) {
    if (!card) return;
    card.fav = !!on;
    if (card.builtin) {
      const list = V2.bfavList().filter(function (x) { return typeof x === 'string'; });
      const i = list.indexOf(card.id);
      if (!!on && i < 0) list.push(card.id);
      if (!on && i >= 0) list.splice(i, 1);
      store.set(LS.bfav, list);
      return;
    }
    const list = V2.selfPrompts();
    for (let i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(card.id)) {
        list[i].fav = !!on;
        store.set(LS.prompts, list);
        break;
      }
    }
  };
  V2.homeRing = function (max) {
    const N = max || 12;
    const all = V2.allPrompts();
    const pinned = all.filter(function (x) { return x.pinned; }).sort(function (a, b) { return (b.pinnedAt || 0) - (a.pinnedAt || 0); });
    /* 自己新建、7 天内、还没用过的卡自动上桌面（最多 4 张；导入的不算，免得一次导入占满） */
    const WEEK = 7 * 86400000, now = Date.now();
    const fresh = all.filter(function (x) {
      return !x.pinned && !x.builtin && !x.importedFrom && !x.ghRepo && !(x.useCount > 0) && x.createdAt && now - x.createdAt < WEEK;
    }).sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }).slice(0, 4);
    const rest = all.filter(function (x) { return !x.pinned; }).sort(function (a, b) {
      const ua = a.useCount || 0, ub = b.useCount || 0;
      if (ub !== ua) return ub - ua;
      return (b.lastUsedAt || 0) - (a.lastUsedAt || 0);
    });
    /* 没用过的卡按分类轮流取（第一次打开时各类都有，不会一半是写作） */
    const used = rest.filter(function (x) { return (x.useCount || 0) > 0 || (x.lastUsedAt || 0) > 0; });
    const byCat = {}, cats = [];
    rest.forEach(function (x) {
      if ((x.useCount || 0) > 0 || (x.lastUsedAt || 0) > 0) return;
      const c = x.category || '未分类';
      if (!byCat[c]) { byCat[c] = []; cats.push(c); }
      byCat[c].push(x);
    });
    const mixed = [];
    for (let r = 0, more = true; more; r++) {
      more = false;
      cats.forEach(function (c) { if (byCat[c][r]) { mixed.push(byCat[c][r]); more = true; } });
    }
    const out = pinned.concat(fresh, used, mixed);
    const seen = {};
    const ring = [];
    out.forEach(function (x) { if (ring.length < N && !seen[x.id]) { seen[x.id] = 1; ring.push(x); } });
    all.forEach(function (x) { if (ring.length < N && !seen[x.id]) { seen[x.id] = 1; ring.push(x); } });
    return ring;
  };

  /* 桌面「接着用」：最近用过的一张；从没用过时给「今日一张」（内置卡按日期轮换，同一天固定） */
  V2.homeNext = function () {
    const all = V2.allPrompts();
    let last = null;
    all.forEach(function (x) { if ((x.lastUsedAt || 0) > 0 && (!last || x.lastUsedAt > last.lastUsedAt)) last = x; });
    if (last) return { card: last, label: '接着用' };
    const pool = all.filter(function (x) { return x.builtin; });
    if (!pool.length) return all.length ? { card: all[0], label: '今日一张' } : null;
    const d = new Date(); const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    return { card: pool[(day * 7) % pool.length], label: '今日一张' };
  };

  /* ══════════ 历史版本（izy.pv） ══════════ */
  V2.historyMap = function () {
    const pv = store.get(LS.pv, {});
    return (pv && typeof pv === 'object' && !Array.isArray(pv)) ? pv : {};
  };
  V2.historyOf = function (id) {
    const arr = V2.historyMap()[String(id)];
    return Array.isArray(arr) ? arr : [];
  };
  V2.addHistory = function (rec, kind) {
    if (!rec || !rec.id) return;
    const pv = V2.historyMap();
    const arr = Array.isArray(pv[rec.id]) ? pv[rec.id].slice() : [];
    arr.unshift({
      id: V2.uid('v'), title: rec.title || '', content: rec.content || '',
      note: rec.note || '', kind: kind || 'save', createdAt: Date.now(),
      meta: {
        type: normalizeType(rec.type), category: rec.category || '',
        tags: V2.clone(rec.tags || []), targetModel: rec.targetModel || '通用',
        varDefaults: V2.clone(rec.varDefaults || {})
      }
    });
    pv[rec.id] = arr.slice(0, 30);
    store.set(LS.pv, pv);
  };

  /* ══════════ 回收站（7 天） ══════════ */
  V2.TRASH_DAYS = 7;
  V2.trashRaw = function () {
    const t = store.get(LS.trash, []);
    return Array.isArray(t) ? t : [];
  };
  V2.trashSweep = function () {
    const all = V2.trashRaw();
    const now = Date.now();
    const live = all.filter(function (p) { return p && now - (p.deletedAt || 0) < V2.TRASH_DAYS * 864e5; });
    if (live.length !== all.length) store.set(LS.trash, live);
    return { all: all.length, swept: all.length - live.length, live: live };
  };
  V2.trashCount = function () {
    const now = Date.now();
    return V2.trashRaw().filter(function (p) { return p && now - (p.deletedAt || 0) < V2.TRASH_DAYS * 864e5; }).length;
  };
  V2.moveToTrash = function (card) {
    if (!card) return false;
    const now = Date.now();
    const trash = V2.trashRaw();
    if (card.builtin) {
      const hidden = V2.hiddenBuiltins();
      if (hidden.indexOf(card.id) < 0) { hidden.push(card.id); store.set(LS.hidden, hidden); }
      if (!trash.some(function (x) { return x && x.builtin && String(x.id) === String(card.id); })) {
        const copy = V2.clone(card); copy.builtin = true; copy.deletedAt = now; copy._deletedKind = 'builtin';
        trash.unshift(copy);
      }
      store.set(LS.trash, trash);
      return true;
    }
    const list = V2.selfPrompts();
    const idx = list.findIndex(function (x) { return String(x.id) === String(card.id); });
    if (idx < 0) return false;
    const rec = Object.assign({}, list[idx], { deletedAt: now, _deletedKind: 'self' });
    list.splice(idx, 1);
    store.set(LS.prompts, list);
    if (!trash.some(function (x) { return x && !x.builtin && String(x.id) === String(rec.id); })) trash.unshift(rec);
    store.set(LS.trash, trash);
    /* fork 删除后，原内置卡片现在可见（旧的 allPrompts 去重逻辑） */
    return true;
  };
  V2.restoreTrash = function (id) {
    const trash = V2.trashRaw();
    const item = trash.filter(function (x) { return x && String(x.id) === String(id); })[0];
    if (!item) return false;
    if (item.builtin) {
      const hidden = V2.hiddenBuiltins().filter(function (x) { return x !== String(item.id); });
      store.set(LS.hidden, hidden);
    } else {
      const rec = Object.assign({}, item);
      delete rec.deletedAt; delete rec._deletedKind;
      const list = V2.selfPrompts();
      if (!list.some(function (x) { return String(x.id) === String(rec.id); })) list.unshift(rec);
      store.set(LS.prompts, list);
    }
    store.set(LS.trash, trash.filter(function (x) { return !(x && String(x.id) === String(id)); }));
    return true;
  };
  V2.purgeTrash = function (id) {
    const trash = V2.trashRaw();
    store.set(LS.trash, trash.filter(function (x) { return !(x && String(x.id) === String(id)); }));
  };
  V2.emptyTrash = function () { store.set(LS.trash, []); };

  /* ══════════ 搜索（关键词 / 一句话推荐） ══════════ */
  V2.haystack = function (p) {
    return [(p.title || ''), (p.note || ''), (p.category || ''), (p.tags || []).join(' '),
      (p.content || '').replace(/\{\{|\}\}/g, ' '), V2.parseVars(p.content).join(' ')].join(' ').toLowerCase();
  };
  V2.searchList = function (list, query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return list.slice();
    const terms = q.split(/\s+|[,，、;；]+/).filter(Boolean);
    return list.filter(function (p) {
      const hay = V2.haystack(p);
      return terms.every(function (t) { return hay.indexOf(t) >= 0; });
    });
  };
  V2.synonyms = function () {
    return (V2.extra && Array.isArray(V2.extra.synonymGroups)) ? V2.extra.synonymGroups : [];
  };
  V2.recommend = function (query, list) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return [];
    list = list || V2.allPrompts();
    const terms = q.split(/\s+|[,，、;；。！？!?]+/).filter(Boolean);
    const grams = [];
    const add = function (s, w) { if (s && s.length > 1 && grams.indexOf(s) < 0) grams.push(s); };
    terms.forEach(function (t) { add(t, 4); });
    V2.synonyms().forEach(function (grp) {
      if (!Array.isArray(grp)) return;
      if (grp.some(function (w) { return q.indexOf(String(w).toLowerCase()) >= 0; })) {
        grp.forEach(function (w) { add(String(w).toLowerCase(), 3); });
      }
    });
    /* 中文按二元组拆（“帮我把这段话改得像人写的”→“话改”“改得”“人写”等） */
    const compact = q.replace(/[，。！？、,.!?"'“”‘’\s]/g, '');
    for (let i = 0; i < compact.length - 1; i++) {
      const bg = compact.substring(i, i + 2);
      if (['帮我', '我把', '把这', '这段', '段话', '可以', '一个', '一下', '怎么', '什么', '这个', '那个', '我想', '要一'].indexOf(bg) >= 0) continue;
      add(bg, 1);
    }
    const meaningful = ['改', '写', '译', '算', '查', '学', '讲', '练', '画', '做', '读', '看', '查', '列', '拆', '审'];
    const scored = [];
    list.forEach(function (p) {
      const title = String(p.title || '').toLowerCase();
      const note = String(p.note || '').toLowerCase();
      const tags = (p.tags || []).join(' ').toLowerCase();
      const cat = String(p.category || '').toLowerCase();
      const content = String(p.content || '').toLowerCase();
      let score = 0;
      grams.forEach(function (g) {
        if (title.indexOf(g) >= 0) score += 6;
        if ((p.tags || []).join(' ').toLowerCase().indexOf(g) >= 0) score += 3;
        if (note.indexOf(g) >= 0) score += 2;
        if (cat.indexOf(g) >= 0) score += 4;
        if (content.indexOf(g) >= 0) score += 1;
      });
      meaningful.forEach(function (ch) { if (title.indexOf(ch) >= 0 && q.indexOf(ch) >= 0) score += 2; });
      if (p.useCount) score += Math.min(3, p.useCount) * 0.2;
      if (score > 0) scored.push({ p: p, s: score });
    });
    scored.sort(function (a, b) {
      if (b.s !== a.s) return b.s - a.s;
      return (b.p.useCount || 0) - (a.p.useCount || 0);
    });
    return scored.slice(0, 8).map(function (x) { return x.p; });
  };

  /* ══════════ 分享码（与 App / 旧站互通：izy://p/<base64url(JSON)>） ══════════ */
  function b64urlEncode(str) {
    let bin = '';
    try {
      const bytes = new TextEncoder().encode(String(str));
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (e) {
      return btoa(unescape(encodeURIComponent(String(str)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
  }
  function b64urlDecode(s) {
    let b = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) b += '=';
    const bin = atob(b);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    try { return new TextDecoder().decode(bytes); }
    catch (e) { return decodeURIComponent(escape(bin)); }
  }
  V2.packCode = function (card) {
    if (!card) return '';
    const o = {
      v: 1, t: card.title || '', c: card.content || '',
      y: normalizeType(card.type), g: V2.clone(card.tags || []),
      m: card.targetModel || '', n: card.note || '', k: card.category || ''
    };
    try { return 'izy://p/' + b64urlEncode(JSON.stringify(o)); } catch (e) { return ''; }
  };
  V2.unpackCode = function (text) {
    const pre = 'izy://p/';
    const i = String(text || '').indexOf(pre);
    if (i < 0) return null;
    let j = i + pre.length;
    while (j < text.length && /[A-Za-z0-9\-_]/.test(text.charAt(j))) j++;
    try {
      const o = JSON.parse(b64urlDecode(text.slice(i + pre.length, j)));
      return {
        title: o.t || '', content: o.c || '', type: o.y === 'skill' ? 'skill' : 'prompt',
        tags: Array.isArray(o.g) ? o.g : [], targetModel: o.m || '', note: o.n || '', category: o.k || ''
      };
    } catch (e) { return null; }
  };
  V2.importCode = function (text) {
    const obj = V2.unpackCode(text);
    if (!obj || !String(obj.content || '').trim()) return null;
    const now = Date.now();
    const title = String(obj.title || '未命名').trim() || '未命名';
    const content = String(obj.content);
    const rec = {
      id: V2.uid('p'), title: title, content: content,
      type: obj.type === 'skill' ? 'skill' : 'prompt',
      category: obj.category || '未分类', tags: obj.tags || [],
      targetModel: obj.targetModel || '通用', note: obj.note || '',
      source: '分享码', sourceUrl: '', srcLabel: '',
      builtin: false, originId: '', originTitle: title, originContent: content,
      originSrc: '分享码', originUrl: '',
      original: { title: title, content: content, note: obj.note || '', category: obj.category || '未分类', type: obj.type === 'skill' ? 'skill' : 'prompt' },
      mine: null, version: 1, useCount: 0, lastUsedAt: 0, fav: false,
      createdAt: now, updatedAt: now, varValues: {}, varDefaults: {}, prefsOn: true,
      coverKey: V2.defaultCoverIndex({ title: title, category: obj.category || '未分类' }),
      pinned: false, pinnedAt: 0, importedFrom: '分享码'
    };
    const saved = V2.saveMine(rec);
    V2.addHistory(saved, 'import');
    return saved;
  };

  /* ══════════ 组包（旧站 / 手机 PackService 的 izyAether.pack v1 格式） ══════════ */
  V2.packBuild = function (recs) {
    const items = [];
    (Array.isArray(recs) ? recs : []).forEach(function (r) {
      if (!r || typeof r !== 'object') return;
      const title = String(r.title == null ? '' : r.title);
      const content = String(r.content == null ? '' : r.content);
      if (!title.trim() || !content.trim()) return;
      items.push({
        t: title, c: content, y: normalizeType(r.type),
        g: Array.isArray(r.tags) ? r.tags.slice() : [],
        m: String(r.targetModel == null ? '' : r.targetModel),
        n: String(r.note == null ? '' : r.note),
        k: String(r.category == null ? '' : r.category)
      });
    });
    return JSON.stringify({
      format: 'izyAether.pack', version: 1,
      exportedAt: new Date().toISOString(), count: items.length, items: items
    });
  };
  V2.packParse = function (text) {
    let o = null;
    if (typeof text === 'string') { try { o = JSON.parse(text); } catch (e) { return null; } }
    else if (text && typeof text === 'object') o = text;
    if (!o || o.format !== 'izyAether.pack' || !Array.isArray(o.items)) return null;
    const out = [];
    o.items.forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      if (typeof it.t !== 'string' || typeof it.c !== 'string') return;
      if (!it.t.trim() || !it.c.trim()) return;
      out.push({
        title: it.t.trim(), content: it.c,
        type: it.y === 'skill' ? 'skill' : 'prompt',
        category: typeof it.k === 'string' && it.k.trim() ? it.k.trim() : '未分类',
        tags: Array.isArray(it.g) ? it.g.filter(function (x) { return typeof x === 'string'; }).map(function (x) { return x.trim(); }).filter(Boolean) : [],
        targetModel: typeof it.m === 'string' ? it.m : '', note: typeof it.n === 'string' ? it.n : ''
      });
    });
    return out;
  };
  V2.importPack = function (text) {
    const items = V2.packParse(text);
    if (!items || !items.length) return null;
    const now = Date.now();
    let added = 0;
    items.forEach(function (it) {
      const title = String(it.title || '未命名').trim() || '未命名';
      const rec = {
        id: V2.uid('p'), title: title, content: it.content,
        type: it.type, category: it.category || '未分类', tags: it.tags || [],
        targetModel: it.targetModel || '通用', note: it.note || '',
        source: '组包', sourceUrl: '', srcLabel: '',
        builtin: false, originId: '', originTitle: title, originContent: it.content,
        originSrc: '组包', originUrl: '',
        original: { title: title, content: it.content, note: it.note || '', category: it.category || '未分类', type: it.type },
        mine: null, version: 1, useCount: 0, lastUsedAt: 0, fav: false,
        createdAt: now, updatedAt: now, varValues: {}, varDefaults: {}, prefsOn: true,
        coverKey: V2.defaultCoverIndex({ title: title, category: it.category || '未分类' }),
        pinned: false, pinnedAt: 0, importedFrom: '组包'
      };
      const saved = V2.saveMine(rec);
      V2.addHistory(saved, 'import');
      added++;
    });
    return { added: added, total: items.length };
  };

  /* ══════════ GitHub 导入（README → 多张卡；单文件同样） ══════════ */
  const IMP_TITLE_MAX = 26, IMP_MIN_BLOCK = 12;
  function impNormalize(t) { return String(t || '').split('\r\n').join('\n').split('\r').join('\n').trim(); }
  function impIsHeading(line) {
    const s = String(line).trim();
    if (s.length < 2 || s.charAt(0) !== '#') return false;
    let i = 0;
    while (i < s.length && s.charAt(i) === '#') i++;
    if (i > 6 || i >= s.length) return false;
    const c = s.charAt(i);
    return c === ' ' || c === '\t';
  }
  function impHeadingText(line) {
    const s = String(line).trim();
    let i = 0; while (i < s.length && s.charAt(i) === '#') i++;
    return s.substring(i).trim();
  }
  function impIsDivider(line) {
    const s = String(line).trim();
    if (s.length < 3) return false;
    const c0 = s.charAt(0);
    if (c0 !== '-' && c0 !== '=' && c0 !== '*' && c0 !== '_') return false;
    for (let i = 1; i < s.length; i++) if (s.charAt(i) !== c0) return false;
    return true;
  }
  function impCleanTitle(t) {
    let s = String(t || '').trim();
    let g = 0;
    while (g < 8) {
      g++;
      const c = s.charAt(0);
      if (c === '#' || c === '*' || c === '-' || c === '>' || c === '`' || c === '=') { s = s.substring(1).trim(); continue; }
      if (s.indexOf('【') === 0 || s.indexOf('「') === 0 || s.indexOf('《') === 0 || s.indexOf('"') === 0) { s = s.substring(1).trim(); continue; }
      break;
    }
    let g2 = 0;
    while (g2 < 6 && s.length > 0) {
      g2++;
      const last = s.charAt(s.length - 1);
      if (last === '】' || last === '」' || last === '》' || last === '"' || last === ':' || last === '：') { s = s.substring(0, s.length - 1).trim(); continue; }
      break;
    }
    if (s.length === 0) return '未命名';
    if (s.length > IMP_TITLE_MAX) return s.substring(0, IMP_TITLE_MAX) + '…';
    return s;
  }
  function impTitleFromBody(body) {
    const lines = String(body).split('\n');
    for (let i = 0; i < lines.length && i < 8; i++) {
      const s = lines[i].trim();
      if (s.length === 0) continue;
      const colon = s.indexOf('：'); const half = s.indexOf(':');
      const at = colon >= 0 ? colon : half;
      if (at > 0 && at <= 6) {
        const key = s.substring(0, at);
        if (key === '标题' || key === '题目' || key === '名称' || key.toLowerCase() === 'title') {
          const v = s.substring(at + 1).trim();
          if (v.length > 0) return v;
        }
      }
      return s;
    }
    return '';
  }
  function impGuessType(body, hint) {
    if (hint !== undefined && hint !== null && String(hint).length > 0) return String(hint).toLowerCase().indexOf('skill') >= 0 ? 'skill' : 'prompt';
    const keys = ['阶段', '步骤', '工作流', '流程', 'SOP', 'Step 1', 'STEP 1', 'Phase'];
    for (let i = 0; i < keys.length; i++) if (String(body).indexOf(keys[i]) >= 0) return 'skill';
    return 'prompt';
  }
  function impMake(titleHint, block) {
    const body = String(block).trim();
    let title = titleHint;
    if (!title) title = impTitleFromBody(body);
    return { title: impCleanTitle(title), content: body, type: impGuessType(body, undefined) };
  }
  function impFromJsonItem(j) {
    if (!j || typeof j !== 'object') return null;
    const body = [j.content, j.prompt, j.text].filter(function (x) { return x !== undefined && x !== null && String(x).length > 0; })[0];
    if (body === undefined) return null;
    let title = [j.title, j.name, j.act].filter(function (x) { return x !== undefined && x !== null && String(x).length > 0; })[0];
    if (!title) title = impTitleFromBody(String(body));
    return { title: impCleanTitle(title), content: String(body).trim(), type: impGuessType(String(body), j.type) };
  }
  function impFromJson(raw) {
    const c = raw.charAt(0);
    if (c !== '[' && c !== '{') return [];
    const out = [];
    if (c === '[') {
      let arr = null;
      try { arr = JSON.parse(raw); } catch (e) { return []; }
      if (!Array.isArray(arr)) return [];
      arr.forEach(function (x) { const it = impFromJsonItem(x); if (it) out.push(it); });
      return out;
    }
    let bag = null;
    try { bag = JSON.parse(raw); } catch (e) { return []; }
    const lists = [];
    if (bag.items !== undefined) lists.push(bag.items);
    if (bag.prompts !== undefined) lists.push(bag.prompts);
    if (bag.data !== undefined) lists.push(bag.data);
    lists.forEach(function (l) { if (Array.isArray(l)) l.forEach(function (x) { const it = impFromJsonItem(x); if (it) out.push(it); }); });
    if (out.length === 0) { const one = impFromJsonItem(bag); if (one) out.push(one); }
    return out;
  }
  function impByHeading(raw) {
    const lines = raw.split('\n');
    const heads = [];
    for (let i = 0; i < lines.length; i++) if (impIsHeading(lines[i])) heads.push(i);
    if (heads.length < 2) return [];
    const out = [];
    if (heads[0] > 0) {
      const pre = lines.slice(0, heads[0]).join('\n').trim();
      if (pre.length >= IMP_MIN_BLOCK) out.push(impMake('', pre));
    }
    for (let k = 0; k < heads.length; k++) {
      const start = heads[k];
      const end = (k + 1 < heads.length) ? heads[k + 1] : lines.length;
      const body = lines.slice(start, end).join('\n').trim();
      if (body.length >= IMP_MIN_BLOCK) out.push(impMake(impHeadingText(lines[start]), body));
    }
    return out;
  }
  function impBySeparator(raw) {
    const lines = raw.split('\n');
    const out = [];
    let buf = [], hits = 0;
    for (let i = 0; i < lines.length; i++) {
      if (impIsDivider(lines[i])) {
        hits++;
        const block = buf.join('\n').trim();
        if (block.length >= IMP_MIN_BLOCK) out.push(impMake('', block));
        buf = [];
      } else buf.push(lines[i]);
    }
    const last = buf.join('\n').trim();
    if (last.length >= IMP_MIN_BLOCK) out.push(impMake('', last));
    return hits === 0 ? [] : out;
  }
  V2.parseImportText = function (text) {
    const raw = impNormalize(text);
    if (!raw) return [];
    const fromJson = impFromJson(raw);
    if (fromJson.length > 0) return fromJson;
    const fromHead = impByHeading(raw);
    if (fromHead.length > 1) return fromHead;
    const fromSep = impBySeparator(raw);
    if (fromSep.length > 1) return fromSep;
    return [impMake('', raw)];
  };

  V2.GITHUB = {
    resolve: function (input) {
      let s = String(input || '').trim();
      if (!s) return null;
      if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(s)) s = 'https://github.com/' + s;
      if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
      let u;
      try { u = new URL(s); } catch (e) { return null; }
      const host = u.hostname.toLowerCase();
      const parts = u.pathname.split('/').filter(Boolean);
      if (host === 'github.com' && parts.length >= 2) {
        const owner = parts[0], repo = parts[1].replace(/\.git$/, '');
        if (parts.length >= 5 && parts[2] === 'blob') {
          const branch = parts[3], filePath = parts.slice(4).join('/');
          return {
            kind: 'file', owner: owner, repo: repo, branch: branch, path: filePath,
            pageUrl: 'https://github.com/' + owner + '/' + repo + '/blob/' + branch + '/' + filePath,
            label: 'GitHub · ' + owner + '/' + repo + '/' + filePath.split('/').pop(),
            rawUrl: 'https://raw.githubusercontent.com/' + owner + '/' + repo + '/' + branch + '/' + filePath
          };
        }
        if (parts.length >= 5 && parts[2] === 'raw') {
          const branch = parts[3], filePath = parts.slice(4).join('/');
          return { kind: 'file', owner: owner, repo: repo, branch: branch, path: filePath,
            pageUrl: 'https://github.com/' + owner + '/' + repo + '/blob/' + branch + '/' + filePath,
            label: 'GitHub · ' + owner + '/' + repo, rawUrl: 'https://raw.githubusercontent.com/' + owner + '/' + repo + '/' + branch + '/' + filePath };
        }
        return { kind: 'repo', owner: owner, repo: repo, pageUrl: 'https://github.com/' + owner + '/' + repo, label: 'GitHub · ' + owner + '/' + repo };
      }
      if (host === 'raw.githubusercontent.com' && parts.length >= 3) {
        const owner = parts[0], repo = parts[1], branch = parts[2], filePath = parts.slice(3).join('/');
        return { kind: 'file', owner: owner, repo: repo, branch: branch, path: filePath,
          pageUrl: 'https://github.com/' + owner + '/' + repo + '/blob/' + branch + '/' + filePath,
          label: 'GitHub · ' + owner + '/' + repo + '/' + (filePath.split('/').pop() || ''), rawUrl: s };
      }
      return null;
    },
    fetchText: async function (url) {
      const ctl = new AbortController();
      const tm = setTimeout(function () { ctl.abort(); }, 12000);
      try {
        const r = await fetch(url, { signal: ctl.signal, cache: 'no-store', headers: { Accept: 'text/plain, text/markdown, */*' } });
        if (!r.ok) return { ok: false, status: r.status, text: '' };
        const text = await r.text();
        if (text.length > 300000) return { ok: false, status: 413, text: '' };
        return { ok: true, status: r.status, text: text };
      } catch (e) {
        return { ok: false, status: 0, text: '' };
      } finally { clearTimeout(tm); }
    },
    meta: async function (owner, repo) {
      const cacheKey = String(owner + '/' + repo).toLowerCase();
      const gh = V2.ghData();
      const cached = gh.repos[cacheKey];
      if (cached && cached.stars !== undefined && Date.now() - (cached.metaAt || 0) < 6 * 3600 * 1000) {
        return { owner: owner, repo: repo, stars: cached.stars, defaultBranch: cached.defaultBranch || '', fullName: cacheKey };
      }
      try {
        const r = await fetch('https://api.github.com/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo), { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } });
        if (!r.ok) return { owner: owner, repo: repo, stars: cached ? cached.stars : undefined, defaultBranch: cached ? cached.defaultBranch : '', fullName: cacheKey };
        const j = await r.json();
        const stars = typeof j.stargazers_count === 'number' ? j.stargazers_count : (cached ? cached.stars : undefined);
        return { owner: owner, repo: repo, stars: stars, defaultBranch: j.default_branch || '', fullName: j.full_name || (owner + '/' + repo) };
      } catch (e) {
        return { owner: owner, repo: repo, stars: cached ? cached.stars : undefined, defaultBranch: cached ? cached.defaultBranch : '', fullName: cacheKey };
      }
    },
    readme: async function (owner, repo) {
      const names = ['README.md', 'README', 'readme.md', 'readme', 'README.markdown'];
      for (let i = 0; i < names.length; i++) {
        const r = await V2.GITHUB.fetchText('https://raw.githubusercontent.com/' + owner + '/' + repo + '/HEAD/' + names[i]);
        if (r.ok && r.text.trim()) return { ok: true, text: r.text, file: names[i] };
      }
      try {
        const r = await fetch('https://api.github.com/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/readme', { cache: 'no-store', headers: { Accept: 'application/vnd.github.raw' } });
        if (r.ok) {
          const text = await r.text();
          if (text.trim()) return { ok: true, text: text, file: 'README' };
        }
      } catch (e) { /* ignore */ }
      return { ok: false, text: '', file: '' };
    },
    load: async function (input) {
      const r = V2.GITHUB.resolve(input);
      if (!r) return { ok: false, error: 'badLink' };
      if (r.kind === 'file') {
        const f = await V2.GITHUB.fetchText(r.rawUrl);
        if (!f.ok) return { ok: false, error: 'fetchFail' };
        return {
          ok: true, kind: 'file', owner: r.owner, repo: r.repo, pageUrl: r.pageUrl,
          label: r.label, stars: undefined, sourceText: f.text, file: r.path
        };
      }
      const meta = await V2.GITHUB.meta(r.owner, r.repo);
      const sk = await V2.GITHUB.skills(r.owner, r.repo);
      const rd = await V2.GITHUB.readme(r.owner, r.repo);
      if (!sk.length && !rd.ok) return { ok: false, error: 'fetchFail', meta: meta };
      return {
        ok: true, kind: 'repo', owner: r.owner, repo: r.repo, pageUrl: r.pageUrl,
        label: 'GitHub · ' + r.owner + '/' + r.repo, stars: meta.stars,
        defaultBranch: meta.defaultBranch || '', sourceText: rd.ok ? rd.text : '', file: rd.file,
        skills: sk
      };
    },
    /* 仓库里的每个 SKILL.md 就是一张卡（名字和简介取文件头的 name / description） */
    skills: async function (owner, repo) {
      let paths = [];
      try {
        const r = await fetch('https://api.github.com/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/git/trees/HEAD?recursive=1', { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } });
        if (!r.ok) return [];
        const j = await r.json();
        paths = (j.tree || []).filter(function (t) { return t.type === 'blob' && /(^|\/)SKILL\.md$/i.test(t.path); }).map(function (t) { return t.path; });
      } catch (e) { return []; }
      paths = paths.slice(0, 60);
      const out = [];
      for (let i = 0; i < paths.length; i += 6) {
        const batch = paths.slice(i, i + 6);
        const got = await Promise.all(batch.map(function (p) {
          return V2.GITHUB.fetchText('https://raw.githubusercontent.com/' + owner + '/' + repo + '/HEAD/' + p.split('/').map(encodeURIComponent).join('/'));
        }));
        got.forEach(function (g, k) {
          if (!g.ok || !g.text.trim()) return;
          const p = batch[k];
          const folder = p.split('/').slice(-2, -1)[0] || repo;
          const fm = /^---\s*\n([\s\S]*?)\n---\s*\n?/.exec(g.text.replace(/\r\n?/g, '\n'));
          const field = function (k2) {
            if (!fm) return '';
            const m = new RegExp('^' + k2 + ':\\s*(.*)$', 'm').exec(fm[1]);
            return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
          };
          out.push({ title: field('name') || folder, note: field('description'), content: g.text.trim(), type: 'skill', path: p });
        });
      }
      return out;
    }
  };

  /* 仓库跟随 / 更新状态（web 用 izy.v2gh；旧 web 的 izy.follow 留给模型关注，避免破坏旧站） */
  V2.ghData = function () {
    const d = store.get(LS.gh, {});
    if (!d || typeof d !== 'object' || Array.isArray(d)) return { repos: {} };
    if (!d.repos || typeof d.repos !== 'object') d.repos = {};
    return d;
  };
  V2.ghSaveData = function (d) { store.set(LS.gh, d); };
  V2.ghRepoKey = function (owner, repo) { return (String(owner) + '/' + String(repo)).toLowerCase(); };
  V2.ghRepoFromCard = function (card) {
    if (!card) return '';
    if (card.ghRepo) return String(card.ghRepo).toLowerCase();
    const url = String(card.originUrl || card.sourceUrl || '');
    const m = /github\.com\/([^\/\s]+)\/([^\/\s#?]+)/i.exec(url);
    return m ? (m[1] + '/' + m[2].replace(/\.git$/, '')).toLowerCase() : '';
  };
  V2.ghRememberRepo = function (info, cardsCount) {
    const d = V2.ghData();
    const key = V2.ghRepoKey(info.owner, info.repo);
    const old = d.repos[key] || {};
    const text = String(info.sourceText || '');
    d.repos[key] = Object.assign({}, old, {
      owner: info.owner, repo: info.repo, stars: info.stars,
      defaultBranch: info.defaultBranch || old.defaultBranch || '',
      pageUrl: info.pageUrl || old.pageUrl || ('https://github.com/' + info.owner + '/' + info.repo),
      lastReadmeHash: V2.hash(text), lastFile: info.file || old.lastFile || '',
      lastImportAt: Date.now(), followed: true, hasUpdate: false,
      metaAt: Date.now(), lastCheckAt: old.lastCheckAt || 0, importedCards: Math.max(cardsCount || 0, old.importedCards || 0)
    });
    V2.ghSaveData(d);
    return d.repos[key];
  };
  V2.ghRepos = function () {
    const d = V2.ghData();
    return Object.keys(d.repos).map(function (k) { return Object.assign({ key: k }, d.repos[k]); })
      .sort(function (a, b) { return (b.lastImportAt || 0) - (a.lastImportAt || 0); });
  };
  V2.ghUpdateInfo = function () {
    const d = V2.ghData();
    const repoKeys = Object.keys(d.repos).filter(function (k) { return d.repos[k] && d.repos[k].hasUpdate; });
    const all = V2.allPrompts();
    let cardCount = 0;
    const cards = [];
    all.forEach(function (p) {
      if (p.builtin) return;
      const k = V2.ghRepoFromCard(p);
      if (k && repoKeys.indexOf(k) >= 0) { cardCount++; cards.push(p); }
    });
    return { repos: repoKeys, repoCount: repoKeys.length, cardCount: cardCount, cards: cards };
  };
  V2.ghCheckUpdates = async function (force) {
    const d = V2.ghData();
    const keys = Object.keys(d.repos);
    const now = Date.now();
    let checked = 0, changed = 0;
    for (let i = 0; i < keys.length; i++) {
      const r = d.repos[keys[i]];
      if (!r) continue;
      if (!force && r.lastCheckAt && now - r.lastCheckAt < 10 * 60 * 1000) continue;
      const rd = await V2.GITHUB.readme(r.owner, r.repo);
      if (rd.ok) {
        checked++;
        const h = V2.hash(rd.text);
        if (r.lastReadmeHash && h !== r.lastReadmeHash) {
          if (!r.hasUpdate) changed++;
          r.hasUpdate = true;
        }
        r.lastCheckAt = Date.now();
      }
    }
    V2.ghSaveData(d);
    return { checked: checked, changed: changed };
  };

  /* 导入解析出的卡 → 自建记录 */
  V2.importGithubCards = function (info, items) {
    const now = Date.now();
    const out = [];
    const src = info.kind === 'repo' ? ('GitHub · ' + info.owner + '/' + info.repo) : ('GitHub · ' + info.owner + '/' + info.repo);
    items.forEach(function (it) {
      const title = it.title || '未命名';
      const content = String(it.content || '');
      const rec = {
        id: V2.uid('p'), title: title, content: content,
        type: it.type === 'skill' ? 'skill' : 'prompt',
        category: '未分类', tags: [], targetModel: '通用', note: String(it.note || ''),
        source: src, sourceUrl: info.pageUrl || '', srcLabel: info.kind === 'repo' ? (info.owner + '/' + info.repo) : (info.owner + '/' + info.repo),
        builtin: false, originId: '', originTitle: title, originContent: content,
        originSrc: src, originUrl: info.pageUrl || '',
        original: { title: title, content: content, note: '', category: '未分类', type: it.type === 'skill' ? 'skill' : 'prompt' },
        mine: null, version: 1, useCount: 0, lastUsedAt: 0, fav: false,
        createdAt: now, updatedAt: now, varValues: {}, varDefaults: {}, prefsOn: true,
        coverKey: V2.defaultCoverIndex({ title: title, category: '未分类' }),
        pinned: false, pinnedAt: 0,
        ghRepo: V2.ghRepoKey(info.owner, info.repo)
      };
      const saved = V2.saveMine(rec);
      V2.addHistory(saved, 'import');
      out.push(saved);
    });
    if (out.length) V2.ghRememberRepo(info, out.length);
    return out;
  };
  V2.importedTitleSet = function (info) {
    const set = {};
    V2.selfPrompts().forEach(function (x) {
      if (V2.ghRepoFromCard(x) === V2.ghRepoKey(info.owner, info.repo)) set[String(x.title)] = true;
    });
    return set;
  };

  /* ══════════ 新卡（从空白开始） ══════════ */
  V2.blankCard = function () {
    const now = Date.now();
    return {
      id: '', title: '', content: '', type: 'prompt', category: '未分类', tags: [], targetModel: '通用', note: '',
      source: '', sourceUrl: '', srcLabel: '', builtin: false,
      original: { title: '', content: '', note: '', category: '未分类', type: 'prompt' },
      mine: null, version: 1, useCount: 0, lastUsedAt: 0, fav: false,
      coverKey: V2.defaultCoverIndex({ title: '', category: '未分类' }), pinned: false, pinnedAt: 0,
      createdAt: now, updatedAt: now, varValues: {}, varDefaults: {}, prefsOn: true,
      importedFrom: ''
    };
  };

  /* ══════════ 上下文菜单动作（长按卡片） ══════════ */
  V2.openCardMenu = function (id) {
    const card = V2.cardById(id);
    if (!card) return;
    const pin = card.pinned;
    const edited = V2.isEdited(card);
    const html =
      '<div class="sheet-inner">' +
      '<div class="sheet-head"><span class="sheet-title">' + V2.esc(card.title) + '</span></div>' +
      '<div class="sheet-list">' +
      '<button type="button" class="sheet-row" data-act="menuPin" data-id="' + V2.esc(card.id) + '"><span class="sheet-row-ic">' + V2.emojiOrIcon(card) + '</span>' + (pin ? '取消置顶' : '置顶到桌面卡环') + '</button>' +
      '<button type="button" class="sheet-row" data-act="menuFav" data-id="' + V2.esc(card.id) + '"><span class="sheet-row-ic">' + (card.fav ? '★' : '☆') + '</span>' + (card.fav ? '取消收藏' : '收藏') + '</button>' +
      '<button type="button" class="sheet-row" data-act="menuSelect" data-id="' + V2.esc(card.id) + '"><span class="sheet-row-ic">' + V2.icon('check', 18, 2.2) + '</span>多选并导出组包</button>' +
      '<button type="button" class="sheet-row" data-act="menuPhoto" data-id="' + V2.esc(card.id) + '"><span class="sheet-row-ic"><span class="menu-emoji"><i class="mono photo" style="background:url(&quot;' + V2.esc(V2.photoFor(card).replace(/["\\()]/g, '')) + '&quot;) center/cover"></i></span></span>换封面照片</button>' +
      '<button type="button" class="sheet-row" data-act="menuEdit" data-id="' + V2.esc(card.id) + '"><span class="sheet-row-ic">' + V2.icon('diff', 18) + '</span>编辑这张卡</button>' +
      '<button type="button" class="sheet-row danger" data-act="menuTrash" data-id="' + V2.esc(card.id) + '"><span class="sheet-row-ic">' + V2.icon('trash', 18) + '</span>' + (card.builtin ? '删除内置卡（进回收站）' : '移入回收站') + '</button>' +
      '</div></div>';
    V2.sheet(html, { label: '卡片菜单' });
  };
  /* ══════════ 换封面：内置照片网格 + 自己上传 ══════════ */
  V2.openPhotoPicker = function (id) {
    const card = V2.cardById(id);
    if (!card) return;
    const cur = V2.customPhoto(card.id) ? '' : V2.photoFile(card);
    const html =
      '<div class="sheet-inner">' +
      '<div class="sheet-head"><span class="sheet-title">换封面照片</span></div>' +
      '<div class="photo-grid">' +
      '<label class="photo-up"><input type="file" accept="image/*" data-change="photoUpload" data-id="' + V2.esc(card.id) + '" hidden><b>＋</b><span>用我的照片</span></label>' +
      V2.PHOTO_FILES.map(function (f) {
        return '<button type="button" class="photo-opt' + (f === cur ? ' on' : '') + '" data-act="photoPick" data-id="' + V2.esc(card.id) + '" data-file="' + f + '" style="background-image:url(' + V2.photoUrl(f) + ')" aria-label="照片 ' + f + '"></button>';
      }).join('') +
      '</div>' +
      (V2.customPhoto(card.id) ? '<button type="button" class="sheet-row" data-act="photoReset" data-id="' + V2.esc(card.id) + '">移除我上传的照片</button>' : '') +
      '</div>';
    V2.sheet(html, { label: '换封面照片' });
  };
  V2.actions.menuPhoto = function (el) { V2.closeSheet(); setTimeout(function () { V2.openPhotoPicker(el.dataset.id); }, 220); };
  V2.actions.photoPick = function (el) {
    const id = el.dataset.id;
    V2.setCustomPhoto(id, '');
    V2.setPhotoPick(id, el.dataset.file);
    V2.closeSheet(); V2.render(); V2.toast('封面已换');
  };
  V2.actions.photoReset = function (el) { V2.setCustomPhoto(el.dataset.id, ''); V2.closeSheet(); V2.render(); V2.toast('已恢复内置照片'); };
  /* 自己的照片：在本机缩到 540×720 再存，只存在这台设备的浏览器里，不上传 */
  V2.shrinkPhoto = function (file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || '')) { reject(new Error('不是图片')); return; }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        const W = 540, H = 720;
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const ctx = cv.getContext('2d');
        const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
        const w = img.naturalWidth * s, h = img.naturalHeight * s;
        ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
        URL.revokeObjectURL(url);
        let out = cv.toDataURL('image/webp', 0.72);
        if (!/^data:image\/webp/.test(out)) out = cv.toDataURL('image/jpeg', 0.72);
        resolve(out);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('图片打不开')); };
      img.src = url;
    });
  };
  V2.changes = V2.changes || {};
  V2.changes.photoUpload = function (el) {
    const id = el.dataset.id, file = el.files && el.files[0];
    if (!file) return;
    V2.shrinkPhoto(file).then(function (data) {
      if (!V2.setCustomPhoto(id, data)) { V2.toast('浏览器存储满了，换一张小点的图或删掉几张自定义封面'); return; }
      V2.closeSheet(); V2.render(); V2.toast('已换成你的照片');
    }).catch(function (e) { V2.toast(e.message || '图片读取失败'); });
  };
  V2.emojiOrIcon = function (card) {
    return '<span class="menu-emoji">' + V2.coverGlyph(card, true) + '</span>';
  };
})();
