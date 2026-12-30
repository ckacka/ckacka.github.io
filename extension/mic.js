// 肥嘟嘟助手插件麦克风授权页：MV3 侧边栏里 getUserMedia 弹不出权限框会直接失败，
// 必须在扩展的普通标签页里请求一次；授权按扩展来源保存，之后侧边栏可直接使用。
const title = document.getElementById('title')
const desc = document.getElementById('desc')
const btn = document.getElementById('btn')

function granted() {
  title.textContent = '麦克风已允许'
  title.className = 'ok'
  desc.textContent = '回到侧边栏，就能语音输入和滑动接听了。此页即将自动关闭。'
  btn.textContent = '关闭此页'
  btn.onclick = () => window.close()
  try { new BroadcastChannel('feidudu-mic').postMessage('granted') } catch { /* noop */ }
  setTimeout(() => { try { window.close() } catch { /* noop */ } }, 2500)
}

async function request() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    stream.getTracks().forEach(t => t.stop())
    granted()
  } catch {
    title.textContent = '麦克风未允许'
    desc.textContent = '刚才没有允许，或浏览器已记住拒绝。请在地址栏打开 chrome://settings/content/microphone（Edge 为 edge://settings/content/microphone），把麦克风改为「允许」或在允许列表里加上本插件，然后回来再点一次。'
    btn.textContent = '再试一次'
  }
}

btn.onclick = request
// 打开即请求：标签页里能正常弹出浏览器授权框；若被拦下，用户点按钮重试。
request()
