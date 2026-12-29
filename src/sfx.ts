// 系统音效：WebAudio 合成 iMessage/系统风格提示音，无外部音频文件，大陆直连可用。
// 音量克制；首次用户交互后解锁 AudioContext（自动播放策略）；设置里可关（默认开）。
// 网页无法读取手机硬件静音开关，静音时是否出声由系统决定。

export type SfxName =
  | 'tap' | 'tab' | 'toggleOn' | 'toggleOff' | 'send' | 'receive'
  | 'notify' | 'error' | 'pop' | 'callStart' | 'hangup' | 'download'

let enabled = true
let ctx: AudioContext | null = null
let master: GainNode | null = null
const lastAt: Partial<Record<SfxName, number>> = {}
const counts: Partial<Record<SfxName, number>> = {}

export function setSfxEnabled(v: boolean) { enabled = v }
export function sfxEnabled() { return enabled }

function ensureCtx(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext
      if (!AC) return null
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = 0.9
      // 轻压缩防多音叠加爆音
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -24
      comp.ratio.value = 8
      master.connect(comp)
      comp.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => { /* 等首次交互解锁 */ })
    return ctx
  } catch { return null }
}

// 首次交互解锁：pointer/key/touch 任一发生即 resume，之后通知/回复音也能响
if (typeof window !== 'undefined') {
  const unlock = () => { ensureCtx() }
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true })
  window.addEventListener('keydown', unlock, { capture: true })
  window.addEventListener('touchend', unlock, { capture: true, passive: true })
}

function tone(
  c: AudioContext, from: number, to: number, dur: number,
  gain: number, delay = 0, type: OscillatorType = 'sine',
) {
  const t0 = c.currentTime + delay
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, t0)
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur)
  g.gain.setValueAtTime(0, t0)
  g.gain.linearRampToValueAtTime(gain, t0 + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g); g.connect(master!)
  osc.start(t0); osc.stop(t0 + dur + 0.05)
}

// 发送的「嗖」：滤波噪声上扫 + 正弦上滑，iMessage 发送感
function whoosh(c: AudioContext) {
  const dur = 0.22
  const t0 = c.currentTime
  const len = Math.floor(c.sampleRate * dur)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const src = c.createBufferSource(); src.buffer = buf
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2
  bp.frequency.setValueAtTime(700, t0)
  bp.frequency.exponentialRampToValueAtTime(3200, t0 + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(0, t0)
  g.gain.linearRampToValueAtTime(0.14, t0 + 0.05)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(bp); bp.connect(g); g.connect(master!)
  src.start(t0)
  tone(c, 620, 1480, 0.18, 0.05)
}

export function playSfx(name: SfxName) {
  if (!enabled) return
  const now = performance.now()
  if (now - (lastAt[name] ?? 0) < 70) return // 同音去抖，避免连点叠爆
  lastAt[name] = now
  const c = ensureCtx()
  if (!c || !master) return
  counts[name] = (counts[name] ?? 0) + 1
  try {
    switch (name) {
      case 'tap': // 按钮点击：极轻短促
        tone(c, 1250, 920, 0.055, 0.045); break
      case 'tab': // 页签/底栏切换
        tone(c, 980, 760, 0.06, 0.05); break
      case 'toggleOn': // 开关开：上行双音
        tone(c, 880, 880, 0.07, 0.07); tone(c, 1318, 1318, 0.1, 0.07, 0.055); break
      case 'toggleOff': // 开关关：下行双音
        tone(c, 740, 740, 0.07, 0.06); tone(c, 494, 494, 0.1, 0.06, 0.055); break
      case 'send': whoosh(c); break
      case 'receive': // 收到回复：清脆双叮
        tone(c, 1568, 1568, 0.32, 0.11)
        tone(c, 2093, 2093, 0.42, 0.09, 0.09)
        break
      case 'notify': // 通知弹出：柔和上扬
        tone(c, 784, 988, 0.14, 0.08); break
      case 'error': // 失败类通知：低沉双音，不刺耳
        tone(c, 392, 370, 0.12, 0.07, 0, 'triangle')
        tone(c, 330, 311, 0.16, 0.07, 0.1, 'triangle')
        break
      case 'pop': // 长按菜单弹出
        tone(c, 520, 940, 0.09, 0.09); break
      case 'callStart': // 滑动接听：上行琶音
        tone(c, 659, 659, 0.16, 0.09)
        tone(c, 880, 880, 0.16, 0.09, 0.09)
        tone(c, 1175, 1175, 0.26, 0.1, 0.18)
        break
      case 'hangup': // 挂断：下行三音
        tone(c, 880, 880, 0.13, 0.08)
        tone(c, 587, 587, 0.13, 0.08, 0.09)
        tone(c, 440, 440, 0.22, 0.08, 0.18)
        break
      case 'download': // 下载完成：成功双音
        tone(c, 1047, 1047, 0.14, 0.09)
        tone(c, 1568, 1568, 0.3, 0.09, 0.1)
        break
    }
  } catch { /* 音效失败绝不影响功能 */ }
  if (name === 'callStart' || name === 'hangup') {
    window.setTimeout(() => { ctx?.suspend().catch(() => {}) }, 900)
  }
}

// 调试/验证用：无头测试可读触发计数与开关状态
;(window as any).__feitutuSfx = {
  play: playSfx,
  setEnabled: setSfxEnabled,
  get enabled() { return enabled },
  get counts() { return { ...counts } },
  get state() { return ctx?.state ?? 'none' },
}
