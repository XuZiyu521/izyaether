/* izyAether Web · 核心（数据 / 路由 / 四大主干页）
 * 依赖：assets/cloud.js（账号同步）、assets/screens.js（二级页）
 * UI 尺寸与配色一律取自 app 源码：entry/src/main/resources/base/element/color.json
 * 与四个 page 的 fontSize / borderRadius / padding 参数
 */
const LS = {
  lang: 'izy.lang', pro: 'izy.pro', proUntil: 'izy.pro_until', first: 'izy.first_launch',
  keys: 'izy.keys', prompts: 'izy.prompts',
  trash: 'izy.trash', cats: 'izy.cats', cover: 'izy.cover', theme: 'izy.theme',
  profile: 'izy.profile', follow: 'izy.follow', alert: 'izy.alert', order: 'izy.order',
  hidden: 'izy.hidden_builtin',
  usage: 'izy.usage', bfav: 'izy.bfav',
  style: 'izy.style'   /* 界面风格：classic 经典 / glass 沉浸玻璃（2026-10-21） */   /* 内置条目的使用统计 / 收藏（内置条目不入 prompts 表，单独记） */
};
const S = {
  lang: 'zh-CN', page: 'library', sub: '', arg: '', q: '', priceTab: 'api',
  libType: 'all', favOnly: false, cmpOn: false, cmpIds: [], open: {}, cat: '',
  manualOpen: false, expId: '', expVals: {},
  anchor: '', anchorLock: 0, secMode: false, calcText: '', cnOnly: false,   /* 锦囊页：分类行目录高亮 / 整理分组模式 */
  select: false, selIds: [], selAt: 0,   /* 多选分享（2026-12-14）：专用页头 / 勾选圆 / 400ms 防穿透时间戳 */
  toolsOpen: false                       /* 页头滑杆 Tune 工具菜单（分类管理 / 多选分享） */
};
const LANGS = [
  ['zh-CN', '简体中文'], ['zh-TW', '繁體中文'], ['en-US', 'English'],
  ['ja-JP', '日本語'], ['ko-KR', '한국어'], ['de-DE', 'Deutsch'],
  ['es-ES', 'Español'], ['fr-FR', 'Français'], ['ru-RU', 'Русский']
];

