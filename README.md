# izyAether 网站

- 线上：<https://xuziyu521.github.io/izyaether/>（GitHub Pages，`main` 分支根目录 / legacy）。
- 根入口 `index.html` 会自动进入新版 `v2/`；旧 hash（例如 `#mine`）会映射到 v2 的对应页面。
- 旧版经典站：`v1.html`（原 `index.html` 完整副本，素材/数据不动）。v2 的「经典版」入口和根入口的「旧版经典入口」都去这里。
- 新版：`v2/`（9 屏「纸与墨」，PWA 可安装，路由全在 hash 里）；说明见 `v2/README.md`（本地文件，不推线上）。
- 数据：`data/app-data.json`（77 内置卡 / 9 类 / 107 模型 / 49 订阅 / 价格更新 2026-11-09）；价格资料在 `data/`。
- 本地玩法：`PORT=3980 HOST=127.0.0.1 node server.js`，打开 <http://127.0.0.1:3980/>；也可以用任意静态服务器托管这个目录。
- 线上发布方式：把本目录的站点文件提交到 `XuZiyu521/izyaether` 的 `main`；保留仓库里的 `.nojekyll` 与 README。GitHub Pages 构建完成后生效。
- 隐私政策 / 用户协议：`legal/privacy.html`、`legal/terms.html`。
