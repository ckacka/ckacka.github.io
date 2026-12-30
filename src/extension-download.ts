// 电脑端浏览器插件（Chrome / Edge，Manifest V3）：
// 点「一键下载」时把当前站点已构建的应用（对话 + 语音通话完整版）
// 连同扩展 manifest / 后台脚本在浏览器内打包成 zip 下载，
// 无需服务器参与；解压后在扩展页「加载已解压的扩展程序」即可安装，
// 点工具栏图标打开侧边栏使用。

type ZipEntry = { name: string; data: Uint8Array }

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(data: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

// 最小 ZIP（store 无压缩）打包：本地文件头 + 中央目录 + 结尾记录
function makeZip(entries: ZipEntry[]): Blob {
  const enc = new TextEncoder()
  const chunks: BlobPart[] = []
  const central: BlobPart[] = []
  let offset = 0
  for (const e of entries) {
    const name = enc.encode(e.name)
    const crc = crc32(e.data)
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(6, 0x0800, true) // UTF-8 文件名
    local.setUint16(8, 0, true) // store
    local.setUint32(14, crc, true)
    local.setUint32(18, e.data.length, true)
    local.setUint32(22, e.data.length, true)
    local.setUint16(26, name.length, true)
    chunks.push(local.buffer, name, e.data as BlobPart)
    const cen = new DataView(new ArrayBuffer(46))
    cen.setUint32(0, 0x02014b50, true)
    cen.setUint16(4, 20, true)
    cen.setUint16(6, 20, true)
    cen.setUint16(8, 0x0800, true)
    cen.setUint16(10, 0, true)
    cen.setUint32(16, crc, true)
    cen.setUint32(20, e.data.length, true)
    cen.setUint32(24, e.data.length, true)
    cen.setUint16(28, name.length, true)
    cen.setUint32(42, offset, true)
    central.push(cen.buffer, name)
    offset += 30 + name.length + e.data.length
  }
  const centralSize = central.reduce((n, c) => n + (c as ArrayBuffer).byteLength, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, entries.length, true)
  end.setUint16(10, entries.length, true)
  end.setUint32(12, centralSize, true)
  end.setUint32(16, offset, true)
  return new Blob([...chunks, ...central, end.buffer], { type: 'application/zip' })
}

async function fetchBytes(url: string): Promise<Uint8Array> {
  const r = await fetch(url, { cache: 'no-cache' })
  if (!r.ok) throw new Error(`fetch ${url} ${r.status}`)
  return new Uint8Array(await r.arrayBuffer())
}

export async function downloadBrowserExtension(version: string): Promise<void> {
  const enc = new TextEncoder()
  const base = new URL('./', location.href)
  // 1) 抓当前应用入口页，找出构建产物（JS/CSS），并改造成扩展侧边栏页：
  //    去掉 PWA manifest 链接；内联脚本抽到 boot.js（MV3 扩展页禁止内联脚本）。
  const html = new TextDecoder().decode(await fetchBytes(new URL('./index.html', base).href))
  const assetUrls = new Set<string>()
  for (const m of html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)) assetUrls.add(m[1])
  const bootScripts: string[] = []
  let sidepanel = html
    .replace(/<link rel="manifest"[^>]*>/, '')
    .replace(/<script>([\s\S]*?)<\/script>/g, (_all, code: string) => {
      bootScripts.push(code)
      return ''
    })
    .replace('</body>', '<script src="./boot.js"></script></body>')

  const entries: ZipEntry[] = []
  const seen = new Set<string>()
  // 入口页直接引用的产物必须拿到；从 JS 文本里猜的分片可能误报，拿不到就跳过
  const queue: { path: string; required: boolean }[] = [...assetUrls].map(path => ({ path, required: true }))
  while (queue.length) {
    const { path, required } = queue.shift()!
    if (seen.has(path)) continue
    seen.add(path)
    let data: Uint8Array
    try {
      data = await fetchBytes(new URL(`./${path}`, base).href)
    } catch (e) {
      if (required) throw e
      continue
    }
    entries.push({ name: path, data })
    // 主包里动态 import 的分片一并带上
    if (path.endsWith('.js')) {
      const text = new TextDecoder().decode(data)
      for (const m of text.matchAll(/assets\/[\w.-]+\.(?:js|css)/g)) {
        if (!seen.has(m[0])) queue.push({ path: m[0], required: false })
      }
      for (const m of text.matchAll(/["'`]\.\/([\w.-]+\.js)["'`]/g)) {
        const p = `assets/${m[1]}`
        if (!seen.has(p)) queue.push({ path: p, required: false })
      }
    }
  }
  sidepanel = sidepanel.replace(/href="\.\/assets\/manifest-[^"]+"/, 'href="./manifest.json"')

  // 2) 图标：复用入口页内嵌的 apple-touch-icon PNG
  const iconMatch = html.match(/rel="apple-touch-icon" href="data:image\/png;base64,([^"]+)"/)
  if (iconMatch) {
    const bin = atob(iconMatch[1])
    const icon = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) icon[i] = bin.charCodeAt(i)
    entries.push({ name: 'icon.png', data: icon })
  }

  // 3) 扩展清单 + 后台脚本（点图标开侧边栏）
  const manifest = {
    manifest_version: 3,
    name: '肥嘟嘟助手',
    version,
    description: '接入 DeepSeek 的语音 AI 助手：侧边栏对话与语音通话',
    icons: { 128: 'icon.png' },
    action: { default_title: '肥嘟嘟助手', default_icon: 'icon.png' },
    background: { service_worker: 'background.js' },
    side_panel: { default_path: 'sidepanel.html' },
    permissions: ['sidePanel'],
    host_permissions: ['https://api.deepseek.com/*'],
  }
  const background = [
    'chrome.runtime.onInstalled.addListener(() => {',
    '  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})',
    '})',
    'chrome.action.onClicked.addListener((tab) => {',
    '  if (tab.windowId != null) chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {})',
    '})',
    '',
  ].join('\n')
  const readme = [
    '肥嘟嘟助手 · 浏览器插件（Chrome / Edge）',
    '',
    '安装：',
    '1. 解压本压缩包，得到文件夹。',
    '2. 打开 chrome://extensions（Edge 为 edge://extensions），开启右上角「开发者模式」。',
    '3. 点「加载已解压的扩展程序」，选择解压出的文件夹。',
    '4. 点工具栏的肥嘟嘟助手图标，侧边栏打开即可对话和语音通话。',
    '',
    '说明：API Key 只保存在浏览器本地。首次语音输入/通话时侧边栏弹不出授权框，会自动打开授权页，在新标签页允许一次麦克风即可，之后侧边栏直接可用。',
    '',
  ].join('\n')

  // 麦克风授权页：侧边栏 getUserMedia 弹不出权限框，须在扩展标签页授权一次
  const micHtml = "<!doctype html>\n<html lang=\"zh-CN\">\n<head>\n<meta charset=\"utf-8\" />\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n<title>允许麦克风 · 肥嘟嘟助手</title>\n<style>\n  :root { color-scheme: light dark; }\n  body { margin: 0; min-height: 100vh; display: grid; place-items: center;\n    font-family: -apple-system, \"PingFang SC\", \"Microsoft YaHei\", sans-serif;\n    background: #f2f2f7; color: #1c1c1e; }\n  @media (prefers-color-scheme: dark) { body { background: #000; color: #fff; } .card { background: #1c1c1e !important; } .sub { color: rgba(255,255,255,.6) !important; } }\n  .card { width: min(420px, calc(100vw - 48px)); padding: 36px 32px; border-radius: 28px;\n    background: #fff; text-align: center; box-shadow: 0 12px 40px rgba(0,0,0,.12); }\n  img { width: 72px; height: 72px; border-radius: 50%; }\n  h1 { font-size: 22px; margin: 18px 0 8px; }\n  .sub { font-size: 15px; line-height: 1.6; color: rgba(60,60,67,.6); margin: 0 0 24px; }\n  button { font-size: 16px; font-weight: 600; color: #fff; background: #34c759; border: 0;\n    border-radius: 999px; padding: 13px 34px; cursor: pointer; }\n  button:active { opacity: .85; }\n  .ok { color: #34c759; font-weight: 600; }\n</style>\n</head>\n<body>\n  <div class=\"card\">\n    <img src=\"icon.png\" alt=\"\" />\n    <h1 id=\"title\">允许使用麦克风</h1>\n    <p class=\"sub\" id=\"desc\">插件侧边栏无法弹出授权框，所以在这里授权一次。点下方按钮，在浏览器弹窗里选择「允许」，之后侧边栏里就能语音输入和语音通话了。</p>\n    <button id=\"btn\" type=\"button\">允许麦克风</button>\n  </div>\n  <script src=\"mic.js\"></script>\n</body>\n</html>\n"
  const micJs = "// 肥嘟嘟助手插件麦克风授权页：MV3 侧边栏里 getUserMedia 弹不出权限框会直接失败，\n// 必须在扩展的普通标签页里请求一次；授权按扩展来源保存，之后侧边栏可直接使用。\nconst title = document.getElementById('title')\nconst desc = document.getElementById('desc')\nconst btn = document.getElementById('btn')\n\nfunction granted() {\n  title.textContent = '麦克风已允许'\n  title.className = 'ok'\n  desc.textContent = '回到侧边栏，就能语音输入和滑动接听了。此页即将自动关闭。'\n  btn.textContent = '关闭此页'\n  btn.onclick = () => window.close()\n  try { new BroadcastChannel('feidudu-mic').postMessage('granted') } catch { /* noop */ }\n  setTimeout(() => { try { window.close() } catch { /* noop */ } }, 2500)\n}\n\nasync function request() {\n  try {\n    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })\n    stream.getTracks().forEach(t => t.stop())\n    granted()\n  } catch {\n    title.textContent = '麦克风未允许'\n    desc.textContent = '刚才没有允许，或浏览器已记住拒绝。请在地址栏打开 chrome://settings/content/microphone（Edge 为 edge://settings/content/microphone），把麦克风改为「允许」或在允许列表里加上本插件，然后回来再点一次。'\n    btn.textContent = '再试一次'\n  }\n}\n\nbtn.onclick = request\n// 打开即请求：标签页里能正常弹出浏览器授权框；若被拦下，用户点按钮重试。\nrequest()\n"
  entries.unshift(
    { name: 'manifest.json', data: enc.encode(JSON.stringify(manifest, null, 2)) },
    { name: 'background.js', data: enc.encode(background) },
    { name: 'mic.html', data: enc.encode(micHtml) },
    { name: 'mic.js', data: enc.encode(micJs) },
    { name: 'sidepanel.html', data: enc.encode(sidepanel) },
    { name: 'boot.js', data: enc.encode(bootScripts.join('\n')) },
    { name: '安装说明.txt', data: enc.encode(readme) },
  )

  const blob = makeZip(entries)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = '肥嘟嘟助手-浏览器插件.zip'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