/* ══════════ 文案 ══════════ */
function t(k) {
  var args = [].slice.call(arguments, 1);
  var d = I18N[S.lang] || I18N['zh-CN'] || {};
  var s = (d[k] !== undefined ? d[k] : (WEB[S.lang] && WEB[S.lang][k]));
  if (s === undefined) s = (WEB['zh-CN'] && WEB['zh-CN'][k]) || (WEBX[S.lang] && WEBX[S.lang][k]) || (WEBX['zh-CN'] && WEBX['zh-CN'][k]) || (I18N['zh-CN'] && I18N['zh-CN'][k]) || k;
  args.forEach(function (a, i) { s = s.replace('{' + i + '}', a); });
  return s;
}
const WEB = {
  'zh-CN': { 'web.login.title': '登录', 'web.login.hint': '登录后可跨设备同步会员与自建 Prompt（API Key 不上传）', 'web.login.email': '邮箱', 'web.login.code': '验证码', 'web.login.send': '发送验证码', 'web.login.sent': '验证码已发送', 'web.login.submit': '登录', 'web.login.err': '登录失败，请检查邮箱与验证码', 'web.logout': '退出登录', 'web.sync.on': '已开启云端同步', 'web.sync.off': '未登录，数据仅保存在本机', 'web.sync.ok': '已同步', 'web.sync.fail': '同步失败', 'web.sort': '排序', 'web.copied': '已复制', 'web.proxy': '需要代理服务', 'web.needOrg': '组织 ID', 'web.cover': '封面', 'web.cover.preset': '封面 {0}', 'web.count': '{0} 项', 'web.light': '浅色', 'web.dark': '深色', 'web.system': '跟随系统', 'web.back': '返回', 'web.fav.only': '只看收藏', 'web.trash.entry': '回收站', 'web.drag.hint': '可长按卡片拖动排序', 'web.limit.prompt': '免费版最多 {0} 条自建，升级后不限', 'web.limit.cat': '免费版最多 {0} 个分类', 'web.clip.code': '检测到分享码，导入「{0}」吗？', 'web.clip.text': '剪贴板里有 {0} 字文本，新建成 Prompt 吗？', 'web.sub.trash': '回收站', 'web.sub.import': '导入', 'web.sub.cats': '分类管理', 'web.sub.detail': '详情', 'web.sub.new': '新建 Prompt', 'web.sub.edit': '编辑', 'web.sub.addkey': '添加 Key', 'web.sub.qdetail': '账户详情', 'web.sub.vguide': '接入指引', 'web.sub.calc': '成本计算器', 'web.sub.compare': '模型对比', 'web.sub.profile': '个人资料', 'web.plans': '方案对比', 'web.plans.free': '免费版', 'web.theme': '外观', 'web.avatar': '头像', 'web.avatar.app': ' App 图标', 'web.export.json': '导出 JSON', 'web.export.ok': '已导出到下载目录', 'web.compare': '对比', 'web.compare.pick': '勾选要对比的模型（最多 4 个）', 'web.compare.need2': '至少选 2 个模型', 'web.compare.exit': '退出对比', 'web.compare.start': '开始对比', 'web.follow': '关注', 'web.follow.limit': '免费版只能关注 1 个模型', 'web.savings': '省钱账本', 'web.savings.paid': '按量实付', 'web.savings.sub': '若走订阅', 'web.savings.saved': '本月省了', 'web.alert': '余额预警', 'web.alert.th': '低于 {0} 时标红', 'web.month': '本月消耗', 'web.total': '余额合计', 'web.badge.low': '{0} 个账户偏低', 'web.badge.fail': '{0} 个拉取失败', 'web.mask.key': '密钥（已隐藏）', 'web.retry': '重试', 'web.open.console': '打开控制台', 'web.restored': '已恢复', 'web.confirm.del': '确定彻底删除？不可恢复', 'web.album': '从相册选图', 'web.need.key': '请先填写 Key', 'web.need.name': '请填写标题与正文', 'web.save.ok': '已保存', 'web.import.paste': '粘贴原文', 'web.import.file': '选择文件', 'web.import.manual': '手动新建', 'web.import.split': '智能拆条', 'web.import.run': '导入 {0} 条', 'web.import.done': '已导入 {0} 条', 'web.import.busy': '正在处理…', 'web.vg.manual': '以下厂商需在官网控制台查看用量', 'web.calc.run': '计算', 'web.calc.cheapest': '最省', 'web.calc.quality': '最佳质量', 'web.calc.code': '复制代码', 'web.calc.empty': '填写参数后点计算', 'web.calc.tokens': '预估 token', 'web.qd.trend': '余额趋势', 'web.qd.recent': '最近记录', 'web.qd.nodata': '暂无数据，下拉刷新后重试', 'web.cmp.lowest': '最低', 'web.cmp.longest': '最长', 'web.cmp.highest': '最高', 'web.cats.new': '新建分类', 'web.cats.rename': '重命名', 'web.cats.del': '删除', 'web.cats.hint': '删除分类后条目归入未分类', 'web.trash.restore': '恢复', 'web.trash.empty': '回收站是空的', 'web.trash.keep': '回收站保留 7 天', 'web.trash.all': '全部恢复', 'web.trash.clear': '清空', 'web.detail.vars': '变量', 'web.detail.use': '一键使用', 'web.detail.copy': '复制正文', 'web.detail.share': '分享', 'web.detail.note': '备注', 'web.detail.source': '来源', 'web.edit.title': '标题', 'web.edit.body': '正文', 'web.edit.type': '类型', 'web.edit.cat': '分类', 'web.edit.model': '适用模型', 'web.edit.tags': '标签', 'web.edit.note': '备注', 'web.edit.var': '识别到变量', 'web.edit.paste': '从剪贴板粘贴', 'web.edit.suggest': '推荐标签', 'web.key.local': 'Key 只存在本浏览器；查询余额时由浏览器直接发给厂商，不经过 izyAether 服务器，也不参与云同步' },
  'zh-TW': { 'web.login.title': '登入', 'web.login.hint': '登入後可跨裝置同步會員與自建 Prompt（API Key 不上傳）', 'web.login.email': '電子郵件', 'web.login.code': '驗證碼', 'web.login.send': '傳送驗證碼', 'web.login.sent': '驗證碼已傳送', 'web.login.submit': '登入', 'web.login.err': '登入失敗，請檢查電子郵件與驗證碼', 'web.logout': '登出', 'web.sync.on': '已開啟雲端同步', 'web.sync.off': '未登入，資料僅儲存在本機', 'web.sync.ok': '已同步', 'web.sync.fail': '同步失敗', 'web.sort': '排序', 'web.copied': '已複製', 'web.proxy': '需要代理服務', 'web.needOrg': '組織 ID', 'web.cover': '封面', 'web.cover.preset': '封面 {0}', 'web.count': '{0} 項', 'web.light': '淺色', 'web.dark': '深色', 'web.system': '跟隨系統', 'web.back': '返回', 'web.fav.only': '只看收藏', 'web.trash.entry': '回收站', 'web.drag.hint': '可長按卡片拖動排序', 'web.limit.prompt': '免費版最多 {0} 條自建，升級後不限', 'web.limit.cat': '免費版最多 {0} 個分類', 'web.clip.code': '偵測到分享碼，匯入「{0}」嗎？', 'web.clip.text': '剪貼簿裡有 {0} 字文字，新建成 Prompt 嗎？', 'web.sub.trash': '回收站', 'web.sub.import': '匯入', 'web.sub.cats': '分類管理', 'web.sub.detail': '詳情', 'web.sub.new': '新建 Prompt', 'web.sub.edit': '編輯', 'web.sub.addkey': '新增 Key', 'web.sub.qdetail': '帳戶詳情', 'web.sub.vguide': '接入指引', 'web.sub.calc': '成本計算機', 'web.sub.compare': '模型對比', 'web.sub.profile': '個人資料', 'web.plans': '方案對比', 'web.plans.free': '免費版', 'web.theme': '外觀', 'web.avatar': '頭像', 'web.avatar.app': ' App 圖示', 'web.export.json': '匯出 JSON', 'web.export.ok': '已匯出到下載目錄', 'web.compare': '對比', 'web.compare.pick': '勾選要比對的模型（最多 4 個）', 'web.compare.need2': '至少選 2 個模型', 'web.compare.exit': '退出對比', 'web.compare.start': '開始對比', 'web.follow': '關注', 'web.follow.limit': '免費版只能關注 1 個模型', 'web.savings': '省錢帳本', 'web.savings.paid': '按量實付', 'web.savings.sub': '若走訂閱', 'web.savings.saved': '本月省了', 'web.alert': '餘額預警', 'web.alert.th': '低於 {0} 時標紅', 'web.month': '本月消耗', 'web.total': '餘額合計', 'web.badge.low': '{0} 個帳戶偏低', 'web.badge.fail': '{0} 個拉取失敗', 'web.mask.key': '金鑰（已隱藏）', 'web.retry': '重試', 'web.open.console': '開啟控制台', 'web.restored': '已恢復', 'web.confirm.del': '確定徹底刪除？不可復原', 'web.album': '從相簿選圖', 'web.need.key': '請先填寫 Key', 'web.need.name': '請填寫標題與內文', 'web.save.ok': '已儲存', 'web.import.paste': '貼上原文', 'web.import.file': '選擇檔案', 'web.import.manual': '手動新建', 'web.import.split': '智慧拆條', 'web.import.run': '匯入 {0} 條', 'web.import.done': '已匯入 {0} 條', 'web.import.busy': '正在處理…', 'web.vg.manual': '以下廠商需在官網控制台查看用量', 'web.calc.run': '計算', 'web.calc.cheapest': '最省', 'web.calc.quality': '最佳品質', 'web.calc.code': '複製程式碼', 'web.calc.empty': '填寫參數後點計算', 'web.calc.tokens': '預估 token', 'web.qd.trend': '餘額趨勢', 'web.qd.recent': '最近記錄', 'web.qd.nodata': '暫無資料，重新整理後重試', 'web.cmp.lowest': '最低', 'web.cmp.longest': '最長', 'web.cmp.highest': '最高', 'web.cats.new': '新建分類', 'web.cats.rename': '重新命名', 'web.cats.del': '刪除', 'web.cats.hint': '刪除分類後條目歸入未分類', 'web.trash.restore': '還原', 'web.trash.empty': '回收站是空的', 'web.trash.keep': '回收站保留 7 天', 'web.trash.all': '全部還原', 'web.trash.clear': '清空', 'web.detail.vars': '變數', 'web.detail.use': '一鍵使用', 'web.detail.copy': '複製內文', 'web.detail.share': '分享', 'web.detail.note': '備註', 'web.detail.source': '來源', 'web.edit.title': '標題', 'web.edit.body': '內文', 'web.edit.type': '類型', 'web.edit.cat': '分類', 'web.edit.model': '適用模型', 'web.edit.tags': '標籤', 'web.edit.note': '備註', 'web.edit.var': '識別到變數', 'web.edit.paste': '從剪貼簿貼上', 'web.edit.suggest': '推薦標籤', 'web.key.local': 'Key 只存在本瀏覽器；查詢餘額時由瀏覽器直接發給廠商，不經過 izyAether 伺服器，也不參與雲端同步' },
  'en-US': { 'web.login.title': 'Sign in', 'web.login.hint': 'Sign in to sync membership and custom prompts across devices (API keys are never uploaded)', 'web.login.email': 'Email', 'web.login.code': 'Verification code', 'web.login.send': 'Send code', 'web.login.sent': 'Code sent', 'web.login.submit': 'Sign in', 'web.login.err': 'Sign-in failed — check email and code', 'web.logout': 'Sign out', 'web.sync.on': 'Cloud sync is on', 'web.sync.off': 'Not signed in — data stays on this device', 'web.sync.ok': 'Synced', 'web.sync.fail': 'Sync failed', 'web.sort': 'Sort', 'web.copied': 'Copied', 'web.proxy': 'Proxy service needed', 'web.needOrg': 'Organization ID', 'web.cover': 'Cover', 'web.cover.preset': 'Cover {0}', 'web.count': '{0} items', 'web.light': 'Light', 'web.dark': 'Dark', 'web.system': 'Follow system', 'web.back': 'Back', 'web.fav.only': 'Favorites only', 'web.trash.entry': 'Trash', 'web.drag.hint': 'Long-press a card to reorder', 'web.limit.prompt': 'Free plan allows {0} custom prompts', 'web.limit.cat': 'Free plan allows {0} categories', 'web.clip.code': 'Share code found — import "{0}"?', 'web.clip.text': 'Clipboard has {0} characters — create a prompt?', 'web.sub.trash': 'Trash', 'web.sub.import': 'Import', 'web.sub.cats': 'Categories', 'web.sub.detail': 'Detail', 'web.sub.new': 'New prompt', 'web.sub.edit': 'Edit', 'web.sub.addkey': 'Add key', 'web.sub.qdetail': 'Account detail', 'web.sub.vguide': 'Setup guide', 'web.sub.calc': 'Cost calculator', 'web.sub.compare': 'Compare models', 'web.sub.profile': 'Profile', 'web.plans': 'Compare plans', 'web.plans.free': 'Free', 'web.theme': 'Appearance', 'web.avatar': 'Avatar', 'web.avatar.app': ' App icon', 'web.export.json': 'Export JSON', 'web.export.ok': 'Saved to downloads', 'web.compare': 'Compare', 'web.compare.pick': 'Pick models to compare (up to 4)', 'web.compare.need2': 'Pick at least 2 models', 'web.compare.exit': 'Exit compare', 'web.compare.start': 'Start compare', 'web.follow': 'Follow', 'web.follow.limit': 'Free plan allows only 1 followed model', 'web.savings': 'Savings ledger', 'web.savings.paid': 'Pay-as-you-go', 'web.savings.sub': 'If subscribed', 'web.savings.saved': 'Saved this month', 'web.alert': 'Balance alert', 'web.alert.th': 'Highlight below {0}', 'web.month': 'Spent this month', 'web.total': 'Total balance', 'web.badge.low': '{0} accounts low', 'web.badge.fail': '{0} failed', 'web.mask.key': 'Key (hidden)', 'web.retry': 'Retry', 'web.open.console': 'Open console', 'web.restored': 'Restored', 'web.confirm.del': 'Delete permanently? This cannot be undone', 'web.album': 'Choose from photos', 'web.need.key': 'Please enter a key first', 'web.need.name': 'Title and body are required', 'web.save.ok': 'Saved', 'web.import.paste': 'Paste text', 'web.import.file': 'Choose file', 'web.import.manual': 'Create manually', 'web.import.split': 'Smart split', 'web.import.run': 'Import {0}', 'web.import.done': 'Imported {0}', 'web.import.busy': 'Working…', 'web.vg.manual': 'These vendors show usage in their own console', 'web.calc.run': 'Calculate', 'web.calc.cheapest': 'Cheapest', 'web.calc.quality': 'Best quality', 'web.calc.code': 'Copy code', 'web.calc.empty': 'Fill in the fields and calculate', 'web.calc.tokens': 'Estimated tokens', 'web.qd.trend': 'Balance trend', 'web.qd.recent': 'Recent records', 'web.qd.nodata': 'No data yet — refresh and retry', 'web.cmp.lowest': 'Lowest', 'web.cmp.longest': 'Longest', 'web.cmp.highest': 'Highest', 'web.cats.new': 'New category', 'web.cats.rename': 'Rename', 'web.cats.del': 'Delete', 'web.cats.hint': 'Deleting a category keeps its prompts (moved to uncategorized)', 'web.trash.restore': 'Restore', 'web.trash.empty': 'Trash is empty', 'web.trash.keep': 'Items are kept for 7 days', 'web.trash.all': 'Restore all', 'web.trash.clear': 'Clear', 'web.detail.vars': 'Variables', 'web.detail.use': 'Use', 'web.detail.copy': 'Copy body', 'web.detail.share': 'Share', 'web.detail.note': 'Note', 'web.detail.source': 'Source', 'web.edit.title': 'Title', 'web.edit.body': 'Body', 'web.edit.type': 'Type', 'web.edit.cat': 'Category', 'web.edit.model': 'Target model', 'web.edit.tags': 'Tags', 'web.edit.note': 'Note', 'web.edit.var': 'Detected variables', 'web.edit.paste': 'Paste from clipboard', 'web.edit.suggest': 'Suggested tags', 'web.key.local': 'Your key stays in this browser. Balance checks go straight from your browser to the vendor, never through izyAether servers, and keys are not cloud-synced' },
  'ja-JP': { 'web.login.title': 'ログイン', 'web.login.hint': 'ログインすると会員状態と自作 Prompt がデバイス間で同期されます（API Key はアップロードされません）', 'web.login.email': 'メールアドレス', 'web.login.code': '認証コード', 'web.login.send': 'コードを送信', 'web.login.sent': 'コードを送信しました', 'web.login.submit': 'ログイン', 'web.login.err': 'ログインに失敗しました。メールとコードを確認してください', 'web.logout': 'ログアウト', 'web.sync.on': 'クラウド同期が有効です', 'web.sync.off': '未ログインのためデータはこの端末のみに保存されます', 'web.sync.ok': '同期しました', 'web.sync.fail': '同期に失敗しました', 'web.sort': '並び替え', 'web.copied': 'コピーしました', 'web.proxy': 'プロキシが必要です', 'web.needOrg': '組織 ID', 'web.cover': 'カバー', 'web.cover.preset': 'カバー {0}', 'web.count': '{0} 件', 'web.light': 'ライト', 'web.dark': 'ダーク', 'web.system': 'システムに従う', 'web.back': '戻る', 'web.fav.only': 'お気に入りのみ', 'web.trash.entry': 'ごみ箱', 'web.drag.hint': 'カードを長押しで並べ替え', 'web.limit.prompt': '無料版は自作 {0} 件まで', 'web.limit.cat': '無料版はカテゴリ {0} 個まで', 'web.clip.code': '共有コードを検出しました。「{0}」を取り込みますか？', 'web.clip.text': 'クリップボードに {0} 文字あります。新規作成しますか？', 'web.sub.trash': 'ごみ箱', 'web.sub.import': '取り込み', 'web.sub.cats': 'カテゴリ管理', 'web.sub.detail': '詳細', 'web.sub.new': '新規 Prompt', 'web.sub.edit': '編集', 'web.sub.addkey': 'Key を追加', 'web.sub.qdetail': 'アカウント詳細', 'web.sub.vguide': '接続ガイド', 'web.sub.calc': 'コスト計算', 'web.sub.compare': 'モデル比較', 'web.sub.profile': 'プロフィール', 'web.plans': 'プラン比較', 'web.plans.free': '無料版', 'web.theme': '外観', 'web.avatar': 'アバター', 'web.avatar.app': ' アプリアイコン', 'web.export.json': 'JSON を書き出し', 'web.export.ok': 'ダウンロードに保存しました', 'web.compare': '比較', 'web.compare.pick': '比較するモデルを選択（最大 4 つ）', 'web.compare.need2': '少なくとも 2 つ選択してください', 'web.compare.exit': '比較を終了', 'web.compare.start': '比較開始', 'web.follow': 'フォロー', 'web.follow.limit': '無料版でフォローできるのは 1 モデルです', 'web.savings': '節約台帳', 'web.savings.paid': '従量課金', 'web.savings.sub': '定額の場合', 'web.savings.saved': '今月の節約', 'web.alert': '残高アラート', 'web.alert.th': '{0} 未満で強調', 'web.month': '今月の消費', 'web.total': '残高合計', 'web.badge.low': '{0} 件が残高低下', 'web.badge.fail': '{0} 件が取得失敗', 'web.mask.key': 'キー（非表示）', 'web.retry': '再試行', 'web.open.console': 'コンソールを開く', 'web.restored': '復元しました', 'web.confirm.del': '完全に削除しますか？取り消せません', 'web.album': '写真から選ぶ', 'web.need.key': 'まず Key を入力してください', 'web.need.name': 'タイトルと本文は必須です', 'web.save.ok': '保存しました', 'web.import.paste': '原文を貼り付け', 'web.import.file': 'ファイルを選択', 'web.import.manual': '手動作成', 'web.import.split': '自動分割', 'web.import.run': '{0} 件取り込む', 'web.import.done': '{0} 件取り込みました', 'web.import.busy': '処理中…', 'web.vg.manual': '以下の事業者は公式コンソールで使用量を確認します', 'web.calc.run': '計算', 'web.calc.cheapest': '最安', 'web.calc.quality': '最良品質', 'web.calc.code': 'コードをコピー', 'web.calc.empty': '項目を入力して計算', 'web.calc.tokens': '推定 token', 'web.qd.trend': '残高推移', 'web.qd.recent': '最近の記録', 'web.qd.nodata': 'データがありません。再取得してください', 'web.cmp.lowest': '最低', 'web.cmp.longest': '最長', 'web.cmp.highest': '最高', 'web.cats.new': '新規カテゴリ', 'web.cats.rename': '名前変更', 'web.cats.del': '削除', 'web.cats.hint': 'カテゴリを削除しても項目は未分類に残ります', 'web.trash.restore': '復元', 'web.trash.empty': 'ごみ箱は空です', 'web.trash.keep': '7 日間保持されます', 'web.trash.all': 'すべて復元', 'web.trash.clear': 'すべて削除', 'web.detail.vars': '変数', 'web.detail.use': '使う', 'web.detail.copy': '本文をコピー', 'web.detail.share': '共有', 'web.detail.note': 'メモ', 'web.detail.source': '出典', 'web.edit.title': 'タイトル', 'web.edit.body': '本文', 'web.edit.type': '種類', 'web.edit.cat': 'カテゴリ', 'web.edit.model': '対象モデル', 'web.edit.tags': 'タグ', 'web.edit.note': 'メモ', 'web.edit.var': '検出された変数', 'web.edit.paste': 'クリップボードから貼り付け', 'web.edit.suggest': 'おすすめタグ', 'web.key.local': 'キーはこのブラウザにのみ保存されます。残高照会はブラウザから各社へ直接送信され、izyAether のサーバーを経由せず、クラウド同期もされません' },
  'ko-KR': { 'web.login.title': '로그인', 'web.login.hint': '로그인하면 멤버십과 직접 만든 Prompt가 기기 간에 동기화됩니다(API Key는 업로드되지 않음)', 'web.login.email': '이메일', 'web.login.code': '인증 코드', 'web.login.send': '코드 받기', 'web.login.sent': '코드를 보냈습니다', 'web.login.submit': '로그인', 'web.login.err': '로그인 실패 — 이메일과 코드를 확인하세요', 'web.logout': '로그아웃', 'web.sync.on': '클라우드 동기화 사용 중', 'web.sync.off': '로그인하지 않아 데이터는 이 기기에만 저장됩니다', 'web.sync.ok': '동기화됨', 'web.sync.fail': '동기화 실패', 'web.sort': '정렬', 'web.copied': '복사됨', 'web.proxy': '프록시 서비스 필요', 'web.needOrg': '조직 ID', 'web.cover': '커버', 'web.cover.preset': '커버 {0}', 'web.count': '{0}개', 'web.light': '라이트', 'web.dark': '다크', 'web.system': '시스템 따르기', 'web.back': '뒤로', 'web.fav.only': '즐겨찾기만', 'web.trash.entry': '휴지통', 'web.drag.hint': '카드를 길게 눌러 순서 변경', 'web.limit.prompt': '무료 버전은 직접 만든 Prompt {0}개까지', 'web.limit.cat': '무료 버전은 분류 {0}개까지', 'web.clip.code': '공유 코드를 찾았습니다. "{0}"을(를) 가져올까요?', 'web.clip.text': '클립보드에 {0}자 있습니다. 새로 만들까요?', 'web.sub.trash': '휴지통', 'web.sub.import': '가져오기', 'web.sub.cats': '분류 관리', 'web.sub.detail': '상세', 'web.sub.new': '새 Prompt', 'web.sub.edit': '편집', 'web.sub.addkey': 'Key 추가', 'web.sub.qdetail': '계정 상세', 'web.sub.vguide': '연결 안내', 'web.sub.calc': '비용 계산기', 'web.sub.compare': '모델 비교', 'web.sub.profile': '프로필', 'web.plans': '플랜 비교', 'web.plans.free': '무료', 'web.theme': '테마', 'web.avatar': '아바타', 'web.avatar.app': ' 앱 아이콘', 'web.export.json': 'JSON 내보내기', 'web.export.ok': '다운로드 폴더에 저장했습니다', 'web.compare': '비교', 'web.compare.pick': '비교할 모델 선택 (최대 4개)', 'web.compare.need2': '최소 2개를 선택하세요', 'web.compare.exit': '비교 종료', 'web.compare.start': '비교 시작', 'web.follow': '팔로우', 'web.follow.limit': '무료 버전은 모델 1개만 팔로우할 수 있습니다', 'web.savings': '절약 내역', 'web.savings.paid': '종량제 결제', 'web.savings.sub': '구독 시', 'web.savings.saved': '이번 달 절약', 'web.alert': '잔액 알림', 'web.alert.th': '{0} 미만이면 강조', 'web.month': '이번 달 사용', 'web.total': '총 잔액', 'web.badge.low': '{0}개 계정 잔액 부족', 'web.badge.fail': '{0}개 조회 실패', 'web.mask.key': '키 (숨김)', 'web.retry': '다시 시도', 'web.open.console': '콘솔 열기', 'web.restored': '복구됨', 'web.confirm.del': '완전히 삭제할까요? 되돌릴 수 없습니다', 'web.album': '사진에서 선택', 'web.need.key': '먼저 Key를 입력하세요', 'web.need.name': '제목과 본문은 필수입니다', 'web.save.ok': '저장됨', 'web.import.paste': '원문 붙여넣기', 'web.import.file': '파일 선택', 'web.import.manual': '직접 만들기', 'web.import.split': '자동 분리', 'web.import.run': '{0}개 가져오기', 'web.import.done': '{0}개 가져왔습니다', 'web.import.busy': '처리 중…', 'web.vg.manual': '아래 제공사는 공식 콘솔에서 사용량을 확인합니다', 'web.calc.run': '계산', 'web.calc.cheapest': '최저가', 'web.calc.quality': '최고 품질', 'web.calc.code': '코드 복사', 'web.calc.empty': '항목을 입력하고 계산하세요', 'web.calc.tokens': '예상 token', 'web.qd.trend': '잔액 추이', 'web.qd.recent': '최근 기록', 'web.qd.nodata': '데이터가 없습니다. 새로고침하세요', 'web.cmp.lowest': '최저', 'web.cmp.longest': '최장', 'web.cmp.highest': '최고', 'web.cats.new': '새 분류', 'web.cats.rename': '이름 바꾸기', 'web.cats.del': '삭제', 'web.cats.hint': '분류를 삭제해도 항목은 미분류로 남습니다', 'web.trash.restore': '복구', 'web.trash.empty': '휴지통이 비어 있습니다', 'web.trash.keep': '7일간 보관됩니다', 'web.trash.all': '모두 복구', 'web.trash.clear': '모두 삭제', 'web.detail.vars': '변수', 'web.detail.use': '사용', 'web.detail.copy': '본문 복사', 'web.detail.share': '공유', 'web.detail.note': '메모', 'web.detail.source': '출처', 'web.edit.title': '제목', 'web.edit.body': '본문', 'web.edit.type': '유형', 'web.edit.cat': '분류', 'web.edit.model': '대상 모델', 'web.edit.tags': '태그', 'web.edit.note': '메모', 'web.edit.var': '감지된 변수', 'web.edit.paste': '클립보드에서 붙여넣기', 'web.edit.suggest': '추천 태그', 'web.key.local': '키는 이 브라우저에만 저장됩니다. 잔액 조회는 브라우저에서 업체로 직접 전송되며 izyAether 서버를 거치지 않고 클라우드 동기화에도 포함되지 않습니다' },
  'de-DE': { 'web.login.title': 'Anmelden', 'web.login.hint': 'Nach der Anmeldung werden Mitgliedschaft und eigene Prompts geräteübergreifend synchronisiert (API-Schlüssel werden nie hochgeladen)', 'web.login.email': 'E-Mail', 'web.login.code': 'Bestätigungscode', 'web.login.send': 'Code senden', 'web.login.sent': 'Code gesendet', 'web.login.submit': 'Anmelden', 'web.login.err': 'Anmeldung fehlgeschlagen – E-Mail und Code prüfen', 'web.logout': 'Abmelden', 'web.sync.on': 'Cloud-Synchronisierung aktiv', 'web.sync.off': 'Nicht angemeldet – Daten bleiben auf diesem Gerät', 'web.sync.ok': 'Synchronisiert', 'web.sync.fail': 'Synchronisierung fehlgeschlagen', 'web.sort': 'Sortieren', 'web.copied': 'Kopiert', 'web.proxy': 'Proxy-Dienst nötig', 'web.needOrg': 'Organisations-ID', 'web.cover': 'Titelbild', 'web.cover.preset': 'Titelbild {0}', 'web.count': '{0} Einträge', 'web.light': 'Hell', 'web.dark': 'Dunkel', 'web.system': 'System folgen', 'web.back': 'Zurück', 'web.fav.only': 'Nur Favoriten', 'web.trash.entry': 'Papierkorb', 'web.drag.hint': 'Karte lange drücken zum Sortieren', 'web.limit.prompt': 'Kostenlos: maximal {0} eigene Prompts', 'web.limit.cat': 'Kostenlos: maximal {0} Kategorien', 'web.clip.code': 'Freigabecode gefunden – „{0}“ importieren?', 'web.clip.text': 'Zwischenablage hat {0} Zeichen – Prompt erstellen?', 'web.sub.trash': 'Papierkorb', 'web.sub.import': 'Import', 'web.sub.cats': 'Kategorien', 'web.sub.detail': 'Detail', 'web.sub.new': 'Neuer Prompt', 'web.sub.edit': 'Bearbeiten', 'web.sub.addkey': 'Schlüssel hinzufügen', 'web.sub.qdetail': 'Kontodetail', 'web.sub.vguide': 'Einrichtungsanleitung', 'web.sub.calc': 'Kostenrechner', 'web.sub.compare': 'Modelle vergleichen', 'web.sub.profile': 'Profil', 'web.plans': 'Pläne vergleichen', 'web.plans.free': 'Kostenlos', 'web.theme': 'Darstellung', 'web.avatar': 'Avatar', 'web.avatar.app': ' App-Symbol', 'web.export.json': 'JSON exportieren', 'web.export.ok': 'In Downloads gespeichert', 'web.compare': 'Vergleich', 'web.compare.pick': 'Modelle wählen (max. 4)', 'web.compare.need2': 'Mindestens 2 Modelle', 'web.compare.exit': 'Vergleich beenden', 'web.compare.start': 'Vergleich starten', 'web.follow': 'Beobachten', 'web.follow.limit': 'Kostenlos nur 1 beobachtetes Modell', 'web.savings': 'Sparbuch', 'web.savings.paid': 'Nutzungsbasiert', 'web.savings.sub': 'Mit Abo', 'web.savings.saved': 'Diesen Monat gespart', 'web.alert': 'Saldo-Warnung', 'web.alert.th': 'Unter {0} markieren', 'web.month': 'Dieses Monat verbraucht', 'web.total': 'Gesamtsaldo', 'web.badge.low': '{0} Konten niedrig', 'web.badge.fail': '{0} fehlgeschlagen', 'web.mask.key': 'Schlüssel (verborgen)', 'web.retry': 'Erneut versuchen', 'web.open.console': 'Konsole öffnen', 'web.restored': 'Wiederhergestellt', 'web.confirm.del': 'Endgültig löschen? Nicht rückgängig machbar', 'web.album': 'Aus Fotos wählen', 'web.need.key': 'Bitte zuerst einen Schlüssel eingeben', 'web.need.name': 'Titel und Text sind erforderlich', 'web.save.ok': 'Gespeichert', 'web.import.paste': 'Text einfügen', 'web.import.file': 'Datei wählen', 'web.import.manual': 'Manuell erstellen', 'web.import.split': 'Automatisch teilen', 'web.import.run': '{0} importieren', 'web.import.done': '{0} importiert', 'web.import.busy': 'Verarbeitung…', 'web.vg.manual': 'Diese Anbieter zeigen die Nutzung in ihrer Konsole', 'web.calc.run': 'Berechnen', 'web.calc.cheapest': 'Am günstigsten', 'web.calc.quality': 'Beste Qualität', 'web.calc.code': 'Code kopieren', 'web.calc.empty': 'Felder ausfüllen und berechnen', 'web.calc.tokens': 'Geschätzte Tokens', 'web.qd.trend': 'Saldo-Verlauf', 'web.qd.recent': 'Letzte Einträge', 'web.qd.nodata': 'Noch keine Daten – bitte aktualisieren', 'web.cmp.lowest': 'Niedrigster', 'web.cmp.longest': 'Längster', 'web.cmp.highest': 'Höchster', 'web.cats.new': 'Neue Kategorie', 'web.cats.rename': 'Umbenennen', 'web.cats.del': 'Löschen', 'web.cats.hint': 'Kategorielöschung behält Prompts (unkategorisiert)', 'web.trash.restore': 'Wiederherstellen', 'web.trash.empty': 'Papierkorb ist leer', 'web.trash.keep': 'Einträge bleiben 7 Tage', 'web.trash.all': 'Alle wiederherstellen', 'web.trash.clear': 'Leeren', 'web.detail.vars': 'Variablen', 'web.detail.use': 'Verwenden', 'web.detail.copy': 'Text kopieren', 'web.detail.share': 'Teilen', 'web.detail.note': 'Notiz', 'web.detail.source': 'Quelle', 'web.edit.title': 'Titel', 'web.edit.body': 'Text', 'web.edit.type': 'Typ', 'web.edit.cat': 'Kategorie', 'web.edit.model': 'Zielmodell', 'web.edit.tags': 'Tags', 'web.edit.note': 'Notiz', 'web.edit.var': 'Erkannte Variablen', 'web.edit.paste': 'Aus Zwischenablage einfügen', 'web.edit.suggest': 'Vorgeschlagene Tags', 'web.key.local': 'Der Schlüssel bleibt in diesem Browser. Guthabenabfragen gehen direkt vom Browser zum Anbieter, nie über izyAether-Server, und werden nicht in die Cloud synchronisiert' },
  'es-ES': { 'web.login.title': 'Iniciar sesión', 'web.login.hint': 'Tras iniciar sesión, la membresía y tus prompts se sincronizan entre dispositivos (las claves API nunca se suben)', 'web.login.email': 'Correo electrónico', 'web.login.code': 'Código de verificación', 'web.login.send': 'Enviar código', 'web.login.sent': 'Código enviado', 'web.login.submit': 'Iniciar sesión', 'web.login.err': 'Error al iniciar sesión: revisa el correo y el código', 'web.logout': 'Cerrar sesión', 'web.sync.on': 'Sincronización en la nube activa', 'web.sync.off': 'No has iniciado sesión: los datos se quedan en este dispositivo', 'web.sync.ok': 'Sincronizado', 'web.sync.fail': 'Error de sincronización', 'web.sort': 'Ordenar', 'web.copied': 'Copiado', 'web.proxy': 'Se necesita un proxy', 'web.needOrg': 'ID de organización', 'web.cover': 'Portada', 'web.cover.preset': 'Portada {0}', 'web.count': '{0} elementos', 'web.light': 'Claro', 'web.dark': 'Oscuro', 'web.system': 'Seguir al sistema', 'web.back': 'Atrás', 'web.fav.only': 'Solo favoritos', 'web.trash.entry': 'Papelera', 'web.drag.hint': 'Mantén pulsada una tarjeta para ordenar', 'web.limit.prompt': 'El plan gratuito permite {0} prompts propios', 'web.limit.cat': 'El plan gratuito permite {0} categorías', 'web.clip.code': 'Se detectó un código compartido, ¿importar «{0}»?', 'web.clip.text': 'El portapapeles tiene {0} caracteres, ¿crear un prompt?', 'web.sub.trash': 'Papelera', 'web.sub.import': 'Importar', 'web.sub.cats': 'Categorías', 'web.sub.detail': 'Detalle', 'web.sub.new': 'Nuevo prompt', 'web.sub.edit': 'Editar', 'web.sub.addkey': 'Añadir clave', 'web.sub.qdetail': 'Detalle de cuenta', 'web.sub.vguide': 'Guía de conexión', 'web.sub.calc': 'Calculadora de coste', 'web.sub.compare': 'Comparar modelos', 'web.sub.profile': 'Perfil', 'web.plans': 'Comparar planes', 'web.plans.free': 'Gratis', 'web.theme': 'Apariencia', 'web.avatar': 'Avatar', 'web.avatar.app': ' icono de la app', 'web.export.json': 'Exportar JSON', 'web.export.ok': 'Guardado en descargas', 'web.compare': 'Comparar', 'web.compare.pick': 'Elige modelos (máx. 4)', 'web.compare.need2': 'Elige al menos 2 modelos', 'web.compare.exit': 'Salir de la comparación', 'web.compare.start': 'Empezar', 'web.follow': 'Seguir', 'web.follow.limit': 'El plan gratuito solo permite 1 modelo seguido', 'web.savings': 'Libro de ahorro', 'web.savings.paid': 'Pago por uso', 'web.savings.sub': 'Con suscripción', 'web.savings.saved': 'Ahorrado este mes', 'web.alert': 'Aviso de saldo', 'web.alert.th': 'Resaltar por debajo de {0}', 'web.month': 'Gasto del mes', 'web.total': 'Saldo total', 'web.badge.low': '{0} cuentas bajas', 'web.badge.fail': '{0} con error', 'web.mask.key': 'Clave (oculta)', 'web.retry': 'Reintentar', 'web.open.console': 'Abrir consola', 'web.restored': 'Restaurado', 'web.confirm.del': '¿Eliminar definitivamente? No se puede deshacer', 'web.album': 'Elegir de fotos', 'web.need.key': 'Introduce primero una clave', 'web.need.name': 'Título y cuerpo obligatorios', 'web.save.ok': 'Guardado', 'web.import.paste': 'Pegar texto', 'web.import.file': 'Elegir archivo', 'web.import.manual': 'Crear a mano', 'web.import.split': 'División inteligente', 'web.import.run': 'Importar {0}', 'web.import.done': 'Importado {0}', 'web.import.busy': 'Procesando…', 'web.vg.manual': 'Estos proveedores muestran el uso en su consola', 'web.calc.run': 'Calcular', 'web.calc.cheapest': 'Más barato', 'web.calc.quality': 'Mejor calidad', 'web.calc.code': 'Copiar código', 'web.calc.empty': 'Rellena los campos y calcula', 'web.calc.tokens': 'Tokens estimados', 'web.qd.trend': 'Tendencia del saldo', 'web.qd.recent': 'Registros recientes', 'web.qd.nodata': 'Aún sin datos — actualiza y reintenta', 'web.cmp.lowest': 'Más bajo', 'web.cmp.longest': 'Más largo', 'web.cmp.highest': 'Más alto', 'web.cats.new': 'Nueva categoría', 'web.cats.rename': 'Renombrar', 'web.cats.del': 'Eliminar', 'web.cats.hint': 'Al borrar una categoría sus prompts quedan sin categoría', 'web.trash.restore': 'Restaurar', 'web.trash.empty': 'La papelera está vacía', 'web.trash.keep': 'Los elementos se guardan 7 días', 'web.trash.all': 'Restaurar todo', 'web.trash.clear': 'Vaciar', 'web.detail.vars': 'Variables', 'web.detail.use': 'Usar', 'web.detail.copy': 'Copiar cuerpo', 'web.detail.share': 'Compartir', 'web.detail.note': 'Nota', 'web.detail.source': 'Fuente', 'web.edit.title': 'Título', 'web.edit.body': 'Cuerpo', 'web.edit.type': 'Tipo', 'web.edit.cat': 'Categoría', 'web.edit.model': 'Modelo destino', 'web.edit.tags': 'Etiquetas', 'web.edit.note': 'Nota', 'web.edit.var': 'Variables detectadas', 'web.edit.paste': 'Pegar del portapapeles', 'web.edit.suggest': 'Etiquetas sugeridas', 'web.key.local': 'La clave solo se guarda en este navegador. Las consultas de saldo van directamente del navegador al proveedor, sin pasar por servidores de izyAether, y no se sincronizan en la nube' },
  'fr-FR': { 'web.login.title': 'Se connecter', 'web.login.hint': 'Après la connexion, abonnement et prompts sont synchronisés entre appareils (les clés API ne sont jamais envoyées)', 'web.login.email': 'Adresse e-mail', 'web.login.code': 'Code de vérification', 'web.login.send': 'Envoyer le code', 'web.login.sent': 'Code envoyé', 'web.login.submit': 'Se connecter', 'web.login.err': 'Échec de la connexion — vérifiez le courriel et le code', 'web.logout': 'Se déconnecter', 'web.sync.on': 'Synchronisation cloud activée', 'web.sync.off': 'Non connecté — les données restent sur cet appareil', 'web.sync.ok': 'Synchronisé', 'web.sync.fail': 'Échec de la synchronisation', 'web.sort': 'Trier', 'web.copied': 'Copié', 'web.proxy': 'Un proxy est nécessaire', 'web.needOrg': 'ID d organisation', 'web.cover': 'Couverture', 'web.cover.preset': 'Couverture {0}', 'web.count': '{0} éléments', 'web.light': 'Clair', 'web.dark': 'Sombre', 'web.system': 'Suivre le système', 'web.back': 'Retour', 'web.fav.only': 'Favoris uniquement', 'web.trash.entry': 'Corbeille', 'web.drag.hint': 'Maintenez une carte pour la déplacer', 'web.limit.prompt': 'Gratuit : {0} prompts personnels maximum', 'web.limit.cat': 'Gratuit : {0} catégories maximum', 'web.clip.code': 'Code de partage détecté — importer « {0} » ?', 'web.clip.text': 'Le presse-papier contient {0} caractères — créer un prompt ?', 'web.sub.trash': 'Corbeille', 'web.sub.import': 'Importer', 'web.sub.cats': 'Catégories', 'web.sub.detail': 'Détail', 'web.sub.new': 'Nouveau prompt', 'web.sub.edit': 'Modifier', 'web.sub.addkey': 'Ajouter une clé', 'web.sub.qdetail': 'Détail du compte', 'web.sub.vguide': 'Guide de connexion', 'web.sub.calc': 'Calculateur de coût', 'web.sub.compare': 'Comparer les modèles', 'web.sub.profile': 'Profil', 'web.plans': 'Comparer les offres', 'web.plans.free': 'Gratuit', 'web.theme': 'Apparence', 'web.avatar': 'Avatar', 'web.avatar.app': ' icône de l app', 'web.export.json': 'Exporter en JSON', 'web.export.ok': 'Enregistré dans les téléchargements', 'web.compare': 'Comparer', 'web.compare.pick': 'Choisissez des modèles (4 max)', 'web.compare.need2': 'Choisissez au moins 2 modèles', 'web.compare.exit': 'Quitter la comparaison', 'web.compare.start': 'Lancer', 'web.follow': 'Suivre', 'web.follow.limit': 'Gratuit : un seul modèle suivi', 'web.savings': 'Carnet d économies', 'web.savings.paid': 'Paiement à l usage', 'web.savings.sub': 'Avec abonnement', 'web.savings.saved': 'Économisé ce mois', 'web.alert': 'Alerte de solde', 'web.alert.th': 'Surligner sous {0}', 'web.month': 'Dépense du mois', 'web.total': 'Solde total', 'web.badge.low': '{0} comptes bas', 'web.badge.fail': '{0} en échec', 'web.mask.key': 'Clé (masquée)', 'web.retry': 'Réessayer', 'web.open.console': 'Ouvrir la console', 'web.restored': 'Restauré', 'web.confirm.del': 'Supprimer définitivement ? Irréversible', 'web.album': 'Choisir dans les photos', 'web.need.key': 'Saisissez d abord une clé', 'web.need.name': 'Titre et texte obligatoires', 'web.save.ok': 'Enregistré', 'web.import.paste': 'Coller le texte', 'web.import.file': 'Choisir un fichier', 'web.import.manual': 'Créer à la main', 'web.import.split': 'Découpe intelligente', 'web.import.run': 'Importer {0}', 'web.import.done': 'Importé {0}', 'web.import.busy': 'Traitement…', 'web.vg.manual': 'Ces fournisseurs affichent l usage dans leur console', 'web.calc.run': 'Calculer', 'web.calc.cheapest': 'Le moins cher', 'web.calc.quality': 'Meilleure qualité', 'web.calc.code': 'Copier le code', 'web.calc.empty': 'Remplissez les champs puis calculez', 'web.calc.tokens': 'Tokens estimés', 'web.qd.trend': 'Évolution du solde', 'web.qd.recent': 'Derniers relevés', 'web.qd.nodata': 'Pas encore de données — actualisez', 'web.cmp.lowest': 'Le plus bas', 'web.cmp.longest': 'Le plus long', 'web.cmp.highest': 'Le plus élevé', 'web.cats.new': 'Nouvelle catégorie', 'web.cats.rename': 'Renommer', 'web.cats.del': 'Supprimer', 'web.cats.hint': 'Supprimer une catégorie conserve ses prompts (sans catégorie)', 'web.trash.restore': 'Restaurer', 'web.trash.empty': 'La corbeille est vide', 'web.trash.keep': 'Les éléments sont gardés 7 jours', 'web.trash.all': 'Tout restaurer', 'web.trash.clear': 'Vider', 'web.detail.vars': 'Variables', 'web.detail.use': 'Utiliser', 'web.detail.copy': 'Copier le texte', 'web.detail.share': 'Partager', 'web.detail.note': 'Note', 'web.detail.source': 'Source', 'web.edit.title': 'Titre', 'web.edit.body': 'Texte', 'web.edit.type': 'Type', 'web.edit.cat': 'Catégorie', 'web.edit.model': 'Modèle cible', 'web.edit.tags': 'Tags', 'web.edit.note': 'Note', 'web.edit.var': 'Variables détectées', 'web.edit.paste': 'Coller depuis le presse-papier', 'web.edit.suggest': 'Tags suggérés', 'web.key.local': 'La clé reste dans ce navigateur. Les demandes de solde partent directement du navigateur vers le fournisseur, sans passer par les serveurs izyAether, et ne sont pas synchronisées dans le cloud' },
  'ru-RU': { 'web.login.title': 'Войти', 'web.login.hint': 'После входа подписка и свои промпты синхронизируются между устройствами (API-ключи не загружаются)', 'web.login.email': 'Электронная почта', 'web.login.code': 'Код подтверждения', 'web.login.send': 'Отправить код', 'web.login.sent': 'Код отправлен', 'web.login.submit': 'Войти', 'web.login.err': 'Не удалось войти — проверьте почту и код', 'web.logout': 'Выйти', 'web.sync.on': 'Облачная синхронизация включена', 'web.sync.off': 'Вы не вошли — данные остаются на этом устройстве', 'web.sync.ok': 'Синхронизировано', 'web.sync.fail': 'Ошибка синхронизации', 'web.sort': 'Сортировка', 'web.copied': 'Скопировано', 'web.proxy': 'Нужен прокси', 'web.needOrg': 'ID организации', 'web.cover': 'Обложка', 'web.cover.preset': 'Обложка {0}', 'web.count': '{0} шт.', 'web.light': 'Светлая', 'web.dark': 'Тёмная', 'web.system': 'Как в системе', 'web.back': 'Назад', 'web.fav.only': 'Только избранные', 'web.trash.entry': 'Корзина', 'web.drag.hint': 'Удерживайте карточку для сортировки', 'web.limit.prompt': 'Бесплатно: максимум {0} своих промптов', 'web.limit.cat': 'Бесплатно: максимум {0} категорий', 'web.clip.code': 'Найден код общего доступа — импортировать «{0}»?', 'web.clip.text': 'В буфере {0} символов — создать промпт?', 'web.sub.trash': 'Корзина', 'web.sub.import': 'Импорт', 'web.sub.cats': 'Категории', 'web.sub.detail': 'Подробнее', 'web.sub.new': 'Новый промпт', 'web.sub.edit': 'Изменить', 'web.sub.addkey': 'Добавить ключ', 'web.sub.qdetail': 'Детали аккаунта', 'web.sub.vguide': 'Инструкция', 'web.sub.calc': 'Калькулятор', 'web.sub.compare': 'Сравнение моделей', 'web.sub.profile': 'Профиль', 'web.plans': 'Сравнить планы', 'web.plans.free': 'Бесплатно', 'web.theme': 'Оформление', 'web.avatar': 'Аватар', 'web.avatar.app': ' иконка приложения', 'web.export.json': 'Экспорт JSON', 'web.export.ok': 'Сохранено в загрузки', 'web.compare': 'Сравнить', 'web.compare.pick': 'Выберите модели (до 4)', 'web.compare.need2': 'Минимум 2 модели', 'web.compare.exit': 'Выйти из сравнения', 'web.compare.start': 'Начать', 'web.follow': 'Отслеживать', 'web.follow.limit': 'Бесплатно можно отслеживать только 1 модель', 'web.savings': 'Журнал экономии', 'web.savings.paid': 'По факту', 'web.savings.sub': 'С подпиской', 'web.savings.saved': 'Сэкономлено за месяц', 'web.alert': 'Оповещение о балансе', 'web.alert.th': 'Подсвечивать ниже {0}', 'web.month': 'Расход за месяц', 'web.total': 'Всего баланс', 'web.badge.low': '{0} аккаунтов с низким балансом', 'web.badge.fail': '{0} с ошибкой', 'web.mask.key': 'Ключ (скрыт)', 'web.retry': 'Повторить', 'web.open.console': 'Открыть консоль', 'web.restored': 'Восстановлено', 'web.confirm.del': 'Удалить навсегда? Это необратимо', 'web.album': 'Выбрать из фото', 'web.need.key': 'Сначала введите ключ', 'web.need.name': 'Заголовок и текст обязательны', 'web.save.ok': 'Сохранено', 'web.import.paste': 'Вставить текст', 'web.import.file': 'Выбрать файл', 'web.import.manual': 'Создать вручную', 'web.import.split': 'Авто-разбор', 'web.import.run': 'Импортировать {0}', 'web.import.done': 'Импортировано {0}', 'web.import.busy': 'Обработка…', 'web.vg.manual': 'Эти поставщики показывают расход в своей консоли', 'web.calc.run': 'Рассчитать', 'web.calc.cheapest': 'Самая дешёвая', 'web.calc.quality': 'Лучшее качество', 'web.calc.code': 'Скопировать код', 'web.calc.empty': 'Заполните поля и рассчитайте', 'web.calc.tokens': 'Оценка токенов', 'web.qd.trend': 'Динамика баланса', 'web.qd.recent': 'Последние записи', 'web.qd.nodata': 'Данных нет — обновите', 'web.cmp.lowest': 'Минимум', 'web.cmp.longest': 'Максимум', 'web.cmp.highest': 'Максимум', 'web.cats.new': 'Новая категория', 'web.cats.rename': 'Переименовать', 'web.cats.del': 'Удалить', 'web.cats.hint': 'При удалении категории промпты остаются без категории', 'web.trash.restore': 'Восстановить', 'web.trash.empty': 'Корзина пуста', 'web.trash.keep': 'Хранится 7 дней', 'web.trash.all': 'Восстановить все', 'web.trash.clear': 'Очистить', 'web.detail.vars': 'Переменные', 'web.detail.use': 'Использовать', 'web.detail.copy': 'Копировать текст', 'web.detail.share': 'Поделиться', 'web.detail.note': 'Заметка', 'web.detail.source': 'Источник', 'web.edit.title': 'Заголовок', 'web.edit.body': 'Текст', 'web.edit.type': 'Тип', 'web.edit.cat': 'Категория', 'web.edit.model': 'Целевая модель', 'web.edit.tags': 'Теги', 'web.edit.note': 'Заметка', 'web.edit.var': 'Найденные переменные', 'web.edit.paste': 'Вставить из буфера', 'web.edit.suggest': 'Рекомендуемые теги', 'web.key.local': 'Ключ хранится только в этом браузере. Запросы баланса идут из браузера напрямую к провайдеру, минуя серверы izyAether, и не синхронизируются с облаком' }
};
/* 2026-10-21 界面风格 */
(function () {
  const add = {
    'zh-CN': ['界面风格', '经典', '沉浸玻璃', '沉浸玻璃下固定为深色', '查看全部 {0} 条', '图片太大，换一张试试', '全部 {0}', '夜海（可换成照片）', '内置分类', '我的分类', '还没有自建分类，点右上角「新建」添加'],
    'zh-TW': ['介面風格', '經典', '沉浸玻璃', '沉浸玻璃下固定為深色', '查看全部 {0} 條', '圖片太大，換一張試試', '全部 {0}', '夜海（可換成照片）', '內建分類', '我的分類', '還沒有自建分類，點右上角「新建」新增'],
    'en-US': ['Style', 'Classic', 'Glass', 'Glass style is always dark', 'See all {0}', 'Image too large, try another', 'All {0}', 'Night sea (or your photo)', 'Built-in', 'Mine', 'No custom categories yet. Tap “New” to add one.'],
    'ja-JP': ['スタイル', 'クラシック', 'ガラス', 'ガラスは常にダーク', 'すべて表示（{0}）', '画像が大きすぎます', 'すべて {0}', '夜の海（写真に変更可）', '内蔵カテゴリ', 'マイカテゴリ', 'まだありません。右上の「新規」で追加'],
    'ko-KR': ['스타일', '클래식', '글래스', '글래스는 항상 다크', '{0}개 모두 보기', '이미지가 너무 큽니다', '전체 {0}', '밤바다 (사진으로 변경 가능)', '기본 분류', '내 분류', '아직 없습니다. 오른쪽 위 「새로 만들기」로 추가'],
    'de-DE': ['Stil', 'Klassisch', 'Glas', 'Glas ist immer dunkel', 'Alle {0} anzeigen', 'Bild zu groß', 'Alle {0}', 'Nachtmeer (oder Foto)', 'Integriert', 'Eigene', 'Noch keine eigenen Kategorien – oben „Neu“ tippen'],
    'es-ES': ['Estilo', 'Clásico', 'Cristal', 'Cristal siempre es oscuro', 'Ver los {0}', 'Imagen demasiado grande', 'Todos {0}', 'Mar nocturno (o tu foto)', 'Integradas', 'Mías', 'Aún no hay categorías propias. Toca «Nueva»'],
    'fr-FR': ['Style', 'Classique', 'Verre', 'Le style verre est toujours sombre', 'Voir les {0}', 'Image trop lourde', 'Tous {0}', 'Mer de nuit (ou photo)', 'Intégrées', 'Les miennes', 'Aucune catégorie perso. Touchez « Nouvelle »'],
    'ru-RU': ['Стиль', 'Классика', 'Стекло', 'Стекло всегда тёмное', 'Показать все ({0})', 'Слишком большое изображение', 'Все {0}', 'Ночное море (или фото)', 'Встроенные', 'Мои', 'Своих категорий пока нет — нажмите «Новая»']
  };
  Object.keys(add).forEach(function (l) {
    WEB[l] = WEB[l] || {};
    WEB[l]['web.style'] = add[l][0]; WEB[l]['web.style.classic'] = add[l][1];
    WEB[l]['web.style.glass'] = add[l][2]; WEB[l]['web.style.darkonly'] = add[l][3];
    WEB[l]['web.style.more'] = add[l][4];
    WEB[l]['web.cover.tooBig'] = add[l][5];
    WEB[l]['web.style.all'] = add[l][6];
    WEB[l]['web.cover.sea'] = add[l][7];
    WEB[l]['web.cat.builtin'] = add[l][8]; WEB[l]['web.cat.mine'] = add[l][9]; WEB[l]['web.cat.empty'] = add[l][10];
  });
})();
function guessLang() {
  const n = (navigator.language || 'zh-CN');
  if (LANGS.some(function (x) { return x[0] === n; })) return n;
  const short = n.split('-')[0];
  const hit = LANGS.filter(function (x) { return x[0].indexOf(short + '-') === 0; })[0];
  return hit ? hit[0] : 'en-US';
}

