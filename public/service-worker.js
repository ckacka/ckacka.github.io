// 肥嘟嘟助手 service worker: app-shell cache for installability + offline open,
// network-first so GitHub Pages updates land immediately when online.
const CACHE = 'feitutu-assistant-v56';
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(['./', './index.html', './manifest.json']))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return; // DeepSeek etc. go straight out
  // 桌面端旧版 PWA 的启动地址曾被 manifest 相对路径解析到 /assets/（404 页面失效）；
  // 已安装的旧快捷方式打开时把导航救回首页，无需卸载重装。
  if (event.request.mode === 'navigate' && url.pathname.startsWith('/assets/')) {
    event.respondWith(Response.redirect(new URL('./', self.registration.scope).href, 302));
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        // 导航拿到 404（如旧启动地址）时回首页，不把失效页交给用户；
        // 资源请求不缓存错误响应，避免旧版/错误内容污染缓存。
        if (!res.ok) {
          if (event.request.mode === 'navigate') {
            return Response.redirect(new URL('./', self.registration.scope).href, 302);
          }
          return res;
        }
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy)).catch(() => {});
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(event.request);
        if (hit) return hit;
        // 只有页面导航才回退到应用外壳；脚本/样式等资源失败时绝不返回 HTML，
        // 否则浏览器会把 HTML 当脚本执行、整页失效。
        if (event.request.mode === 'navigate') {
          const shell = await caches.match('./index.html');
          if (shell) return shell;
        }
        return new Response('', { status: 504, statusText: 'Offline' });
      })
  );
});
