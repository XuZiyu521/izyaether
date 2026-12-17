/* izyAether v2「纸与墨」· 可安装 / 离线壳（同源静态资源；不碰厂商 API）
 * network-first：有网永远拿最新文件；没网退最近一次缓存。localStorage 数据由页面自己保管。 */
'use strict';
const CACHE = 'izyaether-v2-20261217-36';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/v2.css?v=20261217zj',
  './assets/core.js?v=20261217zj',
  './assets/prompts.js?v=20261217zj',
  './assets/money.js?v=20261217zj',
  './assets/screens-home.js?v=20261217zj',
  './assets/screens-detail.js?v=20261217zj',
  './assets/screens-share.js?v=20261217zj',
  './assets/screens-editor.js?v=20261217zj',
  './assets/screens-import.js?v=20261217zj',
  './assets/screens-ledger.js?v=20261217zj',
  './assets/screens-me.js?v=20261217zj',
  './assets/screens-extra.js?v=20261217zj',
  './assets/screens-social.js?v=20261217zj',
  './assets/main.js?v=20261217zj',
  '../data/app-data.json',
  '../data/brand.json',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-180.png'
];

self.addEventListener('install', function (ev) {
  ev.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CORE.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () { /* 可选资源缺了不挡安装 */ });
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('izyaether-v2-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (ev) {
  const req = ev.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; /* 厂商余额等跨域请求不缓存 */
  if (url.pathname.endsWith('/sw.js')) return;

  ev.respondWith(fetch(req).then(function (res) {
    if (res && res.ok && res.type === 'basic') {
      const copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
    }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('./index.html');
      return Response.error();
    });
  }));
});