/* ══════════ 存储 ══════════ */
const store = {
  get(k, def) {
    try { const s = localStorage.getItem(k); return s === null ? def : JSON.parse(s); } catch (e) { return def; }
  },
  set(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { }
    /* 2026-10-19：已去掉云同步 */
  }
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const yuan = n => '¥' + Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
function toast(msg) {
  /* 2026-12-14 修：index 是 <div id="toast" class="toast">；原先只写 className='on' 把 .toast 基类冲掉 →
     position fixed / 居中 / 底色全失效，toast 不可见。现在始终保留 .toast，只切 .on；
     也不依赖 index 是否带 class（缺失时这里补上），隐藏时回到 .toast 基态。 */
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('toast');
  el.classList.add('on');
  clearTimeout(window.__tt);
  window.__tt = setTimeout(function () { el.classList.remove('on'); }, 1800);
}
function copyText(s) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(s).then(function () { toast(t('web.copied')); }, function () { fallbackCopy(s); });
  } else fallbackCopy(s);
}
function fallbackCopy(s) {
  const ta = document.createElement('textarea');
  ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); toast(t('web.copied')); } catch (e) { toast('copy failed'); }
  ta.remove();
}

/* ══════════ 会员（唯一判定口径，逐条对齐 app common/ProState.ets） ══════════
 * 三态：0 = 免费（试用已过、未购买）→ 30 条 / 3 分类上限
 *       1 = 7 天全功能试用期（安装起算）→ 不限
 *       2 = 已购（年会员未过期 / 永久）→ 不限
 * 所有付费墙只认 hasFullAccess() 一个入口，与 app「显示不限、实际也被放行」一致 */
const TRIAL_DAYS = 7, DAY_MS = 86400000, YEAR_MS = 365 * DAY_MS;
function firstLaunch() {
  let f = store.get(LS.first, 0);
  if (!f) { f = Date.now(); store.set(LS.first, f); }
  return f;
}
function proPlan() {
  const v = store.get(LS.pro, '');
  return (v === 'annual' || v === 'forever') ? v : 'free';
}
function proUntil() {
  const v = store.get(LS.proUntil, -1);
  return typeof v === 'number' ? v : -1;
}
function proPurchased() {
  const p = proPlan();
  if (p === 'forever') return true;
  if (p !== 'annual') return false;
  return proUntil() > Date.now();
}
/* 与 App 的 PAYWALL_ENABLED 一致：首发全部免费，会员卡 / 价格 / 升级入口不出现 */
const PAYWALL_ENABLED = false;
function trialActive() {
  if (!PAYWALL_ENABLED) return true;
  if (proPurchased()) return true;
  const f = firstLaunch();
  if (f <= 0) return true;
  return Date.now() - f < TRIAL_DAYS * DAY_MS;
}
function hasFullAccess() { return trialActive(); }
function isPro() { return trialActive(); }
/* 与 App data/BuiltinPrompts.ets FREE_SKILL_IDS 一致：Prompt 全免费，Skill 只这几条免费 */
const FREE_SKILL_IDS = ['bi_sk_paper_read', 'bi_sk_learn_topic', 'bi_sk_skill_creator'];
function isMemberItem(p) { return !!p && p.builtin === true && p.type === 'skill' && FREE_SKILL_IDS.indexOf(p.id) < 0; }
function proStatus() { return proPurchased() ? 2 : (trialActive() ? 1 : 0); }
function proIsFree() { return proPlan() === 'free' && !trialActive(); }
function trialDaysLeft() {
  const f = firstLaunch();
  return Math.max(0, TRIAL_DAYS - Math.floor((Date.now() - f) / DAY_MS));
}
function proDaysLeft() {
  if (proPurchased()) {
    if (proPlan() === 'forever') return -1;
    return Math.max(0, Math.ceil((proUntil() - Date.now()) / DAY_MS));
  }
  if (trialActive()) return -1;
  return 0;
}
function proTitle() {
  const p = proPlan();
  if (p === 'forever') return t('mine.pro.forever');
  if (p === 'annual') return t('mine.pro.annual');
  if (trialActive()) return t('mine.pro.trial');
  return t('mine.pro.free');
}
function proSubText() {
  const p = proPlan();
  if (p === 'forever') return t('mine.pro.forever.sub');
  if (p === 'annual') return t('mine.pro.annual.sub', proDaysLeft());
  if (trialActive()) return t('mine.pro.trial.days', trialDaysLeft());
  /* App 2026-10-18：有额度数据 → 本月按量实付 vs 若走订阅（SavingsService.hasData）；没有 → Pro 解锁什么 */
  const sv = savingsData();
  if (sv.lines.length > 0) return t('mine.pro.free.save', calcFmtCny(sv.paid), calcFmtCny(sv.sub));
  return t('mine.pro.free.pitch');
}
/* 2026-12-14 对齐手机 PromptRepo.FREE_LIMIT：免费自建上限 20（原 30）；fork 不占额度（额度按非 fork 自建数算） */
const LIMIT_PROMPT = 20, LIMIT_CAT = 3, LIMIT_FOLLOW = 1;
/* App LibraryPage.QUOTA_SHOW_AT：免费版自建条数达到这个数才在页头显示「N/30」分母 */
const LIB_QUOTA_SHOW_AT = 20;

/* ══════════ 图标 ══════════ */
const svg = (d, size, sw, color) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
/* 填充型图标（App isFilled：More / Sparkle / Zap） */
const svgF = (d, size, color) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" stroke="none">${d}</svg>`;
const IC = {
  search: () => svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', 16, 2, '#98A1A9'),
  searchL: () => svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', 17, 2, '#98A1A9'),
  searchW: (s) => svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', s || 17, 2, '#FFFFFF'),
  close: () => svg('<path d="M6 6l12 12M18 6L6 18"/>', 14, 2, '#98A1A9'),
  right: () => svg('<path d="M9 5l7 7-7 7"/>', 14, 2, '#C3CAD3'),
  left: () => svg('<path d="M15 5l-7 7 7 7"/>', 18, 2, '#182431'),
  chevR: () => svg('<path d="M9 18L15 12L9 6"/>', 12, 2.2, '#98A1A9'),
  chevR2: () => svg('<path d="M9 18L15 12L9 6"/>', 20, 2.2, '#98A1A9'),
  chevRP: () => svg('<path d="M9 18L15 12L9 6"/>', 15, 2.2, '#0A59F7'),
  chevD: () => svg('<path d="M6 9.2L12 15.2L18 9.2"/>', 16, 2.2, '#667788'),
  arrowUR: () => svg('<path d="M7 7L17 7L17 17M7 17L17 7"/>', 13, 2, '#0A59F7'),
  lock: () => svg('<path d="M8 10.5L8 7.2A4 4 0 0 1 16 7.2L16 10.5M5.6 10.5H18.4A2.1 2.1 0 0 1 20.5 12.6V19.4A2.1 2.1 0 0 1 18.4 21.5H5.6A2.1 2.1 0 0 1 3.5 19.4V12.6A2.1 2.1 0 0 1 5.6 10.5Z"/>', 12, 1.8, '#98A1A9'),
  checkOk: () => svg('<path d="M20 6.5L9.5 17L4.5 12"/>', 15, 2.2, '#0F9B8E'),
  closeWarn: () => svg('<path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5"/>', 13, 2.2, '#E84026'),
  trashBig: () => svg('<path d="M3.8 6.6H20.2M9.4 6.6V4.6A1 1 0 0 1 10.4 3.6H13.6A1 1 0 0 1 14.6 4.6V6.6M5.6 6.6V19.4A1.9 1.9 0 0 0 7.5 21.3H16.5A1.9 1.9 0 0 0 18.4 19.4V6.6M10.1 10.4V17.5M13.9 10.4V17.5"/>', 30, 1.8, '#98A1A9'),
  more: (s, c) => svgF('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>', s || 17, c || '#FFFFFF'),
  plusBig: (s, c) => svg('<path d="M5 12H19M12 5V19"/>', s || 18, 2, c || '#FFFFFF'),
  sparkle: () => svg('<path d="M12 3l1.8 4.6L18.4 9.4l-4.6 1.8L12 15.8l-1.8-4.6L5.6 9.4l4.6-1.8z"/><path d="M18.5 15l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z"/>', 13, 1.6, '#0A59F7'),
  spark: () => svg('<path d="M12 3l1.8 4.6L18.4 9.4l-4.6 1.8L12 15.8l-1.8-4.6L5.6 9.4l4.6-1.8z"/>', 19, 1.8, '#FFFFFF'),
  /* App IconKind.Sparkle / Zap：填充型（库卡与回收站卡片徽章同款） */
  sparkleW: (s) => svgF('<path d="M12 2.2C12.6 7.6 16.4 11.4 21.8 12C16.4 12.6 12.6 16.4 12 21.8C11.4 16.4 7.6 12.6 2.2 12C7.6 11.4 11.4 7.6 12 2.2Z"/>', s || 19, '#FFFFFF'),
  /* App IconKind.Prompt：对话气泡（2026-10-19 替换星芒，避开 Gemini 标志） */
  promptW: (s, c) => svgF('<path d="M5.2 3.6H18.8A2.8 2.8 0 0 1 21.6 6.4V14.6A2.8 2.8 0 0 1 18.8 17.4H10.6L5.6 21.2L6.6 17.4H5.2A2.8 2.8 0 0 1 2.4 14.6V6.4A2.8 2.8 0 0 1 5.2 3.6Z"/>', s || 19, c || '#FFFFFF'),
  zapW: (s) => svgF('<path d="M13.6 2L5 13.4H11.2L10.4 22L19 10.6H12.8Z"/>', s || 19, '#FFFFFF'),
  zap: () => svg('<path d="M13 2L4 14h6l-1 8 9-12h-6z"/>', 19, 1.8, '#FFFFFF'),
  checkW: () => svg('<path d="M4 12l5 5L20 6"/>', 13, 2.2, '#FFFFFF'),
  trashL: () => svg('<path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/>', 16, 1.8, '#667788'),
  plusS: () => svg('<path d="M12 5v14M5 12h14"/>', 15, 2, '#0A59F7'),
  copy: () => svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 012-2h8"/>', 15, 2, '#667788'),
  star: (on) => svg('<path d="M12 3.6l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 9.3l5.4-.8z" fill="' + (on ? '#F5A623' : 'none') + '"/>', 15, 1.6, on ? '#F5A623' : '#98A1A9'),
  trash: () => svg('<path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/>', 16, 1.8, '#98A1A9'),
  plus: () => svg('<path d="M12 5v14M5 12h14"/>', 18, 2, '#0A59F7'),
  edit: () => svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>', 15, 1.8, '#667788'),
  share: () => svg('<path d="M12 15V4M8 8l4-4 4 4"/><path d="M4 14v5h16v-5"/>', 16, 1.8, '#667788'),
  check: () => svg('<path d="M4 12l5 5L20 6"/>', 15, 2, '#0A59F7'),
  refresh: () => svg('<path d="M20 11a8 8 0 10-2.5 5.8"/><path d="M20 5v6h-6"/>', 15, 2, '#182431'),
  /* 2026-12-14 我的版 / 多选 / 滑杆工具：卡片「改」19 线性铅笔、页头 Tune 三条滑杆、返回白 chevron、勾选 currentColor */
  editL: () => svg('<path d="M4 20 L4 16.2 L15.9 4.3 L19.7 8.1 L7.8 20 Z M13.6 6.6 L17.4 10.4"/>', 19, 1.8, 'currentColor'),
  tune: () => svg('<path d="M21 6 H16.2 M11.8 6 H3 M21 12 H10.2 M5.8 12 H3 M21 18 H18.2 M13.8 18 H3 M14 3.5 V8.5 M8 9.5 V14.5 M16 15.5 V20.5"/>', 18, 2, '#FFFFFF'),
  chevLW: () => svg('<path d="M15 5l-7 7 7 7"/>', 20, 2.4, '#FFFFFF'),
  checkCur: () => svg('<path d="M4 12l5 5L20 6"/>', 15, 2.4, 'currentColor'),
  /* 2026-12-14 晚 v2 库页：页头 44 玻璃圆钮 24px 线性图标（currentColor → 深色白 / 浅色墨）；收藏星 22px；返回 chevron 22 currentColor */
  plusH: () => svg('<path d="M5 12H19M12 5V19"/>', 24, 2.4, 'currentColor'),
  usersH: () => svg('<path d="M16 21 L16 19 A4 4 0 0 0 12 15 L6 15 A4 4 0 0 0 2 19 L2 21 M9 11 A4 4 0 1 0 9 3 A4 4 0 0 0 9 11 M22 21 L22 19 A4 4 0 0 0 19 15.13 M16 3.13 A4 4 0 0 1 16 10.88"/>', 24, 2.2, 'currentColor'),
  tuneH: () => svg('<path d="M21 6 H16.2 M11.8 6 H3 M21 12 H10.2 M5.8 12 H3 M21 18 H18.2 M13.8 18 H3 M14 3.5 V8.5 M8 9.5 V14.5 M16 15.5 V20.5"/>', 24, 2.2, 'currentColor'),
  trashH: () => svg('<path d="M3.8 6.6 L20.2 6.6 M9.4 6.6 L9.4 4.6 A1 1 0 0 1 10.4 3.6 L13.6 3.6 A1 1 0 0 1 14.6 4.6 L14.6 6.6 M5.6 6.6 L5.6 19.4 A1.9 1.9 0 0 0 7.5 21.3 L16.5 21.3 A1.9 1.9 0 0 0 18.4 19.4 L18.4 6.6 M10.1 10.4 L10.1 17.5 M13.9 10.4 L13.9 17.5"/>', 24, 2.0, 'currentColor'),
  star22: (on) => svg('<path d="M12 3.6 L14.4 8.5 L19.8 9.3 L15.9 13.1 L16.8 18.5 L12 16 L7.2 18.5 L8.1 13.1 L4.2 9.3 L9.6 8.5 Z" fill="' + (on ? 'currentColor' : 'none') + '"/>', 22, 1.7, 'currentColor'),
  chevL2: () => svg('<path d="M15 5l-7 7 7 7"/>', 22, 2.4, 'currentColor')
};
/* App PricingData.PRICE_UPDATED_AT（比价数据截至日，对比页副标题用） */
const PRICE_UPDATED_AT = '2026-10-13';
const CAPS = { fn: 'price.caps.fn', vision: 'price.caps.vision', reasoning: 'price.caps.reasoning', search: 'price.caps.search' };
const capLabel = c => (CAPS[c] ? t(CAPS[c]) : c);
const stars = n => '★'.repeat(Math.max(0, Math.min(5, n))) + '☆'.repeat(Math.max(0, 5 - Math.max(0, Math.min(5, n))));

/* ══════════ 品牌 & 头像 ══════════ */
function brandMark(group, size) {
  const key = BRAND.fromGroup[group] || group;
  const logo = BRAND.logo[key];
  /* 2026-10-22：统一用 bn/ 下归一化过的图标（同尺寸满铺圆角方块：自带底色的裁边铺满，透明字形配白底居中） */
  if (logo) return `<span class="bmark logo" style="width:${size}px;height:${size}px"><img src="assets/img/bn/${logo}.png" alt="${esc(group)}"></span>`;
  /* 没有 Logo 也没有字标的厂商（如 Qoder）退回首字母，不再是一块空白 */
  const mark = BRAND.mark[key] || BRAND.mark[group] || String(group || '?').charAt(0).toUpperCase();
  return `<span class="bmark" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px">${esc(mark)}</span>`;
}
const AVATARS = [1, 2, 3, 4, 5, 6];
/* App VendorBrand.label：字典缺该 key 时回退成 id 本身，不显示 'vendor.xxx' */
function vendorLabel(id) {
  const key = 'vendor.' + id;
  const v = t(key);
  return v === key ? id : v;
}
function avatarSrc() {
  const p = store.get(LS.profile, {});
  if (p.avatarCustom) return p.avatarCustom;
  const i = (typeof p.avatar === 'number' && p.avatar >= 1 && p.avatar <= 6) ? p.avatar : 0;
  return 'assets/img/avatar_' + (i === 0 ? 'default' : i) + '.png';
}
/* 内置封面（2026-10-23 换成自绘 6 色）：竖屏用 1080×2340 原版，横屏（电脑）用另画的 2400×1350 横版，
   否则竖图铺满宽屏只剩中间一条、圆弧被裁掉 */
function isWide() { return (window.innerWidth || 0) > (window.innerHeight || 0); }
function presetCoverUrl(n) { return 'assets/img/cover_' + n + (isWide() ? '_w' : '') + '.jpg'; }
function coverHTML(title, sub, fade) {
  const n = store.get(LS.cover, 1);
  const p = store.get(LS.profile, {});
  const img = (p.coverCustom && p.coverImg) ? p.coverImg : presetCoverUrl(n);
  /* tail：封面向下多画 56px（不占布局，压在第一张卡后面），渐隐带才能放长、照片慢慢化开（App CoverBackdrop.tail） */
  return `<div class="cover tail" style="--cover_fade:${fade || 48}px">
    <img src="${esc(img)}" alt="">
    <div class="scrim"></div><div class="fblur"></div><div class="fade"></div>
    <div class="ttl">${title ? `<h1>${esc(title)}</h1>` : ''}${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>
  </div>`;
}
function coverImgUrl() {
  const n = store.get(LS.cover, 1);
  const p = store.get(LS.profile, {});
  return (p.coverCustom && p.coverImg) ? p.coverImg : presetCoverUrl(n);
}
function applyTheme() {
  const m = store.get(LS.theme, 'light');
  const glass = store.get(LS.style, 'classic') === 'glass';
  const dark = glass || m === 'dark' || (m === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  /* 沉浸玻璃：封面图模糊压暗后铺满整页当背景，所有卡片改半透明玻璃（参考系统搜索页的质感） */
  root.classList.toggle('glass', glass);
  /* 浏览器「字体大小」放大补偿（2026-10-21）：华为浏览器等会把网页文字整体放大约 25%，
     沉浸玻璃要和系统界面比例一致 → 实测放大倍数，写进 --tz，玻璃样式的字号除以它 */
  if (glass && !root.style.getPropertyValue('--tz')) {
    const pr = document.createElement('span');
    pr.style.cssText = 'position:absolute;visibility:hidden;font-size:100px;line-height:1;white-space:nowrap';
    pr.textContent = '国';
    document.body.appendChild(pr);
    const tz = Math.max(1, Math.min(2, pr.getBoundingClientRect().height / 100));
    pr.remove();
    root.style.setProperty('--tz', tz.toFixed(3));
  }
  let bg = document.getElementById('glassbg');
  if (glass) {
    if (!bg) {
      bg = document.createElement('div');
      bg.id = 'glassbg';
      bg.innerHTML = '<img class="sharp" alt=""><img class="soft" alt=""><i></i>';
      document.body.insertBefore(bg, document.body.firstChild);
    }
    /* 2026-10-22（与 App GlassBackdrop 同步）：背景就是当前封面（预设或自己的照片），不再固定夜海；
       上部保持清晰通透，往下逐渐模糊；压暗程度按封面亮度自适应 */
    const url = coverImgUrl();
    bg.querySelectorAll('img').forEach(function (im) { if (im.getAttribute('src') !== url) im.setAttribute('src', url); });
    measureTone(url, bg);
  } else if (bg) {
    bg.remove();
  }
}
/* 封面亮度（App CoverTone）：按铺满屏幕时实际露出的那块，缩成 16×32 分三段算平均亮度
   （顶部 14% = 状态栏 + 页标题 / 14%~45% = 页头下方 / 其余），每段压暗到白字读得清的目标亮度为止 */
const TONE_CACHE = {};
function measureTone(url, bg) {
  const apply = function (lum) {
    const target = [0.32, 0.30, 0.26], lo = [0.06, 0.04, 0.04];   /* 与 App 同步：原下限 0.10/0.16/0.22 会把深色封面压成灰黑 */
    lum.forEach(function (l, z) {
      const a = Math.min(0.72, Math.max(lo[z], l > 0 ? 1 - target[z] / l : lo[z]));
      bg.style.setProperty('--s' + z, a.toFixed(3));
    });
  };
  const key = url + '|' + Math.round(innerWidth / innerHeight * 100);
  if (TONE_CACHE[key]) { apply(TONE_CACHE[key]); return; }
  const img = new Image();
  img.onload = function () {
    try {
      const W = 16, H = 32, vw = innerWidth || 400, vh = innerHeight || 800;
      const sc = Math.max(vw / img.naturalWidth, vh / img.naturalHeight);
      const sw = vw / sc, sh = vh / sc;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const cx = cv.getContext('2d');
      cx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, W, H);
      const px = cx.getImageData(0, 0, W, H).data;
      const sum = [0, 0, 0], cnt = [0, 0, 0];
      for (let y = 0; y < H; y++) {
        const z = y < H * 0.14 ? 0 : (y < H * 0.45 ? 1 : 2);
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          sum[z] += (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255; cnt[z]++;
        }
      }
      TONE_CACHE[key] = sum.map(function (v, z) { return cnt[z] ? v / cnt[z] : 0.5; });
      apply(TONE_CACHE[key]);
    } catch (e) { /* 读不到像素就用默认压暗 */ }
  };
  img.src = url;
}

/* ══════════ 路由 ══════════ */
function parseHash() {
  const h = location.hash.replace(/^#/, '');
  const parts = h.split('/');
  /* 不认识的主页名（手打错的 #pricing 之类）回到锦囊，否则整页报错白屏 */
  const main = ['library', 'quota', 'price', 'mine'].indexOf(parts[0]) >= 0 ? parts[0] : 'library';
  return { main: main, sub: main === parts[0] ? (parts[1] || '') : '', arg: main === parts[0] ? parts.slice(2).join('/') : '' };
}
function goHash(h) { location.hash = h; }
/* 切页签（dock / 侧栏 nav）：多选态先退出多选，再走正常路由（2026-12-14）。
 * 多选时当前历史项是进多选时 push 的 {izySel:1} 同 URL 项：直接 replaceState 成目标页签再 render，
 * 避免「history.back() 消费 + goHash」两条历史任务竞态（实测会反过来把刚跳的页签弹回库页），也不多出空历史项。 */
function navTo(p) {
  if (S.select) {
    S.select = false; S.selIds = []; S.expId = ''; S.toolsOpen = false;
    closeTools();
    syncSelClass();
    try {
      history.replaceState(null, '', '#' + p);
      render();
      return;
    } catch (e) { /* 退回普通跳转 */ }
  }
  goHash(p);
}

/* ══════════ 外壳 ══════════ */
const NAV = [
  { p: 'library', icon: 'library', key: 'tab.library', dock: 1 },
  { p: 'quota', icon: 'gauge', key: 'tab.quota', dock: 1 },
  { p: 'price', icon: 'price', key: 'tab.pricing', dock: 1 },
  { p: 'mine', icon: 'mine', key: 'tab.mine', dock: 2 }
];
function buildChrome() {
  document.getElementById('nav').innerHTML = NAV.map(x =>
    `<button class="navbtn" data-p="${x.p}"><img src="assets/img/ic_tab_${x.icon}_off.png" alt="">${esc(t(x.key))}</button>`).join('');
  const items = NAV.filter(x => x.dock === 1);
  const mine = NAV.filter(x => x.dock === 2)[0];
  const on = p => S.page === p ? ' on' : '';
  /* App Index.dockBar：玻璃药丸 252 + 间隔 12 + 独立圆 62。「＋」已移到锦囊页右上角（2026-10-22，与 App 一致） */
  document.getElementById('dock').innerHTML =
    `<div class="dockcol">
      <div class="dockrow">
        <div class="pill">${items.map(x =>
      `<button class="it${on(x.p)}" data-p="${x.p}">
            <span class="ib"><span class="bg"></span><img src="assets/img/ic_tab_${x.icon}${S.page === x.p ? '_w' : '_off'}.png" alt=""></span>
            <span class="lb">${esc(t(x.key))}</span>
          </button>`).join('')}</div>
        <button class="orb${on(mine.p)}" data-p="${mine.p}">
          <span class="circle"></span>
          <span class="ib"><img src="assets/img/ic_tab_${mine.icon}${S.page === mine.p ? '_w' : '_off'}.png" alt=""></span>
          <span class="lb">${esc(t(mine.key))}</span>
        </button>
      </div>
    </div>`;
  bindDockTouch();
  syncShellH();
  document.querySelectorAll('#dock [data-p]').forEach(b => b.onclick = function () { navTo(b.dataset.p); });
  document.querySelectorAll('.navbtn').forEach(function (b, i) {
    b.className = 'navbtn' + (S.page === NAV[i].p ? ' on' : '');
    /* 2026-12-14：侧栏 nav 之前没绑点击（桌面点不动）；同时承担「多选态切页签先退出多选」 */
    b.onclick = function () { navTo(b.dataset.p); };
  });
  const sel = document.getElementById('langPick');
  sel.innerHTML = LANGS.map(([c, n]) => `<option value="${c}">${n}</option>`).join('');
  sel.value = S.lang;
  sel.onchange = function () { S.lang = sel.value; store.set(LS.lang, S.lang); buildChrome(); render(); };
  document.getElementById('verLine').textContent = 'izyAether v1.0.0 · ' + t('price.sub');
}

/* ── Dock 跟手反馈（App Index.dockBar，2026-10-25 同步）──
   ① 光团：120×120 径向渐变（中心亮、边缘化开），圆心 = 触点（夹在药丸两端之内，拖到头也跟得上），被药丸裁掉；
      电脑上鼠标悬停也跟着走（不用系统的方块高亮）；
   ② 跟手放大：scale = 1 + 0.08·exp(-d²/(2·30²))，d = |格心 - touchX|；150ms EaseOut。 */
function bindDockTouch() {
  const pill = document.querySelector('#dock .pill');
  if (!pill) return;
  let blob = null;
  const paint = function (x) {
    const w = pill.getBoundingClientRect().width;
    const seg = (w - 24) / 3;
    if (blob) blob.style.transform = 'translateX(' + (Math.max(0, Math.min(w, x)) - 60) + 'px)';
    pill.querySelectorAll('.it').forEach(function (b, i) {
      const d = Math.abs(12 + seg * (i + 0.5) - x);
      b.style.transform = 'scale(' + (1 + 0.08 * Math.exp(-(d * d) / 1800)).toFixed(4) + ')';
    });
  };
  const clear = function () {
    if (blob) { blob.remove(); blob = null; }
    pill.querySelectorAll('.it').forEach(function (b) { b.style.transform = ''; });
  };
  const start = function (e) {
    if (!blob) {
      blob = document.createElement('span');
      blob.className = 'dockblob';
      pill.appendChild(blob);
    }
    paint(e.clientX - pill.getBoundingClientRect().left);
  };
  pill.addEventListener('pointerdown', start);
  pill.addEventListener('pointermove', function (e) {
    if (blob || e.pointerType === 'mouse') start(e);
  });
  /* 触屏松手即灭；鼠标只在移出药丸时灭（悬停期间一直跟着） */
  pill.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') clear(); });
  ['pointercancel', 'pointerleave'].forEach(function (ev) { pill.addEventListener(ev, clear); });
}

/* ── 外壳高度同步（固定式底栏的关键，2026-10-14 改）──
   手机浏览器**自己的底部工具栏**会盖住视口底部。旧做法是 dock 用 position:fixed，再用
   visualViewport 量出被盖高度去「把它抬上来」—— 但 iOS Safari 上 fixed 底栏本身就会被压到
   工具栏后面，抬多少都不稳（用户实测：往下拖动时 dock 和浏览器 dock 重叠）。
   新做法：dock 贴在外壳 #app 底部（CSS 已改成 absolute），只要**外壳高度 = 可见高度**，
   浏览器工具栏就永远压不到它。
   ★依据★：visualViewport.height = 浏览器 UI 之外真正看得见的高度；
            100vh = 大视口（含被工具栏盖住的区域，历史坑）；100dvh 已按当前 UI 状态取值。 */
function syncShellH() {
  const app = document.getElementById('app');
  if (!app) return;
  const vv = window.visualViewport;
  let h = window.innerHeight;
  /* 双指缩放时不跟（否则外壳会跟着缩放比例乱缩），只在 scale≈1 时采信可视高度 */
  if (vv && Math.abs((vv.scale || 1) - 1) < 0.01) h = vv.height;
  if (!(h > 0)) return;
  /* 只写一个来源：--app_h。外壳 #app 与遮罩/弹层（.mask）都用它 */
  document.documentElement.style.setProperty('--app_h', Math.round(h) + 'px');
}
window.addEventListener('resize', syncShellH);
window.addEventListener('orientationchange', syncShellH);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', syncShellH);
  window.visualViewport.addEventListener('scroll', syncShellH);
}
syncShellH();
/* 横竖切换（电脑窗口拉宽/拉窄、平板转屏）：换成对应版本的内置封面 */
let lastWide = isWide();
window.addEventListener('resize', function () {
  if (isWide() === lastWide) return;
  lastWide = isWide();
  document.querySelectorAll('img[src*="assets/img/cover_"]').forEach(function (im) {
    const m = im.getAttribute('src').match(/cover_(\d)(_w)?\.jpg/);
    if (m) im.setAttribute('src', presetCoverUrl(m[1]));
  });
  applyTheme();
});

/* ══════════ 渲染 ══════════ */
const BINDER = { manual: 'bindManual', detail: 'bindDetail', edit: 'bindEdit', cats: 'bindCats', trash: 'bindTrash', import: 'bindImport', addkey: 'bindAddKey', qdetail: 'bindQDetail', vguide: 'bindVGuide', calc: 'bindCalc', compare: 'bindCompare', profile: 'bindProfile' };
function render() {
  if (document.documentElement.classList.contains('glass')) applyTheme();   /* 换封面后玻璃背景跟着换 */
  /* boot 的数据 fetch 未完成时不渲染（hashchange 可能早于 boot 触发，见 ERR: I18N is not defined） */
  if (!S.ready) return;
  const r = parseHash();
  S.page = r.main; S.sub = r.sub; S.arg = r.arg ? decodeURIComponent(r.arg) : '';
  // 菜单随路由/重绘收起（2026-12-14）
  closeTools();
  // 多选态只属于库页主视图：路由离开库页（页签/二级页）时自动清状态（正常退出走 navTo/exitSelect）
  if (S.select && (S.page !== 'library' || S.sub)) {
    S.select = false; S.selIds = []; S.expId = '';
  }
  document.body.classList.toggle('selecting', !!S.select);
  // App 路由口径：二级页是 push 进来的全屏页，盖住底部 Dock（网页同步隐藏）
  document.body.classList.toggle('insub', !!S.sub);
  // App aboutToAppear / onTabSwitched 口径：进入比价页一律全折叠，展开态不跨页保留
  if (S.page === 'price' && S._lastPage !== 'price') S.open = {};
  S._lastPage = S.page;
  buildChrome();
  const c = document.getElementById('content');
  if (S.sub && window.SCREENS && SCREENS[S.sub]) c.innerHTML = SCREENS[S.sub]();
  else c.innerHTML = ({ library: viewLibrary, quota: viewQuota, price: viewPrice, mine: viewMine })[S.page]();
  const b = BINDER[S.sub] || ({ library: 'bindLibrary', price: 'bindPrice', quota: 'bindQuota', mine: 'bindMine' })[S.page];
  if (b && window[b]) window[b]();
  /* 内容区是内滚容器（文档本身不滚），换页要把滚动位归零 */
  c.scrollTop = 0;
}

/* ══════════ MY（web-core 共享层）运行时适配 ══════════
 * my_core.js 在 app.js 之后加载（index.html 脚本顺序），所以一律在调用时取 window.MY；
 * 某方法尚未加载 / 抛错时退回本文件旧实现，避免半成品阶段整页白屏。
 * 契约：web-core 负责 forkBuiltin / allPrompts 去重 / varValues / useText / packBuild 等，本文件只调不实现。 */
function myFn(name) {
  return (window.MY && typeof window.MY[name] === 'function') ? window.MY[name].bind(window.MY) : null;
}
/* 卡片「我的版」标：fork / 我的版（originId 非空）或相对原版已改（对齐手机 PromptMeta.showMineBadge） */
function showMineBadge(p) {
  if (!p || p.builtin) return false;
  if (p.originId) return true;
  const f = myFn('isEdited');
  if (f) { try { return !!f(p); } catch (e) { } }
  return false;
}
/* 卡片来源短标：内置走 srcShort；自建/我的版有 originSrc 走 MY.sourceShort；无则空串（不出现两个来源） */
function cardSource(p) {
  if (!p) return '';
  if (p.builtin) return srcShort(p);
  const f = myFn('sourceShort');
  if (f) { try { const s = f(p); if (s) return s; } catch (e) { } }
  return p.originSrc || '';
}
/* fork 出的「我的版」沿用内置原条目 id（排序/推荐位继承，R162）；自建/导入用自己 id */
function ordKey(p) { return (p && p.originId) ? p.originId : (p && p.id ? p.id : ''); }
/* 非 fork 自建数（额度口径：fork 不占免费额度，对齐手机 countUser） */
function selfCountNonFork() {
  const f = myFn('selfPrompts');
  let list = null;
  if (f) { try { list = f(); } catch (e) { } }
  if (!list) list = selfPrompts();
  return list.filter(function (x) { return !x.originId; }).length;
}
/* 我的偏好是否已设置：优先 MY.hasPrefs()；未加载时直接读 izy.prefs 兜底 */
function myHasPrefs() {
  const f = myFn('hasPrefs');
  if (f) { try { return !!f(); } catch (e) { } }
  const pr = store.get('izy.prefs', {}) || {};
  return ['identity', 'domain', 'language', 'tone', 'length', 'format', 'avoid'].some(function (k) {
    return String(pr[k] == null ? '' : pr[k]).trim().length > 0;
  });
}
function selfPrompts() { return store.get(LS.prompts, []); }
/* 被删除的内置条目（App：DB 行置 deletedAt，库页不再出现、回收站可恢复） */
function hiddenBuilt() { return store.get(LS.hidden, []); }
/* 全量可见条目：优先走 MY.allPrompts()（fork 去重：有未删我的版时隐藏内置原行、fork 不占额度） */
function allPrompts() {
  const f = myFn('allPrompts');
  if (f) { try { return f(); } catch (e) { } }
  return allPromptsLegacy();
}
function allPromptsLegacy() {
  const hidden = hiddenBuilt();
  const use = store.get(LS.usage, {});
  const bfav = store.get(LS.bfav, []);
  const built = (DATA.builtinPrompts || []).filter(function (b) { return hidden.indexOf(b.id) < 0; })
    .map(function (b) {
      const id = b.id || ('b_' + b.title);
      const u = use[id] || {};
      return Object.assign({}, b, { builtin: true, id: id, useCount: u.n || 0, lastUsedAt: u.t || 0, fav: bfav.indexOf(id) >= 0 });
    });
  const mine = selfPrompts().map(function (x) { x.lastUsedAt = x.lastUsedAt || x.lastUsed || 0; return x; });
  return built.concat(mine);
}
/* App repo.markUsed：用过 +1、记时间（「最近用过」分类按它排序）。自建写回 prompts，内置写 usage 表 */
function markUsed(p) {
  const now = Date.now();
  const mine = selfPrompts();
  const own = mine.filter(function (x) { return x.id === p.id; })[0];
  if (own) {
    own.useCount = (own.useCount || 0) + 1;
    own.lastUsedAt = now; own.lastUsed = now;
    store.set(LS.prompts, mine);
    return;
  }
  const use = store.get(LS.usage, {});
  const u = use[p.id] || { n: 0, t: 0 };
  u.n += 1; u.t = now; use[p.id] = u;
  store.set(LS.usage, use);
}
function libCats() {
  const counts = {};
  allPrompts().forEach(function (p) { const c = p.category || ''; if (c) counts[c] = (counts[c] || 0) + 1; });
  const custom = store.get(LS.cats, []);
  const auto = Object.keys(counts).filter(c => custom.indexOf(c) < 0);
  // App loadCats：「全部」+「内置精选」+ 题材分类 + 分类表其余；空分类不出现
  const all = ['__builtin__'].concat(custom.concat(auto).filter(function (c) { return counts[c] > 0 || custom.indexOf(c) >= 0; }));
  return { all: all, counts: counts };
}
function expandQuery(kw) {
  const terms = [kw];
  (EXTRA.synonymGroups || []).forEach(function (grp) {
    const hit = grp.some(function (w) { return kw.indexOf(w) >= 0 || w.indexOf(kw) >= 0; });
    if (hit) grp.forEach(function (w) { if (terms.indexOf(w) < 0) terms.push(w); });
  });
  return terms;
}
/* ── 题材文案（App I18n.realCatLabel / catLabel / TimeUtil.daysAgoIn 逐条对齐） ── */
const BUILTIN_CAT_MAP = [
  '科研论文', 'lib.cat.research', 'AI 前沿', 'lib.cat.ai', '工程效率', 'lib.cat.eng',
  '写作', 'lib.cat.write', '翻译', 'lib.cat.translate', '改代码', 'lib.cat.code',
  '职场', 'lib.cat.work', '写论文', 'lib.cat.paper', '学习', 'lib.cat.study', '生活', 'lib.cat.life', '数据分析', 'lib.cat.data'
];
function catLabel(name) {
  if (!name || name === '未分类') return t('cat.none');
  if (name === '内置精选') return t('lib.cat.builtinCat');
  for (let i = 0; i < BUILTIN_CAT_MAP.length; i += 2) {
    if (name === BUILTIN_CAT_MAP[i]) return t(BUILTIN_CAT_MAP[i + 1]);
  }
  return name;
}
/* App realCatLabel：内置条目的 DB 分类是集合名，真实题材在 tags 里 */
function realCatLabel(p) {
  /* App：分类不是集合名「内置精选」时直接用分类本身（v6 起内置条目都带真实题材分类） */
  if (p.category && p.category !== '内置精选') return catLabel(p.category);
  if (p.builtin) {
    const tags = p.tags || [];
    for (let ti = 0; ti < tags.length; ti++) {
      for (let i = 0; i < BUILTIN_CAT_MAP.length; i += 2) {
        if (tags[ti] === BUILTIN_CAT_MAP[i]) return t(BUILTIN_CAT_MAP[i + 1]);
      }
    }
    return t('lib.cat.builtinCat');
  }
  return catLabel(p.category || '');
}
/* App PromptCard.srcShort：内置条目来源短标签（srcLabel 优先，否则截 source 末段） */
function srcShort(p) {
  if (!p.builtin) return '';
  if (p.srcLabel) return p.srcLabel;
  if (!p.source) return '';
  const i = p.source.lastIndexOf('·');
  return i >= 0 ? p.source.substring(i + 1).trim() : p.source;
}
function daysAgoIn(ts) {
  if (!ts || ts <= 0) return t('time.unused');
  const days = Math.floor((Date.now() - ts) / 864e5);
  if (days <= 0) {
    const hours = Math.floor((Date.now() - ts) / 36e5);
    if (hours <= 0) return t('time.now');
    return t('time.hoursAgo', hours);
  }
  return t('time.daysAgo', days);
}
/* 库页额度行文案（App LibraryPage.quotaText：免费给分母 / 试用、已购写"不限"；满额 warn + 升级胶囊） */
function libQuota(selfCount, built) {
  const st = proStatus();
  const full = st === 0 && selfCount >= LIMIT_PROMPT;
  let txt = t('lib.quota.builtin', built) + ' · ';
  if (!PAYWALL_ENABLED) txt = t('lib.quota.builtinFree', built) + ' · ' + t('lib.quota.self', selfCount);
  else if (st === 2) txt += t('lib.quota.self', selfCount) + ' · ' + t('lib.quota.pro');
  else if (st === 1) txt += t('lib.quota.self', selfCount) + ' · ' + t('lib.quota.trial');
  else if (full) txt += t('lib.quota.selfFull', selfCount, LIMIT_PROMPT);
  /* App 2026-10-18：离上限还远时只写条数，接近上限（≥ QUOTA_SHOW_AT）才亮出分母 */
  else if (selfCount < LIB_QUOTA_SHOW_AT) txt += t('lib.quota.self', selfCount);
  else txt += t('lib.quota.selfOf', selfCount, LIMIT_PROMPT);
  return { txt: txt, full: full };
}
/* ══════════ 锦囊页（2026-10-22 与 App LibraryPage 同一套：分组 / 推荐 / 目录式展开 / 分类行当目录 / 组内长按拖动） ══════════ */
const SEC_ALL = '__all__', SEC_FAV = '__fav__', SEC_REC = '__rec__', SEC_MODE = '__secs__', TOPIC_P = 'topic:';
const LS_LIB = { open: 'izy.lib_open', rec: 'izy.lib_rec', recPos: 'izy.lib_recpos' };
/* 展开着的分组（v2 对齐手机 openSecs）：默认只展开「推荐」；收藏不再单独成组（旧存档里的 __fav__ 丢掉；
 * 旧存档只开着 __fav__ 时兜底回默认 [推荐]，避免首屏没有任何组展开）。 */
function libOpenSecs() {
  const raw = store.get(LS_LIB.open, [SEC_REC]);
  if (!Array.isArray(raw)) return [SEC_REC];
  const out = raw.filter(function (k) { return k !== SEC_FAV; });
  if (raw.length > 0 && out.length === 0) return [SEC_REC];
  return out;
}
function libRecIds() { return store.get(LS_LIB.rec, DATA.defaultRecommend || []); }
function libRecPos() { return store.get(LS_LIB.recPos, 0); }
/* 库页固定头部（v2，对齐手机 LibraryPage 当前）：
 *   · 页头：大标题「锦囊」+ 右上 4 个 44 玻璃圆钮（＋ / 好友 / 滑杆 Tune / 回收站·角标）；搜索玻璃条；多选态换专用页头；
 *   · 筛选行一行：全部 / 最近用过 / 收藏 / Prompt / Skill（选中主色胶囊）；旧分类胶囊行 / 「内置精选」/ Prompt-Skill 分段 / 页头收藏星全部去掉；
 *   · 默认只展开「推荐」；收藏走收藏页签，不再进分组；列表 / 空态 / 长按拖 / 多选 / Tune / 包分享 / 400ms 防穿透保留。 */
const LIB_TABS = [['all', 'lib.cat.all'], ['recent', 'lib.recent'], ['fav', 'lib.fav'], ['prompt', 'lib.type.prompt'], ['skill', 'lib.type.skill']];
function libTabNow() {
  if (S.favOnly) return 'fav';
  if (S.libType === 'prompt') return 'prompt';
  if (S.libType === 'skill') return 'skill';
  if (S.cat === '__recent__') return 'recent';
  return 'all';
}
function libTabsHTML() {
  const cur = libTabNow();
  return LIB_TABS.map(function (x) {
    return `<button class="ltab${cur === x[0] ? ' on' : ''}" data-tab="${x[0]}" role="tab" aria-selected="${cur === x[0] ? 'true' : 'false'}">${esc(t(x[1]))}</button>`;
  }).join('');
}
/* 只切页签高亮，不重绘整棵头部（点页签时滚动位/输入框焦点不丢） */
function paintTabs() {
  const box = document.getElementById('libtabs');
  if (!box) return;
  const cur = libTabNow();
  box.querySelectorAll('.ltab').forEach(function (b) {
    const on = b.dataset.tab === cur;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const onEl = box.querySelector('.ltab.on');
  if (onEl && (onEl.offsetLeft < box.scrollLeft || onEl.offsetLeft + onEl.offsetWidth > box.scrollLeft + box.clientWidth)) {
    box.scrollLeft = Math.max(0, onEl.offsetLeft - 16);
  }
}
function libFixHTML() {
  const trashCount = store.get(LS.trash, []).length;
  const selN = S.selIds.length;
  return `<div class="libhead2">
      <div class="lh-top">
        <h1>${esc(t('tab.library'))}</h1>
        <button class="gbtn2" id="goImport" aria-label="+">${IC.plusH()}</button>
        <button class="gbtn2" id="goFriends" aria-label="${esc(t('lib.social'))}">${IC.usersH()}</button>
        <button class="gbtn2 ${S.toolsOpen ? 'on' : ''}" id="tuneBtn" aria-label="${esc(t('cat.title'))}" aria-haspopup="menu" aria-expanded="${S.toolsOpen ? 'true' : 'false'}">${IC.tuneH()}</button>
        <button class="gbtn2" id="goTrash" aria-label="${esc(t('web.trash.entry'))}">${IC.trashH()}${trashCount ? `<i class="badge">${trashCount > 99 ? '99+' : trashCount}</i>` : ''}</button>
      </div>
      <div class="search lib-search">${IC.searchL()}<input type="search" id="q" value="${esc(S.q)}" placeholder="${esc(t('lib.search'))}">
        <span class="clear" id="qc"${S.q ? '' : ' style="display:none"'} role="button" aria-label="clear">${IC.close()}</span></div>
    </div>
    <div class="selhead libsel">
      <button class="selback" id="selBack" aria-label="back">${IC.chevL2()}</button>
      <div class="selttl"><b>${esc(t('lib.sel'))}</b><i id="selCount">${esc(t('lib.count', selN))}</i></div>
      <button class="selshare" id="selShare">${esc(t('detail.share'))}</button>
    </div>
    <div class="libtabs" id="libtabs" role="tablist">${libTabsHTML()}</div>`;
}
function viewLibrary() {
  /* App LibraryPage（v2）：页头（大标题 + 四圆钮）+ 搜索 + 五页签固定，只有下面的列表滚动 */
  return `<div class="libwrap${S.select ? ' selmode' : ''}">
    <div class="libfix" id="libfix">${libFixHTML()}</div>
    <div class="libscroll" id="libscroll"><div class="page libpage"><div id="list" class="plist"></div></div></div>
  </div>`;
}

/* ══════════ 多选分享（2026-12-14 对齐手机 LibraryPage.selectMode） ══════════
 * 进入：push 一条同 URL 的历史（state.izySel=1），这样浏览器返回/侧滑只退出多选、不离开库页；
 * 退出：返回圆钮 / 浏览器返回（popstate）/ 切页签 / 点分类胶囊；非返回退出时消费掉那条历史； */
function syncSelClass() {
  const on = !!S.select;
  document.body.classList.toggle('selecting', on);
  const wrap = document.querySelector('.libwrap');
  if (wrap) wrap.classList.toggle('selmode', on);
}
function updateSelCount() {
  const el = document.getElementById('selCount');
  if (el) el.textContent = t('lib.count', S.selIds.length);
}
function toggleSel(id) {
  const i = S.selIds.indexOf(id);
  if (i >= 0) S.selIds = S.selIds.filter(function (x) { return x !== id; });
  else S.selIds = S.selIds.concat([id]);
}
function selectedRecords() {
  const byId = {};
  libFiltered().forEach(function (p) { byId[p.id] = p; });
  return S.selIds.map(function (id) { return byId[id]; }).filter(Boolean);
}
function enterSelect() {
  if (S.select) return;
  closeTools();
  S.expId = '';
  S.secMode = false;
  S.selIds = [];
  S.selAt = Date.now();
  S.select = true;
  /* 同 URL push 一条历史：返回只退出多选（popstate 拦截，不改 hash） */
  try { history.pushState({ izySel: 1 }, '', location.href); } catch (e) { }
  syncSelClass();
  paintPrompts();
  updateSelCount();
}
function exitSelect(fromBack) {
  if (!S.select && S.selIds.length === 0) return;
  S.select = false;
  S.selIds = [];
  S.expId = '';
  S.toolsOpen = false;
  syncSelClass();
  paintPrompts();
  updateSelCount();
  /* 非浏览器返回退出（返回圆钮 / 切页签 / 点胶囊）：消费掉进多选时 push 的那条历史，避免多出空历史项 */
  if (!fromBack && history.state && history.state.izySel) {
    try { history.back(); } catch (e) { }
  }
}
/* 多选「分享」= 导出组包：MY.packBuild → MY.downloadFile（格式与手机 PackService 互通） */
function shareSelected() {
  const recs = selectedRecords();
  if (!recs.length) { toast(t('lib.sel.empty')); return; }
  const pb = myFn('packBuild');
  let out = '';
  if (pb) { try { out = pb(recs); } catch (e) { out = ''; } }
  let json = '';
  if (typeof out === 'string') json = out;
  else if (out) { try { json = JSON.stringify(out); } catch (e) { json = ''; } }
  if (!json) { toast(t('lib.sel.fail')); return; }
  const d = new Date();
  const p2 = function (n) { return (n < 10 ? '0' : '') + n; };
  const name = 'izyAether-pack-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + '.json';
  const dl = myFn('downloadFile');
  if (dl) { try { dl(name, json, 'application/json'); } catch (e) { toast(t('lib.sel.fail')); return; } }
  else { toast(t('lib.sel.fail')); return; }
  toast(t('lib.sel.done', recs.length));
  exitSelect(false);
}

/* ══════════ 页头滑杆 Tune 工具菜单（分类管理 / 多选分享） ══════════ */
function closeTools() {
  const m = document.getElementById('toolsMask');
  if (m) m.remove();
  S.toolsOpen = false;
  const tb = document.getElementById('tuneBtn');
  if (tb) {
    tb.classList.remove('on');
    tb.setAttribute('aria-expanded', 'false');
  }
}
function openTools() {
  if (S.toolsOpen) { closeTools(); return; }
  const old = document.getElementById('toolsMask');
  if (old) old.remove();
  const btn = document.getElementById('tuneBtn');
  const r = btn ? btn.getBoundingClientRect() : null;
  const m = document.createElement('div');
  m.className = 'mask toolsmask';
  m.id = 'toolsMask';
  m.innerHTML = `<div class="tmenu" id="toolsMenu" role="menu">
      <button class="tmitem" id="tmCats" role="menuitem">${esc(t('cat.title'))}</button>
      <div class="tmdiv"></div>
      <button class="tmitem" id="tmSel" role="menuitem">${esc(t('lib.sel'))}</button>
    </div>`;
  document.body.appendChild(m);
  S.toolsOpen = true;
  if (btn) { btn.classList.add('on'); btn.setAttribute('aria-expanded', 'true'); }
  const menu = m.querySelector('.tmenu');
  if (menu) {
    const w = 168;
    const vw = window.innerWidth || 360;
    const left = Math.min(vw - w - 12, Math.max(12, (r ? r.right : vw - 20) - w + 6));
    const top = Math.min((window.innerHeight || 600) - 140, (r ? r.bottom : 70) + 8);
    menu.style.left = left + 'px';
    menu.style.top = Math.max(8, top) + 'px';
  }
  m.onclick = function (e) { if (e.target === m) closeTools(); };
  const c1 = document.getElementById('tmCats');
  if (c1) c1.onclick = function (e) { e.stopPropagation(); closeTools(); goHash('library/cats'); };
  const c2 = document.getElementById('tmSel');
  if (c2) c2.onclick = function (e) { e.stopPropagation(); closeTools(); enterSelect(); };
}
function libHasFilter() { return !!(S.cat || S.q || S.favOnly || S.libType !== 'all'); }
function libGrouped() { return S.cat === '' && !String(S.q || '').trim() && !S.favOnly && S.libType === 'all'; }
function isGlass() { return document.documentElement.classList.contains('glass'); }
/* 旧「列表顶行条数 + Prompt/Skill 分段」已并入页签行（v2）；libTopRow / libTypeSeg 移除。 */
/* 排序：收藏优先，其余按用户顺序（没拖过用 defaultOrder），都不在表里的按最近使用。
 * 2026-12-14（R162）：fork 的「我的版」用 originId 找原内置条目的顺序/推荐位，换新 id 后不丢位置。 */
function libSort(list) {
  const order = libOrder();
  const posOf = function (p) {
    const k = ordKey(p);
    const i = order.indexOf(k);
    if (i >= 0) return i;
    return order.indexOf(p.id);
  };
  return list.sort(function (a, b) {
    const fa = a.fav ? 0 : 1, fb = b.fav ? 0 : 1;
    if (fa !== fb) return fa - fb;
    const oa = posOf(a), ob = posOf(b);
    if (oa >= 0 && ob >= 0) return oa - ob;
    if (oa >= 0) return 1;
    if (ob >= 0) return -1;
    return (b.lastUsedAt || b.createdAt || 0) - (a.lastUsedAt || a.createdAt || 0);
  });
}
function libFiltered() {
  let list = allPrompts();
  const recent = S.cat === '__recent__';
  if (recent) list = list.filter(function (p) { return p.lastUsedAt > 0; });
  else if (S.cat === '__builtin__') list = list.filter(function (p) { return p.builtin; });
  else if (S.cat === SEC_REC) {
    /* 推荐组：fork 的我的版按 originId 继承内置原条目的推荐位（R162），旧/新 id 同留时只收一次 */
    const rec = libRecIds();
    const recPosOf = function (p) {
      for (let i = 0; i < rec.length; i++) {
        if (rec[i] === p.id || (p.originId && rec[i] === p.originId)) return i;
      }
      return -1;
    };
    list = list.filter(function (p) { return recPosOf(p) >= 0; }).sort(function (a, b) { return recPosOf(a) - recPosOf(b); });
    return applyLibFilters(list);
  } else if (S.cat.indexOf(TOPIC_P) === 0) {
    const tp = S.cat.substring(TOPIC_P.length);
    list = list.filter(function (p) { return realCatLabel(p) === tp; });
  } else if (S.cat) list = list.filter(function (p) { return (p.category || '') === S.cat; });
  list = applyLibFilters(list);
  if (recent) return list.sort(function (a, b) { return b.lastUsedAt - a.lastUsedAt; });
  return libSort(list);
}
function applyLibFilters(list) {
  if (S.libType !== 'all') list = list.filter(function (p) { return (p.type || 'prompt') === S.libType; });
  if (S.favOnly) list = list.filter(function (p) { return p.fav; });
  if (S.q) {
    const terms = expandQuery(S.q.trim().toLowerCase());
    list = list.filter(function (p) {
      const hay = (p.title + ' ' + p.content + ' ' + (p.tags || []).join(' ') + ' ' + (p.category || '')).toLowerCase();
      return terms.some(function (w) { return hay.indexOf(w) >= 0; });
    });
  }
  return list;
}
/* 分组（v2 对齐手机 sections）：全部=目录分组 = 推荐 + 各题材。
 *   · 不再有「收藏」组（收藏走顶部收藏页签，收藏条目仍留在各自题材组里）；
 *   · 推荐组放在 recPos（默认 0=最前），推荐条目同时保留在各自题材组里（和手机一致）；
 *   · 组标题不显示条数。 */
function libSections(list) {
  const out = [], at = {};
  list.forEach(function (p) {
    const k = realCatLabel(p);
    if (at[k] === undefined) { at[k] = out.length; out.push({ key: k, title: k, items: [] }); }
    out[at[k]].items.push(p);
  });
  const rec = libRecIds();
  const byId = {}, byOrigin = {};
  list.forEach(function (p) { byId[p.id] = p; if (p.originId) byOrigin[p.originId] = p; });
  /* 推荐组：fork 的我的版顶替内置原条目的推荐位（originId 映射）；recIds 同含新旧 id 时只收一次（R162） */
  const recItems = [], recSeen = {};
  rec.forEach(function (id) {
    let pick = byId[id];
    if (!pick && byOrigin[id]) pick = byOrigin[id];
    if (pick && !recSeen[pick.id]) { recSeen[pick.id] = 1; recItems.push(pick); }
  });
  if (recItems.length) out.splice(Math.max(0, Math.min(libRecPos(), out.length)), 0, { key: SEC_REC, title: t('lib.group.rec'), items: recItems });
  return out;
}

/* ══════════ 筛选页签（全部 / 最近用过 / 收藏 / Prompt / Skill） ══════════
 * 状态沿用 S.cat / S.favOnly / S.libType：
 *   全部 = cat'' + favOnly false + libType all（分组目录）；最近用过 = cat '__recent__'；
 *   收藏 = favOnly true；Prompt/Skill = libType prompt/skill；后四者平铺。
 * 点当前页签 = 只回顶；点别的 = 切换（收起展开卡片；若在多选态先退出多选）。
 * 刚进多选 400ms 内忽略穿透点击（手机 R172）。 */
function onTab(key) {
  if (Date.now() - (S.selAt || 0) < 400) return;
  if (S.select) exitSelect(false);
  const cur = libTabNow();
  if (key === cur) {
    const sc = document.getElementById('libscroll');
    if (sc && sc.scrollTop > 2) sc.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  collapseExpandedCard();
  S.secMode = false;
  if (key === 'recent') { S.cat = '__recent__'; S.favOnly = false; S.libType = 'all'; }
  else if (key === 'fav') { S.cat = ''; S.favOnly = true; S.libType = 'all'; }
  else if (key === 'prompt') { S.cat = ''; S.favOnly = false; S.libType = 'prompt'; }
  else if (key === 'skill') { S.cat = ''; S.favOnly = false; S.libType = 'skill'; }
  else { S.cat = ''; S.favOnly = false; S.libType = 'all'; }
  paintPrompts();
  const sc = document.getElementById('libscroll');
  if (sc) sc.scrollTop = 0;
}
/* 兼容旧入口（上轮旧分类胶囊 key → 新 5 页签；外部脚本/E2E 仍可调 onChip('__chip_fav__') 等） */
function onChip(x) {
  if (x === '__chip_fav__') return onTab('fav');
  if (x === '__chip_prompt__') return onTab('prompt');
  if (x === '__chip_skill__') return onTab('skill');
  if (x === '__recent__' || x === '__builtin__') return onTab('recent');
  return onTab('all');
}

/* ══════════ 分组开合（v2.1，2026-12-14 用户：目录开合太卡，改成 App 版）══════════
 * 对齐手机 LibraryPage / Motion 的弹簧开合（手机实测：开 ≈ 450ms、合退场更快；本页开 450ms / 合 430ms，弹簧形状轻微回弹）：
 *   · rAF 闭式弹簧算进度（非 CSS max-height 过渡）：每帧只写该组 height + opacity + 箭头旋转，带轻微回弹；可反向打断（从当前高度接续）。
 *   · 只改该组 DOM：开 = 只插入该组卡片并绑定事件（不重绘整张列表）；合 = 动画结束只移除该组。开启前先以 height:0 挂载，避免整组先闪一帧。
 *   · 开合中给该组加 .folding：CSS 临时关掉卡片 backdrop-filter（手机原生玻璃不卡，网页每帧重采样模糊才是卡的主因），结束恢复。
 *   · 减弱动效（prefers-reduced-motion）：120ms 线性。箭头与高度/透明度同一进度，不再各走一条 CSS transition。
 *   · 初始渲染仍由 paintPrompts 完成（打开的组直接带 .pgroup）；toggleSec 负责后续开合。 */
const FOLD_CFG = {
  open: { r: 0.35, d: 0.80, min: 280, max: 620 },
  close: { r: 0.32, d: 0.86, min: 240, max: 560 }
};
const REDUCED_MOTION = (window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null);
function foldSpringFn(cfg) {
  const w0 = 2 * Math.PI / cfg.r, wd = w0 * Math.sqrt(1 - cfg.d * cfg.d);
  return function (t) {
    return 1 - Math.exp(-cfg.d * w0 * t) * (Math.cos(wd * t) + (cfg.d * w0 / wd) * Math.sin(wd * t));
  };
}
function foldDurationMs(cfg) {
  const f = foldSpringFn(cfg);
  let t = 0;
  for (; t < 1.0; t += 0.004) { if (Math.abs(1 - f(t)) < 0.004) break; }
  return Math.max(cfg.min, Math.min(cfg.max, Math.round(t * 1000)));
}
/* 总时长对齐手机实测：展开约 450ms（弹簧开着落稳）；收起退场更快 430ms（手机合 spring 0.24/0.88，实测窗口 678ms 里含 650ms clip 清理）。
 * 曲线形状仍由 FOLD_CFG 的响应/阻尼决定（轻微回弹），dur 只拉伸时间轴。 */
const FOLD_DUR = { open: 450, close: 430 };
const SEC_ANIM = {};
function foldReduced() { return !!(REDUCED_MOTION && REDUCED_MOTION.matches); }
function secParts(key) {
  const secs = document.querySelectorAll('#list section.lsec');
  for (let i = 0; i < secs.length; i++) {
    if (secs[i].dataset.sec === key) {
      return { sec: secs[i], head: secs[i].querySelector('.lsechead'), grp: secs[i].querySelector('.pgroup') };
    }
  }
  return null;
}
/* 新插入的组：绑定与 paintPrompts 同一套（收藏星 / 卡片点击展开·复制·发送·改 / 长按拖） */
function bindGroupContent(root, list, secKey) {
  root.querySelectorAll('[data-fav]').forEach(function (b) {
    b.onclick = function (e) { e.stopPropagation(); if (S.select) return; favToggle(b.dataset.fav); };
  });
  bindCardTap(root, list);
  if (!S.select) attachDrag(root, '.pcard', function (ids) { commitCards(secKey, ids); });
}
function stopFold(key) {
  const a = SEC_ANIM[key];
  if (!a) return null;
  if (a.raf) cancelAnimationFrame(a.raf);
  let h = null;
  try { h = Math.max(0, a.grp.getBoundingClientRect().height); } catch (e) { /* ignore */ }
  delete SEC_ANIM[key];
  return h;
}
/* 结束一次开合：清 inline 样式 / 移除 folding；合则删组 DOM；开则保持展开态 */
function finishFold(key, open) {
  const a = SEC_ANIM[key];
  const p = secParts(key);
  const sec = a ? a.sec : (p ? p.sec : null), head = a ? a.head : (p ? p.head : null), grp = a ? a.grp : (p ? p.grp : null), arr = a ? a.arrow : (p ? p.sec.querySelector('.lsarrow') : null);
  delete SEC_ANIM[key];
  if (sec) sec.classList.remove('folding');
  const listBox = document.getElementById('list');
  /* 列表级 .folding 只在没有别的组还在开合时撤掉（连续点两个组时不提前恢复模糊） */
  if (listBox && Object.keys(SEC_ANIM).length === 0) listBox.classList.remove('folding');
  if (arr) { arr.style.transition = ''; arr.style.transform = ''; }
  if (head) head.classList.toggle('open', !!open);
  if (grp && grp.isConnected) {
    if (open) {
      grp.style.height = ''; grp.style.overflow = ''; grp.style.opacity = ''; grp.style.willChange = '';
    } else {
      grp.remove();
    }
  }
}
/* 开/合一个组：open=true 开、false 合；fromH 为反向打断时当前高度 */
function foldSection(key, open, fromH) {
  const p = secParts(key);
  if (!p) { paintPrompts(); return; }
  const sec = p.sec, head = p.head, arr = p.sec.querySelector('.lsarrow');
  let grp = p.grp;
  const list = libFiltered();
  let target = 0, startH = 0, startOp = 0, fullH = 0;
  if (open) {
    if (!grp) {
      const secs = libSections(list);
      let data = null;
      for (let i = 0; i < secs.length; i++) { if (secs[i].key === key) { data = secs[i]; break; } }
      if (!data || !data.items.length) return;
      grp = document.createElement('div');
      grp.className = 'pgroup';
      grp.dataset.sec = key;
      grp.innerHTML = data.items.map(function (x) { return promptCard(x, key); }).join('');
      grp.style.height = '0px';
      grp.style.opacity = '0';
      grp.style.overflow = 'hidden';
      head.classList.add('open');
      sec.appendChild(grp);
      bindGroupContent(grp, list, key);
      /* 先量目标高度（此时浏览器尚未绘制，不会闪整组） */
      target = grp.scrollHeight;
      startH = 0;
      startOp = 0;
    } else {
      fullH = grp.scrollHeight;
      startH = typeof fromH === 'number' ? Math.max(0, Math.min(fromH, fullH)) : 0;
      startOp = fullH > 0 ? Math.min(1, startH / fullH) : 0;
      target = fullH;
      head.classList.add('open');
      grp.style.height = startH + 'px';
      grp.style.opacity = String(startOp);
      grp.style.overflow = 'hidden';
    }
  } else {
    if (!grp) { head.classList.remove('open'); return; }
    fullH = Math.max(grp.scrollHeight, Math.round(grp.getBoundingClientRect().height));
    startH = typeof fromH === 'number' ? Math.max(0, Math.min(fromH, fullH)) : Math.max(0, Math.round(grp.getBoundingClientRect().height));
    startOp = fullH > 0 ? Math.min(1, startH / fullH) : 1;
    head.classList.remove('open');
    grp.style.height = startH + 'px';
    grp.style.opacity = String(startOp);
    grp.style.overflow = 'hidden';
  }
  const cfg = open ? FOLD_CFG.open : FOLD_CFG.close;
  const dur = foldReduced() ? 120 : FOLD_DUR[open ? 'open' : 'close'];
  const spring = foldSpringFn(cfg);
  const startAngle = -90 + 90 * (fullH > 0 && (open || startH > 0) ? Math.min(1, startH / (open ? target : fullH)) : 0);
  const endAngle = open ? 0 : -90;
  sec.classList.add('folding');
  const listBox = document.getElementById('list');
  if (listBox) listBox.classList.add('folding');
  if (arr) { arr.style.transition = 'none'; arr.style.transform = 'rotate(' + startAngle.toFixed(1) + 'deg)'; }
  if (grp) grp.style.willChange = 'height, opacity';
  const st = { raf: 0, sec: sec, head: head, grp: grp, arrow: arr, open: open, t0: 0 };
  SEC_ANIM[key] = st;
  function frame(now) {
    if (!st.t0) st.t0 = now;
    const u = Math.min(1, (now - st.t0) / dur);
    const x = foldReduced() ? (1 - Math.pow(1 - u, 3)) : spring(u * (dur / 1000));
    const xo = Math.max(0, Math.min(1, x));
    const xh = open ? Math.min(1.012, Math.max(0, x)) : Math.max(0, Math.min(1, 1 - x));
    if (grp) {
      const h = open ? (startH + (target - startH) * xh) : (startH * xh);
      grp.style.height = Math.max(0, h).toFixed(1) + 'px';
      const op = open ? (startOp + (1 - startOp) * xo) : (startOp * (1 - xo));
      grp.style.opacity = Math.max(0, Math.min(1, op)).toFixed(3);
    }
    if (arr) arr.style.transform = 'rotate(' + (startAngle + (endAngle - startAngle) * xo).toFixed(1) + 'deg)';
    if (u < 1) {
      st.raf = requestAnimationFrame(frame);
    } else {
      finishFold(key, open);
    }
  }
  st.raf = requestAnimationFrame(frame);
}
function toggleSec(key, open) {
  /* 刚进多选的穿透点击：别把组标题点开/收起（R172，手机同款 400ms） */
  if (Date.now() - (S.selAt || 0) < 400) return;
  const cur = libOpenSecs();
  const want = open !== undefined ? open : cur.indexOf(key) < 0;
  const running = !!SEC_ANIM[key];
  if (!running && want === (cur.indexOf(key) >= 0)) return;
  /* 切组时收起展开的卡片（对齐手机 toggleSec 里 expandedId=''） */
  collapseExpandedCard();
  let fromH = null;
  if (running) fromH = stopFold(key);
  if (want) {
    if (cur.indexOf(key) < 0) store.set(LS_LIB.open, cur.concat([key]));
    foldSection(key, true, fromH);
  } else {
    store.set(LS_LIB.open, cur.filter(function (k) { return k !== key; }));
    foldSection(key, false, fromH);
  }
}
const DISCLOSE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9.5L12 15.5L19 9.5"/></svg>';
/* 组标题（v2）：箭头在左、标题在右，不显示条数 */
function secHeadHTML(s, first) {
  const open = libOpenSecs().indexOf(s.key) >= 0;
  return `<div class="lsechead ${open ? 'open' : ''} ${first ? 'first' : ''}" data-head="${esc(s.key)}">
    <span class="lsarrow">${DISCLOSE}</span><span class="lst">${esc(s.title)}</span></div>`;
}
function paintPrompts() {
  paintTabs();
  const box = document.getElementById('list');
  if (!box) return;
  const list = libFiltered();
  /* 多选态：清掉已不在当前列表里的勾选（换筛选/删条目后不残留），并实时刷新「共 N 条」 */
  if (S.select) {
    const ids = {};
    list.forEach(function (p) { ids[p.id] = 1; });
    const keep = S.selIds.filter(function (id) { return ids[id]; });
    if (keep.length !== S.selIds.length) S.selIds = keep;
    updateSelCount();
  }
  if (!list.length) {
    const k = S.favOnly ? 'lib.fav.empty' : (S.q || S.cat || S.libType !== 'all' ? 'lib.empty.filtered' : 'lib.empty.none');
    box.innerHTML = `<div class="empty"><div class="e1">${esc(t(k))}</div><div class="e2">${esc(t(k + '.sub'))}</div></div>`;
    return;
  }
  const grouped = libGrouped();
  /* 整理分组（长按组标题进入）：组排序列表（含推荐；v2 不再有收藏组） */
  if (grouped && S.secMode && !S.select) {
    const secs = libSections(list);
    box.innerHTML = `<div class="libtoprow secmodetop"><span class="ltr-t">${esc(t('lib.group.sort'))}</span><button class="secdone" id="secDone">${esc(t('lib.group.done'))}</button></div>
      <div class="secrows">${secs.map(function (s) {
        return `<div class="secrow" data-key="${esc(s.key)}"><span class="lst">${esc(s.title)}</span><span class="grip"><i></i><i></i><i></i></span></div>`;
      }).join('')}</div>`;
    document.getElementById('secDone').onclick = function () { S.secMode = false; S.anchor = ''; paintPrompts(); const sc = document.getElementById('libscroll'); if (sc) sc.scrollTop = 0; };
    attachDrag(box.querySelector('.secrows'), '.secrow', function (keys) { commitSecs(keys); });
    return;
  }
  let html = '';
  if (grouped) {
    const open = libOpenSecs();
    html += libSections(list).map(function (s, i) {
      return `<section class="lsec" data-sec="${esc(s.key)}">${secHeadHTML(s, i === 0)}
        ${open.indexOf(s.key) >= 0 ? `<div class="pgroup" data-sec="${esc(s.key)}">${s.items.map(function (p) { return promptCard(p, s.key); }).join('')}</div>` : ''}</section>`;
    }).join('');
  } else {
    html += `<div class="pgroup" data-sec="${SEC_ALL}">${list.map(function (p) { return promptCard(p, SEC_ALL); }).join('')}</div>`;
  }
  box.innerHTML = html;
  box.querySelectorAll('[data-fav]').forEach(function (b) {
    b.onclick = function (e) { e.stopPropagation(); if (S.select) return; favToggle(b.dataset.fav); };
  });
  bindCardTap(box, list);
  syncExpandedCard(box);
  /* 多选态关闭长按拖动：点卡片任意处 = 勾选/取消，避免拖动抢手势（对齐手机 selectMode） */
  if (!S.select) {
    box.querySelectorAll('.pgroup[data-sec]').forEach(function (g) {
      const sec = g.dataset.sec;
      attachDrag(g, '.pcard', function (ids) { commitCards(sec, ids); });
    });
  }
  /* 组标题：点 = 展开 / 收起；长按 = 整理分组（推荐也可一起排；多选态 / 刚进多选 400ms 内不触发） */
  box.querySelectorAll('[data-head]').forEach(function (h) {
    let timer = null, longed = false;
    h.addEventListener('pointerdown', function () {
      longed = false;
      if (S.select && Date.now() - (S.selAt || 0) < 400) return;
      timer = setTimeout(function () {
        if (S.select) return;
        longed = true; S.secMode = true; collapseExpandedCard(); navVibrate(10);
        const sc = document.getElementById('libscroll'); if (sc) sc.scrollTop = 0;
        S.anchor = ''; paintPrompts();
      }, 450);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { h.addEventListener(ev, function () { clearTimeout(timer); }); });
    h.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    h.onclick = function () { if (longed) return; toggleSec(h.dataset.head); };
  });
}
/* ── 卡片展开 / 变量记忆 / 「改」入口（2026-12-14 对齐手机 + MY） ── */
/* 变量预填：MY.varValues（上次填写）→ MY.varDefaults（默认值），按正文变量顺序，空值不填 */
function prefillVars(p) {
  const out = {};
  let defs = {}, last = {};
  const vv = myFn('varValues'), dv = myFn('varDefaults');
  if (vv) { try { last = vv(p) || {}; } catch (e) { last = {}; } }
  else if (p.varValues && typeof p.varValues === 'object') last = p.varValues;
  if (dv) { try { defs = dv(p) || {}; } catch (e) { defs = {}; } }
  else if (p.varDefaults && typeof p.varDefaults === 'object') defs = p.varDefaults;
  parseVars(p.content || '').forEach(function (v) {
    const a = last ? last[v] : undefined;
    const b = defs ? defs[v] : undefined;
    if (a !== undefined && a !== null && String(a).length > 0) out[v] = String(a);
    else if (b !== undefined && b !== null && String(b).length > 0) out[v] = String(b);
  });
  return out;
}
/* 只保留非空变量值（写回记忆：空白不算填写） */
function nonEmptyVals(vals) {
  const out = {};
  Object.keys(vals || {}).forEach(function (k) {
    const v = vals[k];
    if (v !== undefined && v !== null && String(v).trim().length > 0) out[k] = String(v);
  });
  return out;
}
/* 使用文本 = 变量代入 + 按 pref 开关附「我的偏好」（MY.useText）；MY 未加载时退回纯变量代入 */
function useTextOf(p, values) {
  const f = myFn('useText');
  if (f) { try { return f(p, values); } catch (e) { } }
  return renderVars(p.content || '', values);
}
/* 复制 / 发送后记住本次填写的变量值：MY.saveVarValues(p, 非空 values)（内置写 izy.bvar，用户条目写 varValues） */
function rememberVals(p, values) {
  const f = myFn('saveVarValues');
  if (!f) return;
  try { f(p, nonEmptyVals(values)); } catch (e) { }
}
/* 卡片「改」：内置 → MY.forkBuiltin 生成/复用我的版（绝不改内置行）→ toast edit.forked → 进改造台；
 * 自建 / 我的版 → 直接进改造台。 */
function goEditRecord(p) {
  if (!p) return;
  const simple = function () { goHash('library/edit/' + encodeURIComponent(p.id)); };
  if (!p.builtin) { simple(); return; }
  const fb = myFn('forkBuiltin');
  if (!fb) { simple(); return; }
  const done = function (fork) {
    if (fork && fork.id) {
      toast(t('edit.forked'));
      goHash('library/edit/' + encodeURIComponent(fork.id));
    } else simple();
  };
  try {
    const r = fb(p);
    if (r && typeof r.then === 'function') r.then(done, simple);
    else done(r);
  } catch (e) { simple(); }
}
/* App onCardRelease：Skill（长工作流）→ 进详情；Prompt → 原地展开（填变量 / 复制 / 发送），再点收起。同一时间只展开一张（按「组|id」区分：推荐组里和题材组里是两张卡）。
 * 多选态：点卡片任意处切换勾选（不改展开、不进详情）；刚进多选 400ms 内忽略穿透点击（R172）。 */
/* ── 卡片展开 / 收起动画（v2）：开 ~450ms、合 ~600ms（对齐手机弹簧节奏近似），带透明渐显 + 轻微上浮；
 *    pexp 始终在 DOM 里（Prompt 卡），收起时 max-height:0 / opacity:0 / visibility:hidden，点卡只切 class + 内联动画，不重绘列表。 */
const FOLD_OPEN_MS = 450;
const FOLD_CLOSE_MS = 600;
const FOLD_OPEN_CSS = '450ms cubic-bezier(0.22, 1.05, 0.36, 1)';
const FOLD_CLOSE_CSS = '600ms cubic-bezier(0.25, 0.9, 0.3, 1)';
function fillCardInputs(el, p) {
  el.querySelectorAll('.pexp input[data-var]').forEach(function (inp) {
    inp.value = S.expVals[inp.dataset.var] || '';
  });
}
function openCard(el, p) {
  const pexp = el.querySelector('.pexp');
  if (!pexp) { el.classList.add('open'); return; }
  if (el.__expTimer) { clearTimeout(el.__expTimer); el.__expTimer = 0; }
  fillCardInputs(el, p);
  el.classList.add('open');
  const abs = el.querySelector('.pabs');
  if (abs) abs.classList.add('l3');
  pexp.style.visibility = 'visible';
  pexp.style.pointerEvents = 'auto';
  pexp.style.overflow = 'hidden';
  pexp.style.transition = 'none';
  pexp.style.maxHeight = '0px';
  pexp.style.opacity = '0';
  pexp.style.marginTop = '0px';
  pexp.style.transform = 'translateY(-8px)';
  void pexp.offsetHeight;
  const h = pexp.scrollHeight;
  pexp.style.transition = 'max-height ' + FOLD_OPEN_CSS + ', opacity 300ms ease-out, margin-top ' + FOLD_OPEN_CSS + ', transform ' + FOLD_OPEN_CSS;
  pexp.style.maxHeight = h + 'px';
  pexp.style.opacity = '1';
  pexp.style.marginTop = '4px';
  pexp.style.transform = 'translateY(0)';
  el.__expTimer = setTimeout(function () {
    el.__expTimer = 0;
    if (!el.classList.contains('open')) return;
    pexp.style.maxHeight = 'none';
    pexp.style.overflow = 'visible';
    pexp.style.transition = '';
    pexp.style.transform = '';
  }, FOLD_OPEN_MS + 40);
}
function closeCard(el) {
  const pexp = el.querySelector('.pexp');
  el.classList.remove('open');
  if (!pexp) return;
  if (el.__expTimer) { clearTimeout(el.__expTimer); el.__expTimer = 0; }
  const h = pexp.scrollHeight;
  pexp.style.visibility = 'visible';
  pexp.style.pointerEvents = 'none';
  pexp.style.overflow = 'hidden';
  pexp.style.transition = 'none';
  pexp.style.maxHeight = h + 'px';
  pexp.style.opacity = '1';
  pexp.style.marginTop = '4px';
  pexp.style.transform = 'translateY(0)';
  void pexp.offsetHeight;
  pexp.style.transition = 'max-height ' + FOLD_CLOSE_CSS + ', opacity 320ms ease-out, margin-top ' + FOLD_CLOSE_CSS + ', transform ' + FOLD_CLOSE_CSS;
  pexp.style.maxHeight = '0px';
  pexp.style.opacity = '0';
  pexp.style.marginTop = '0px';
  pexp.style.transform = 'translateY(-8px)';
  el.__expTimer = setTimeout(function () {
    el.__expTimer = 0;
    if (el.classList.contains('open')) return;
    pexp.style.visibility = 'hidden';
    pexp.style.maxHeight = '';
    pexp.style.marginTop = '';
    pexp.style.opacity = '';
    pexp.style.transition = '';
    pexp.style.transform = '';
    pexp.style.overflow = '';
    const abs = el.querySelector('.pabs');
    if (abs) abs.classList.remove('l3');
  }, FOLD_CLOSE_MS + 20);
}
/* 切组/换页签等多处要立即收掉展开卡（不播收起动画；对齐手机 expandedId=''） */
function collapseExpandedCard() {
  if (!S.expId) return;
  S.expId = ''; S.expVals = {};
  const el = document.querySelector('#list .pcard.open');
  if (!el) return;
  if (el.__expTimer) { clearTimeout(el.__expTimer); el.__expTimer = 0; }
  el.classList.remove('open');
  const abs = el.querySelector('.pabs');
  if (abs) abs.classList.remove('l3');
  const pexp = el.querySelector('.pexp');
  if (pexp) {
    pexp.style.transition = ''; pexp.style.maxHeight = ''; pexp.style.opacity = '';
    pexp.style.marginTop = ''; pexp.style.visibility = ''; pexp.style.pointerEvents = '';
    pexp.style.overflow = ''; pexp.style.transform = '';
  }
}
/* 重绘后把 S.expId 对应的卡直接置为展开终态（不播动画；例如点星标/搜索后原地保留展开） */
function syncExpandedCard(box) {
  if (!S.expId) return;
  const el = box.querySelector('.pcard.open');
  if (!el) return;
  const pexp = el.querySelector('.pexp');
  if (!pexp) return;
  fillCardInputs(el, S.expVals);
  const abs = el.querySelector('.pabs');
  if (abs) abs.classList.add('l3');
  pexp.style.visibility = 'visible';
  pexp.style.pointerEvents = 'auto';
  pexp.style.maxHeight = 'none';
  pexp.style.opacity = '1';
  pexp.style.marginTop = '4px';
  pexp.style.overflow = 'visible';
  pexp.style.transform = 'none';
}
/* App onCardRelease：Skill（长工作流）→ 进详情；Prompt → 原地展开（填变量 / 复制 / 发送），再点收起。同一时间只展开一张（按「组|id」区分）。
 * 多选态：点卡片任意处切换勾选（不改展开、不进详情）；刚进多选 400ms 内忽略穿透点击（R172）。 */
function bindCardTap(box, list) {
  const byId = {};
  list.forEach(function (p) { byId[p.id] = p; });
  box.querySelectorAll('.pcard').forEach(function (el) {
    el.onclick = function (e) {
      if (Date.now() - DRAG.endedAt < 450) return;
      const p = byId[el.dataset.id];
      if (!p) return;
      if (S.select) {
        if (Date.now() - (S.selAt || 0) < 400) return;
        toggleSel(p.id);
        paintPrompts();
        return;
      }
      if (e.target.closest('button,input,.pexp')) return;
      if (p.type === 'skill') { goHash('library/detail/' + encodeURIComponent(p.id)); return; }
      const k = el.dataset.sec + '|' + p.id;
      if (S.expId === k) {
        closeCard(el);
        S.expId = ''; S.expVals = {};
      } else {
        const prev = box.querySelector('.pcard.open');
        if (prev && prev !== el) closeCard(prev);
        S.expId = k;
        S.expVals = prefillVars(p);
        openCard(el, p);
      }
    };
  });
  box.querySelectorAll('.pexp input[data-var]').forEach(function (inp) {
    inp.oninput = function () { S.expVals[inp.dataset.var] = inp.value; };
  });
  /* 卡片「改」铅笔（data-edit）：内置先 fork 成我的版再进；自建/我的版直接进 */
  box.querySelectorAll('[data-edit]').forEach(function (b) {
    b.onclick = function (e) {
      e.stopPropagation();
      if (S.select) return;
      const p = byId[b.dataset.edit];
      if (p) goEditRecord(p);
    };
  });
  box.querySelectorAll('[data-act]').forEach(function (b) {
    b.onclick = function (e) {
      e.stopPropagation();
      const p = byId[b.dataset.id];
      if (!p) return;
      const act = b.dataset.act;
      if (act === 'detail') { goHash('library/detail/' + encodeURIComponent(p.id)); return; }
      const values = nonEmptyVals(S.expVals);
      const text = useTextOf(p, values);
      rememberVals(p, S.expVals);
      markUsed(p);
      if (act === 'copy') { copyText(text); toast(t('detail.copiedName', p.title)); return; }
      if (navigator.share) navigator.share({ title: p.title, text: text }).catch(function () { });
      else { copyText(text); toast(t('detail.shareFail')); }
    };
  });
}
function previewOf(content) {
  const out = [];
  const lines = String(content || '').split('\n');
  for (let i = 0; i < lines.length && out.length < 6; i++) {
    const tt = lines[i].trim();
    if (tt.length === 0 || /^#{1,6}(\s|$)/.test(tt) || /^[-=*_]{3,}$/.test(tt)) continue;
    out.push(tt.replace(/^([-*+>]|\d+[.)、])\s+/, '').replace(/\*\*/g, ''));
  }
  return out.length > 0 ? out.join(' ') : String(content || '');
}
/* Prompt 卡（App PromptCard 收紧版：28 类型方块 + 标题 15 + 一行预览 12 + 灰色信息行 10.5；玻璃深浅同一尺寸）
 * 2026-12-14 晚 v2 与手机对齐：
 *   · 右侧普通态 = 上收藏星 22px（IC.star22，星色走 token）+ 下「改」19px 铅笔（命中区 36×36，data-edit）；多选态 = 独立 28px 勾选圆；
 *   · 卡片高度不变：动作列 28+36=64 ≤ 文字列 66；
 *   · meta 行 = [我的版] · 题材(·模型) · 来源 / 使用统计 · N 个变量（来源不重复）；
 *   · Prompt 卡始终带 .pexp（收起态 max-height:0 隐藏），展开/收起走 CSS transition（开 450 / 合 600ms，见 openCard/closeCard）。 */
function promptCard(p, sec) {
  const isSkill = p.type === 'skill';
  const fav = !!p.fav;
  const vars = parseVars(p.content || '');
  const sel = !!S.select;
  const selOn = sel && S.selIds.indexOf(p.id) >= 0;
  const open = !sel && !isSkill && S.expId === (sec + '|' + p.id);
  const parts = [];
  if (showMineBadge(p)) parts.push(t('lib.mine'));
  parts.push(realCatLabel(p) + (p.targetModel && p.targetModel !== '通用' ? ' · ' + p.targetModel : ''));
  const src = cardSource(p);
  if (src) parts.push(src);
  else parts.push(t('lib.used', p.useCount || 0) + ' · ' + daysAgoIn(p.lastUsedAt));
  if (vars.length) parts.push(t('lib.card.vars', vars.length));
  const lock = PAYWALL_ENABLED && isMemberItem(p) && proStatus() !== 2;
  const right = sel
    ? `<span class="psel ${selOn ? 'on' : ''}" aria-hidden="true">${selOn ? IC.checkCur() : ''}</span>`
    : `<span class="pacts">
        <button class="pstar ${fav ? 'on' : ''}" data-fav="${esc(p.id)}" aria-label="${esc(t('lib.fav'))}">${IC.star22(fav)}</button>
        <button class="pedit" data-edit="${esc(p.id)}" aria-label="${esc(t('edit.change'))}" title="${esc(t('edit.change'))}">${IC.editL()}</button>
      </span>`;
  /* 多选态不渲染展开区（对齐手机 selectMode 下 PromptCard 不挂展开内容）；退出多选重绘补回 */
  const pexp = (isSkill || sel) ? '' : `<div class="pexp" aria-hidden="${open ? 'false' : 'true'}">
      ${vars.map(function (v) { return `<label class="pvrow"><span>${esc(v)}</span><input data-var="${esc(v)}" value="${esc(S.expVals[v] || '')}" placeholder="${esc(t('detail.fill.hint', v))}"></label>`; }).join('')}
      <div class="pbtns"><button class="pb main" data-act="copy" data-id="${esc(p.id)}">${esc(t('lib.card.copy'))}</button>
        <button class="pb" data-act="send" data-id="${esc(p.id)}">${esc(t('lib.card.send'))}</button>
        <button class="pb" data-act="detail" data-id="${esc(p.id)}">${esc(t('lib.card.detail'))}</button></div>
    </div>`;
  return `<div class="pcard ${open ? 'open' : ''}${sel ? ' sel' : ''}${selOn ? ' onsel' : ''}" data-id="${esc(p.id)}" data-sec="${esc(sec)}">
    <div class="prow">
      <span class="pbadge ${isSkill ? 'skill' : ''}">${isSkill ? IC.zapW(14) : IC.promptW(14)}</span>
      <div class="ptxt">
        <div class="ptitle"><span>${esc(p.title)}</span>${lock ? `<i class="pmember">${esc(t('detail.member'))}</i>` : ''}</div>
        ${p.content ? `<div class="pabs ${open ? 'l3' : ''}">${esc(previewOf(p.content).slice(0, 240))}</div>` : ''}
        <div class="pmeta">${esc(parts.join(' · '))}</div>
      </div>
      ${right}
    </div>
    ${pexp}
  </div>`;
}
/* 变量提取（App VarParser.extract：{{变量名}}，按出现顺序去重） */
function parseVars(s) {
  const out = [];
  const re = /\{\{([^{}]+)\}\}/g;
  let m;
  while ((m = re.exec(String(s || ''))) !== null) {
    const v = m[1].trim();
    if (v && out.indexOf(v) < 0) out.push(v);
  }
  return out;
}
/* 变量渲染（App VarParser.render：未填写的变量保持 {{原名}} 原样） */
function renderVars(content, values) {
  return String(content || '').replace(/\{\{([^{}]+)\}\}/g, function (sub, name) {
    const val = values[name.trim()];
    return (val !== undefined && val !== null && String(val).length > 0) ? val : sub;
  });
}
/* 库页顺序：用户拖过就用他自己的；没拖过用 App 的默认顺序（app-data.json → defaultOrder） */
function libOrder() {
  const mine = store.get(LS.order, []);
  return mine.length ? mine : (DATA.defaultOrder || []);
}
/* 可见条目的新顺序并回完整顺序：可见条目占的那些位置不变，按新顺序依次填回；不在表里的（新建的）放最前。
 * 2026-12-14（R162）：顺序表统一存「来源键」（fork 的我的版用 originId 沿用内置原 id），换新 id 不丢位次。 */
function mergeOrder(visible) {
  const km = {};
  allPrompts().forEach(function (p) { km[p.id] = ordKey(p); });
  const visIds = visible.map(function (id) { return km[id] || id; });
  const base = libOrder();
  const missing = visIds.filter(function (id) { return base.indexOf(id) < 0; });
  const full = missing.concat(base);
  const vis = {}; visIds.forEach(function (id) { vis[id] = 1; });
  let k = 0;
  for (let i = 0; i < full.length; i++) if (vis[full[i]]) full[i] = visIds[k++];
  const seen = {};
  return full.filter(function (id) { if (seen[id]) return false; seen[id] = 1; return true; });
}
function commitCards(sec, ids) {
  if (sec === SEC_REC) {
    /* 推荐组：fork 的我的版以新 id 入表、靠 originId 继承位次；recIds 同含新旧 id 时按来源键去重（只留先出现的） */
    const all = {};
    allPrompts().forEach(function (p) { all[p.id] = p; });
    const rest = libRecIds().filter(function (id) { return ids.indexOf(id) < 0; });
    const seen = {};
    const next = ids.concat(rest).filter(function (id) {
      const p = all[id];
      const k = p ? ordKey(p) : id;
      if (seen[k]) return false;
      seen[k] = 1;
      return true;
    });
    store.set(LS_LIB.rec, next);
  } else if (sec === SEC_ALL) {
    store.set(LS.order, mergeOrder(ids));
  } else {
    let full = [];
    libSections(libFiltered()).forEach(function (s) {
      if (s.key === SEC_REC) return;
      full = full.concat(s.key === sec ? ids : s.items.map(function (p) { return p.id; }));
    });
    store.set(LS.order, mergeOrder(full));
  }
  paintPrompts();
}
/* 整理分组落盘（v2）：keys = 组标题顺序（含推荐；无收藏组）。
 * 推荐组只改 recPos；题材组顺序并回全局顺序（推荐组条目同时在各题材组里，不重复计入）。 */
function commitSecs(keys) {
  const secs = libSections(libFiltered());
  const byKey = {};
  secs.forEach(function (s) { if (s.key !== SEC_REC) byKey[s.key] = s.items.map(function (p) { return p.id; }); });
  const rp = keys.indexOf(SEC_REC);
  if (rp >= 0) store.set(LS_LIB.recPos, rp);
  let full = [];
  keys.forEach(function (k) { if (k !== SEC_REC) full = full.concat(byKey[k] || []); });
  store.set(LS.order, mergeOrder(full));
  paintPrompts();
}
function favToggle(id) {
  const mine = selfPrompts();
  const p = mine.filter(function (x) { return x.id === id; })[0];
  if (!p) {
    const bf = store.get(LS.bfav, []);
    const i = bf.indexOf(id);
    if (i >= 0) bf.splice(i, 1); else bf.push(id);
    store.set(LS.bfav, bf);
    paintPrompts();
    return;
  }
  p.fav = !p.fav;
  store.set(LS.prompts, mine);
  paintPrompts();
}
function delPrompt(id) {
  const mine = selfPrompts();
  const p = mine.filter(function (x) { return x.id === id; })[0];
  if (p) {
    p.deletedAt = Date.now();
    const trash = store.get(LS.trash, []);
    trash.unshift(p);
    store.set(LS.trash, trash);
    store.set(LS.prompts, mine.filter(function (x) { return x.id !== id; }));
  } else {
    /* 内置条目：App 同样移入回收站（repo.remove → deletedAt）；web 复刻为「隐藏 + 入回收站」 */
    const b = (DATA.builtinPrompts || []).filter(function (x) { return x.id === id; })[0];
    if (!b) return;
    const hidden = hiddenBuilt();
    if (hidden.indexOf(id) < 0) hidden.push(id);
    store.set(LS.hidden, hidden);
    const trash = store.get(LS.trash, []);
    trash.unshift(Object.assign({}, b, { builtin: true, deletedAt: Date.now() }));
    store.set(LS.trash, trash);
  }
  toast(t('trash.moved'));
  paintPrompts();
}
/* 筛选行长按进分类管理：定时器/文档级 mouseup 只绑一次（原先每次 render 都往 document 叠一个 mouseup） */
let CAT_LONG_TIMER = null;
let CAT_LONG_DOC = false;
function bindLibrary() {
  const q = document.getElementById('q');
  const qc = document.getElementById('qc');
  const syncQc = function () { if (qc) qc.style.display = (q && q.value) ? '' : 'none'; };
  if (q) q.oninput = function () { S.q = q.value; syncQc(); paintPrompts(); };
  if (qc) qc.onclick = function () {
    /* 只清关键词并重绘列表（对齐手机：X 只清 keyword + reload，不重绘页头、不丢滚动） */
    S.q = '';
    if (q) { q.value = ''; q.focus(); }
    syncQc();
    paintPrompts();
  };
  syncQc();
  /* 页头四圆钮（v2 对齐手机）：＋ / 好友 / 滑杆 Tune / 回收站（角标） */
  const gi = document.getElementById('goImport');
  if (gi) gi.onclick = function () { navTo('library/import'); };
  const gf = document.getElementById('goFriends');
  if (gf) gf.onclick = function () { navTo('mine/friends'); };
  const gt = document.getElementById('goTrash');
  if (gt) gt.onclick = function () { navTo('library/trash'); };
  /* 滑杆 Tune：工具菜单（分类管理 / 多选分享） */
  const tb = document.getElementById('tuneBtn');
  if (tb) tb.onclick = function (e) { e.stopPropagation(); openTools(); };
  /* 多选专用页头：返回圆钮（退出多选）/ 分享（导出组包） */
  const sb = document.getElementById('selBack');
  if (sb) sb.onclick = function () { exitSelect(false); };
  const ss = document.getElementById('selShare');
  if (ss) ss.onclick = function () { shareSelected(); };
  /* 筛选页签：全部 / 最近用过 / 收藏 / Prompt / Skill */
  const tabs = document.getElementById('libtabs');
  if (tabs) tabs.querySelectorAll('.ltab').forEach(function (b) {
    b.onclick = function () { onTab(b.dataset.tab); };
  });
  // 筛选行长按 → 分类管理页（手机 glassCategoryRow 同款；多选态/刚进多选 400ms 内不触发）
  if (tabs) {
    const startLong = function () {
      clearTimeout(CAT_LONG_TIMER);
      CAT_LONG_TIMER = setTimeout(function () {
        if (S.select || Date.now() - (S.selAt || 0) < 400) return;
        goHash('library/cats');
      }, 550);
    };
    tabs.addEventListener('touchstart', startLong, { passive: true });
    tabs.addEventListener('touchmove', function () { clearTimeout(CAT_LONG_TIMER); }, { passive: true });
    tabs.addEventListener('touchend', function () { clearTimeout(CAT_LONG_TIMER); });
    tabs.addEventListener('mousedown', startLong);
  }
  if (!CAT_LONG_DOC) {
    CAT_LONG_DOC = true;
    document.addEventListener('mouseup', function () { clearTimeout(CAT_LONG_TIMER); });
  }
  syncSelClass();
  updateSelCount();
  paintPrompts();
}

/* ══════════ 长按拖动排序（与 App 同一套手感：锦囊页 / 比价页共用） ══════════
 * 按住 380ms 拿起（放大 + 投影 + 轻震）→ 跟手 → 越过邻卡中线换格（邻卡弹簧让位、轻震一下）
 * → 松手立刻缩回，同时 280ms 减速滑到落点 → 落定改序。拖到列表上下边缘会自动滚动。 */
const DRAG = { on: false, endedAt: 0 };
function navVibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* 不支持就算了 */ } }
document.addEventListener('touchmove', function (e) { if (DRAG.on) e.preventDefault(); }, { passive: false });
function scrollerOf(el) {
  for (let n = el.parentElement; n; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight) return n;
  }
  return document.getElementById('content');
}
function attachDrag(container, sel, onCommit) {
  if (!container) return;
  const kids = function () { return Array.prototype.filter.call(container.children, function (c) { return c.matches(sel); }); };
  kids().forEach(function (el) {
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (DRAG.on || e.target.closest('button,input,textarea,a,.pexp')) return;
      const sx = e.clientX, sy = e.clientY;
      let st = null, lastY = sy, raf = 0;
      const timer = setTimeout(function () { lift(); }, 380);
      function lift() {
        const list = kids();
        const from = list.indexOf(el);
        if (from < 0 || list.length < 2) return;
        const rects = list.map(function (c) { return c.getBoundingClientRect(); });
        const gap = rects.length > 1 ? rects[1].top - rects[0].bottom : 8;
        const sc = scrollerOf(container);
        st = { list: list, from: from, to: from, tops: rects.map(function (r) { return r.top; }), hs: rects.map(function (r) { return r.height; }), gap: gap, sc: sc, s0: sc.scrollTop, dy: 0 };
        DRAG.on = true;
        container.classList.add('dragctx');
        el.classList.add('lifted');
        navVibrate(10);
        tick();
      }
      function dyNow() { return lastY - sy + (st.sc.scrollTop - st.s0); }
      function layout() {
        const f = st.from, t2 = st.to, step = st.hs[f] + st.gap;
        st.list.forEach(function (c, i) {
          if (i === f) return;
          let y = 0;
          if (f < t2 && i > f && i <= t2) y = -step;
          if (f > t2 && i >= t2 && i < f) y = step;
          c.style.transform = y ? 'translateY(' + y + 'px)' : '';
        });
      }
      function place() {
        st.dy = dyNow();
        el.style.transform = 'translateY(' + st.dy + 'px) scale(1.03)';
        const mid = st.tops[st.from] + st.hs[st.from] / 2 + st.dy;
        let to = st.to;
        const n = st.list.length;
        const slotMid = function (i) { return st.tops[i] + st.hs[i] / 2; };
        while (to < n - 1 && mid > slotMid(to + 1)) to++;
        while (to > 0 && mid < slotMid(to - 1)) to--;
        if (to !== st.to) { st.to = to; navVibrate(5); layout(); }
      }
      function tick() {
        if (!st) return;
        const r = st.sc.getBoundingClientRect();
        const top = r.top + r.height * 0.18, bot = r.top + r.height * 0.82;
        let step = 0;
        if (lastY < top) step = -Math.min(10, (top - lastY) * 0.12);
        else if (lastY > bot) step = Math.min(10, (lastY - bot) * 0.12);
        if (step) st.sc.scrollTop += step;
        place();
        raf = requestAnimationFrame(tick);
      }
      function move(ev) {
        lastY = ev.clientY;
        if (!st) { if (Math.abs(ev.clientX - sx) > 10 || Math.abs(ev.clientY - sy) > 10) end(false); return; }
        ev.preventDefault();
      }
      function end(drop) {
        clearTimeout(timer);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        if (!st) return;
        cancelAnimationFrame(raf);
        const f = st.from, t2 = st.to;
        let target = 0;
        if (t2 > f) target = st.tops[t2] + st.hs[t2] - st.hs[f] - st.tops[f];
        if (t2 < f) target = st.tops[t2] - st.tops[f];
        target -= (st.sc.scrollTop - st.s0);
        /* 松手：立刻缩回（与滑行同时），280ms 减速滑到落点，到位即落定 */
        el.classList.remove('lifted');
        el.classList.add('dropping');
        el.style.transform = 'translateY(' + (target + (st.sc.scrollTop - st.s0)) + 'px)';
        const ids = st.list.map(function (c) { return c.dataset.id || c.dataset.key; });
        const moved = ids.splice(f, 1)[0];
        ids.splice(t2, 0, moved);
        const changed = t2 !== f;
        st = null;
        setTimeout(function () {
          DRAG.on = false; DRAG.endedAt = Date.now();
          container.classList.remove('dragctx');
          if (changed && drop) onCommit(ids);
          else { kids().forEach(function (c) { c.style.transform = ''; c.classList.remove('dropping'); }); }
        }, 290);
      }
      function up() { end(true); }
      window.addEventListener('pointermove', move, { passive: false });
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
  });
}

/* ══════════ 分享码（与 app ShareCode 互通：izy://p/ + base64url(JSON)） ══════════ */
function b64urlEncode(str) {
  return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s) {
  let b = s.replace(/-/g, '+').replace(/_/g, '/');
  while (b.length % 4) b += '=';
  return decodeURIComponent(escape(atob(b)));
}
function packCode(p) {
  const o = { v: 1, t: p.title, c: p.content, y: p.type === 'skill' ? 'skill' : 'prompt', g: p.tags, m: p.targetModel, n: p.note, k: p.category };
  try { return 'izy://p/' + b64urlEncode(JSON.stringify(o)); } catch (e) { return ''; }
}
function unpackCode(text) {
  const pre = 'izy://p/';
  const i = String(text || '').indexOf(pre);
  if (i < 0) return null;
  let j = i + pre.length;
  while (j < text.length && /[A-Za-z0-9\-_]/.test(text.charAt(j))) j++;
  try {
    const o = JSON.parse(b64urlDecode(text.slice(i + pre.length, j)));
    return { title: o.t || '', content: o.c || '', type: o.y === 'skill' ? 'skill' : 'prompt', tags: o.g || [], targetModel: o.m || '', note: o.n || '', category: o.k || '' };
  } catch (e) { return null; }
}

/* ══════════ 比价 ══════════ */
function aliasOf(v) { return (EXTRA.vendorAlias || {})[v] || ''; }
function hitApi(g, q) {
  if (!q) return true;
  const hay = (g.vendor + ' ' + aliasOf(g.vendor)).toLowerCase();
  if (hay.indexOf(q) >= 0) return true;
  return (g.models || []).some(function (m) {
    return (m.id + ' ' + m.name + ' ' + g.vendor).toLowerCase().indexOf(q) >= 0;
  });
}
function hitSub(s, q) {
  if (!q) return true;
  const hay = (s.product + ' ' + s.vendor + ' ' + (s.company || '') + ' ' + (s.engine || '') + ' ' + aliasOf(s.vendor) + ' ' + aliasOf(s.product)).toLowerCase();
  return hay.indexOf(q) >= 0;
}
function viewPrice() {
  const meta = DATA.meta || {};
  /* App heroHeader：副标题 = N 个模型 · N 个订阅 · 核对日期 */
  return coverHTML(t('price.title'), t('price.hero.sub', (DATA.apiPrices || []).length, (DATA.subscriptions || []).length, meta.priceUpdatedAt || PRICE_UPDATED_AT)) + `<div class="page pricepage">
    ${calcCard()}
    <div class="segbox">
      <div class="seg ${S.priceTab === 'sub' ? 'tab2' : ''}">
        <span class="slider"></span>
        <button data-tab="api" class="${S.priceTab === 'api' ? 'on' : ''}">${esc(t('price.tab.api'))}</button>
        <button data-tab="sub" class="${S.priceTab === 'sub' ? 'on' : ''}">${esc(t('price.tab.sub'))}</button>
      </div>
    </div>
    <div class="cnrow"><button class="cnchip ${S.cnOnly ? 'on' : ''}" id="cnOnly">${esc(t('price.cn.only'))}</button><span class="unit">${esc(t('price.unit.inout'))}</span></div>
    <div class="search">${IC.search()}<input type="search" id="q" value="${esc(S.q)}" placeholder="${esc(t('price.search.hint'))}">
      ${S.q ? `<span class="clear" id="qc">${IC.close()}</span>` : ''}</div>
    ${S.priceTab === 'api' ? cmpEntry() : ''}
    <div id="list"></div>
    ${S.cmpOn ? cmpBar() : ''}
  </div>`;
}
/* 横向对比入口（App compareEntry：与搜索框同款操作卡，40 高 / 圆角 20） */
function cmpEntry() {
  const on = S.cmpOn;
  return `<button class="cmpentry ${on ? 'on' : ''}" id="cmpToggle">
    <span class="ce-ic">${on ? IC.checkW() : IC.plus()}</span>
    <span class="ce-t">${esc(on ? t('cmp.pick', S.cmpIds.length) : t('cmp.entry'))}</span>
    ${on ? `<span class="ce-exit" id="cmpExit">${esc(t('cmp.exit'))}</span>`
      : `<span class="ce-tip">${esc(t('cmp.tip'))}</span>${IC.chevR()}`}</button>`;
}
/* 排序提示条（App sortHint：26 高 / 11 号 / 常态 text_ter） */
/* 用户拖过 → 「已按你的顺序排列」+ 恢复默认（App PricingPage.sortHint） */
const LS_PRICE = { api: 'izy.vorder', sub: 'izy.sorder' };
function sortHint() {
  const custom = store.get(LS_PRICE[S.priceTab === 'api' ? 'api' : 'sub'], []).length > 0;
  return `<div class="sorthint"><span>${esc(t(custom ? 'price.sort.custom' : 'price.sort.entry'))}</span>${custom ? `<button class="sortreset" id="sortReset">${esc(t('price.sort.reset'))}</button>` : ''}</div>`;
}
function applySavedOrder(items, keyOf, saved) {
  if (!saved.length) return items;
  return items.slice().sort(function (a, b) {
    const ia = saved.indexOf(keyOf(a)), ib = saved.indexOf(keyOf(b));
    return (ia < 0 ? 1e6 : ia) - (ib < 0 ? 1e6 : ib);
  });
}
function subKey(s) { return s.vendor + '|' + s.product; }
function orderedSubs() { return applySavedOrder(DATA.subscriptions || [], subKey, store.get(LS_PRICE.sub, [])); }
/* 成本计算器（App calculatorCard 2026-10-19）：页面第一张卡，压在封面渐隐带上；
 * 写下任务即在下方出现 最省 / 均衡 / 最好 三档答案，点任一格或「完整计算」进计算器页并带上这段描述 */
function calcCard() {
  return `<div class="calc2">
    <div class="c2h">${esc(t('price.ask.hint'))}</div>
    <input id="calcQ" class="c2in" placeholder="${esc(t('price.ask.example'))}" value="${esc(S.calcText || '')}">
    <div class="c2picks" id="calcPicks">${calcPicksHTML()}</div>
    <div class="c2foot"><button class="c2cta" id="calcGo">${esc(t('price.calc.cta'))}</button></div>
  </div>`;
}
function calcPicksHTML() {
  const tx = String(S.calcText || '').trim();
  if (!tx || typeof calcParseTask !== 'function') return '';
  const spec = calcParseTask(tx, { docs: 1, words: 1000, typeIdx: 2, outWords: 1000 });
  return calcPicks(spec).slice(0, 3).map(function (p, i) {
    return `<button class="c2pick" data-calcgo="1"><i>${esc(t(p.keys[0]))}</i><b class="${i === 0 ? 'pri' : ''}">${esc(calcFmtCny(p.r.cost))}</b><em>${esc(p.r.m.name || p.r.m.id)}</em></button>`;
  }).join('');
}
function openCalcWith() {
  CALC.taskText = S.calcText || '';
  if (CALC.taskText.trim()) { const spec = calcLiveSpec(); CALC.results = calcCompare(spec); CALC.picks = calcPicks(spec); }
  goHash('price/calc');
}
function cmpBar() {
  const ids = S.cmpIds;
  return `<div class="cmpbar">
    <div class="chips small">${ids.map(function (id) { return `<span class="chip on">${esc(modelNameOf(id))}<i data-un="${esc(id)}">✕</i></span>`; }).join('')}${ids.length ? '' : `<span class="hint">${esc(t('cmp.pick', 0))}</span>`}</div>
    <button class="btn primary ${ids.length >= 2 ? '' : 'off'}" id="cmpGo">${esc(t('cmp.start', ids.length))}</button></div>`;
}
function modelNameOf(id) {
  const m = (DATA.apiPrices || []).filter(function (x) { return x.id === id; })[0];
  return m ? (m.name || m.id) : id;
}
function apiGroups() {
  const map = {};
  (DATA.apiPrices || []).forEach(function (m) {
    const v = m.vendor;
    if (!map[v]) map[v] = { vendor: v, models: [] };
    map[v].models.push(m);
  });
  const groups = (DATA.vendorOrder || []).map(function (o) { return map[o.vendor]; }).filter(Boolean);
  return applySavedOrder(groups, function (g) { return g.vendor; }, store.get(LS_PRICE.api, []));
}
function regionOf(vendor) {
  const o = (DATA.vendorOrder || []).filter(function (x) { return x.vendor === vendor; })[0];
  return o && o.region === 'cn';
}
/* App PricingPage.priceRange（2026-10-18）：最便宜那一款（按 输入+输出 之和取）的「¥入 / ¥出」，两个数来自同一款模型 */
function priceRange(models) {
  let best = null;
  models.forEach(function (m) {
    if (best === null || Number(m.priceIn) + Number(m.priceOut) < Number(best.priceIn) + Number(best.priceOut)) best = m;
  });
  return best === null ? '' : '¥' + best.priceIn + ' / ¥' + best.priceOut;
}
/* 模型行（App familyCard 展开区：name 14 Medium / caps·ctx 10 / ¥in / ¥out 13 Bold + price.io 10 / note 10） */
function cardModel(m, mi) {
  const followed = (store.get(LS.follow, [])).indexOf(m.id) >= 0;
  const checked = S.cmpIds.indexOf(m.id) >= 0;
  const ctx = Number(m.contextK || 0);
  const ctxTxt = ctx >= 1000 ? (ctx / 1000) + 'M' : ctx + 'K';
  const caps = (m.caps || []).map(capLabel).join('/');
  const price = Number(m.priceOut) > 0
    ? `<div class="p1">¥${m.priceIn} / ¥${m.priceOut}</div><div class="p2">${esc(t('price.io'))}</div>`
    : `<div class="p1">${esc(t('price.byUsage'))}</div>`;
  return `${mi > 0 ? '<div class="msep"></div>' : ''}<div class="mrow">
    <div class="mtxt">
      <div class="mname">${esc(m.name || m.id)}</div>
      <div class="mmeta">${esc(caps || t('price.caps.text'))} · ${esc(t('price.ctx', ctxTxt))}</div>
    </div>
    <div class="mprice">${price}</div>
    ${S.cmpOn ? `<span class="pick ${checked ? 'on' : ''}" data-pick="${esc(m.id)}">${checked ? IC.check() : ''}</span>`
      : `<button class="pstar small" data-follow="${esc(m.id)}">${IC.star(followed)}</button>`}
  </div>
  ${m.note ? `<div class="mnote">${esc(m.note)}</div>` : ''}`;
}
/* 订阅卡（App subCard：product 15 / regionPill / company·engine · N 档 / 档位蓝底卡） */
function cardSub(s) {
  const tiers = (s.tiers || []).map(function (tr) {
    return `<div class="tier">
      <div class="trow"><span class="tname">${esc(tr.name)}</span>
        <span class="tprice">${esc(tr.month || '—')}${tr.year ? `<em>${esc(tr.year)}</em>` : ''}</span></div>
      <div class="tben">${esc(tr.benefits || '')}</div>
    </div>`;
  }).join('');
  const cn = s.cnAvailable === '直连';
  return `<div class="card vcard" data-id="${esc(subKey(s))}" data-v="${esc(s.vendor)}">
    <div class="vhead" data-v="${esc(s.vendor)}">
      ${brandMark(s.vendor, 38)}
      <div style="flex:1;min-width:0">
        <div class="vname"><span class="vt">${esc(s.product)}</span><span class="region ${cn ? 'cn' : 'gl'}">${esc(t(cn ? 'price.region.cn' : 'price.region.global'))}</span></div>
        <div class="vmeta">${esc(s.company || s.vendor)}${s.engine ? ' · ' + esc(s.engine) : ''} · ${esc(t('price.tier', (s.tiers || []).length))}</div>
      </div>
      <span class="chev ${S.open[s.vendor] ? 'open' : ''}">${IC.chevD()}</span>
    </div>
    <div class="tiers ${S.open[s.vendor] ? '' : 'hide'}">${tiers}</div>
  </div>`;
}
function paintList() {
  const q = S.q.trim().toLowerCase();
  const box = document.getElementById('list');
  if (S.priceTab === 'api') {
    const groups = apiGroups().filter(function (g) { return hitApi(g, q) && (!S.cnOnly || regionOf(g.vendor)); });
    if (!groups.length) { box.innerHTML = `<div class="empty"><div class="e1">${esc(t('price.search.empty'))}</div></div>`; return; }
    box.innerHTML = (S.cmpOn ? '' : sortHint()) + groups.map(function (g) {
      const low = priceRange(g.models);
      const net = regionOf(g.vendor);
      return `<div class="card vcard" data-id="${esc(g.vendor)}" data-v="${esc(g.vendor)}">
        <div class="vhead" data-v="${esc(g.vendor)}">
          ${brandMark(g.vendor, 38)}
          <div style="flex:1;min-width:0">
            <div class="vname"><span class="vt">${esc(g.vendor)}</span><span class="region ${net ? 'cn' : 'gl'}">${esc(t(net ? 'price.region.cn' : 'price.region.global'))}</span></div>
            <div class="vmeta">${esc(t('price.versions', g.models.length, low))}</div>
          </div>
          <span class="chev ${S.open[g.vendor] ? 'open' : ''}">${IC.chevD()}</span>
        </div>
        <div class="models ${S.open[g.vendor] ? '' : 'hide'}">${g.models.map(cardModel).join('')}</div>
      </div>`;
    }).join('');
    box.querySelectorAll('.vhead').forEach(function (h) {
      h.onclick = function () {
        const v = h.dataset.v;
        S.open[v] = !S.open[v];
        const card = h.closest('.card');
        // 展开内容整容器切换（含分隔线与 note），chevron 同步翻转
        const ms = card.querySelector('.models');
        if (ms) ms.classList.toggle('hide', !S.open[v]);
        const ch = card.querySelector('.chev');
        if (ch) ch.classList.toggle('open', !!S.open[v]);
      };
    });
    box.querySelectorAll('.card[data-v]').forEach(function (c) {
      const ms = c.querySelector('.models');
      if (ms) ms.classList.toggle('hide', !S.open[c.dataset.v]);
      const ch = c.querySelector('.chev');
      if (ch) ch.classList.toggle('open', !!S.open[c.dataset.v]);
    });
    box.querySelectorAll('[data-follow]').forEach(function (b) { b.onclick = function () { toggleFollow(b.dataset.follow); }; });
    box.querySelectorAll('[data-pick]').forEach(function (b) { b.onclick = function () { togglePick(b.dataset.pick); }; });
    /* 长按拖动排序（与 App 同一套手感）；搜索 / 对比模式下列表是子集或另有用途，不允许拖 */
    if (!q && !S.cmpOn && !S.cnOnly) attachDrag(box, '.vcard', function (ids) { store.set(LS_PRICE.api, ids); paintList(); });
    bindSortReset();
  } else {
    const subs = orderedSubs().filter(function (s) { return hitSub(s, q) && (!S.cnOnly || s.cnAvailable === '直连'); });
    if (!subs.length) { box.innerHTML = `<div class="empty"><div class="e1">${esc(t('price.search.empty'))}</div></div>`; return; }
    box.innerHTML = sortHint() + subs.map(cardSub).join('');
    box.querySelectorAll('.vhead').forEach(function (h) {
      h.onclick = function () {
        const v = h.dataset.v;
        S.open[v] = !S.open[v];
        const card = h.closest('.card');
        const ts = card.querySelector('.tiers');
        if (ts) ts.classList.toggle('hide', !S.open[v]);
        const ch = card.querySelector('.chev');
        if (ch) ch.classList.toggle('open', !!S.open[v]);
      };
    });
    box.querySelectorAll('.card[data-v]').forEach(function (c) {
      const ts = c.querySelector('.tiers');
      if (ts) ts.classList.toggle('hide', !S.open[c.dataset.v]);
      const ch = c.querySelector('.chev');
      if (ch) ch.classList.toggle('open', !!S.open[c.dataset.v]);
    });
    if (!q && !S.cnOnly) attachDrag(box, '.vcard', function (ids) { store.set(LS_PRICE.sub, ids); paintList(); });
    bindSortReset();
  }
}
function bindSortReset() {
  const r = document.getElementById('sortReset');
  if (r) r.onclick = function () { store.set(LS_PRICE[S.priceTab === 'api' ? 'api' : 'sub'], []); paintList(); };
}
function toggleFollow(id) {
  const list = store.get(LS.follow, []);
  const i = list.indexOf(id);
  if (i >= 0) list.splice(i, 1);
  else {
    if (!isPro() && list.length >= LIMIT_FOLLOW) return toast(t('price.follow.limit'));
    list.push(id);
  }
  store.set(LS.follow, list);
  paintList();
}
function togglePick(id) {
  const i = S.cmpIds.indexOf(id);
  if (i >= 0) S.cmpIds.splice(i, 1);
  else {
    if (S.cmpIds.length >= 4) return toast(t('cmp.max'));
    S.cmpIds.push(id);
  }
  render();
}
function bindPrice() {
  const cq = document.getElementById('calcQ');
  if (cq) cq.oninput = function () { S.calcText = cq.value; const b = document.getElementById('calcPicks'); if (b) { b.innerHTML = calcPicksHTML(); b.querySelectorAll('[data-calcgo]').forEach(function (x) { x.onclick = openCalcWith; }); } };
  document.querySelectorAll('[data-calcgo]').forEach(function (x) { x.onclick = openCalcWith; });
  const cg0 = document.getElementById('calcGo'); if (cg0) cg0.onclick = openCalcWith;
  const cn = document.getElementById('cnOnly');
  if (cn) cn.onclick = function () { S.cnOnly = !S.cnOnly; S.open = {}; cn.classList.toggle('on', S.cnOnly); paintList(); };
  const q = document.getElementById('q');
  if (q) q.oninput = function () { S.q = q.value; S.open = {}; paintList(); };
  const qc = document.getElementById('qc');
  if (qc) qc.onclick = function () { S.q = ''; S.open = {}; render(); };
  document.querySelectorAll('.seg button[data-tab]').forEach(function (b) {
    b.onclick = function () { S.priceTab = b.dataset.tab; S.open = {}; render(); };
  });
  const ct = document.getElementById('cmpToggle');
  if (ct) ct.onclick = function (e) {
    if (e && e.target && e.target.closest && e.target.closest('#cmpExit')) return;
    if (S.cmpOn) return;
    S.cmpOn = true; S.cmpIds = []; render();
  };
  const ce = document.getElementById('cmpExit');
  if (ce) ce.onclick = function (e) { e.stopPropagation(); S.cmpOn = false; S.cmpIds = []; render(); };
  const cg = document.getElementById('cmpGo');
  if (cg) cg.onclick = function () {
    if (S.cmpIds.length < 2) return toast(t('cmp.need2'));
    goHash('price/compare/' + encodeURIComponent(S.cmpIds.join(',')));
  };
  document.querySelectorAll('[data-un]').forEach(function (i) {
    i.onclick = function (e) { e.stopPropagation(); togglePick(i.dataset.un); };
  });
  paintList();
}

/* ══════════ 额度 ══════════ */
const AUTO = {
  deepseek: { url: 'https://api.deepseek.com/user/balance', currency: 'CNY' },
  moonshot: { url: 'https://api.moonshot.cn/v1/users/me/balance', currency: 'CNY' },
  zhipu: { url: 'https://open.bigmodel.cn/api/paas/finance/balance', currency: 'CNY' }
};
/* 2026-10-18：余额由浏览器直连厂商（三家均已实测允许 CORS），Key 不再经过 izyAether 服务器。
 * 取值口径照抄 app adapter/Adapters.ets；返回 { ok, balance, currency, detail } */
function balNum(o, keys) {
  for (const k of keys) {
    const v = o && o[k];
    if (typeof v === 'number' && isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v))) return Number(v);
  }
  return null;
}
const BAL_PICK = {
  deepseek: function (o) {
    const infos = (o && o.balance_infos) || [];
    for (const i of infos) {
      if (i.currency === 'CNY' || i.currency === 'USD' || infos.length === 1) {
        const v = balNum(i, ['total_balance', 'balance']);
        if (v !== null) return v;
      }
    }
    return null;
  },
  moonshot: function (o) { const k = ['available_balance', 'balance', 'total_balance']; return balNum(o, k) ?? balNum(o && o.data, k); },
  zhipu: function (o) { const k = ['balance', 'total_balance', 'available_balance']; return balNum(o, k) ?? balNum(o && o.data, k); }
};
async function queryBalance(vendor, key) {
  const cfg = AUTO[vendor];
  if (!cfg) return { ok: false, detail: t('quota.err.unsupported') };
  let r, json = null;
  try {
    const ctl = new AbortController();
    const tm = setTimeout(function () { ctl.abort(); }, 12000);
    r = await fetch(cfg.url, { headers: { Authorization: 'Bearer ' + String(key || '').trim(), Accept: 'application/json' }, signal: ctl.signal });
    clearTimeout(tm);
  } catch (e) { return { ok: false, detail: t('addkey.netError') }; }
  try { json = await r.json(); } catch (e) { }
  if (r.status >= 400) {
    const msg = json && (json.error && (json.error.message || json.error.code) || json.message);
    return { ok: false, detail: String(msg || ('HTTP ' + r.status)).slice(0, 200) };
  }
  if (!json) return { ok: false, detail: t('quota.err.noBalanceField') };
  /* 智谱：HTTP 200 但业务错误码在 body 里 */
  const biz = typeof json.code === 'number' ? json.code : (typeof json.code === 'string' && /^\d+$/.test(json.code) ? Number(json.code) : null);
  if (json.success === false || (biz !== null && biz >= 400)) {
    return { ok: false, detail: String(json.msg || json.message || ('code ' + biz)).slice(0, 200) };
  }
  const v = BAL_PICK[vendor](json);
  if (v === null || v === undefined) return { ok: false, detail: t('quota.err.noBalanceField') };
  return { ok: true, balance: v, currency: cfg.currency, detail: '' };
}
function maskKey(k) {
  const s = String(k || '');
  if (s.length <= 8) return s.replace(/./g, '•');
  return s.slice(0, 4) + '••••' + s.slice(-4);
}
function monthUse(k) {
  /* 手动记账没有月消耗口径（App snapshot.monthCost=null）：不计入本月消耗 / 省钱账本 */
  if (k.manual) return 0;
  const hist = k.hist || [];
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const cur = hist.filter(function (h) { const d = new Date(h.t); return d.getFullYear() === y && d.getMonth() === m; });
  if (cur.length < 1) return 0;
  return Math.max(0, cur[0].bal - cur[cur.length - 1].bal);
}
function quotaStats() {
  const keys = store.get(LS.keys, []);
  let cny = 0, usd = 0, low = 0, fail = 0, use = 0, usdUse = 0;
  keys.forEach(function (k) {
    const b = (typeof k.bal === 'number') ? k.bal : null;
    if (b === null) { if (k.msg) fail++; return; }
    if (k.cur === 'USD') { usd += b; usdUse += monthUse(k); } else cny += b;
    if (b < 10) low++;
    use += monthUse(k);
  });
  return { cny: cny, usd: usd, low: low, fail: fail, use: use, usdUse: usdUse, count: keys.length };
}
/* brand 键 → 比价库显示名（Kimi/GLM/DeepSeek…） */
/* App SavingsService 用 VendorBrand.priceGroup(vendorId)；原先反查 BRAND.fromGroup 对 zhipu/moonshot 落空
 * （GLM→glm、Kimi→kimi），省钱账本永远无数据 → 改走同一张 PRICE_GROUP 表 */
function brandOf(vendorId) {
  return PRICE_GROUP[vendorId] || '';
}
/* 省钱账本（App SavingsService：actual=各 Key 本月消耗；sub=该厂商最低付费档；USD×7.2） */
function savingsData() {
  const keys = store.get(LS.keys, []);
  let paid = 0, sub = 0;
  const lines = [];
  keys.forEach(function (k) {
    if (typeof k.bal !== 'number') return;
    const mc = monthUse(k);
    if (!mc) return;
    const disp = brandOf(k.vendorId);
    const plans = (DATA.subscriptions || []).filter(function (s) { return s.vendor === disp; });
    if (!plans.length) return;
    let min = null;
    plans.forEach(function (s) {
      (s.tiers || []).forEach(function (t2) {
        const m = /([0-9]+(?:\.[0-9]+)?)/.exec(String(t2.month || ''));
        if (!m) return;
        let v = Number(m[1]);
        if (/\$/.test(t2.month)) v = v * 7.2;
        if (v > 0 && (min === null || v < min)) min = v;
      });
    });
    if (min === null) return;
    const actual = k.cur === 'USD' ? mc * 7.2 : mc;
    paid += actual; sub += min;
    lines.push({ name: disp, actual: actual, saved: min - actual });
  });
  lines.sort(function (a, b) { return b.saved - a.saved; });
  return { paid: paid, sub: sub, saved: sub - paid, lines: lines };
}
/* 金额缩写（App money：|n|>=10000 → 万 / 欧美 k；否则 toFixed(2)） */
function money(n) {
  const v = Number(n || 0);
  const en = S.lang === 'en-US' || S.lang === 'de-DE' || S.lang === 'es-ES' || S.lang === 'fr-FR' || S.lang === 'ru-RU';
  if (Math.abs(v) >= 10000) return en ? (v / 1000).toFixed(2) + 'k' : (v / 10000).toFixed(2) + '万';
  return v.toFixed(2);
}
function sym(cur) { return cur === 'USD' ? '$' : '¥'; }
function timeShort(ts) {
  if (!ts) return '-';
  const d = new Date(ts);
  const p = function (x) { return (x < 10 ? '0' : '') + x; };
  return (d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
/* Key 卡进度百分比（App usedPercent 规则） */
function usedPercent(k) {
  if (typeof k.bal !== 'number' || typeof monthUse(k) !== 'number') return 0;
  const total = k.bal + monthUse(k);
  if (total <= 0) return 0;
  let p = monthUse(k) / total * 100;
  if (p < 2) p = 2;
  if (p > 100) p = 100;
  return Math.round(p);
}
/* App VendorBrand.priceGroup：额度厂商 id → 比价库分组名（逐条照抄，空串 = 不进比价库，如硅基流动） */
const PRICE_GROUP = {
  deepseek: 'DeepSeek', moonshot: 'Kimi', zhipu: 'GLM', glm: 'GLM', openai: 'GPT', anthropic: 'Claude', claude: 'Claude',
  doubao: '豆包', qwen: 'Qwen', aliyun: 'Qwen', ernie: 'ERNIE', hunyuan: '混元', minimax: 'MiniMax', spark: '星火',
  xinghuo: '星火', mimo: 'MiMo', stepfun: '阶跃星辰', sensetime: '商汤', baichuan: '百川', mistral: 'Mistral',
  cohere: 'Cohere', amazon: 'Amazon', nvidia: 'NVIDIA', perplexity: 'Perplexity', gemini: 'Gemini', grok: 'Grok', muse: 'Muse'
};
function keyCovers(vendorId) {
  // App QuotaPage.covers：该账户覆盖的模型名（priceGroup 分组命中即列）
  const g = PRICE_GROUP[vendorId] || '';
  const names = [];
  if (!g) return names;
  (DATA.apiPrices || []).forEach(function (m) { if (m.vendor === g) names.push(m.name); });
  return names;
}
/* App QuotaService.daysLeft：日均消耗 = 期间所有下降之和 / 跨度天数（充值上涨不计）；
 * < 2 条、跨度 < 1 天、没有下降 → -1 */
function manualDaysLeft(k) {
  const h = (k.hist || []).slice().sort(function (a, b) { return a.t - b.t; });
  if (h.length < 2 || typeof k.bal !== 'number') return -1;
  const spanDays = (h[h.length - 1].t - h[0].t) / DAY_MS;
  if (spanDays < 1) return -1;
  let used = 0;
  for (let i = 1; i < h.length; i++) if (h[i].bal < h[i - 1].bal) used += h[i - 1].bal - h[i].bal;
  if (used <= 0) return -1;
  return Math.floor(k.bal / (used / spanDays));
}
function viewQuota() {
  const st = quotaStats();
  const sv = savingsData();
  const alert = store.get(LS.alert, { on: true, th: 10 });
  const manual = DATA.manualVendors || [];
  const keys = store.get(LS.keys, []);
  const heroSub = st.count ? t('quota.hero.count', st.count) : t('quota.hero.empty');
  const empty = !st.count;
  return coverHTML(t('quota.title'), heroSub) + `<div class="page">
    ${empty ? `<div class="card qempty">
        <div class="qbadge"><i></i><i></i><b>￥</b></div>
        <div class="et1">${esc(t('quota.empty.title'))}</div>
        <div class="et2">${esc(t('quota.empty.sub'))}</div>
        <button class="btn primary qbtn" onclick="goHash('quota/addkey')">${esc(t('quota.add.first'))}</button>
      </div>` : `
      <div class="toolrow">
        <button class="qpill" id="rfAll">${IC.refresh()}${esc(t('common.refresh'))}</button>
        <button class="qpill" onclick="goHash('quota/addkey')">${IC.plusS()}${esc(t('common.add'))}</button>
      </div>
      <div class="card qcard sum">
        <div class="qsum">
          <div class="qcol">
            <div class="qlbl">${esc(t('quota.total'))}</div>
            <div class="qbig">¥${money(st.cny)}</div>
          </div>
          <span class="qsep"></span>
          <div class="qcol right">
            <div class="qlbl">${esc(t('quota.month'))}</div>
            <div class="qmid">¥${money(st.use)}</div>
          </div>
        </div>
        ${st.usd ? `<div class="qusd">${esc(t('quota.usd', '$' + money(st.usd), '$' + money(st.usdUse || 0)))}</div>` : ''}
        ${(st.low || st.fail) ? `<div class="qbadges">
          ${st.low ? `<span class="qblow">${esc(t('quota.low', st.low, 10))}</span>` : ''}
          ${st.fail ? `<span class="qfail">${esc(t('quota.failed', st.fail))}</span>` : ''}
        </div>` : ''}
      </div>`}
    <div class="card qcard">
      <div class="qstitle"><span>${esc(t('save.title'))}</span><i>${esc(t('save.sub'))}</i></div>
      ${sv.paid || sv.sub ? `<div class="qsave">
        <div class="qsv"><i>${esc(t('save.actual'))}</i><b>¥${money(sv.paid)}</b></div>
        <div class="qsv"><i>${esc(t('save.ifSub'))}</i><b class="sub">¥${money(sv.sub)}</b></div>
        <div class="qsv hl"><i>${esc(t('save.thisMonth'))}</i><b>¥${money(sv.saved)}</b></div>
      </div>` : `<div class="qhint">${esc(t('save.empty'))}</div>`}
      ${isPro() ? '' : `<div class="qpro" onclick="goHash('mine');setTimeout(openPlans,60)">
        <span>${esc(t('save.proOnly'))}</span><i>${esc(t('mine.pro.compare'))} ›</i></div>`}
      <div class="qfoot">${esc(t('save.foot'))}</div>
    </div>
    <div class="card qcard">
      <div class="qalert">
        <div class="qacol">
          <div class="qatitle">${esc(t('alert.title'))}</div>
          <div class="qasub">${esc(alert.on ? t('alert.on') : t('alert.off'))}</div>
        </div>
        <button class="qswitch ${alert.on ? 'on' : ''}" id="alOn" role="switch" aria-checked="${alert.on ? 'true' : 'false'}"><i></i></button>
      </div>
      ${alert.on ? `<div class="qth" id="qthRow">
        <span>${esc(t('alert.threshold'))}</span>
        <button class="qthv" id="alThBtn">¥${alert.th} ›</button>
      </div>
      <div class="qthmenu hide" id="thMenu">
        ${[5, 10, 50, 100].map(function (n) { return `<button data-th="${n}">¥${n}</button>`; }).join('')}
        <button data-th="custom">${esc(t('alert.custom'))}</button>
      </div>` : ''}
    </div>
    <div id="keys"></div>
    <button class="qadd" onclick="goHash('quota/addkey')"><span class="plus">＋</span>${esc(t('quota.add'))}</button>
    <div class="card qcard">
      <div class="qstitle" id="manualHead" style="cursor:pointer">
        <span>${esc(t('quota.manual'))}</span><i>${esc(t('quota.manual.sub', manual.length))}</i>
        <em id="manualTg">${esc(S.manualOpen ? t('common.collapse') : t('common.expand'))} ›</em>
      </div>
      <div class="qmanual ${S.manualOpen ? '' : 'hide'}">
        ${manual.map(function (v) {
    const note = (['doubao', 'qwen', 'aliyun', 'ernie'].indexOf(v.id) >= 0) ? t('quota.err.manualHint') : t('quota.err.noApi');
    return `<button class="qmrow" data-vid="${esc(v.id)}">
            ${brandMark(v.id, 32)}
            <span class="qmtxt"><b>${esc(vendorLabel(v.id) !== v.id ? vendorLabel(v.id) : v.name)}</b><i>${esc(note)}</i></span>
            <span class="qmgo">›</span>
          </button>`;
  }).join('')}
      </div>
    </div>
  </div>`;
}
function paintKeys() {
  const box = document.getElementById('keys');
  if (!box) return;
  const keys = store.get(LS.keys, []);
  const th = store.get(LS.alert, { on: true, th: 10 }).th;
  box.innerHTML = keys.map(function (k) {
    const bad = typeof k.bal !== 'number';
    const low = !bad && k.bal < th;
    const cur = k.cur || 'CNY';
    const st = bad ? (k.msg ? t('quota.st.fail') : t('quota.st.pending')) : null;
    const stLine = bad ? t('quota.cached', timeShort(k.ts)) : (low ? t('quota.st.low') : t('quota.st.ok'));
    const stCls = bad ? (k.msg ? 'warn' : 'ter') : (low ? 'warn' : 'ok');
    const covers = keyCovers(k.vendorId);
    const pct = k.manual ? 0 : usedPercent(k);
    const dl = k.manual ? manualDaysLeft(k) : -1;
    return `<div class="card qcard kcard" data-kid="${esc(k.id)}">
      <div class="krow">
        ${brandMark(k.vendorId, 42)}
        <div class="ktxt" onclick="goHash('quota/qdetail/${encodeURIComponent(k.id)}')">
          <div class="kname">${esc(k.manual ? (vendorLabel(k.vendorId) || k.vendorId) : (k.name || k.vendorId))}</div>
          <div class="kalias">${esc(k.alias || '默认')} · ${esc(k.manual ? t('manual.tag') : maskKey(k.key))}</div>
        </div>
        <div class="kstat ${bad ? (k.msg ? 'warn' : 'ter') : (low ? 'warn' : '')}">
          <b>${bad ? (st || '—') : sym(cur) + money(k.bal)}</b>
          <i class="${bad ? (k.msg ? 'warn' : 'ter') : stCls}">${stLine}</i>
        </div>
        <button class="kmore" data-more="${esc(k.id)}">⋯</button>
      </div>
      ${covers.length ? `<div class="kcovers">${esc(t(k.manual ? 'manual.covers' : 'quota.covers', covers.slice(0, 4).join(' · ') + (covers.length > 4 ? ' …' : '')))}</div>` : ''}
      ${(!bad && k.bal !== null) ? `<div class="kprog">
        <div class="progress"><i class="${low ? 'warn' : ''}" style="width:${pct}%"></i></div>
        <div class="kpline"><span>${esc(k.manual ? (dl >= 0 ? t('manual.daysLeft', dl) : t('manual.daysLeft.none')) : t('quota.monthUsed', pct))}</span><span>${esc(t('quota.updated', timeShort(k.ts)))}</span></div>
      </div>` : ''}
      ${bad && k.msg ? `<div class="kerr">${esc(k.msg)}</div>` : ''}
      <div class="kmenu hide" data-menu="${esc(k.id)}">
        ${k.manual ? `<button data-mupd="${esc(k.id)}">${esc(t('manual.menu'))}</button>`
      : `<button data-rf="${esc(k.id)}">${esc(t('quota.menu.refresh'))}</button>`}
        <button data-qd="${esc(k.id)}">${esc(t('quota.menu.detail'))}</button>
        <button data-kdel="${esc(k.id)}" class="del">${esc(t('quota.menu.delete'))}</button>
      </div>
    </div>`;
  }).join('');
  box.querySelectorAll('[data-more]').forEach(function (b) {
    b.onclick = function (e) {
      e.stopPropagation();
      const id = b.dataset.more;
      box.querySelectorAll('.kmenu').forEach(function (m) { if (m.dataset.menu !== id) m.classList.add('hide'); });
      const m = box.querySelector('.kmenu[data-menu="' + id + '"]');
      if (m) m.classList.toggle('hide');
    };
  });
  box.querySelectorAll('[data-rf]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); refreshOne(b.dataset.rf, b); }; });
  box.querySelectorAll('[data-mupd]').forEach(function (b) {
    b.onclick = function (e) { e.stopPropagation(); goHash('quota/manual/key/' + encodeURIComponent(b.dataset.mupd)); };
  });
  box.querySelectorAll('[data-qd]').forEach(function (b) { b.onclick = function () { goHash('quota/qdetail/' + encodeURIComponent(b.dataset.qd)); }; });
  box.querySelectorAll('[data-kdel]').forEach(function (b) {
    b.onclick = function (e) {
      e.stopPropagation();
      const id = b.dataset.kdel;
      const k = store.get(LS.keys, []).filter(function (x) { return x.id === id; })[0];
      if (!confirm(t(k && k.manual ? 'manual.del.title' : 'quota.del.title') + '\n' + t('quota.del.msg', (k && (k.name || k.vendorId)) || '', (k && k.alias) || ''))) return;
      store.set(LS.keys, store.get(LS.keys, []).filter(function (x) { return x.id !== id; }));
      render();
    };
  });
}
function bindQuota() {
  const rf = document.getElementById('rfAll');
  if (rf) rf.onclick = refreshAll;
  const on = document.getElementById('alOn');
  if (on) on.onclick = function () {
    const a = store.get(LS.alert, { on: true, th: 10 });
    a.on = !a.on;
    store.set(LS.alert, a);
    render();
  };
  const thBtn = document.getElementById('alThBtn');
  if (thBtn) thBtn.onclick = function () { document.getElementById('thMenu').classList.toggle('hide'); };
  document.querySelectorAll('[data-th]').forEach(function (b) {
    b.onclick = function () {
      const v = b.dataset.th;
      const a = store.get(LS.alert, { on: true, th: 10 });
      if (v === 'custom') {
        const raw = prompt(t('alert.custom.hint'), '');
        if (raw === null) return;
        const n = Number(raw);
        if (!n || n <= 0) { toast(t('alert.custom.bad')); return; }
        a.th = Math.min(99999, Math.round(n * 10) / 10);
      } else a.th = Number(v);
      store.set(LS.alert, a);
      render();
    };
  });
  const mh = document.getElementById('manualHead');
  if (mh) mh.onclick = function () { S.manualOpen = !S.manualOpen; render(); };
  document.querySelectorAll('[data-vid]').forEach(function (b) {
    b.onclick = function () { goHash('quota/vguide'); };
  });
  paintKeys();
}
async function refreshAll() {
  const keys = store.get(LS.keys, []);
  for (let i = 0; i < keys.length; i++) await refreshOne(keys[i].id, null, true);
  render();
}
async function refreshOne(id, btn, silent) {
  const keys = store.get(LS.keys, []);
  const k = keys.filter(function (x) { return x.id === id; })[0];
  if (!k) return;
  /* App QuotaService.refresh：手动记账没有接口可拉，原样保留用户记的余额（不能被「不支持」覆盖） */
  if (k.manual) return;
  if (btn) btn.disabled = true;
  try {
    const o = await queryBalance(k.vendorId, k.key);
    k.ts = Date.now();
    if (o && o.ok && typeof o.balance === 'number') {
      k.bal = o.balance; k.cur = o.currency || 'CNY'; k.msg = '';
      k.hist = (k.hist || []).concat([{ t: Date.now(), bal: k.bal }]).slice(-400);
    } else {
      k.bal = null;
      k.msg = (o && o.detail) || t('addkey.netError');
    }
  } catch (e) { k.ts = Date.now(); k.bal = null; k.msg = t('addkey.netError'); }
  store.set(LS.keys, keys);
  if (!silent) render(); else paintKeys();
}

/* ══════════ 我的 ══════════ */
function viewMine() {
  const p = store.get(LS.profile, {});
  /* 不设账号（与 App LOGIN_ENABLED=false 一致）：顶部始终是本地资料 */
  const logged = true;
  const nick = p.nick || t('mine.name.default');
  const sub2 = p.bio || t('mine.editProfile');
  /* App MinePage.extraLine：性别标签 · 年龄+岁 · 属地；填了哪项显示哪项，全空整行不出现 */
  const gv = p.gender === 'm' ? 'male' : p.gender === 'f' ? 'female' : p.gender === 's' ? 'secret' : p.gender;
  const genderTxt = (gv === 'male' || gv === 'female' || gv === 'secret') ? t('profile.gender.' + gv) : '';
  const extra = [genderTxt, p.age ? p.age + t('profile.age.unit') : '', p.region].filter(Boolean).join(' · ');
  const coverN = (p.coverCustom && p.coverImg) ? null : store.get(LS.cover, 1);
  /* 2026-12-14 对齐手机 MinePage：三格 = 条 Prompt / 条 Skill / 个账户；偏好卡加「我的偏好」行；数据卡加「导入组包」 */
  const all = allPrompts();
  const nPrompt = all.filter(function (x) { return (x.type || 'prompt') !== 'skill'; }).length;
  const nSkill = all.filter(function (x) { return x.type === 'skill'; }).length;
  const prefsOn = myHasPrefs();
  return `<div class="minewrap">
    <div class="mcover" onclick="openCover()">
      <img src="${(p.coverCustom && p.coverImg) ? esc(p.coverImg) : presetCoverUrl(coverN || 1)}" alt="">
      <span class="scrim"></span><span class="fblur"></span><span class="fade"></span>
    </div>
    <div class="prow2" id="profileRow">
      <span class="avatar"><img src="${esc(avatarSrc())}" alt="" onerror="this.onerror=null;this.src='assets/img/avatar_default.png'"></span>
      <div class="ptxt2">
        <div class="pname">${esc(logged ? nick : t('mine.login'))}</div>
        <div class="psub">${esc(logged ? sub2 : t('mine.login.hint'))}</div>
        ${extra ? `<div class="pextra">${esc(extra)}</div>` : ''}
      </div>
      <span class="pgo">${IC.chevR2()}</span>
    </div>
    <div class="page minepage">
      <div class="mstats">
        <button class="mstat" onclick="goHash('library')"><b>${nPrompt}</b><i>${esc(t('mine.stat.prompts'))}</i></button>
        <button class="mstat" onclick="goHash('library')"><b>${nSkill}</b><i>${esc(t('mine.stat.skill'))}</i></button>
        <button class="mstat" onclick="goHash('quota')"><b>${store.get(LS.keys, []).length}</b><i>${esc(t('mine.stat.keys'))}</i></button>
      </div>
      ${PAYWALL_ENABLED ? `<div class="card procard" onclick="openPlans()">
        <div class="pcol">
          <div class="ptitle2 ${proIsFree() ? '' : 'pro'}">${esc(proTitle())}</div>
          <div class="psub2">${esc(proSubText())}</div>
        </div>
        <span class="pvs ${proIsFree() ? 'free' : ''}">${esc(proIsFree() ? t('mine.pro.from', t('pro.plan.year.price')) : t('mine.pro.compare'))}${IC.chevR2()}</span>
      </div>` : ''}
      <div class="grouptitle">${esc(t('mine.pref'))}</div>
      <div class="card setcard">
        <div class="setrow" onclick="openCover()"><span>${esc(t('mine.cover'))}</span>
          <span class="val">${esc((p.coverCustom && p.coverImg) ? t('mine.cover.custom') : (coverN + ' / 6'))}</span>${IC.chevR2()}</div>
        <div class="rdiv"></div>
        <div class="setrow" onclick="openLang()"><span>${esc(t('mine.language'))}</span>
          <span class="val">${esc((LANGS.filter(function (x) { return x[0] === S.lang; })[0] || [])[1] || S.lang)}</span>${IC.chevR2()}</div>
        <div class="rdiv"></div>
        <div class="approw">
          <div class="apt">${esc(t('web.style'))}</div>
          <div class="apchips">${[['classic', t('web.style.classic')], ['glass', t('web.style.glass')]].map(function (x) {
            return `<button class="apchip ${store.get(LS.style, 'classic') === x[0] ? 'on' : ''}" data-style="${x[0]}">${esc(x[1])}</button>`;
          }).join('')}</div>
        </div>
        <div class="rdiv"></div>
        <div class="approw ${store.get(LS.style, 'classic') === 'glass' ? 'apoff' : ''}">
          <div class="apt">${esc(t('mine.appearance'))}</div>
          <div class="apchips">${[['system', t('mine.theme.system')], ['light', t('mine.theme.light')], ['dark', t('mine.theme.dark')]].map(function (x) {
            return `<button class="apchip ${store.get(LS.theme, 'light') === x[0] ? 'on' : ''}" data-theme="${x[0]}">${esc(x[1])}</button>`;
          }).join('')}</div>
        </div>
        <div class="rdiv"></div>
        <div class="setrow" id="prefsRow" onclick="goHash('mine/prefs')"><span>${esc(t('pref.title'))}</span>
          <span class="val">${esc(prefsOn ? t('pref.state.on') : t('pref.state.off'))}</span>${IC.chevR2()}</div>
      </div>
      <div class="grouptitle">${esc(t('mine.data'))}</div>
      <div class="card setcard">
        <div class="drow" id="doExport"><span class="dcol"><b>${esc(t('mine.export'))}</b><i>${esc(t('mine.export.sub'))}</i></span>${IC.chevR2()}</div>
        <div class="rdiv"></div>
        <div class="drow" id="doImport"><span class="dcol"><b>${esc(t('mine.import'))}</b><i>${esc(t('mine.import.hint'))}</i></span>${IC.chevR2()}</div>
        <div class="rdiv"></div>
        <div class="drow" id="doPack"><span class="dcol"><b>${esc(t('pack.import'))}</b><i>${esc(t('pack.import.hint'))}</i></span>${IC.chevR2()}</div>
        <div class="rdiv"></div>
        <div class="drow" onclick="goHash('library/trash')"><span class="dcol"><b>${esc(t('mine.trash'))}</b><i>${esc(t('mine.trash.hint'))}</i></span>${IC.chevR2()}</div>
      </div>
      <div class="grouptitle">${esc(t('mine.about'))}</div>
      <div class="card setcard aboutcard">
        <div class="ab1">izyAether v1.0.0</div>
        <div class="ab2">${esc(t('mine.about.privacy'))}</div>
        <div class="ab2">${esc(t('mine.about.price'))}</div>
        <div class="ab2">${esc(t('mine.about.tm'))}</div>
        <div class="ablinks"><a href="legal/privacy.html" target="_blank">${esc(t('legal.privacy'))}</a><a href="legal/terms.html" target="_blank">${esc(t('legal.terms'))}</a></div>
      </div>
      <div class="minebottom"></div>
    </div>
  </div>`;
}
function bindMine() {
  document.querySelectorAll('[data-theme]').forEach(function (b) {
    b.onclick = function () { store.set(LS.theme, b.dataset.theme); applyTheme(); render(); };
  });
  document.querySelectorAll('[data-style]').forEach(function (b) {
    b.onclick = function () { store.set(LS.style, b.dataset.style); applyTheme(); render(); };
  });
  const pr = document.getElementById('profileRow');
  if (pr) pr.onclick = function () {
    goHash('mine/profile');
  };
  const ex = document.getElementById('doExport');
  if (ex) ex.onclick = exportJSON;
  const im = document.getElementById('doImport');
  if (im) im.onclick = importShare;
  /* 导入组包：由 web-aux 提供 window.pickPackFile（选 .json 组包 → MY.packImport）；未加载时不报错 */
  const pk = document.getElementById('doPack');
  if (pk) pk.onclick = function () {
    if (typeof window.pickPackFile === 'function') window.pickPackFile();
    else toast(t('pack.import.hint'));
  };
}
/* 封面弹层（App coverSheet：6 预设两行 + 相册 + 恢复默认） */
function openCover() {
  closeMask();
  const p = store.get(LS.profile, {});
  const cur = (p.coverCustom && p.coverImg) ? -1 : store.get(LS.cover, 1);
  const m = document.createElement('div');
  m.className = 'mask'; m.id = 'coverMask';
  m.innerHTML = `<div class="sheet">
    <div class="sh-h">${esc(t('mine.cover.change'))}</div>
    <div class="cvfl">${esc(t('mine.cover.preset'))}</div>
    <div class="cvgrid">${[1, 2, 3].map(function (n) { return coverThumb(n, cur); }).join('')}</div>
    <div class="cvgrid">${[4, 5, 6].map(function (n) { return coverThumb(n, cur); }).join('')}</div>
    <label class="cvalbum">${esc(t('mine.cover.pick'))}<input type="file" accept="image/*" id="coverFile" hidden></label>
    <button class="cvreset" id="cvReset">${esc(t('mine.cover.reset'))}</button>
  </div>`;
  document.body.appendChild(m);
  /* App coverThumb.onClick：点预设即选中并收起（CoverStore.setPreset(n)） */
  m.querySelectorAll('[data-cv]').forEach(function (b) {
    b.onclick = function () {
      const pp = store.get(LS.profile, {});
      pp.coverCustom = false; pp.coverImg = '';
      store.set(LS.cover, Number(b.dataset.cv)); store.set(LS.profile, pp);
      closeMask(); render();
    };
  });
  const cf = document.getElementById('coverFile');
  if (cf) cf.onchange = function () {
    const f = cf.files && cf.files[0];
    if (!f) return;
    /* 2026-10-21 修复：手机原图常有几 MB，直接存进 localStorage（约 5MB 上限）会静默失败 → 封面根本没存上。
       先用 canvas 缩到长边 1600、JPEG 0.82 再存；仍存不下就提示 */
    const rd = new FileReader();
    rd.onload = function () {
      const im = new Image();
      im.onload = function () {
        const k = Math.min(1, 1600 / Math.max(im.width, im.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        const data = cv.toDataURL('image/jpeg', 0.82);
        const pp = store.get(LS.profile, {});
        pp.coverCustom = true; pp.coverImg = data;
        try {
          localStorage.setItem(LS.profile, JSON.stringify(pp));
        } catch (e) {
          toast(t('web.cover.tooBig'));
          return;
        }
        closeMask(); render();
      };
      im.onerror = function () { toast(t('web.cover.tooBig')); };
      im.src = rd.result;
    };
    rd.readAsDataURL(f);
  };
  const rs = document.getElementById('cvReset');
  if (rs) rs.onclick = function () {
    const pp = store.get(LS.profile, {});
    pp.coverCustom = false; pp.coverImg = '';
    store.set(LS.cover, 1); store.set(LS.profile, pp); closeMask(); render();
  };
  m.onclick = function (e) { if (e.target === m) closeMask(); };
}
function coverThumb(n, cur) {
  const on = cur === n;
  return `<button class="cvthumb ${on ? 'on' : ''}" data-cv="${n}">
    <img src="${presetCoverUrl(n)}" alt="">${on ? '<span class="cvck">✓</span>' : ''}</button>`;
}
/* 语言弹层（App langSheet：9 行，选中行右侧勾） */
function openLang() {
  closeMask();
  const m = document.createElement('div');
  m.className = 'mask'; m.id = 'langMask';
  m.innerHTML = `<div class="sheet">
    <div class="sh-h">${esc(t('mine.language'))}</div>
    <div class="langlist">${LANGS.map(function (x) {
    return `<button class="langrow ${S.lang === x[0] ? 'on' : ''}" data-lang="${x[0]}"><span>${esc(x[1])}</span>${S.lang === x[0] ? '<i>✓</i>' : ''}</button>`;
  }).join('')}</div>
  </div>`;
  document.body.appendChild(m);
  m.querySelectorAll('[data-lang]').forEach(function (b) {
    b.onclick = function () {
      S.lang = b.dataset.lang; store.set(LS.lang, S.lang);
      applyTheme(); closeMask(); buildChrome(); render();
    };
  });
  m.onclick = function (e) { if (e.target === m) closeMask(); };
}
/* 导入好友分享（App doImportShare：读剪贴板分享码，无码/损坏/确认/限额/成功五态） */
function importShare() {
  if (navigator.clipboard && navigator.clipboard.readText) {
    navigator.clipboard.readText().then(function (s2) { doImportShare(s2); }, function () { doImportShare(''); });
  } else doImportShare('');
}
function doImportShare(text) {
  const txt = String(text || '');
  if (txt.indexOf('izy://p/') < 0) {
    dlg(t('share.import.title'), t('share.import.nocode'), t('mine.pro.got'));
    return;
  }
  const code = unpackCode(txt);
  if (!code) { toast(t('share.import.bad')); return; }
  dlg(t('share.import.title'), t('share.import.msg', code.title || t('lib.type.prompt')), t('share.import.ok'), t('common.ignore'), function () {
    const mine = selfPrompts();
    if (!isPro() && mine.length >= LIMIT_PROMPT) { toast(t('lib.paste.limit')); return; }
    mine.push(Object.assign({}, code, { id: 'p_' + Date.now(), fav: false, createdAt: Date.now() }));
    store.set(LS.prompts, mine);
    toast(t('share.import.done', code.title || ''));
    render();
  });
}
/* App PromptAction.showDialog：标题 + 说明 + 一或两个按钮（传 cancelText 才是双按钮）
 * okTone: 'warn' = 确认按钮用警告色（删除/清空类，App 同款：取消左·确认右） */
function dlg(title, msg, okText, cancelText, onOk, okTone) {
  closeMask();
  const two = cancelText !== undefined;
  const m = document.createElement('div');
  m.className = 'mask'; m.id = 'dlgMask';
  m.innerHTML = `<div class="sheet dlg">
    <div class="dlg-t">${esc(title)}</div>
    <div class="dlg-m">${esc(msg)}</div>
    <div class="dlg-b">
      ${two ? `<button class="btn" id="dlgNo">${esc(cancelText)}</button>` : ''}
      <button class="btn primary ${okTone === 'warn' ? 'warn' : ''}" id="dlgYes">${esc(okText)}</button>
    </div>
  </div>`;
  document.body.appendChild(m);
  const yes = document.getElementById('dlgYes');
  const no = document.getElementById('dlgNo');
  if (yes) yes.onclick = function () { closeMask(); if (onOk) onOk(); };
  if (no) no.onclick = closeMask;
  m.onclick = function (e) { if (e.target === m) closeMask(); };
}
function openPlans() {
  closeMask();
  const plans = DATA.proPlans || [];
  const rows = [
    ['lib.type.skill', '高级 Skill'], ['lib.quota.self', '自建条数'], ['web.savings', '省钱账本'],
    ['tab.pricing', '比价'], ['web.sub.qdetail', '历史曲线'], ['web.alert', '余额预警'],
    ['web.sub.calc', '成本计算器'], ['web.sub.cats', '分类管理']
  ];
  const m = document.createElement('div');
  m.className = 'mask'; m.id = 'planMask';
  m.innerHTML = `<div class="sheet wide"><div class="sh-h">${esc(t('mine.pro.compare'))}</div>
    <div class="planrow"><span></span>${plans.map(function (p) {
    return `<div class="planhead ${proPlan() === p.id ? 'on' : ''}"><b>${esc(t(p.titleKey))}</b><i>${esc(t(p.priceKey))}${p.unitKey ? ' ' + esc(t(p.unitKey)) : ''}</i></div>`;
  }).join('')}</div>
    ${rows.map(function (r, i) {
    return `<div class="planrow"><span class="rk">${esc(t(r[0], '') || r[1])}</span>${plans.map(function (p) {
      return `<div class="rc"><i class="mark ${(p.id === 'free' && i > 0) ? 'no' : 'yes'}"></i></div>`;
    }).join('')}</div>`;
  }).join('')}
    <button class="btn primary" style="width:100%;margin-top:14px" onclick="buyPlan('forever')">${esc(t('common.ok'))}</button></div>`;
  document.body.appendChild(m);
  m.onclick = function (e) { if (e.target === m) closeMask(); };
}
/* App ProState.activate：年会员写 365 天后到期；永久写 0 */
function buyPlan(id) {
  store.set(LS.pro, id);
  store.set(LS.proUntil, id === 'forever' ? 0 : Date.now() + YEAR_MS);
  closeMask(); render(); toast(t('web.sync.ok'));
}
function closeMask() {
  ['planMask', 'coverMask', 'langMask', 'dlgMask', 'fillMask', 'regionMask'].forEach(function (id) {
    const m = document.getElementById(id);
    if (m) m.remove();
  });
  closeTools();
}
function exportJSON() {
  const data = {
    version: 1, exportedAt: new Date().toISOString(),
    prompts: selfPrompts(), categories: store.get(LS.cats, []),
    cover: store.get(LS.cover, 1), lang: S.lang, pro: proPlan()
  };
  const name = 'izyaether-' + new Date().toISOString().slice(0, 10) + '.json';
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  /* App doExport：对话框「导出成功」+ 路径 + 提示（web 无文件系统路径，用文件名） */
  dlg(t('mine.export.ok'), t('mine.export.path', name) + '\n' + t('mine.export.hint'), t('mine.pro.got'));
}

/* ══════════ 启动 ══════════ */
async function boot() {
  /* no-cache：每次向服务器确认是否有新版本（GitHub Pages 默认缓存 10 分钟，否则更新后老访客看到旧内容） */
  const NC = { cache: 'no-cache' };
  const [d, i, b, e] = await Promise.all([
    fetch('data/app-data.json', NC).then(r => r.json()),
    fetch('data/i18n.json', NC).then(r => r.json()),
    fetch('data/brand.json', NC).then(r => r.json()),
    fetch('data/extra.json', NC).then(r => r.json()).catch(() => ({}))
  ]);
  DATA = d; I18N = i; BRAND = b; EXTRA = e;
  S.lang = store.get(LS.lang, guessLang());
  const q = new URLSearchParams(location.search).get('lang');
  if (q && LANGS.some(function (x) { return x[0] === q; })) { S.lang = q; store.set(LS.lang, q); }
  applyTheme();
  const r = parseHash();
  S.page = ['library', 'quota', 'price', 'mine'].indexOf(r.main) >= 0 ? r.main : 'library';
  S.sub = r.sub; S.arg = r.arg;
  buildChrome();
  S.ready = true;
  render();
}
window.AppBoot = boot;
window.addEventListener('hashchange', function () { render(); });
/* 2026-12-14 多选态返回：浏览器返回 / 侧滑返回只退出多选，不离开库页（对齐手机 Index.onBackPress 先退多选）。
 * 进多选时 push 了一条同 URL 的 {izySel:1} 历史项，所以这里 popstate 时 hash 没变、无需重新 render 整页。 */
window.addEventListener('popstate', function () {
  if (S.select) { exitSelect(true); return; }
  if (history.state && history.state.izySel) { return; }
});

/* 二级页 / 比价补充文案（i18n.json 未覆盖的键，9 语言） */
const WEBX = {
  'zh-CN': { 'lib.title':'锦囊', 'price.from':'起', 'price.tab.all':'全部', 'lib.empty.title':'这里还没有条目', 'lib.empty.sub':'点右上角 + 导入，或切换筛选看看', 'lib.cat.uncat':'未分类', 'lib.detail':'详情', 'quota.verify':'验证', 'quota.add.alias':'备注名', 'price.in':'输入', 'price.out':'输出', 'price.caps':'能力', 'price.quality':'质量', 'price.scenario':'场景', 'price.region':'网络', 'price.calc.words':'每篇字数', 'price.calc.t1':'总结', 'price.calc.t2':'翻译', 'price.calc.t3':'创作', 'price.calc.out':'输出字数', 'profile.gender.m':'男', 'profile.gender.f':'女', 'profile.gender.s':'保密', 'mine.album':'从相册选图' },
  'zh-TW': { 'lib.title':'錦囊', 'price.from':'起', 'price.tab.all':'全部', 'lib.empty.title':'這裡還沒有項目', 'lib.empty.sub':'點右上角 + 匯入，或切換篩選看看', 'lib.cat.uncat':'未分類', 'lib.detail':'詳情', 'quota.verify':'驗證', 'quota.add.alias':'備註名', 'price.in':'輸入', 'price.out':'輸出', 'price.caps':'能力', 'price.quality':'品質', 'price.scenario':'場景', 'price.region':'網路', 'price.calc.words':'每篇字數', 'price.calc.t1':'總結', 'price.calc.t2':'翻譯', 'price.calc.t3':'創作', 'price.calc.out':'輸出字數', 'profile.gender.m':'男', 'profile.gender.f':'女', 'profile.gender.s':'保密', 'mine.album':'從相簿選圖' },
  'en-US': { 'lib.title':'Library', 'price.from':'from', 'price.tab.all':'All', 'lib.empty.title':'Nothing here yet', 'lib.empty.sub':'Tap + to import, or change filters', 'lib.cat.uncat':'Uncategorized', 'lib.detail':'Detail', 'quota.verify':'Verify', 'quota.add.alias':'Label', 'price.in':'Input', 'price.out':'Output', 'price.caps':'Capabilities', 'price.quality':'Quality', 'price.scenario':'Scenarios', 'price.region':'Network', 'price.calc.words':'Words per doc', 'price.calc.t1':'Summarize', 'price.calc.t2':'Translate', 'price.calc.t3':'Write', 'price.calc.out':'Output words', 'profile.gender.m':'Male', 'profile.gender.f':'Female', 'profile.gender.s':'Private', 'mine.album':'Choose from photos' },
  'ja-JP': { 'lib.title':'ライブラリ', 'price.from':'から', 'price.tab.all':'すべて', 'lib.empty.title':'まだ何もありません', 'lib.empty.sub':'＋から取り込むか、絞り込みを変えてください', 'lib.cat.uncat':'未分類', 'lib.detail':'詳細', 'quota.verify':'検証', 'quota.add.alias':'ラベル', 'price.in':'入力', 'price.out':'出力', 'price.caps':'機能', 'price.quality':'品質', 'price.scenario':'用途', 'price.region':'ネットワーク', 'price.calc.words':'1 件あたりの文字数', 'price.calc.t1':'要約', 'price.calc.t2':'翻訳', 'price.calc.t3':'作成', 'price.calc.out':'出力文字数', 'profile.gender.m':'男性', 'profile.gender.f':'女性', 'profile.gender.s':'非公開', 'mine.album':'写真から選ぶ' },
  'ko-KR': { 'lib.title':'라이브러리', 'price.from':'부터', 'price.tab.all':'전체', 'lib.empty.title':'아직 항목이 없습니다', 'lib.empty.sub':'+ 버튼으로 가져오거나 필터를 바꿔보세요', 'lib.cat.uncat':'미분류', 'lib.detail':'상세', 'quota.verify':'확인', 'quota.add.alias':'라벨', 'price.in':'입력', 'price.out':'출력', 'price.caps':'기능', 'price.quality':'품질', 'price.scenario':'용도', 'price.region':'네트워크', 'price.calc.words':'문서당 글자 수', 'price.calc.t1':'요약', 'price.calc.t2':'번역', 'price.calc.t3':'창작', 'price.calc.out':'출력 글자 수', 'profile.gender.m':'남성', 'profile.gender.f':'여성', 'profile.gender.s':'비공개', 'mine.album':'사진에서 선택' },
  'de-DE': { 'lib.title':'Bibliothek', 'price.from':'ab', 'price.tab.all':'Alle', 'lib.empty.title':'Noch nichts hier', 'lib.empty.sub':'Über + importieren oder Filter ändern', 'lib.cat.uncat':'Ohne Kategorie', 'lib.detail':'Detail', 'quota.verify':'Prüfen', 'quota.add.alias':'Bezeichnung', 'price.in':'Eingabe', 'price.out':'Ausgabe', 'price.caps':'Fähigkeiten', 'price.quality':'Qualität', 'price.scenario':'Szenarien', 'price.region':'Netzwerk', 'price.calc.words':'Wörter pro Dokument', 'price.calc.t1':'Zusammenfassen', 'price.calc.t2':'Übersetzen', 'price.calc.t3':'Schreiben', 'price.calc.out':'Ausgabewörter', 'profile.gender.m':'Männlich', 'profile.gender.f':'Weiblich', 'profile.gender.s':'Privat', 'mine.album':'Aus Fotos wählen' },
  'es-ES': { 'lib.title':'Biblioteca', 'price.from':'desde', 'price.tab.all':'Todo', 'lib.empty.title':'Aún no hay nada', 'lib.empty.sub':'Pulsa + para importar o cambia los filtros', 'lib.cat.uncat':'Sin categoría', 'lib.detail':'Detalle', 'quota.verify':'Verificar', 'quota.add.alias':'Etiqueta', 'price.in':'Entrada', 'price.out':'Salida', 'price.caps':'Capacidades', 'price.quality':'Calidad', 'price.scenario':'Escenarios', 'price.region':'Red', 'price.calc.words':'Palabras por documento', 'price.calc.t1':'Resumir', 'price.calc.t2':'Traducir', 'price.calc.t3':'Escribir', 'price.calc.out':'Palabras de salida', 'profile.gender.m':'Hombre', 'profile.gender.f':'Mujer', 'profile.gender.s':'Privado', 'mine.album':'Elegir de fotos' },
  'fr-FR': { 'lib.title':'Bibliothèque', 'price.from':'à partir de', 'price.tab.all':'Tout', 'lib.empty.title':'Rien ici pour l instant', 'lib.empty.sub':'Appuyez sur + pour importer ou changez les filtres', 'lib.cat.uncat':'Sans catégorie', 'lib.detail':'Détail', 'quota.verify':'Vérifier', 'quota.add.alias':'Libellé', 'price.in':'Entrée', 'price.out':'Sortie', 'price.caps':'Capacités', 'price.quality':'Qualité', 'price.scenario':'Scénarios', 'price.region':'Réseau', 'price.calc.words':'Mots par document', 'price.calc.t1':'Résumer', 'price.calc.t2':'Traduire', 'price.calc.t3':'Rédiger', 'price.calc.out':'Mots de sortie', 'profile.gender.m':'Homme', 'profile.gender.f':'Femme', 'profile.gender.s':'Privé', 'mine.album':'Choisir dans les photos' },
  'ru-RU': { 'lib.title':'Библиотека', 'price.from':'от', 'price.tab.all':'Все', 'lib.empty.title':'Здесь пока пусто', 'lib.empty.sub':'Нажмите + для импорта или смените фильтр', 'lib.cat.uncat':'Без категории', 'lib.detail':'Подробнее', 'quota.verify':'Проверить', 'quota.add.alias':'Метка', 'price.in':'Ввод', 'price.out':'Вывод', 'price.caps':'Возможности', 'price.quality':'Качество', 'price.scenario':'Сценарии', 'price.region':'Сеть', 'price.calc.words':'Слов в документе', 'price.calc.t1':'Сжато', 'price.calc.t2':'Перевод', 'price.calc.t3':'Текст', 'price.calc.out':'Слов на выходе', 'profile.gender.m':'Мужской', 'profile.gender.f':'Женский', 'profile.gender.s':'Скрыт', 'mine.album':'Выбрать из фото' }
};
