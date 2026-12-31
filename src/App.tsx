import { Component, memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { GlassCard, GlassSlideToConfirm, GlassTabs } from '@/components/liquid-glass'
import { Btn } from './independent-button'
import { NativeInput, NativeTextarea } from './native-input'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { GlassToaster, toast as glassToast } from '@/components/liquid-glass/glass-toast'
import { playSfx, setSfxEnabled } from './sfx'
import { downloadBrowserExtension } from './extension-download'
import {
  GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription,
  GlassDialogFooter, GlassDialogTitle, GlassDialogTrigger,
} from '@/components/liquid-glass/glass-dialog'
import {
  GlassMenu, GlassMenuContent, GlassMenuItem, GlassMenuTrigger,
} from '@/components/liquid-glass/glass-menu'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import {
  ArrowDown, ArrowUp, Brain, ExternalLink, Captions, Camera, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, Download, Eye, EyeOff, FileText, FileUp, Image as ImageIcon, Zap,
  KeyRound, MessageCircle, Mic, MicOff, PanelLeft, Phone, Play, Plus,
  Globe, RotateCcw, Search, Settings as SettingsIcon, Square, SquarePen,
  TextSelect, Trash2, Volume2, VolumeX, X,
} from 'lucide-react'
import { LOGO } from './logo'

// 通知统一走本地 wrapper：弹出时播系统音效（失败类低沉双音，其余柔和上扬）；
// 下载完成自带成功音，置 muteNextToastSound 跳过通知音避免叠音。
let muteNextToastSound = false
const toast = (...args: Parameters<typeof glassToast>) => {
  if (muteNextToastSound) muteNextToastSound = false
  else playSfx(/失败|没听清|不支持|需要|还没|不像|读不到|没有/.test(String(args[0] ?? '')) ? 'error' : 'notify')
  return glassToast(...args)
}

type Att = {
  id: string; kind: 'image' | 'file'; name: string; size: number
  dataUrl?: string; text?: string
}
type Source = { title: string; url: string; site?: string; icon?: string; date?: string }
type ImgHit = { thumb: string; url: string; title?: string; full?: string }
type Msg = { role: 'user' | 'assistant'; content: string; ts: number; atts?: Att[]; sources?: Source[]; images?: ImgHit[]; reasoning?: string; serverToolCalls?: unknown }
type Conv = { id: string; title: string; createdAt: number; updatedAt: number; msgs: Msg[] }
type Page = 'chat' | 'call' | 'settings'
type Settings = {
  apiKey: string; model: string; rate: number
  dark: boolean; autoDark: boolean; demo: boolean; autoSpeak: boolean; webSearch: boolean; thinking: boolean
  voiceEngine: 'auto' | 'deepseek' | 'browser'; dsVoice: string; pitch: number; sfx: boolean
}
const LS = { convs: 'ckacka-convs', active: 'ckacka-active', set: 'ckacka-settings', msgs: 'ckacka-msgs' }
const APP_VERSION = '3.3.0'
const PRIVACY_KEY = 'ckacka-privacy-agreed-v1'
const INSTALL_DISMISS_KEY = 'ckacka-install-dismissed-at'
const INSTALL_QUIET_MS = 7 * 24 * 60 * 60 * 1000
// 微信等非系统原生浏览器（应用内置 WebView）：不读取系统音色，只用 DeepSeek 音色；
// 系统浏览器才读取并使用系统音色。视觉不做任何降级，全环境保留液态玻璃原效果。
const inAppWebView = /MicroMessenger|QQ\/|AlipayClient|DingTalk|Feishu|Lark|Weibo|BytedanceWebview|aweme|Kuaishou|BiliApp|; wv\)/i.test(navigator.userAgent)
const canSystemVoice = !inAppWebView && 'speechSynthesis' in window
const getSynth = (): SpeechSynthesis | null => {
  if (!canSystemVoice) return null
  try { return window.speechSynthesis ?? null } catch { return null }
}
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true
// 浏览器插件环境（侧边栏）：已是插件，不再提供安装成应用/添加到桌面/下载插件，也不弹安装提示
const inExtension = /^(chrome|moz|safari-web)-extension:$/.test(window.location.protocol)
  || !!(window as any).chrome?.runtime?.id
// MV3 侧边栏里 getUserMedia 弹不出权限框、会直接失败；必须在扩展的普通标签页
// （mic.html 授权页）请求一次，授权按扩展来源保存，之后侧边栏可直接用麦克风。
const openMicAuthPage = () => {
  try {
    const url = (window as any).chrome?.runtime?.getURL?.('mic.html')
      ?? new URL('mic.html', window.location.href).href
    window.open(url, '_blank')
  } catch { /* noop */ }
}
// 应用安装成功后：PWA 内设置「应用」组隐藏；网页端「应用」选项变成「在应用内打开」。
// 安装状态持久记住（同源 localStorage 网页/PWA 共用），standalone 打开或 appinstalled 时写入；
// 卸载后浏览器会重新给出安装提示，届时清除标记恢复安装入口。
const INSTALLED_KEY = 'ckacka-installed-v1'
const wasInstalled = () => { try { return localStorage.getItem(INSTALLED_KEY) === '1' } catch { return false } }
const markInstalled = () => {
  try { localStorage.setItem(INSTALLED_KEY, '1') } catch { /* ignore */ }
  try { window.dispatchEvent(new Event('ckacka-installed-change')) } catch { /* ignore */ }
}
const clearInstalled = () => {
  try { localStorage.removeItem(INSTALLED_KEY) } catch { /* ignore */ }
  try { window.dispatchEvent(new Event('ckacka-installed-change')) } catch { /* ignore */ }
}
const checkRelatedInstalled = async (): Promise<boolean> => {
  try {
    const fn = (navigator as any).getInstalledRelatedApps
    if (typeof fn !== 'function') return false
    const apps = await fn.call(navigator)
    return Array.isArray(apps) && apps.length > 0
  } catch { return false }
}
const defaultSettings: Settings = {
  apiKey: '', model: 'deepseek-flash', rate: 1,
  dark: false, autoDark: true, demo: false, autoSpeak: false, webSearch: false, thinking: true, voiceEngine: 'auto', dsVoice: 'stella', pitch: 1, sfx: true,
}
const TEXT_FILE = /\.(txt|md|markdown|json|csv|tsv|log|xml|html?|css|jsx?|tsx?|py|java|c|cpp|h|sh|ya?ml|toml|ini|sql)$/i
function modelContent(m: Msg, extra = ''): unknown {
  const imgs = (m.atts ?? []).filter(a => a.kind === 'image' && a.dataUrl)
  let text = m.content
  for (const a of m.atts ?? []) {
    if (a.kind === 'image') continue
    else if (a.text) text += `

[附件文件「${a.name}」内容如下]
${a.text}`
    else text += `
[用户发来文件附件「${a.name}」，该格式无法读取内容，请如实说明]`
  }
  text = (text.trim() || (imgs.length ? '请看这张图片' : '（附件）')) + extra
  if (!imgs.length) return text
  return [
    { type: 'text', text },
    ...imgs.map(a => ({ type: 'image_url', image_url: { url: a.dataUrl, detail: 'auto' } })),
  ]
}
async function readAttachment(file: File, kind: 'image' | 'file'): Promise<Att> {
  const base: Att = { id: uid(), kind, name: file.name, size: file.size }
  if (kind === 'image' || file.type.startsWith('image/')) {
    base.kind = 'image'
    try {
      const bmp = await createImageBitmap(file)
      const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(bmp.width * scale)
      canvas.height = Math.round(bmp.height * scale)
      canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
      base.dataUrl = canvas.toDataURL('image/jpeg', 0.82)
    } catch {
      base.dataUrl = await new Promise<string>((res, rej) => {
        const r = new FileReader()
        r.onload = () => res(String(r.result)); r.onerror = rej
        r.readAsDataURL(file)
      })
    }
    return base
  }
  if (TEXT_FILE.test(file.name) || file.type.startsWith('text/')) {
    base.text = (await file.text()).slice(0, 20000)
  }
  return base
}
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36)
function loadSettings(): Settings {
  try {
    const v = localStorage.getItem(LS.set)
    if (!v) return defaultSettings
    const parsed = { ...defaultSettings, ...JSON.parse(v) }
    // 旧模型名迁移：deepseek-chat→deepseek-flash，deepseek-reasoner→deepseek-v4-pro
    if (parsed.model === 'deepseek-chat') parsed.model = 'deepseek-flash'
    else if (parsed.model === 'deepseek-reasoner') parsed.model = 'deepseek-v4-pro'
    else if (!['deepseek-flash', 'deepseek-v4-pro'].includes(parsed.model)) parsed.model = 'deepseek-flash'
    // 朗读音色：stella/tide 为 DeepSeek 音色，sys: 开头为系统音色（仅系统浏览器环境读取使用）
    if (typeof parsed.dsVoice !== 'string' || !parsed.dsVoice) parsed.dsVoice = 'stella'
    if (typeof parsed.pitch !== 'number' || !(parsed.pitch > 0)) parsed.pitch = 1
    return parsed
  } catch { return defaultSettings }
}
function loadConvs(): Conv[] {
  try {
    const v = JSON.parse(localStorage.getItem(LS.convs) ?? 'null')
    if (Array.isArray(v) && v.length) return v
    const old = JSON.parse(localStorage.getItem(LS.msgs) ?? '[]')
    if (Array.isArray(old) && old.length) {
      const now = Date.now()
      const msgs: Msg[] = old.map((m: any, i: number) => ({ role: m.role, content: m.content, ts: now - (old.length - i) * 60000 }))
      return [{ id: uid(), title: titleOf(msgs), createdAt: now, updatedAt: now, msgs }]
    }
  } catch { /* fall through */ }
  const now = Date.now()
  return [{ id: uid(), title: '新对话', createdAt: now, updatedAt: now, msgs: [] }]
}
function titleOf(msgs: Msg[]) {
  const first = msgs.find(m => m.role === 'user')?.content.trim()
  return first ? (first.length > 24 ? first.slice(0, 24) + '…' : first) : '新对话'
}
function fmtTime(ts: number) {
  const d = new Date(ts), now = new Date()
  const hm = d.toLocaleTimeString('zh-CN', { hour: 'numeric', minute: '2-digit' })
  if (d.toDateString() === now.toDateString()) return hm
  const y = new Date(now); y.setDate(now.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return '昨天 ' + hm
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hm}`
}
function fmtListTime(ts: number) {
  const d = new Date(ts), now = new Date()
  if (d.toDateString() === now.toDateString())
    return d.toLocaleTimeString('zh-CN', { hour: 'numeric', minute: '2-digit' })
  const y = new Date(now); y.setDate(now.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return '昨天'
  return `${d.getMonth() + 1}/${d.getDate()}`
}

const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
const srSupported = !!SR
// 语音识别走 DeepSeek 官方 ASR（与对话同一个 Key、大陆直连），不再依赖 Chrome 的 Google 识别服务
const srHint = canSystemVoice
  ? '语音识别走 DeepSeek 官方接口（和对话同一个 API Key，中国大陆直连可用，约0.39元/小时语音）；朗读可选 DeepSeek 音色（stella 女声 / tide 男声）或系统音色。没填 Key 或演示模式时语音不可用。'
  : '语音识别走 DeepSeek 官方接口（和对话同一个 API Key，中国大陆直连可用，约0.39元/小时语音）；当前环境朗读走 DeepSeek 音色（stella 女声 / tide 男声）。没填 Key 或演示模式时语音不可用。'
const dsVoiceReady = (s: Settings) => !!s.apiKey && !s.demo && s.voiceEngine !== 'browser'

// ---- 接口稳定性：所有 DeepSeek 请求带超时 + 瞬时故障自动重试 ----
// 以前 ASR/TTS/对话 fetch 全无超时：任一请求在弱网下挂住，识别永远「识别中」、
// 朗读 onend 永不触发、通话队列卡死，表现就是掉线/读不出话。
const sleepMs = (ms: number) => new Promise(r => setTimeout(r, ms))
const retryableStatus = (st: number) => st === 408 || st === 425 || st === 429 || st >= 500
class TimeoutError extends Error { constructor(label: string) { super(`${label}超时，已自动重试仍未成功，请检查网络后再试`) } }
// 带超时的 fetch：timeoutMs 内没拿到响应头就中止；external 为用户主动中止信号（停止/打断）
async function fetchTimed(url: string, init: RequestInit, timeoutMs: number, label: string, external?: AbortSignal): Promise<Response> {
  const ctrl = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; try { ctrl.abort() } catch { /* noop */ } }, timeoutMs)
  const onExt = () => { try { ctrl.abort() } catch { /* noop */ } }
  if (external) {
    if (external.aborted) onExt()
    else external.addEventListener('abort', onExt, { once: true })
  }
  try {
    return await fetch(url, { ...init, signal: ctrl.signal })
  } catch (e: any) {
    if (timedOut) throw new TimeoutError(label)
    if (external?.aborted) throw e
    // 网络层失败（断网/DNS/连接重置）统一成可读信息
    throw new Error(`${label}连不上（网络异常），请检查网络后再试`)
  } finally {
    clearTimeout(timer)
    external?.removeEventListener('abort', onExt)
  }
}

// ---- 录音：getUserMedia + PCM 采集，16k 重采样，音量 VAD 自动断句，编码 16-bit WAV ----
function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2)
  const v = new DataView(buf)
  const wstr = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)) }
  wstr(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); wstr(8, 'WAVEfmt ')
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true)
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); wstr(36, 'data')
  v.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]))
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true)
  }
  return new Blob([buf], { type: 'audio/wav' })
}
function resample16k(input: Float32Array, fromRate: number): Float32Array {
  if (fromRate === 16000) return input
  const ratio = fromRate / 16000
  const out = new Float32Array(Math.floor(input.length / ratio))
  for (let i = 0; i < out.length; i++) {
    const pos = i * ratio, i0 = Math.floor(pos), frac = pos - i0
    out[i] = (input[i0] ?? 0) * (1 - frac) + (input[i0 + 1] ?? input[i0] ?? 0) * frac
  }
  return out
}
type RecHandle = { stop: () => void; abort: () => void; done: Promise<Blob | null> }
// 录音/电平共用同一个 AudioContext：每段新建再关闭，在部分 WebView 里会撞上
// 并发上下文上限或拿到 suspended 的上下文，onaudioprocess 不触发、监听假死。
let sharedCtx: AudioContext | null = null
function sharedAudioCtx(): AudioContext {
  if (!sharedCtx || sharedCtx.state === 'closed') sharedCtx = new AudioContext()
  if (sharedCtx.state === 'suspended') sharedCtx.resume().catch(() => {})
  return sharedCtx
}

// 微信等内置 WebView 的自动播放策略：通话朗读是在用户滑动接听数秒后、
// 异步拿到 TTS 音频才 play() 的，每句新建 Audio 元素从未被手势解锁，
// play() 会被拒（NotAllowedError）或静默无声——这就是微信里通话读不出话的根因。
// 解法：手势当下解锁共享 AudioContext（播一帧静音）并预热一个复用音频元素；
// TTS 优先走 WebAudio 解码播放（不走媒体元素自动播放策略），失败再退回复用元素。
let elementPrimed = false
let ttsAudioEl: HTMLAudioElement | null = null
const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='
function unlockPlayback() {
  try {
    const ctx = sharedAudioCtx()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    if (ctx.state !== 'running') {
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate)
      const src = ctx.createBufferSource(); src.buffer = buf
      src.connect(ctx.destination); src.start(0)
    }
  } catch { /* 音频不可用时忽略，后续播放走兜底 */ }
  try {
    if (!ttsAudioEl) {
      ttsAudioEl = new Audio()
      ;(ttsAudioEl as any).playsInline = true
      ttsAudioEl.setAttribute('playsinline', 'true')
      ttsAudioEl.preload = 'auto'
    }
    if (!elementPrimed && ttsAudioEl.paused) {
      ttsAudioEl.src = SILENT_WAV
      const pr = ttsAudioEl.play()
      if (pr) pr.then(() => { elementPrimed = true; try { ttsAudioEl?.pause() } catch { /* noop */ } }).catch(() => {})
    }
  } catch { /* noop */ }
}
if (typeof window !== 'undefined') {
  // 任意手势都解锁（滑动接听本身就是手势，通话开始前已解锁）；
  // 微信 JSBridge 就绪后再补一次，iOS 微信靠这个时机放行音频。
  window.addEventListener('pointerdown', unlockPlayback, { capture: true, passive: true })
  window.addEventListener('touchend', unlockPlayback, { capture: true, passive: true })
  document.addEventListener('WeixinJSBridgeReady', unlockPlayback, false)
  if ((window as any).WeixinJSBridge) unlockPlayback()
}
// 在已有 stream 上录一段：说完静音 silenceMs 自动结束；最长 maxMs；无声超时 noSpeechMs 返回 null
function recordSegment(stream: MediaStream, opts: {
  onLevel?: (lv: number) => void; silenceMs?: number; maxMs?: number; noSpeechMs?: number
  threshold?: number; onSpeechStart?: () => void; graceMs?: number; loudFrames?: number
} = {}): RecHandle {
  const silenceMs = opts.silenceMs ?? 1000, maxMs = opts.maxMs ?? 60000, noSpeechMs = opts.noSpeechMs ?? 8000
  const threshold = opts.threshold ?? 0.012, graceMs = opts.graceMs ?? 0
  const loudNeed = opts.loudFrames ?? 2
  const ctx = sharedAudioCtx()
  const src = ctx.createMediaStreamSource(stream)
  const proc = ctx.createScriptProcessor(4096, 1, 1)
  const chunks: Float32Array[] = []
  let resolveDone: (b: Blob | null) => void = () => {}
  const done = new Promise<Blob | null>(r => { resolveDone = r })
  let finished = false, heardSpeech = false, lastVoice = performance.now(), loudFrames = 0
  const started = performance.now()
  let lastProcess = started
  const finish = (keep: boolean) => {
    if (finished) return; finished = true
    window.clearInterval(watchdog)
    try { proc.disconnect(); src.disconnect() } catch { /* noop */ }
    // 共享上下文不关闭，下一段录音直接复用
    if (!keep || !heardSpeech) { resolveDone(null); return }
    const total = chunks.reduce((n, c) => n + c.length, 0)
    const all = new Float32Array(total)
    let off = 0; for (const c of chunks) { all.set(c, off); off += c.length }
    resolveDone(encodeWav(resample16k(all, ctx.sampleRate), 16000))
  }
  // 看门狗：onaudioprocess 停摆（上下文挂起/麦克风轨道被系统收回/切后台）时
  // done 也必须有结果，否则通话循环永久卡在这一段录音上（假死掉线）。
  const watchdog = window.setInterval(() => {
    if (finished) return
    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted')
      ctx.resume().catch(() => {})
    const now = performance.now()
    const trackDead = stream.getAudioTracks().every(t => t.readyState === 'ended')
    if (trackDead) { finish(heardSpeech); return }
    if (now - lastProcess > 4000) { finish(heardSpeech); return }
    if (heardSpeech && now - lastVoice > silenceMs) finish(true)
    else if (!heardSpeech && now - started > noSpeechMs) finish(false)
    else if (now - started > maxMs) finish(true)
  }, 500)
  proc.onaudioprocess = e => {
    lastProcess = performance.now()
    const data = e.inputBuffer.getChannelData(0)
    chunks.push(new Float32Array(data))
    let sum = 0; for (let i = 0; i < data.length; i += 4) sum += data[i] * data[i]
    const rms = Math.sqrt(sum / (data.length / 4))
    opts.onLevel?.(Math.min(1, rms * 6))
    const now = performance.now()
    if (rms > threshold && now - started > graceMs) {
      loudFrames++
      if (!heardSpeech && loudFrames >= loudNeed) { heardSpeech = true; opts.onSpeechStart?.() }
      if (heardSpeech) lastVoice = now
    } else loudFrames = 0
    if (heardSpeech && now - lastVoice > silenceMs) finish(true)
    else if (!heardSpeech && now - started > noSpeechMs) finish(false)
    else if (now - started > maxMs) finish(true)
  }
  src.connect(proc); proc.connect(ctx.destination)
  return { stop: () => finish(true), abort: () => finish(false), done }
}
async function dsTranscribe(s: Settings, wav: Blob): Promise<string> {
  // 超时 20 秒、瞬时故障（网络/429/5xx）自动重试 2 次；401/402 等不重试。
  // 单次失败不挂断通话，调用方拿到最终错误后继续下一轮聆听。
  let lastErr: Error = new Error('语音识别失败，请稍后再试')
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await sleepMs(attempt * 900)
    const fd = new FormData()
    fd.append('file', wav, 'voice.wav')
    let res: Response
    try {
      res = await fetchTimed('https://api.deepseek.com/v1/tools/asr', {
        method: 'POST', headers: { Authorization: `Bearer ${s.apiKey}` }, body: fd,
      }, 20000, '语音识别')
    } catch (e: any) { lastErr = e; continue }
    if (res.ok) {
      const data = await res.json().catch(() => null)
      return String(data?.text ?? '').trim()
    }
    const detail = await res.json().catch(() => null)
    const msg = detail?.error?.message ?? ''
    lastErr = new Error(res.status === 401 ? 'API Key 无效（401）'
      : res.status === 402 ? 'DeepSeek 余额不足（402）'
      : `语音识别失败（${res.status}${msg ? '：' + String(msg).slice(0, 120) : ''}）`)
    if (!retryableStatus(res.status)) break
  }
  throw lastErr
}

// ---- 朗读：DeepSeek TTS 音色（stella/tide）+ 系统音色（仅系统浏览器环境读取使用，
// 微信等内置 WebView 不调用 getVoices、只走 DeepSeek；DeepSeek 失败时系统浏览器可回退系统语音）----
let currentAudio: HTMLAudioElement | null = null
let currentSource: AudioBufferSourceNode | null = null
let currentGain: GainNode | null = null
let speakSeq = 0
let speakDone: (() => void) | null = null
const ttsAborts = new Set<AbortController>()
// 通话扬声器按钮：声音开/直接静音切换（不是扬声器/听筒路由）。
// 静音时当前播放立即无声（系统音色暂停），后续 speak() 直接跳过不合成不播放；
// 再点恢复播放声音，当前音频音量立即恢复。按钮名始终「扬声器」，只换图标。
let outputGain = 1
function setSpeakerOutput(on: boolean) {
  outputGain = on ? 1 : 0
  if (currentAudio) currentAudio.volume = outputGain
  try { if (currentGain) currentGain.gain.value = outputGain } catch { /* noop */ }
  try {
    const synth = getSynth()
    if (synth) { if (on) synth.resume(); else if (synth.speaking) synth.pause() }
  } catch { /* 系统语音不可用时忽略 */ }
}
function listSystemVoices(): SpeechSynthesisVoice[] {
  const synth = getSynth()
  if (!synth) return []
  try {
    const all = synth.getVoices() ?? []
    const zh = all.filter(v => /^zh/i.test(v.lang))
    return zh.length ? zh : all
  } catch { return [] }
}
let systemSpeakToken = 0
function speakSystem(text: string, s: Settings, onend?: () => void, volume = 1, onfail?: () => void,
  opts: { queued?: boolean; queueDelayMs?: number } = {}): boolean {
  const synth = getSynth()
  if (!synth) return false
  // queued：多段排队朗读共用同一 token，段与段交给系统队列连着念，不互相作废
  const token = opts.queued ? systemSpeakToken : ++systemSpeakToken
  let done = false
  let keepAlive = 0
  const finish = () => {
    if (done) return; done = true
    window.clearTimeout(wd); window.clearInterval(keepAlive); onend?.()
  }
  const fail = () => {
    if (done) return; done = true
    window.clearTimeout(wd); window.clearInterval(keepAlive)
    if (onfail) onfail(); else onend?.()
  }
  // 看门狗：部分浏览器系统语音 onend 永不触发，不兜底通话队列会永久卡住
  const wd = window.setTimeout(finish, (opts.queueDelayMs ?? 0) + Math.max(20000, text.length * 700 / Math.max(0.5, s.rate)) + 3000)
  const attempt = async (useVoice: boolean) => {
    if (done || token !== systemSpeakToken) return
    // 音色列表异步加载：首次 getVoices 常为空，等 voiceschanged 再选音色，
    // 否则选中的系统音色找不到、默认音色又可能不是中文，直接没声
    if (useVoice && listSystemVoices().length === 0) {
      await new Promise<void>(res => {
        const t = window.setTimeout(res, 600)
        const h = () => { window.clearTimeout(t); res() }
        try { synth.addEventListener('voiceschanged', h, { once: true }) } catch { res() }
      })
      if (done || token !== systemSpeakToken) return
    }
    try {
      const u = new SpeechSynthesisUtterance(text)
      u.lang = 'zh-CN'
      u.rate = Math.min(2, Math.max(0.5, s.rate))
      u.pitch = Math.min(2, Math.max(0.5, s.pitch || 1))
      u.volume = volume
      if (useVoice) {
        const voices = listSystemVoices()
        const picked = (s.dsVoice.startsWith('sys:') && s.dsVoice !== 'sys:default')
          ? voices.find(x => x.voiceURI === s.dsVoice.slice(4))
          : voices.find(x => /^zh/i.test(x.lang))
        if (picked) { u.voice = picked; u.lang = picked.lang }
      }
      let started = false
      u.onstart = () => { started = true }
      u.onend = finish
      u.onerror = (e: any) => {
        if (done || token !== systemSpeakToken) return
        const err = String(e?.error ?? '')
        if (err === 'canceled' || err === 'interrupted') { finish(); return }
        // 选中音色不可用/语言不支持：退回系统默认音色重试一次，再失败才上报
        if (useVoice) { void attempt(false); return }
        fail()
      }
      // 安卓 Chrome 已知问题：cancel() 后立刻 speak() 会把新句一起丢掉，
      // 且 pause 过的状态会让新句一直排队不出声——先 resume，忙时稍等再说
      try { synth.resume() } catch { /* noop */ }
      const wasBusy = synth.speaking || synth.pending
      if (wasBusy && !opts.queued) await sleepMs(80)
      if (done || token !== systemSpeakToken) return
      synth.speak(u)
      try { synth.resume() } catch { /* noop */ }
      // 长句防自动暂停：朗读期间定时 resume
      window.clearInterval(keepAlive)
      keepAlive = window.setInterval(() => { try { if (synth.speaking) synth.resume() } catch { /* noop */ } }, 5000)
      // 启动看门狗：1.2 秒还没 onstart 说明这句被系统吞了，换默认音色重试/上报失败。
      // 排队段要等前段念完才 onstart，不能按 1.2 秒判死（会 cancel 掉整队）。
      if (!wasBusy) window.setTimeout(() => {
        if (done || token !== systemSpeakToken || started) return
        try { synth.cancel() } catch { /* noop */ }
        if (useVoice) void attempt(false); else fail()
      }, 1200)
    } catch {
      if (useVoice) void attempt(false); else fail()
    }
  }
  void attempt(true)
  return true
}
function stopSpeak() {
  speakSeq++; systemSpeakToken++
  for (const c of ttsAborts) { try { c.abort() } catch { /* noop */ } }
  ttsAborts.clear()
  try { currentAudio?.pause() } catch { /* noop */ }
  currentAudio = null
  try { currentSource?.stop() } catch { /* noop */ }
  currentSource = null; currentGain = null
  try { getSynth()?.cancel() } catch { /* noop */ }
  const done = speakDone; speakDone = null; done?.()
}

// ---- 朗读连贯性：合并短句 + 并行预合成 + 句间无缝衔接 ----
// 以前通话按句串行：念完一句才发下一句的 TTS 请求，句间要干等整段合成延迟，
// 短句又碎（念一两秒、停一两秒），听着断断续续。现在：
// 1) 短句合并成约 40~85 字一段再合成，段长足够覆盖下一段的合成时间；
// 2) 播放当前段时并行预合成后面最多 3 段，轮到时音频已备好，句间几乎零间隔；
// 3) 系统音色整队交给系统队列连着念，不再逐句重启。
function cleanSpeakText(text: string): string {
  // 念到代码部分就不朗读：剥掉围栏代码块（含流式未闭合的）与行内代码，只念正文
  const noCode = text
    .replace(/```[\s\S]*?(?:```|$)/g, ' ')
    .replace(/~~~[\s\S]*?(?:~~~|$)/g, ' ')
    .replace(/`[^`\n]*`/g, ' ')
  return noCode.replace(/[*#`>_-]/g, '').replace(/\s+/g, ' ').trim()
}
function splitSpeakChunks(clean: string): string[] {
  if (!clean) return []
  const sentences = clean.match(/[^。！？；.!?;…]+[。！？；.!?;…]*/g) ?? [clean]
  const pieces: string[] = []
  for (const sen of sentences) {
    const t = sen.trim()
    if (!t) continue
    if (t.length <= 110) { pieces.push(t); continue }
    // 超长句按逗号类停顿切开，避免一段合成太久、首字迟迟不出
    let rest = t
    while (rest.length > 110) {
      const cut = Math.max(rest.lastIndexOf('，', 110), rest.lastIndexOf('、', 110),
        rest.lastIndexOf('：', 110), rest.lastIndexOf(',', 110))
      const at = cut >= 40 ? cut + 1 : 110
      pieces.push(rest.slice(0, at).trim()); rest = rest.slice(at).trim()
    }
    if (rest) pieces.push(rest)
  }
  // 合并短句：首段约 42 字（尽快开口），后续约 85 字（念得久、盖住预合成延迟）
  const chunks: string[] = []
  let cur = ''
  for (const p of pieces) {
    const limit = chunks.length === 0 ? 42 : 85
    if (cur && cur.length + p.length > limit) { chunks.push(cur); cur = p }
    else cur += p
  }
  if (cur) chunks.push(cur)
  return chunks
}

type PreparedSpeech = { buf?: AudioBuffer; blob?: Blob; failed?: boolean }
// 合成一段 DeepSeek TTS 并提前解码好，播放时直接 start，不再等网络/解码
async function synthDsSpeech(clean: string, s: Settings, seq: number): Promise<PreparedSpeech> {
  const dsVoice = s.dsVoice === 'tide' ? 'tide' : 'stella'
  const ctrl = new AbortController(); ttsAborts.add(ctrl)
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (seq !== speakSeq) return { failed: true }
      if (attempt) await sleepMs(attempt * 800)
      try {
        const res = await fetchTimed('https://api.deepseek.com/v1/tools/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.apiKey}` },
          body: JSON.stringify({ text: clean, voice_id: dsVoice, format: 'wav', filter_markdown: true }),
        }, 15000, '朗读', ctrl.signal)
        if (!res.ok) {
          if (retryableStatus(res.status) && attempt < 2) continue
          return { failed: true }
        }
        const blob = await Promise.race([res.blob(),
          sleepMs(15000).then(() => { throw new TimeoutError('朗读') })])
        if (seq !== speakSeq) return { failed: true }
        if (!blob.size) { if (attempt < 2) continue; return { failed: true } }
        // 首选 WebAudio 解码播放：共享上下文已在滑动接听手势时解锁，
        // 不受微信等 WebView 媒体元素自动播放策略限制，异步拿到音频也能出声。
        try {
          const ctx = sharedAudioCtx()
          if (ctx.state === 'suspended') await Promise.race([ctx.resume(), sleepMs(600)])
          if (ctx.state === 'running') {
            const buf = await ctx.decodeAudioData(await blob.arrayBuffer())
            return { buf }
          }
        } catch { /* 解码失败退回媒体元素播 blob */ }
        return { blob }
      } catch {
        if (seq !== speakSeq || ctrl.signal.aborted) return { failed: true }
        if (attempt === 2) return { failed: true }
      }
    }
    return { failed: true }
  } finally { ttsAborts.delete(ctrl) }
}

// 播放一段已合成好的音频；合成失败时回退系统语音/提示，onend 必触发不卡队列
function playPreparedSpeech(prep: PreparedSpeech, clean: string, s: Settings, seq: number,
  volume: number, state: { toasted: boolean }): Promise<void> {
  return new Promise<void>(resolve => {
    let finished = false
    const finish = () => { if (!finished) { finished = true; resolve() } }
    if (seq !== speakSeq || outputGain === 0) { finish(); return }
    const fallback = () => {
      if (seq !== speakSeq) { finish(); return }
      if (canSystemVoice && speakSystem(clean, s, finish, volume * outputGain)) return
      if (!state.toasted) {
        state.toasted = true
        toast('朗读失败', { description: 'DeepSeek 语音接口没连上，已自动重试，请检查网络和 API Key' })
      }
      finish()
    }
    if (prep.failed || (!prep.buf && !prep.blob)) { fallback(); return }
    const rate = Math.min(2, Math.max(0.5, s.rate))
    if (prep.buf) {
      try {
        const ctx = sharedAudioCtx()
        const srcNode = ctx.createBufferSource(); srcNode.buffer = prep.buf
        srcNode.playbackRate.value = rate
        const gain = ctx.createGain(); gain.gain.value = volume * outputGain
        srcNode.connect(gain); gain.connect(ctx.destination)
        currentSource = srcNode; currentGain = gain
        const wd = window.setTimeout(finish, prep.buf.duration * 1000 / rate + 5000)
        srcNode.onended = () => {
          window.clearTimeout(wd)
          if (currentSource === srcNode) { currentSource = null; currentGain = null }
          finish()
        }
        srcNode.start(0)
        return
      } catch { /* 落到下面媒体元素兜底（无 blob 时 fallback） */ }
      if (!prep.blob) { fallback(); return }
    }
    // 兜底：复用手势时已预热解锁的同一个音频元素（不再每句新建未解锁元素）
    const url = URL.createObjectURL(prep.blob!)
    if (!ttsAudioEl) unlockPlayback()
    const audio = ttsAudioEl ?? new Audio()
    audio.src = url
    audio.volume = volume * outputGain
    audio.playbackRate = rate
    currentAudio = audio
    const cleanup = () => { try { URL.revokeObjectURL(url) } catch { /* noop */ } }
    const wd = window.setTimeout(() => { cleanup(); finish() },
      Math.max(20000, clean.length * 700 / Math.max(0.5, s.rate)))
    audio.onended = () => { window.clearTimeout(wd); cleanup(); finish() }
    audio.onerror = () => { window.clearTimeout(wd); cleanup(); fallback() }
    audio.play().catch(() => { window.clearTimeout(wd); cleanup(); fallback() })
  })
}

type SpeakStream = { push: (text: string) => void; finish: () => void; done: Promise<void> }
// 流式朗读队列：push 进来的段落边播边预合成后续段，finish 后播完 done 才 resolve。
// 打断走 stopSpeak()：seq 作废、预合成中止、当前播放停止、done 立即 resolve。
function createSpeakStream(s: Settings, volume = 1, forceDs = false): SpeakStream {
  stopSpeak()
  const seq = speakSeq
  let resolveDone: () => void = () => {}
  const done = new Promise<void>(r => { resolveDone = r })
  let doneFired = false
  const fireDone = () => { if (!doneFired) { doneFired = true; resolveDone() } }
  speakDone = fireDone
  let inputDone = false
  const state = { toasted: false }

  // 系统原生：语音引擎选「系统原生」或朗读音色选了系统音色，且在系统浏览器。
  // 没 Key/演示模式时系统浏览器也回退系统语音。整队排进系统队列连着念。
  const wantSystem = canSystemVoice && !forceDs &&
    (s.voiceEngine === 'browser' || s.dsVoice.startsWith('sys:') || s.demo || !s.apiKey)
  if (wantSystem) {
    let pending = 0
    let queuedChars = 0
    const maybeDone = () => { if (inputDone && pending === 0) fireDone() }
    return {
      push: text => {
        if (inputDone || seq !== speakSeq || outputGain === 0) return
        for (const chunk of splitSpeakChunks(cleanSpeakText(text).slice(0, 1500))) {
          pending++
          const delay = queuedChars * 320 / Math.max(0.5, s.rate)
          queuedChars += chunk.length
          const ok = speakSystem(chunk, s, () => { pending--; maybeDone() }, volume * outputGain, () => {
            pending--
            if (seq === speakSeq && s.apiKey && !s.demo && !state.toasted) {
              state.toasted = true
              toast('系统语音没能启动', { description: '已切换 DeepSeek 音色朗读' })
              pending++
              void synthDsSpeech(chunk, { ...s, dsVoice: 'stella' }, seq)
                .then(prep => playPreparedSpeech(prep, chunk, s, seq, volume, state))
                .then(() => { pending--; maybeDone() })
            } else if (seq === speakSeq && !state.toasted && !s.demo) {
              state.toasted = true
              toast('系统语音没能启动', { description: '请检查手机文字转语音（TTS）引擎是否可用，或切换 DeepSeek 音色' })
            }
            maybeDone()
          }, { queued: true, queueDelayMs: delay })
          if (!ok) { pending--; maybeDone() }
        }
      },
      finish: () => { inputDone = true; maybeDone() },
      done,
    }
  }
  if (s.voiceEngine === 'browser' && !canSystemVoice && !forceDs) {
    toast('当前环境不支持系统原生语音', { description: '微信等内置浏览器不读取系统音色，已改走 DeepSeek 音色' })
  }
  if (s.demo || !s.apiKey) {
    // 内置 WebView 又没 Key：明确提示，队列直接收尾不卡通话
    toast('朗读需要 API Key', { description: '朗读走 DeepSeek 自带音色。去设置填 Key 并关闭演示模式' })
    return { push: () => {}, finish: fireDone, done }
  }

  // DeepSeek 音色：预合成窗口 3 段，播放与合成并行，句间零等待
  type Item = { text: string; prep?: Promise<PreparedSpeech> }
  const queue: Item[] = []
  let playIdx = 0
  let synthIdx = 0
  let wake: (() => void) | null = null
  const notify = () => { wake?.(); wake = null }
  const startPrefetch = () => {
    while (synthIdx < queue.length && synthIdx < playIdx + 3 && seq === speakSeq) {
      const item = queue[synthIdx++]
      item.prep = synthDsSpeech(item.text, s, seq)
    }
  }
  void (async () => {
    while (seq === speakSeq) {
      const item = queue[playIdx]
      if (!item) {
        if (inputDone) break
        await new Promise<void>(r => { wake = r })
        continue
      }
      startPrefetch()
      const prep = await item.prep!
      if (seq !== speakSeq) break
      await playPreparedSpeech(prep, item.text, s, seq, volume, state)
      playIdx++
      startPrefetch()
    }
    if (seq === speakSeq) fireDone()
  })()
  return {
    push: text => {
      if (inputDone || seq !== speakSeq || outputGain === 0) return
      for (const chunk of splitSpeakChunks(cleanSpeakText(text).slice(0, 1500)))
        queue.push({ text: chunk })
      startPrefetch()
      notify()
    },
    finish: () => { inputDone = true; notify() },
    done,
  }
}

function speak(text: string, s: Settings, onend?: () => void, volume = 1, forceDs = false) {
  const stream = createSpeakStream(s, volume, forceDs)
  stream.push(text)
  stream.finish()
  if (onend) void stream.done.then(onend)
}

type SearchHit = {
  title?: string; url?: string; snippet?: string; summary?: string
  site_name?: string; site_icon?: string; date?: string
  image?: { originurl?: string; url?: string; thumbnail_url?: string }
}
async function dsSearch(s: Settings, body: Record<string, unknown>, signal: AbortSignal): Promise<SearchHit[]> {
  let res: Response | null = null
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await sleepMs(800)
    try {
      res = await fetchTimed('https://api.deepseek.com/v1/tools/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.apiKey}` },
        body: JSON.stringify(body),
      }, 20000, '联网搜索', signal)
    } catch (e) { if (signal.aborted || attempt === 1) throw e; continue }
    if (res.ok || !retryableStatus(res.status) || attempt === 1) break
  }
  res = res!
  if (!res.ok) throw new Error(
    res.status === 400 ? '搜索请求被拒（400，参数或内容审核）'
    : res.status === 401 ? 'API Key 无效（401）'
    : res.status === 402 ? 'DeepSeek 余额不足（402）'
    : res.status === 429 ? '搜索太频繁（429）'
    : `搜索服务返回 ${res.status}`)
  const data = await res.json().catch(() => null)
  return Array.isArray(data?.results) ? data.results : []
}
const IMAGE_INTENT = /(找|搜|来|给我|发|看看|显示).{0,10}(图片|照片|海报|壁纸|头像|表情包|插画)|(图片|壁纸|海报|表情包).{0,6}(给我|来几张|看看)/
function searchContextOf(hits: SearchHit[], kind: string): string {
  if (!hits.length) return '\n\n[联网搜索没有找到相关结果，请如实说明，并基于已有知识回答]'
  const lines = hits.map((h, i) =>
    `[${i + 1}] ${h.title ?? '（无标题）'}${h.site_name ? `（${h.site_name}）` : ''}${h.date ? ` ${h.date}` : ''}\n${(h.summary || h.snippet || '').slice(0, 600)}\n链接：${h.url ?? ''}`)
  return `\n\n[以下是${kind}的联网搜索结果，请基于这些结果回答，关键信息标注来源编号如 [1]，结果里没有的不要编造]\n${lines.join('\n\n')}`
}

type ChatEvents = {
  onDelta: (t: string) => void
  onReasoning?: (t: string) => void
  onToolEvent?: (active: boolean) => void
  onMeta?: (meta: { sources?: Source[]; serverToolCalls?: unknown; title?: string }) => void
}
function annotationsToSources(ann: any): Source[] {
  if (!Array.isArray(ann)) return []
  const out: Source[] = []
  for (const a of ann) {
    const c = a?.url_citation ?? a
    const url = c?.url ?? a?.url
    if (!url) continue
    let site = c?.site_name ?? c?.site
    if (!site) { try { site = new URL(url).hostname } catch { /* ignore */ } }
    out.push({ title: c?.title || url, url, site, icon: c?.site_icon ?? c?.icon })
  }
  return out.slice(0, 6)
}
// 官方格式：annotations 只有 url/title，站点名与图标在 server_tool_calls 的 sources/page 里，按 URL 合并；
// 模型搜了但没引用时，也把搜索来源展示出来，避免「开了联网却看不到来源」。
function sourcesFromToolCalls(stc: any, ann: any): Source[] {
  const byUrl = new Map<string, Source>()
  const add = (s: Source) => { if (s.url && !byUrl.has(s.url)) byUrl.set(s.url, s) }
  if (Array.isArray(stc)) {
    for (const step of stc) {
      for (const call of step?.calls ?? []) {
        for (const src of call?.sources ?? []) {
          if (!src?.url) continue
          let site = src.site_name ?? undefined
          if (!site) { try { site = new URL(src.url).hostname } catch { /* ignore */ } }
          add({ title: src.title || src.url, url: src.url, site, icon: src.site_icon ?? undefined, date: src.date ?? src.published_at ?? src.publish_time ?? src.publishedAt ?? undefined })
        }
        if (call?.page?.url) {
          let site: string | undefined
          try { site = new URL(call.page.url).hostname } catch { /* ignore */ }
          add({ title: call.page.title || call.page.url, url: call.page.url, site, date: call.page.date ?? call.page.published_at ?? call.page.publish_time ?? undefined })
        }
      }
    }
  }
  // 引用优先排前面，展示信息从搜索结果补
  const cited = annotationsToSources(ann).map(c => ({ ...byUrl.get(c.url), ...c, site: byUrl.get(c.url)?.site ?? c.site, icon: byUrl.get(c.url)?.icon ?? c.icon }))
  const rest = [...byUrl.values()].filter(s => !cited.some(c => c.url === s.url))
  return [...cited, ...rest].slice(0, 6)
}
// 演示模式本地回复：按场景自然应答，不机械复读；结尾适时引导填 Key
function demoReply(raw: string, turns: number): string {
  const t = raw.trim()
  const guide = '想让我真正回答，去「设置」填入 DeepSeek API Key 就好（platform.deepseek.com 申请，只保存在这台设备上）。'
  const pick = (arr: string[]) => arr[Math.abs([...t].reduce((a, c) => a + c.charCodeAt(0), turns)) % arr.length]
  if (!t) return pick([
    '我在呢。现在是演示模式，你可以先逛逛界面、试试语音和设置。' + guide,
    '收到附件啦。演示模式下我还看不了内容，' + guide,
  ])
  if (/^(你好|您好|hi|hello|嗨|早上好|晚上好|下午好)/i.test(t)) return pick([
    '你好呀，我是肥嘟嘟助手 🐹 现在是演示模式，先陪你熟悉一下界面。' + guide,
    '嗨！很高兴见到你。演示模式下我只能本地陪聊，填上 Key 就能认真回答问题了。',
    '你好！对话、语音、联网搜索、隐身模式都可以先点点看。' + guide,
  ])
  if (/你是谁|你叫什么|介绍一下你|什么助手/.test(t))
    return '我是肥嘟嘟助手，接口来自 DeepSeek。可以文字对话、语音聊天、联网搜索，还能看图片、读文件。现在开着演示模式，回复是本地模拟的；' + guide
  if (/能做什么|有什么功能|会什么|怎么用|帮助|help/i.test(t))
    return '我能陪你聊天答疑、写东西、看图读文件，也能语音对话、联网搜索查最新消息，隐身模式下聊完不保存。现在是演示模式，功能都可以先体验；' + guide
  if (/api ?key|密钥|怎么填|哪里申请|注册/i.test(t))
    return 'Key 在 platform.deepseek.com 注册后创建，复制回来到「设置」里点「直接粘贴剪贴板里的 Key」就行，保存后演示模式会自动关闭。Key 只保存在这台设备上，不会上传。'
  if (/天气|新闻|今天.*(发生|热点)|最新|搜索|查一下/.test(t))
    return '这类要查实时信息的问题，演示模式下我答不了——联网搜索需要先填 Key。填好后打开头像菜单里的「联网搜索」，我就能查了。'
  if (/语音|说话|打电话|朗读/.test(t))
    return '点输入框旁的麦克风可以语音输入，底部「语音」页能滑动接听和我通话，还能开口打断我。演示模式下语音不可用，' + guide
  if (/谢谢|感谢|辛苦了/.test(t)) return pick([
    '不客气，能帮上忙就好。' + guide,
    '嘿嘿，应该的。等你填上 Key，我能帮的就更多啦。',
  ])
  if (/再见|拜拜|晚安/.test(t)) return '拜拜，下次见！想正式开聊时记得去设置填 Key 哦。'
  if (/笑话|段子/.test(t)) return pick([
    '为什么袋鼠妈妈不怕冷？因为它自带一个育儿袋，走到哪都暖和。……演示模式的笑话库存有限，填 Key 后我能讲更好的。',
    '程序员去买菜，老板说一斤白菜三块。程序员说：那我买 1024 克。',
  ])
  if (/演示/.test(t))
    return '演示模式就是现在这样：不联网、本地模拟回复，方便你先体验界面。关掉它的方法是去设置填 API Key，保存后自动关闭。'
  return pick([
    `「${t.length > 30 ? t.slice(0, 30) + '…' : t}」——这个问题问得好，可惜演示模式下我只能本地陪聊，给不出真答案。` + guide,
    '嗯，我听到了。演示模式的我有点笨，只能陪你走走流程；' + guide,
    '这个问题值得认真回答，不过得先填上 Key 我才能真正动脑。去「设置」粘贴 DeepSeek API Key，保存后我们继续聊这个。',
    '收到！现在是演示模式，回复是模拟的。你可以先试试长按气泡、头像菜单和语音页，' + guide,
  ])
}
async function streamChat(
  history: Msg[], s: Settings, ev: ChatEvents, signal: AbortSignal,
  searchContext = '', opts: { voice?: boolean } = {},
): Promise<string> {
  if (s.demo || !s.apiKey) {
    const lastMsg = history[history.length - 1]
    const last = lastMsg?.content ?? ''
    const attNames = (lastMsg?.atts ?? []).map(a => `「${a.name}」`).join('、')
    const attLine = attNames
      ? `

收到附件 ${attNames}。${lastMsg?.atts?.some(a => a.text) ? '文本文件内容已读入。' : ''}${lastMsg?.atts?.some(a => a.kind === 'image') ? '演示模式不联网，填 Key 后图片会直接发给模型看。' : ''}`
      : ''
    const reply = demoReply(last, history.length) + attLine
    let out = ''
    for (const ch of reply) {
      if (signal.aborted) break
      out += ch; ev.onDelta(out)
      await new Promise(r => setTimeout(r, 4))
    }
    return out
  }
  const thinkingOn = s.thinking && !opts.voice
  // 联网工具官方文档要求使用 deepseek-flash；v4-pro 带 tools 会被拒（400），联网时自动切 flash
  const model = s.webSearch ? 'deepseek-flash' : s.model
  // 清洗历史：去掉空内容消息（失败占位等），避免参数被拒；server_tool_calls 只回传合法数组
  const clean = history.filter(m => m.content.trim() || (m.atts?.length ?? 0) > 0).slice(-20)
  while (clean.length && clean[0].role === 'assistant') clean.shift()
  // 注入当前日期时间：模型不知道今天日期时，会把几个月前的搜索结果当成最新消息
  const nowParts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: 'long', day: 'numeric',
    weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date())
  const ym = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: 'numeric' }).format(new Date())
  const freshness = s.webSearch
    ? `用户已开启联网搜索，必须遵守时效规则：1）凡涉及实时信息、新闻、价格、天气、赛事、人物与事件现状、版本更新等可能随时间变化的问题，必须先联网搜索再回答，禁止凭记忆回答；2）搜索词必须带上当前时间限定（如「${ym}」「最新」「今天」），优先采用最近 24 小时至 7 天内发布的信息；3）逐条核对搜索结果的发布日期，几个月前的旧信息不得当作最新消息陈述，如只能找到旧信息必须明确说明其日期，并再换带日期的搜索词补搜一次；4）回答中注明关键信息的日期（如「截至今天」「X月X日消息」），并引用来源；5）历史对话和旧搜索结果里的日期信息一律视为过期，不得沿用为现状。`
    : ''
  const messages = [
    { role: 'system', content: `你是 肥嘟嘟助手，一个简洁友好的中文 AI 助手。回答简明扼要，语音场景下更要口语化、短句。现在是北京时间${nowParts}，回答中涉及「今天/最近/最新」时以这个时间为准。${freshness}` },
    ...clean.map((m, i, arr) => ({
      role: m.role,
      content: m.role === 'user'
        ? modelContent(m, (searchContext && i === arr.length - 1 ? searchContext : '')
            + (s.webSearch && i === arr.length - 1
              ? `\n\n[系统提示：现在是北京时间${nowParts}。请先联网搜索再回答，搜索词带上「${ym}」等当前时间限定，优先最近 24 小时至 7 天的信息，核对每条结果的发布日期，旧信息要注明日期、不要当最新消息。]`
              : ''))
        : m.content,
      ...(m.role === 'assistant' && Array.isArray(m.serverToolCalls) && m.serverToolCalls.length
        ? { server_tool_calls: m.serverToolCalls } : {}),
    })),
  ]
  const makeBody = (withTools: boolean, withTitle = true): Record<string, unknown> => ({
    model, stream: true,
    thinking: { type: thinkingOn ? 'enabled' : 'disabled' },
    ...(withTools && s.webSearch ? { tools: [{ type: 'deepseek_web_search' }, { type: 'deepseek_read_url' }] } : {}),
    ...(withTitle ? { title: { enabled: true } } : {}),
    messages,
  })
  const doFetch = async (b: Record<string, unknown>): Promise<Response> => {
    // 连接超时 60 秒（深度思考/联网搜索首字慢，给足时间）；网络/429/5xx 自动重试 2 次，
    // 此时还没输出任何内容，重试不会重复生成。用户主动停止（signal）不重试。
    let lastErr: Error = new Error('对话接口连不上，请检查网络后再试')
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await sleepMs(attempt * 1000)
      if (signal.aborted) throw new Error('已停止')
      try {
        const r = await fetchTimed('https://api.deepseek.com/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.apiKey}` },
          body: JSON.stringify(b),
        }, 60000, '对话接口', signal)
        if (r.ok || !retryableStatus(r.status) || attempt === 2) return r
        lastErr = new Error(`DeepSeek 返回 ${r.status}，已自动重试仍未成功，请稍后再试`)
      } catch (e: any) {
        if (signal.aborted) throw e
        lastErr = e
      }
    }
    throw lastErr
  }
  const errText = async (r: Response) => {
    try {
      const j: any = await r.clone().json()
      const msg = j?.error?.message
      if (typeof msg === 'string' && msg) return msg.slice(0, 200)
    } catch { /* ignore */ }
    return ''
  }
  let res = await doFetch(makeBody(true))
  let downgradeNote = ''
  if (res.status === 400) {
    // 400 分步降级：先只去掉 title 扩展字段、保留联网工具重试，避免联网被无故丢掉；
    // 还不行再去掉工具保证能回答，并把服务端原因告诉用户。
    const why = await errText(res)
    const retry1 = await doFetch(makeBody(true, false))
    if (retry1.ok && retry1.body) {
      res = retry1
    } else {
      const retry2 = await doFetch(makeBody(false, false))
      if (retry2.ok && retry2.body) {
        downgradeNote = `（联网/扩展参数被服务端拒绝${why ? `：${why}` : ''}，已自动降级为普通回答）\n\n`
        res = retry2
      }
    }
  }
  if (!res.ok || !res.body) {
    const why = await errText(res)
    throw new Error(
      res.status === 400 ? `请求被拒（400）${why ? `：${why}` : '，参数错误或内容审核'}`
      : res.status === 401 ? 'API Key 无效（401），请到设置里重新粘贴保存正确的 Key'
      : res.status === 402 ? 'DeepSeek 余额不足（402），请去 platform.deepseek.com 充值'
      : res.status === 429 ? '请求太频繁（429），稍等一下再试'
      : `DeepSeek 返回 ${res.status}${why ? `：${why}` : ''}，请稍后再试`)
  }
  const reader = res.body.getReader(); const dec = new TextDecoder()
  let buf = '', out = downgradeNote, reasoning = ''
  if (out) ev.onDelta(out)
  for (;;) {
    // 流式空闲超时：45 秒没新数据判定连接已断（弱网假死），不再无限等；
    // 已生成的部分由 runReply 保留展示，通话不因单次断流掉线。
    let idleTimer = 0
    const chunk = await Promise.race([
      reader.read(),
      new Promise<never>((_, rej) => {
        idleTimer = window.setTimeout(() =>
          rej(new Error('连接中断（长时间无响应），已保留生成内容，请重试')), 45000)
      }),
    ]).catch(e => { try { reader.cancel() } catch { /* noop */ } throw e })
      .finally(() => window.clearTimeout(idleTimer))
    const { done, value } = chunk
    if (done) break
    buf += dec.decode(value, { stream: true })
    const lines = buf.split('\n'); buf = lines.pop() ?? ''
    for (const line of lines) {
      const t = line.trim()
      if (!t.startsWith('data:')) continue
      const data = t.slice(5).trim()
      if (data === '[DONE]') continue
      let chunk: any
      try { chunk = JSON.parse(data) } catch { continue }
      if (chunk.error) throw new Error(String(chunk.error.message ?? '生成失败，请重试').slice(0, 200))
      const choice = chunk.choices?.[0]
      if (chunk.server_tool_event || choice?.server_tool_event) ev.onToolEvent?.(true)
      const delta = choice?.delta ?? {}
      if (delta.reasoning_content) { reasoning += delta.reasoning_content; ev.onReasoning?.(reasoning) }
      if (delta.content) { ev.onToolEvent?.(false); out += delta.content; ev.onDelta(out) }
      const ann = chunk.annotations ?? choice?.annotations ?? delta.annotations
      const stc = delta.server_tool_calls ?? chunk.server_tool_calls ?? choice?.server_tool_calls
      const title = delta.title ?? chunk.title ?? choice?.title
      if (ann || stc || title)
        ev.onMeta?.({ sources: sourcesFromToolCalls(stc, ann), serverToolCalls: stc, title: typeof title === 'string' ? title : title?.title })
      const fr = choice?.finish_reason
      if (fr === 'content_filter') { out += '\n\n（回复被内容审核拦截）'; ev.onDelta(out) }
      else if (fr === 'insufficient_system_resource') throw new Error('DeepSeek 服务资源不足，请稍后重试')
      else if (fr === 'length') { out += '\n\n（回复达到长度上限被截断）'; ev.onDelta(out) }
    }
  }
  ev.onToolEvent?.(false)
  return out
}

// memo：打字时父组件重渲染不重新解析全部消息的 Markdown，避免输入不跟手
// 代码块：默认折叠（语言+行数），一键复制；点运行打开新页面呈现结果（不在气泡里内嵌）
const RUNNABLE = new Set(['html', 'htm', 'css', 'js', 'javascript', 'ts', 'typescript'])
type DownloadFormat = 'txt' | 'html'
// 下载产物按生成的东西命名：优先取页面标题/一级标题，其次回复里的名称、代码首行注释或函数名
function artifactName(code: string, hint?: string) {
  const clean = (v?: string) => (v ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^[#>*\-\s]+/, '')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[。.!！?？:：,，;；]+$/, '')
    .slice(0, 40)
    .trim()
  const quoted = (v?: string) => v?.match(/[《「“"]([^》」”"]{2,30})[》」”"]/)?.[1]
  const title = code.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]
  const h1 = code.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
  const comment = code.match(/^\s*(?:\/\/|#|\/\*|<!--)\s*([^\n*]{2,40})/)?.[1]
  const fn = code.match(/(?:function|class|const|def)\s+([A-Za-z_$][\w$]*)/)?.[1]
  const name = clean(title) || clean(h1) || clean(quoted(hint)) || clean(hint) || clean(comment) || clean(fn)
  return name && !/^(html|css|javascript|js|typescript|ts|text|代码|示例|标题示例)$/i.test(name) ? name : '代码产物'
}
function downloadArtifact(code: string, language: string, format: DownloadFormat, nameHint?: string) {
  const isHtml = format === 'html'
  const content = !isHtml ? code
    : language === 'html' || language === 'htm'
      ? (/<html[\s>]/i.test(code) ? code : `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${code}</body></html>`)
      : language === 'css'
        ? `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${code}</style></head><body><h1>标题示例</h1><p>这是一段示例文字，用来预览 CSS 效果。</p><button>按钮示例</button></body></html>`
        : `<!doctype html><html><head><meta charset="utf-8"></head><body><script>${code.replace(/<\/script>/gi, '<\\/script>')}<\/script></body></html>`
  const blob = new Blob([content], { type: isHtml ? 'text/html;charset=utf-8' : 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  const filename = `${artifactName(code, nameHint)}.${format}`
  a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  playSfx('download'); muteNextToastSound = true
  toast(`已下载 ${filename}`)
}
function CodeBlock({ lang, code, nameHint }: { lang: string; code: string; nameHint?: string }) {
  const [open, setOpen] = useState(false)
  const [runDoc, setRunDoc] = useState<string | null>(null)
  const [logs, setLogs] = useState<string[]>([])
  const [askFormat, setAskFormat] = useState(false)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const language = (lang || 'text').toLowerCase()
  const lines = code.replace(/\n$/, '').split('\n').length
  const runnable = RUNNABLE.has(language)
  useEffect(() => {
    if (!runDoc) return
    const onMsg = (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow) return
      if (e.data?.__feitutuLog) setLogs(prev => [...prev.slice(-49), String(e.data.__feitutuLog)])
    }
    window.addEventListener('message', onMsg)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setAskFormat(open => { if (!open) setRunDoc(null); return false })
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('message', onMsg); window.removeEventListener('keydown', onKey) }
  }, [runDoc])
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); toast('代码已复制') }
    catch { toast('复制失败', { description: '当前设备不支持剪贴板，请展开后长按选择复制' }) }
  }
  const run = () => {
    setLogs([])
    const hook = `<script>['log','info','warn','error'].forEach(k=>{const o=console[k];console[k]=(...a)=>{parent.postMessage({__feitutuLog:a.map(x=>{try{return typeof x==='object'?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(' ')},'*');o(...a)}});window.onerror=m=>parent.postMessage({__feitutuLog:'错误：'+m},'*')<\/script>`
    const doc = language === 'html' || language === 'htm'
      ? (/<html[\s>]/i.test(code) ? code.replace(/<head([^>]*)>/i, `<head$1>${hook}`) : `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${hook}</head><body>${code}</body></html>`)
      : language === 'css'
        ? `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${hook}<style>${code}</style></head><body><h1>标题示例</h1><p>这是一段示例文字，用来预览 CSS 效果。</p><button>按钮示例</button></body></html>`
        : `<!doctype html><html><head><meta charset="utf-8">${hook}</head><body><script>${code.replace(/<\/script>/gi, '<\\/script>')}<\/script></body></html>`
    setRunDoc(doc)
  }
  const download = () => setAskFormat(true)
  const pickFormat = (f: DownloadFormat) => {
    setAskFormat(false); downloadArtifact(code, language, f, nameHint)
  }
  const btn = 'flex h-8 items-center gap-1 rounded-full bg-black/5 px-3 text-[12px] font-medium dark:bg-white/10'
  return (
    <div className="my-1.5 overflow-hidden rounded-2xl bg-black/[0.04] dark:bg-white/[0.06]" data-code-block={language}>
      <div className="flex items-center gap-2 px-3 py-2">
        <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[12px] font-medium opacity-70">
          <ChevronDown className={`size-3.5 shrink-0 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden />
          <span className="truncate">{language} 代码 · {lines} 行{open ? '' : '（已折叠）'}</span>
        </button>
        <button type="button" className={btn} onClick={copy} aria-label="复制代码"><Copy className="size-3.5" />复制</button>
        {runnable
          ? <button type="button" className={btn} onClick={run} aria-label="运行代码"><Play className="size-3.5" />运行</button>
          : <span className="shrink-0 text-[11px] opacity-40">不可运行</span>}
      </div>
      {open && (
        <pre className="max-h-80 overflow-auto overscroll-contain px-3 pb-3 font-mono text-[12.5px] leading-relaxed whitespace-pre">{code.replace(/\n$/, '')}</pre>
      )}
      {runDoc && createPortal(
        <div className="fixed inset-0 z-[100] flex flex-col bg-[#f2f2f7] text-black dark:bg-black dark:text-white"
          role="dialog" aria-modal="true" aria-label="代码运行结果" data-code-run-page="">
          <div className="mx-auto flex h-full w-full max-w-3xl flex-col">
            <div className="flex items-center gap-3 px-4 pt-[calc(var(--sat,0px)+0.75rem)] pb-3">
              <span className="min-w-0 flex-1 truncate text-left text-[16px] font-semibold">运行结果 · {language}</span>
              <Btn size="md" aria-label="下载产物" icon={<Download />} onClick={download}
                className="relative z-10 isolate m-1 w-10 shrink-0 rounded-full px-0" />
              <Btn size="md" aria-label="关闭运行结果" icon={<X />} onClick={() => setRunDoc(null)}
                className="relative z-10 isolate m-1 w-10 shrink-0 rounded-full px-0" />
            </div>
            <iframe ref={frameRef} title="代码运行预览" sandbox="allow-scripts" srcDoc={runDoc}
              className="min-h-0 w-full flex-1 bg-white sm:rounded-t-2xl" />
            {logs.length > 0 && (
              <pre className="max-h-40 shrink-0 overflow-auto overscroll-contain bg-black/90 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] font-mono text-[12.5px] leading-relaxed text-green-300 whitespace-pre-wrap">{logs.join('\n')}</pre>
            )}
            {askFormat && (
              <div className="download-backdrop fixed inset-0 z-10 grid place-items-center bg-black/35 px-6" role="dialog" aria-modal="true" aria-label="选择下载格式" data-download-format-dialog=""
                onClick={e => { if (e.target === e.currentTarget) setAskFormat(false) }}>
                <GlassCard className="download-dialog relative w-full max-w-sm rounded-[28px] p-5">
                  <Btn size="md" aria-label="关闭" icon={<X />} onClick={() => setAskFormat(false)}
                    className="absolute top-3 right-3 z-10 isolate m-1 w-10 shrink-0 rounded-full px-0" />
                  <p className="pr-12 text-[17px] font-semibold">选择下载格式</p>
                  <p className="mt-1.5 pr-12 text-sm leading-relaxed opacity-60">请选择要下载的格式。</p>
                  <div className="mt-4 flex gap-3">
                    <Btn size="lg" className="flex-1" onClick={() => pickFormat('txt')}>TXT 格式</Btn>
                    <Btn size="lg" material="tinted" className="flex-1 bg-[#0b84ff] text-white" onClick={() => pickFormat('html')}>HTML 格式</Btn>
                  </div>
                </GlassCard>
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}

const Md = memo(function Md({ text }: { text: string }) {
  const inline = (s: string, k: number) => (
    <span key={k}>{s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) =>
      p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong>
      : p.startsWith('`') ? <code key={i} className="rounded bg-black/10 dark:bg-white/15 px-1 text-[13px]">{p.slice(1, -1)}</code>
      : p)}</span>
  )
  // 切分代码围栏（流式未闭合的围栏也按代码块处理，默认折叠不撑爆气泡）
  const parts: ({ kind: 'text'; text: string } | { kind: 'code'; lang: string; code: string })[] = []
  const fence = /```([^\n`]*)\n?([\s\S]*?)(?:```|$)/g
  let last = 0, m: RegExpExecArray | null
  while ((m = fence.exec(text))) {
    if (m.index > last) parts.push({ kind: 'text', text: text.slice(last, m.index) })
    parts.push({ kind: 'code', lang: m[1].trim().split(/\s+/)[0] ?? '', code: m[2] })
    last = m.index + m[0].length
    if (last >= text.length) break
  }
  if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) })
  return (
    <div className="space-y-1 text-[16px] leading-[1.35] break-words">
      {parts.map((part, pi) => part.kind === 'code'
        ? <CodeBlock key={pi} lang={part.lang} code={part.code}
            nameHint={parts.slice(0, pi).filter(x => x.kind === 'text').map(x => x.text).join('\n').split('\n').map(x => x.trim()).filter(Boolean).pop()} />
        : part.text.split('\n').map((line, i) => {
            if (/^#{1,3}\s/.test(line)) return <p key={`${pi}-${i}`} className="font-semibold">{inline(line.replace(/^#+\s/, ''), i)}</p>
            if (/^[-*]\s/.test(line)) return <p key={`${pi}-${i}`} className="pl-4 -indent-3">• {inline(line.slice(2), i)}</p>
            return line.trim() ? <p key={`${pi}-${i}`}>{inline(line, i)}</p> : null
          }))}
    </div>
  )
})



// 思考过程展示：思考中呼吸点+计时，折叠/展开顺滑，展开后限高内滚动不撑爆气泡
function ReasoningBlock({ text, streaming }: { text: string; streaming: boolean }) {
  const [open, setOpen] = useState(false)
  const [secs, setSecs] = useState(0)
  const startRef = useRef(Date.now())
  useEffect(() => {
    if (!streaming) return
    const id = window.setInterval(() => setSecs(Math.floor((Date.now() - startRef.current) / 1000)), 250)
    return () => window.clearInterval(id)
  }, [streaming])
  return (
    <div className="mb-1.5" data-reasoning="">
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)}
        className="flex w-full items-center gap-1.5 rounded-xl py-0.5 text-left text-[12px] font-medium opacity-60 transition-opacity hover:opacity-90"
        style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation' }}>
        <Brain className="size-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate">
          {streaming ? <>思考中<span className="typing-dots ml-1 align-middle" aria-hidden><i /><i /><i /></span></> : '思考过程'}
          {secs > 0 && <span className="ml-1.5 tabular-nums opacity-70">{secs}s</span>}
        </span>
        <span className="shrink-0">{open ? '收起' : '展开'}</span>
        <ChevronDown className={`size-3.5 shrink-0 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      <div className="grid transition-[grid-template-rows] duration-300 ease-out"
        style={{ gridTemplateRows: open ? '1fr' : '0fr' }}>
        <div className="min-h-0 overflow-hidden">
          <p className="mt-1 max-h-48 overflow-y-auto overscroll-contain whitespace-pre-wrap break-words border-l-2 border-current/15 pl-2.5 text-[13px] leading-relaxed opacity-55">
            {text}
          </p>
        </div>
      </div>
    </div>
  )
}

// 联网来源：默认折叠不占屏，点「来源 · N 条」平滑展开/收起
function SourcesBlock({ sources }: { sources: Source[] }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-1.5 select-none" data-search-sources=""
      style={{ WebkitUserSelect: 'none', WebkitTouchCallout: 'none' } as any}
      onContextMenu={e => e.preventDefault()}>
      <button type="button" aria-expanded={open} aria-label={open ? '收起来源' : '展开来源'}
        onClick={() => setOpen(o => !o)}
        className="flex w-full items-center gap-1.5 rounded-xl py-1 text-left text-[12px] font-medium opacity-55 transition-opacity hover:opacity-90"
        style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation' }}>
        <Globe className="size-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate">来源 · {sources.length} 条</span>
        <span className="shrink-0">{open ? '收起' : '展开'}</span>
        <ChevronDown className={`size-3.5 shrink-0 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      <div className="grid transition-[grid-template-rows] duration-300 ease-out"
        style={{ gridTemplateRows: open ? '1fr' : '0fr' }}>
        <div className="min-h-0 overflow-hidden">
          <div className="space-y-1 pt-1">
            {sources.map((src, k) => (
              <a key={k} href={src.url} target="_blank" rel="noreferrer" draggable={false} tabIndex={open ? undefined : -1}
                className="flex items-center gap-2 rounded-2xl bg-white/60 px-3 py-2 text-[13px] shadow-sm backdrop-blur-md dark:bg-white/10">
                {src.icon
                  ? <img src={src.icon} alt="" className="size-4 shrink-0 rounded" loading="lazy" />
                  : <Globe className="size-4 shrink-0 opacity-50" />}
                <span className="min-w-0 flex-1 truncate">{src.title}</span>
                {(src.date || src.site) && <span className="shrink-0 text-[11px] opacity-45">{[src.date, src.site].filter(Boolean).join(' · ')}</span>}
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function PrivacyText() {
  const h = 'mt-5 text-[15px] font-semibold'
  const t = 'mt-1.5 text-[14px] leading-relaxed opacity-75'
  return (
    <div className="text-left">
      <p className="text-[13px] leading-relaxed opacity-50">更新日期：2026 年 12 月 29 日<br />生效日期：2026 年 12 月 29 日</p>
      <p className={t}>欢迎使用肥嘟嘟助手（以下简称「本应用」）。在使用本应用前，请仔细阅读本协议。点击「同意并继续」即表示你已阅读并同意本协议的全部内容；如不同意，请勿使用本应用。</p>
      <h3 className={h}>一、信息保存</h3>
      <p className={t}>本应用没有自有服务器，不收集、不上传你的个人信息。你的 DeepSeek API Key、对话记录与偏好设置仅保存在这台设备上，由你自行管理；删除对话、清空 API Key 或卸载本应用即可清除相应数据。</p>
      <h3 className={h}>二、第三方服务</h3>
      <p className={t}>本应用的对话、语音识别与朗读、联网搜索等能力由 DeepSeek 官方接口提供，接口来自 DeepSeek。你发送的消息、语音与附件将直连 DeepSeek 进行处理，并适用 DeepSeek 的服务条款与隐私政策。开启联网搜索时，检索由 DeepSeek 服务端执行。</p>
      <h3 className={h}>三、设备权限</h3>
      <p className={t}>本应用仅在你主动使用相应功能时申请权限：语音功能使用麦克风；添加附件时访问相册、相机或文件；粘贴 API Key 时读取剪贴板。你可随时在系统设置中关闭这些权限，关闭后仅影响对应功能。</p>
      <h3 className={h}>四、隐身模式</h3>
      <p className={t}>开启隐身模式后，该次对话不会保存到本机历史记录，切换或退出后即消失。</p>
      <h3 className={h}>五、使用规范</h3>
      <p className={t}>AI 生成内容可能存在不准确之处，仅供参考，不构成专业建议。你应合法使用本应用，不得利用本应用从事违法违规活动；因使用生成内容产生的后果由你自行承担。</p>
      <h3 className={h}>六、协议更新</h3>
      <p className={t}>本协议如有重大变更，我们会在应用内重新向你说明并征得同意。</p>
      <p className="mt-6 text-center text-[13px] opacity-50">© 树洞开发组 版权所有 · 接口来自 DeepSeek</p>
    </div>
  )
}

// 全局错误边界：某一页渲染崩溃时显示可恢复提示，绝不整页白屏（微信等旧内核兜底）
export class ErrorBoundary extends Component<
  { children: ReactNode; onBack?: () => void },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(err: unknown) { console.error('[肥嘟嘟助手] 页面渲染异常', err) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center text-neutral-900 dark:text-white">
        <p className="text-[17px] font-semibold">这个页面显示异常</p>
        <p className="max-w-sm text-sm leading-relaxed opacity-60">
          当前环境对部分功能支持不完整，已为你拦住异常，其它页面仍可正常使用。
        </p>
        <div className="mt-2 flex gap-3">
          <button className="rounded-full bg-black/5 px-5 py-2.5 text-[15px] font-medium dark:bg-white/10"
            onClick={() => { this.setState({ failed: false }); this.props.onBack?.() }}>
            返回对话
          </button>
          <button className="rounded-full bg-[#0b84ff] px-5 py-2.5 text-[15px] font-medium text-white"
            onClick={() => window.location.reload()}>
            重新加载
          </button>
        </div>
      </div>
    )
  }
}

export default function App() {
  const [page, setPage] = useState<Page>('chat')
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [convs, setConvs] = useState<Conv[]>(loadConvs)
  const [activeId, setActiveId] = useState<string>(() =>
    localStorage.getItem(LS.active) ?? '')
  const [drawerState, setDrawerState] = useState<'closed' | 'open' | 'closing'>('closed')
  const drawer = drawerState !== 'closed'
  const drawerTimer = useRef<number | undefined>(undefined)
  const openDrawer = useCallback(() => {
    window.clearTimeout(drawerTimer.current)
    setDrawerState('open')
  }, [])
  const closeDrawer = useCallback(() => {
    setDrawerState(st => {
      if (st !== 'open') return st
      window.clearTimeout(drawerTimer.current)
      drawerTimer.current = window.setTimeout(() => setDrawerState('closed'), 280)
      return 'closing'
    })
  }, [])
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia('(min-width: 768px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const on = () => setIsDesktop(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const [hasInput, setHasInput] = useState(false) // 原生非受控输入框：只记有无文字，不回写值，拼音组合不被打断
  const [busy, setBusy] = useState(false)
  const [searching, setSearching] = useState(false)
  const [listening, setListening] = useState(false)
  const [installEvt, setInstallEvt] = useState<any>(null)
  const [agreed, setAgreed] = useState(() => { try { return localStorage.getItem(PRIVACY_KEY) === '1' } catch { return false } })
  const [declined, setDeclined] = useState(false)
  const [showPrivacy, setShowPrivacy] = useState(false)
  const [standaloneApp, setStandaloneApp] = useState(() => isStandalone() || wasInstalled())
  const [showInstallBubble, setShowInstallBubble] = useState(false)
  const [showInstallSteps, setShowInstallSteps] = useState(false)
  const [incognito, setIncognito] = useState(false)
  const [incogMsgs, setIncogMsgs] = useState<Msg[]>([])
  const [attachments, setAttachments] = useState<Att[]>([])
  const [album, setAlbum] = useState<{ imgs: ImgHit[]; idx: number } | null>(null)
  const albumTouchX = useRef<number | null>(null)
  useEffect(() => {
    if (!album) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAlbum(null)
      else if (e.key === 'ArrowRight') setAlbum(a => a && ({ ...a, idx: (a.idx + 1) % a.imgs.length }))
      else if (e.key === 'ArrowLeft') setAlbum(a => a && ({ ...a, idx: (a.idx - 1 + a.imgs.length) % a.imgs.length }))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [album])
  const [bubbleMenu, setBubbleMenu] = useState<{ idx: number; top: number; bottom: number; left: number; right: number } | null>(null)
  const [modelMenu, setModelMenu] = useState<{ top: number; centerX: number } | null>(null)
  const [pressingIdx, setPressingIdx] = useState<number | null>(null)
  const [selectText, setSelectText] = useState<string | null>(null)
  const [kbOpen, setKbOpen] = useState(false)
  const [awayFromBottom, setAwayFromBottom] = useState(false)
  const [hasNewBelow, setHasNewBelow] = useState(false)
  const nearBottomRef = useRef(true)
  const prevMsgCountRef = useRef(0)
  const abortRef = useRef<AbortController | null>(null)
  const recRef = useRef<any>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const imgInputRef = useRef<HTMLInputElement>(null)
  const camInputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const pressRef = useRef<{ timer: number; x: number; y: number; fired: boolean } | null>(null)
  const suppressClickUntil = useRef(0)
  const composingRef = useRef(false) // 中文拼音组合中：仅用于拦截回车发送，绝不拦截 onChange（拦截会让受控值冻结、打不进字）
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const resizeInput = useCallback(() => {
    const el = inputRef.current; if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`
  }, [])
  // 语音识别等外部写入：直接写原生输入框 DOM，不走受控回写
  const setInput = useCallback((v: string) => {
    const el = inputRef.current
    if (el) { el.value = v; resizeInput() }
    setHasInput(v.trim().length > 0)
  }, [resizeInput])
  const voiceStageRef = useRef<'recording' | 'transcribing' | null>(null)
  const voiceCancelRef = useRef(false)

  const openBubbleMenu = useCallback((idx: number, el: HTMLElement) => {
    playSfx('pop')
    // 长按只针对气泡正文：清掉系统可能已选中的下方来源/图片，复制与选择文本也只含正文
    try { window.getSelection()?.removeAllRanges() } catch { /* noop */ }
    const r = el.getBoundingClientRect()
    setBubbleMenu({ idx, top: r.top, bottom: r.bottom, left: r.left, right: r.right })
  }, [])
  const cancelPress = useCallback(() => {
    if (pressRef.current) window.clearTimeout(pressRef.current.timer)
    pressRef.current = null
    setPressingIdx(null)
  }, [])
  const startPress = useCallback((idx: number, el: HTMLElement, x: number, y: number) => {
    cancelPress()
    try { window.getSelection()?.removeAllRanges() } catch { /* noop */ }
    setPressingIdx(idx)
    const timer = window.setTimeout(() => {
      if (pressRef.current) pressRef.current.fired = true
      suppressClickUntil.current = Date.now() + 1200
      try { navigator.vibrate?.(12) } catch { /* 不支持震动 */ }
      openBubbleMenu(idx, el)
    }, 450)
    pressRef.current = { timer, x, y, fired: false }
  }, [cancelPress, openBubbleMenu])
  const movePress = useCallback((x: number, y: number) => {
    const p = pressRef.current
    if (p && !p.fired && Math.hypot(x - p.x, y - p.y) > 10) cancelPress()
  }, [cancelPress])
  const endPress = useCallback(() => {
    if (pressRef.current?.fired) suppressClickUntil.current = Date.now() + 1200
    cancelPress()
  }, [cancelPress])
  const selectRef = useRef<HTMLDivElement>(null)
  const settingsRef = useRef(settings); settingsRef.current = settings
  const convsRef = useRef(convs); convsRef.current = convs
  const activeRef = useRef(activeId); activeRef.current = activeId
  const incognitoRef = useRef(incognito); incognitoRef.current = incognito
  const incogRef = useRef(incogMsgs); incogRef.current = incogMsgs

  // 长按气泡时禁止系统文本选择（否则移动端会选中下方「来源」并弹系统复制菜单，
  // 与自定义长按菜单冲突）；「选择文本」弹窗内不受影响，仍可正常选择复制。
  useEffect(() => {
    const onSelectStart = (e: Event) => {
      const t = e.target as Element | null
      if (t && typeof t.closest === 'function' &&
        t.closest('.bubble, [data-search-sources], [data-search-images]')) {
        e.preventDefault()
        try { window.getSelection()?.removeAllRanges() } catch { /* noop */ }
      }
    }
    document.addEventListener('selectstart', onSelectStart)
    return () => document.removeEventListener('selectstart', onSelectStart)
  }, [])
  useEffect(() => {
    if (!bubbleMenu) return
    const close = () => setBubbleMenu(null)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('resize', close)
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('resize', close); window.removeEventListener('keydown', onKey) }
  }, [bubbleMenu])

  const active = convs.find(c => c.id === activeId) ?? convs[0]
  const msgs = incognito ? incogMsgs : (active?.msgs ?? [])

  useEffect(() => { localStorage.setItem(LS.set, JSON.stringify(settings)) }, [settings])
  useEffect(() => { setSfxEnabled(settings.sfx) }, [settings.sfx])
  // 全局交互音效：按钮点击/页签切换/开关切换（data-sfx="off" 的按钮自带专属音，跳过）
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Element | null
      if (!t || typeof t.closest !== 'function') return
      if (t.closest('[data-sfx="off"]')) return
      const sw = t.closest('[role="switch"]')
      if (sw) { playSfx(sw.getAttribute('aria-checked') === 'true' ? 'toggleOff' : 'toggleOn'); return }
      const tab = t.closest('[role="radio"], [role="tab"]')
      if (tab) { if (tab.getAttribute('aria-checked') !== 'true') playSfx('tab'); return }
      if (t.closest('[role="slider"]')) { playSfx('tap'); return }
      const btn = t.closest('button, [role="menuitem"], [role="menuitemradio"], [role="option"], a[href]')
      if (btn && !(btn as HTMLButtonElement).disabled) playSfx('tap')
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => window.removeEventListener('pointerdown', onPointerDown, true)
  }, [])
  useEffect(() => {
    try { localStorage.setItem(LS.convs, JSON.stringify(convs.slice(0, 100))) }
    catch { /* 图片附件可能超配额，忽略本次保存 */ }
  }, [convs])
  useEffect(() => {
    if (selectText !== null && selectRef.current) {
      const range = document.createRange()
      range.selectNodeContents(selectRef.current)
      const sel = window.getSelection()
      sel?.removeAllRanges(); sel?.addRange(range)
    }
  }, [selectText])
  useEffect(() => { if (active) localStorage.setItem(LS.active, active.id) }, [active?.id])
  useEffect(() => {
    // theme-color 跟随实际深浅色：iOS PWA 状态栏底色与应用顶栏一致，不互相干扰
    const applyDark = (dark: boolean) => {
      document.documentElement.classList.toggle('dark', dark)
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#000000' : '#ffffff'))
    }
    if (!settings.autoDark) {
      applyDark(settings.dark)
      return
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => applyDark(mq.matches)
    apply()
    mq.addEventListener?.('change', apply)
    return () => mq.removeEventListener?.('change', apply)
  }, [settings.dark, settings.autoDark])
  // 框架高度跟随视觉视口：手机键盘弹起时整体收缩，输入栏贴键盘上方。
  // 键盘开合检测：以无键盘时的视口高度为基准（宽度变化=旋转时重置），
  // 当前视觉高度比基准矮 120px 以上即键盘弹起——兼容 Android
  // interactive-widget=resizes-content（布局视口同步收缩）与 iOS
  // resizes-visual（只有视觉视口收缩）两种行为。
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    let baseH = vv.height
    let baseW = vv.width
    const apply = () => {
      if (Math.abs(vv.width - baseW) > 1) { baseW = vv.width; baseH = vv.height }
      if (vv.height > baseH) baseH = vv.height
      document.documentElement.style.setProperty('--app-h', `${vv.height}px`)
      const kb = baseH - vv.height > 120
      setKbOpen(kb)
      document.documentElement.classList.toggle('kb-open', kb)
      if (nearBottomRef.current)
        scrollRef.current?.scrollTo({ top: 1e9 })
    }
    apply()
    vv.addEventListener('resize', apply)
    vv.addEventListener('scroll', apply)
    return () => {
      vv.removeEventListener('resize', apply)
      vv.removeEventListener('scroll', apply)
    }
  }, [])
  useEffect(() => {
    const grew = msgs.length > prevMsgCountRef.current
    prevMsgCountRef.current = msgs.length
    if (nearBottomRef.current) {
      scrollRef.current?.scrollTo({ top: 1e9, behavior: 'smooth' })
      setHasNewBelow(false)
    } else if (grew && page === 'chat') {
      setHasNewBelow(true)
    }
  }, [msgs, page, activeId])
  // 切换对话/页面时回到最新消息
  useEffect(() => {
    nearBottomRef.current = true
    setAwayFromBottom(false); setHasNewBelow(false)
    prevMsgCountRef.current = msgs.length
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: 1e9 }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, activeId, incognito])
  const onMsgScroll = useCallback(() => {
    if (bubbleMenu) setBubbleMenu(null)
    const el = scrollRef.current
    if (!el) return
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight
    nearBottomRef.current = dist < 120
    setAwayFromBottom(dist > 300)
    if (dist < 120) setHasNewBelow(false)
  }, [bubbleMenu])
  const scrollToBottom = useCallback(() => {
    nearBottomRef.current = true
    setAwayFromBottom(false); setHasNewBelow(false)
    scrollRef.current?.scrollTo({ top: 1e9, behavior: 'smooth' })
  }, [])
  useEffect(() => {
    const onBip = (e: any) => {
      e.preventDefault(); setInstallEvt(e)
      // 浏览器重新给出安装提示说明当前未安装（如已卸载）：清除旧标记，应用组恢复
      if (!isStandalone() && wasInstalled()) { clearInstalled(); setStandaloneApp(false) }
    }
    const onInstalled = () => { markInstalled(); setStandaloneApp(true); setInstallEvt(null); toast('已添加到桌面', { description: '以后从桌面图标打开 肥嘟嘟助手' }) }
    if (isStandalone()) markInstalled()
    void checkRelatedInstalled().then(ok => { if (ok) { markInstalled(); setStandaloneApp(true) } })
    window.addEventListener('beforeinstallprompt', onBip)
    window.addEventListener('appinstalled', onInstalled)
    if ('serviceWorker' in navigator) {
      // 不走 HTTP 缓存拿 SW 脚本并主动查更新，避免微信等环境缓存旧版页面一直不更新
      navigator.serviceWorker.register('service-worker.js', { updateViaCache: 'none' })
        .then(reg => reg.update())
        .catch(() => {})
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', onBip)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  useEffect(() => {
    const onInstalled2 = () => { markInstalled(); setStandaloneApp(true); setShowInstallBubble(false) }
    window.addEventListener('appinstalled', onInstalled2)
    return () => window.removeEventListener('appinstalled', onInstalled2)
  }, [])
  useEffect(() => {
    if (!agreed || standaloneApp || inExtension) return
    let dismissedAt = 0
    try { dismissedAt = Number(localStorage.getItem(INSTALL_DISMISS_KEY) ?? 0) } catch { /* ignore */ }
    if (Date.now() - dismissedAt < INSTALL_QUIET_MS) return
    const t = window.setTimeout(() => setShowInstallBubble(true), 2500)
    return () => window.clearTimeout(t)
  }, [agreed, standaloneApp])
  const dismissInstallBubble = () => {
    setShowInstallBubble(false)
    try { localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now())) } catch { /* ignore */ }
  }
  const tapInstallBubble = async () => {
    if (installEvt) {
      installEvt.prompt()
      const choice = await installEvt.userChoice.catch(() => null)
      if (choice?.outcome === 'accepted') { setShowInstallBubble(false); toast('正在安装 肥嘟嘟助手') }
      else dismissInstallBubble()
    } else {
      setShowInstallSteps(true)
    }
  }

  useEffect(() => {
    if (!modelMenu) return
    const close = () => setModelMenu(null)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('resize', close)
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('resize', close); window.removeEventListener('keydown', onKey) }
  }, [modelMenu])

  const switchModel = useCallback((model: string) => {
    setModelMenu(null)
    if (model === settingsRef.current.model) return
    setSettings(s => ({ ...s, model }))
    toast('已切换模型', {
      description: settingsRef.current.demo
        ? `正在使用 ${model}（演示模式不联网，关闭演示后生效）`
        : settingsRef.current.webSearch && model !== 'deepseek-flash'
          ? `正在使用 ${model}；联网搜索时官方只支持 deepseek-flash，联网回答会自动用 flash`
          : `正在使用 ${model}`,
    })
  }, [])

  const patch = useCallback((p: Partial<Settings>) => {
    setSettings(s => {
      if (p.webSearch === true && s.demo) {
        toast('演示模式下联网搜索不可用', { description: '请先关闭演示模式并填写 API Key' })
        return s
      }
      if (p.webSearch === true && !s.apiKey) {
        toast('先填 API Key 才能联网搜索', { description: '搜索与对话共用同一个 DeepSeek Key' })
        return s
      }
      if (p.demo === true && !s.demo)
        toast('正在使用演示模式', { description: '本地模拟回复，不联网。填入 DeepSeek API Key 后可关闭演示模式', duration: 4000 })
      if (p.demo === false && s.demo && s.apiKey)
        toast('已退出演示模式', { description: `正在使用 ${s.model}` })
      return { ...s, ...p }
    })
  }, [])

  const updateConv = useCallback((id: string, fn: (c: Conv) => Conv) => {
    setConvs(cs => cs.map(c => (c.id === id ? fn(c) : c)))
  }, [])

  const newConv = useCallback(() => {
    const active = convsRef.current.find(c => c.id === activeRef.current) ?? convsRef.current[0]
    const alreadyNew = incognitoRef.current ? incogRef.current.length === 0 : (active?.msgs.length ?? 0) === 0
    if (alreadyNew) {
      setPage('chat'); closeDrawer()
      toast('您当前已经在新对话里面了')
      return
    }
    if (incognitoRef.current) { setIncognito(false); setIncogMsgs([]) }
    const now = Date.now()
    const c: Conv = { id: uid(), title: '新对话', createdAt: now, updatedAt: now, msgs: [] }
    setConvs(cs => [c, ...cs])
    setActiveId(c.id); setPage('chat'); closeDrawer()
  }, [closeDrawer])

  const toggleIncognito = useCallback(() => {
    if (incognitoRef.current) {
      setIncognito(false); setIncogMsgs([])
      toast('已退出隐身模式', { description: '隐身期间的对话已清除，不会保存' })
    } else {
      setIncognito(true); setIncogMsgs([])
      toast('隐身模式已开启', { description: '这个对话不会保存，切换或刷新后消失' })
    }
  }, [])

  const toggleAutoSpeak = useCallback(() => {
    const next = !settingsRef.current.autoSpeak
    patch({ autoSpeak: next })
    if (!next) stopSpeak()
    toast(next ? '语音播报已开启' : '语音播报已关闭', {
      description: next ? '助手的每一句回复都会自动播放' : '回复不再自动播放，仍可手动朗读',
    })
  }, [patch])

  const deleteConvs = useCallback((ids: string[]) => {
    if (!ids.length) return
    const idSet = new Set(ids)
    setConvs(cs => {
      const rest = cs.filter(c => !idSet.has(c.id))
      if (!rest.length) {
        const now = Date.now()
        const c: Conv = { id: uid(), title: '新对话', createdAt: now, updatedAt: now, msgs: [] }
        setActiveId(c.id)
        return [c]
      }
      if (idSet.has(activeRef.current)) setActiveId(rest[0].id)
      return rest
    })
    toast(ids.length > 1 ? `已删除 ${ids.length} 个对话` : '对话已删除')
  }, [])

  const deleteMsg = useCallback((idx: number) => {
    if (incognitoRef.current) setIncogMsgs(ms => ms.filter((_, i) => i !== idx))
    else {
      const convId = (convsRef.current.find(c => c.id === activeRef.current) ?? convsRef.current[0]).id
      updateConv(convId, c => ({ ...c, msgs: c.msgs.filter((_, i) => i !== idx), updatedAt: Date.now() }))
    }
    toast('已删除这条消息')
  }, [])
  // 分享 = 导出 txt 文档：文件名「对话标题+时间」，网页版与插件版同一逻辑
  const shareConv = useCallback((c: Conv) => {
    const now = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
    const safeTitle = (c.title || '新对话').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60).trim() || '新对话'
    const filename = `${safeTitle}-${stamp}.txt`
    const timeText = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
    const body = c.msgs.map(m => `${m.role === 'user' ? '我' : '肥嘟嘟助手'}：${m.content}`).join('\n\n')
    const content = `${c.title || '新对话'}\n导出时间：${timeText}\n\n${body || '（暂无消息）'}\n`
    try {
      const blob = new Blob(['\ufeff', content], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
      playSfx('download'); muteNextToastSound = true
      toast(`已导出 ${filename}`)
    } catch {
      toast('导出失败', { description: '当前环境不支持下载文件' })
    }
  }, [])

  // 在当前对话（普通或隐身）里跑一轮回复：history 为含最后一条用户消息的历史，
  // 占位助手消息已由调用方放入列表末尾，这里只流式更新它。
  const runReply = useCallback(async (
    history: Msg[], apply: (fn: (ms: Msg[]) => Msg[]) => void, autoSpeak: boolean,
    onTitle?: (t: string) => void, onDelta?: (t: string) => void,
  ): Promise<string> => {
    setBusy(true)
    const ctrl = new AbortController(); abortRef.current = ctrl
    const s = settingsRef.current
    let searchContext = ''
    let partial = ''
    let sources: Source[] | undefined
    let images: ImgHit[] | undefined
    try {
      if (s.webSearch && s.demo) {
        toast('演示模式下联网搜索不可用', { description: '已按普通演示回复' })
      } else if (s.webSearch && s.apiKey) {
        const last = history[history.length - 1]
        const imgAtt = last?.atts?.find(a => a.kind === 'image' && a.dataUrl)
        setSearching(true)
        try {
          let hits: SearchHit[] = []
          if (imgAtt?.dataUrl) {
            hits = await dsSearch(s, {
              type: 'image_to_image', count: 6,
              image: { base64: imgAtt.dataUrl.replace(/^data:[^;]+;base64,/, '') },
              ...(last.content ? { query: last.content, ori_question: last.content } : {}),
            }, ctrl.signal)
            searchContext = searchContextOf(hits, '以图搜图')
          } else if (last?.content && IMAGE_INTENT.test(last.content)) {
            hits = await dsSearch(s, {
              type: 'text_to_image', query: last.content, count: 6, ori_question: last.content,
            }, ctrl.signal)
            searchContext = searchContextOf(hits, '以文搜图')
          }
          // 文本联网搜索走服务端工具 deepseek_web_search（streamChat 里带 tools），
          // Search API 只保留图片搜索（以图搜图/以文搜图，按次计费）。
          sources = hits.filter(h => h.url).slice(0, 5)
            .map(h => ({ title: h.title || h.url!, url: h.url!, site: h.site_name, icon: h.site_icon }))
          const imgs = hits.filter(h => h.image?.thumbnail_url || h.image?.url)
            .map(h => ({ thumb: h.image!.thumbnail_url || h.image!.url!, url: h.url || h.image!.originurl || h.image!.url!, title: h.title, full: h.image!.originurl || h.image!.url || h.image!.thumbnail_url }))
          if (imgs.length) images = imgs.slice(0, 6)
          if (sources?.length || images?.length)
            apply(ms => [...ms.slice(0, -1), { ...ms[ms.length - 1], sources, images }])
        } catch (e: any) {
          if (!ctrl.signal.aborted)
            toast('联网搜索失败，已改为普通对话', { description: String(e?.message ?? e) })
          searchContext = ''; sources = undefined; images = undefined
        } finally { setSearching(false) }
      }
      let reasoning = ''
      let serverToolCalls: unknown
      const patchLast = (extra: Partial<Msg>) =>
        apply(ms => [...ms.slice(0, -1), { ...ms[ms.length - 1], ...extra }])
      const out = await streamChat(history, settingsRef.current, {
        onDelta: t => { partial = t; patchLast({ role: 'assistant', content: t, ts: Date.now(), sources, images, reasoning: reasoning || undefined, serverToolCalls }); onDelta?.(t) },
        onReasoning: t => { reasoning = t; patchLast({ reasoning: t }) },
        onToolEvent: active => setSearching(active),
        onMeta: meta => {
          if (meta.serverToolCalls) serverToolCalls = meta.serverToolCalls
          if (meta.sources?.length) {
            const seen = new Set((sources ?? []).map(x => x.url))
            sources = [...(sources ?? []), ...meta.sources.filter(x => !seen.has(x.url))]
          }
          if (meta.title && onTitle) onTitle(meta.title)
          patchLast({ sources, serverToolCalls })
        },
      }, ctrl.signal, searchContext, { voice: !autoSpeak })
      if (autoSpeak && out && !ctrl.signal.aborted) {
        if (settingsRef.current.autoSpeak) speak(out, settingsRef.current)
        else playSfx('receive')
      }
      return out
    } catch (e: any) {
      // 主动中止（聊天点停止 / 语音打断）：保留已生成的部分，不报错不弹通知
      if (ctrl.signal.aborted) return partial
      // 已生成一部分才断流：保留内容并注明，不整段丢弃（语音里也能把已生成的念完）
      if (partial.trim()) {
        const kept = `${partial}\n\n（连接中断，以上为已生成内容）`
        apply(ms => [...ms.slice(0, -1), { role: 'assistant', content: kept, ts: Date.now(), sources, images }])
        toast('连接中断', { description: String(e?.message ?? e) })
        return partial
      }
      const msg = `出错了：${e?.message ?? e}`
      apply(ms => [...ms.slice(0, -1), { role: 'assistant', content: msg, ts: Date.now() }])
      toast('发送失败', { description: String(e?.message ?? e) })
      return msg
    } finally { setBusy(false) }
  }, [])

  const send = useCallback(async (text: string, atts: Att[] = [], autoSpeak = true, onDelta?: (t: string) => void): Promise<string> => {
    const q = text.trim()
    if (!q && !atts.length) return ''
    if (autoSpeak) playSfx('send')
    const now = Date.now()
    const userMsg: Msg = { role: 'user', content: q, ts: now, ...(atts.length ? { atts } : {}) }
    if (incognitoRef.current) {
      const history = [...incogRef.current, userMsg]
      setIncogMsgs([...history, { role: 'assistant', content: '', ts: now }])
      return runReply(history, fn => setIncogMsgs(fn), autoSpeak, undefined, onDelta)
    }
    const convId = (convsRef.current.find(c => c.id === activeRef.current) ?? convsRef.current[0]).id
    const base = convsRef.current.find(c => c.id === convId)!
    const history: Msg[] = [...base.msgs, userMsg]
    updateConv(convId, c => ({
      ...c,
      title: titleOf(history) !== '新对话' ? titleOf(history) : (atts[0]?.name ?? c.title),
      updatedAt: now,
      msgs: [...history, { role: 'assistant', content: '', ts: now }],
    }))
    const out = await runReply(history,
      fn => updateConv(convId, c => ({ ...c, msgs: fn(c.msgs) })), autoSpeak,
      t => { if (t.trim()) updateConv(convId, c => ({ ...c, title: t.trim().slice(0, 40) })) }, onDelta)
    updateConv(convId, c => ({ ...c, updatedAt: Date.now() }))
    return out
  }, [updateConv, runReply])

  const regenerate = useCallback(async (idx: number) => {
    if (busy) return
    const cur = incognitoRef.current ? incogRef.current
      : (convsRef.current.find(c => c.id === activeRef.current) ?? convsRef.current[0]).msgs
    if (cur[idx]?.role !== 'assistant' || idx === 0) return
    const history = cur.slice(0, idx)
    const now = Date.now()
    if (incognitoRef.current) {
      setIncogMsgs([...history, { role: 'assistant', content: '', ts: now }])
      await runReply(history, fn => setIncogMsgs(fn), true)
      return
    }
    const convId = (convsRef.current.find(c => c.id === activeRef.current) ?? convsRef.current[0]).id
    updateConv(convId, c => ({
      ...c, updatedAt: now,
      msgs: [...history, { role: 'assistant', content: '', ts: now }],
    }))
    await runReply(history, fn => updateConv(convId, c => ({ ...c, msgs: fn(c.msgs) })), true)
    updateConv(convId, c => ({ ...c, updatedAt: Date.now() }))
  }, [busy, runReply, updateConv])

  const pickFiles = useCallback(async (files: FileList | null, kind: 'image' | 'file') => {
    if (!files?.length) return
    const atts: Att[] = []
    for (const f of Array.from(files).slice(0, 5)) {
      try { atts.push(await readAttachment(f, kind)) }
      catch { toast(`读取「${f.name}」失败`) }
    }
    if (!atts.length) return
    setAttachments(prev => [...prev, ...atts].slice(0, 5))
    if (atts.some(a => a.kind === 'image'))
      toast('图片已添加', { description: settingsRef.current.webSearch && !settingsRef.current.demo
        ? '发送时会直接看图，并以图搜图找相关信息'
        : '发送时会直接发给模型看图' })
    else if (atts.some(a => a.kind === 'file' && !a.text))
      toast('文件已添加', { description: '该格式无法读取内容，会作为附件发送并注明文件名' })
  }, [])

  const copyMsg = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast('已复制')
    } catch {
      toast('复制失败', { description: '当前设备不支持剪贴板，请用「选择文本」手动复制' })
    }
  }, [])

  const toggleVoiceInput = async () => {
    // 对话模式点麦克风先暂停正在播报的内容（停朗读、清预合成队列），再录音，
    // 避免播报声被录进去、也避免边念边听互相干扰。
    stopSpeak()
    if (listening) {
      // 中途打断：录音中点麦克风立即停止并识别已录部分；识别中点则取消本次识别
      if (voiceStageRef.current === 'transcribing') {
        voiceCancelRef.current = true; voiceStageRef.current = null
        setListening(false); setInput('')
        toast('已取消语音识别')
      } else {
        recRef.current?.stop()
      }
      return
    }
    const s = settingsRef.current
    if (dsVoiceReady(s)) {
      let stream: MediaStream
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }) }
      catch {
        if (inExtension) { openMicAuthPage(); toast('已打开麦克风授权页', { description: '在新标签页允许麦克风后，回来再点一次' }) }
        else toast('麦克风没授权', { description: '请允许使用麦克风，再重试' })
        return
      }
      voiceCancelRef.current = false; voiceStageRef.current = 'recording'
      setListening(true)
      const handle = recordSegment(stream, { silenceMs: 1200, maxMs: 60000, noSpeechMs: 10000 })
      recRef.current = handle
      const wav = await handle.done
      stream.getTracks().forEach(t => t.stop())
      if (!wav) { voiceStageRef.current = null; setListening(false); toast('没听清', { description: '没有检测到说话声，靠近麦克风再试一次' }); return }
      voiceStageRef.current = 'transcribing'
      setInput('识别中…')
      try {
        const text = await dsTranscribe(settingsRef.current, wav)
        if (voiceCancelRef.current) return
        setInput(text)
        if (!text) toast('没听清', { description: '识别结果为空，再说一次试试' })
      } catch (e: any) {
        if (voiceCancelRef.current) return
        setInput('')
        toast('语音识别失败', { description: `${e?.message ?? e}。可以打字，或到设置切换语音引擎` })
      } finally {
        voiceStageRef.current = null
        if (!voiceCancelRef.current) setListening(false)
      }
      return
    }
    if (s.demo || (!s.apiKey && s.voiceEngine !== 'browser')) {
      toast('语音识别需要 API Key', { description: '识别走 DeepSeek 官方接口。去设置填 Key 并关闭演示模式，或直接打字' })
      return
    }
    if (!srSupported) { toast('当前设备不支持系统原生语音识别', { description: srHint }); return }
    const rec = new SR()
    rec.lang = 'zh-CN'; rec.interimResults = true; rec.continuous = false
    rec.onresult = (e: any) => {
      let t = ''
      for (const r of e.results) t += r[0].transcript
      setInput(t)
    }
    rec.onerror = (e: any) => {
      voiceStageRef.current = null; setListening(false)
      if (inExtension && e.error === 'not-allowed') {
        openMicAuthPage()
        toast('已打开麦克风授权页', { description: '在新标签页允许麦克风后，回来再点一次' })
      } else toast(`语音识别失败（${e.error}）`, { description: '系统原生识别在大陆常连不上，建议到设置把语音引擎切到 DeepSeek' })
    }
    rec.onend = () => { voiceStageRef.current = null; setListening(false) }
    voiceCancelRef.current = false; voiceStageRef.current = 'recording'
    recRef.current = rec; setListening(true)
    try { rec.start() } catch { setListening(false) }
  }

  // 选中蓝透镜上白字白图标（官方 label/icon 为 ReactNode，按选中态着色，不做 CSS 覆盖）
  const nav = ([
    { value: 'chat' as Page, label: '对话', Icon: MessageCircle },
    { value: 'call' as Page, label: '语音', Icon: Phone },
    { value: 'settings' as Page, label: '设置', Icon: SettingsIcon },
  ]).map(o => ({
    value: o.value,
    label: <span className={page === o.value ? 'text-white' : undefined}>{o.label}</span>,
    icon: <o.Icon className={page === o.value ? 'text-white' : undefined} />,
  }))
  const status = incognito ? '隐身模式 · 不保存'
    : searching ? '正在联网搜索…' : busy ? '正在输入…' : (settings.apiKey || settings.demo) ? settings.model : '未填 API Key'
  const brand = settings.demo ? '演示模式' : '肥嘟嘟助手'
  const hasText = hasInput || attachments.length > 0

  // useMemo：输入框每键重渲染时侧边栏（含多块玻璃）不跟着重渲染，保证输入跟手
  const sidebar = useMemo(() => (
    <Sidebar convs={convs} activeId={incognito ? '' : (active?.id ?? '')} page={page} setPage={p => { setPage(p); closeDrawer() }}
      nav={nav} brand={brand} model={settings.model} kbOpen={kbOpen} incognito={incognito}
      onNew={newConv}
      onPick={id => {
        if (incognito) { setIncognito(false); setIncogMsgs([]) }
        setActiveId(id); setPage('chat'); closeDrawer()
      }}
      onDelete={deleteConvs} onShare={shareConv} />
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [convs, active?.id, page, brand, settings.model, kbOpen, incognito, newConv, deleteConvs, shareConv, closeDrawer])

  // useMemo：打字时消息列表不重渲染（玻璃/Markdown 不重绘），输入跟手不重复
  const msgList = useMemo(() => (
      msgs.map((m, i) => {
        const prev = msgs[i - 1]
        const showTime = !prev || m.ts - prev.ts > 10 * 60 * 1000
        const isLastUser = m.role === 'user' && !msgs.slice(i + 1).some(x => x.role === 'user')
        return (
          <div key={i} className="flex flex-col">
            {showTime && (
              <p className="py-2.5 text-center text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                {fmtTime(m.ts)}
              </p>
            )}
            <div className={m.role === 'user' ? 'self-end max-w-[78%]' : 'self-start max-w-[82%]'}
              style={{ marginTop: prev && prev.role === m.role && !showTime ? 2 : 8 }}>
              <div
                    className={(m.role === 'user' ? 'bubble bubble-user' : 'bubble bubble-assistant') + (pressingIdx === i ? ' bubble-pressing' : '')}
                    onPointerDown={e => { if (e.isPrimary && e.button === 0) startPress(i, e.currentTarget, e.clientX, e.clientY) }}
                    onPointerMove={e => movePress(e.clientX, e.clientY)}
                    onPointerUp={endPress}
                    onPointerCancel={endPress}
                    onPointerLeave={() => { if (!pressRef.current?.fired) cancelPress() }}
                    onTouchStart={e => { if (!('PointerEvent' in window)) { const t = e.touches[0]; startPress(i, e.currentTarget, t.clientX, t.clientY) } }}
                    onTouchMove={e => { if (!('PointerEvent' in window)) { const t = e.touches[0]; movePress(t.clientX, t.clientY) } }}
                    onTouchEnd={() => { if (!('PointerEvent' in window)) endPress() }}
                    onClickCapture={e => { if (Date.now() < suppressClickUntil.current) { e.preventDefault(); e.stopPropagation() } }}
                    onContextMenu={e => { e.preventDefault(); suppressClickUntil.current = Date.now() + 1200; openBubbleMenu(i, e.currentTarget) }}>
                    {(m.atts ?? []).map(a => a.kind === 'image' && a.dataUrl ? (
                      <img key={a.id} src={a.dataUrl} alt={a.name}
                        className="mb-1.5 block max-h-64 w-full rounded-2xl object-cover" />
                    ) : (
                      <span key={a.id} className={`mb-1.5 flex items-center gap-2 rounded-2xl px-3 py-2 text-sm ${m.role === 'user' ? 'bg-white/20' : 'bg-black/5 dark:bg-white/10'}`}>
                        <FileText className="size-4 shrink-0" />
                        <span className="min-w-0 truncate">{a.name}</span>
                      </span>
                    ))}
                    {m.role === 'assistant' && m.reasoning && (
                      <ReasoningBlock text={m.reasoning} streaming={busy && i === msgs.length - 1 && !m.content} />
                    )}
                    {m.content ? <Md text={m.content} />
                      : m.atts?.length ? null
                      : m.reasoning ? null
                      : <span className="typing-dots" aria-label="正在输入"><i /><i /><i /></span>}
                  </div>
              {m.role === 'assistant' && (m.images?.length || m.sources?.length) ? (
                <div className="mt-1.5 max-w-full select-none"
                  style={{ WebkitUserSelect: 'none', WebkitTouchCallout: 'none' } as any}
      onContextMenu={e => e.preventDefault()}>
                  {!!m.images?.length && (
                    <div className="grid grid-cols-3 gap-1.5" data-search-images="">
                      {m.images.map((im, k) => (
                        <button key={k} type="button" title={im.title} aria-label="查看图片"
                          onClick={() => setAlbum({ imgs: m.images!, idx: k })}
                          className="block overflow-hidden rounded-2xl shadow-sm"
                          style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation' }}>
                          <img src={im.thumb} alt={im.title ?? '搜索图片'} loading="lazy"
                            className="aspect-square w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                  {!!m.sources?.length && <SourcesBlock sources={m.sources} />}
                </div>
              ) : null}
              {isLastUser && !busy && (
                <p className="mt-0.5 text-right text-[11px] text-neutral-500 dark:text-neutral-400">已送达</p>
              )}
            </div>
          </div>
        )
      })
  ), [msgs, busy, pressingIdx, startPress, movePress, endPress, cancelPress, openBubbleMenu])

  if (!agreed) {
    return (
      <div className="app-frame overflow-hidden text-neutral-900 dark:text-white">
        <div className="app-bg" aria-hidden />
        <div className="mx-auto flex h-full max-w-md flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[calc(var(--sat,0px)+2rem)] md:justify-center md:py-8">
          <div className="flex flex-col items-center text-center">
            <img src={LOGO} alt="肥嘟嘟助手" className="size-20 rounded-full object-cover shadow-lg ring-1 ring-black/5" />
            <h1 className="mt-4 text-[26px] font-bold leading-tight">肥嘟嘟助手</h1>
            <p className="mt-1 text-[15px] opacity-60">隐私协议与用户协议</p>
          </div>
          <GlassCard material="tinted" className="mt-5 min-h-0 flex-1 rounded-[28px] bg-[var(--secondary-system-background)] p-0 md:h-[min(520px,55vh)] md:flex-none">
            <div className="h-full overflow-y-auto overscroll-contain px-5 py-4">
              {declined ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <p className="text-[16px] font-medium">需要同意协议后才能使用</p>
                  <p className="mt-2 text-[14px] leading-relaxed opacity-60">你已选择不同意，肥嘟嘟助手暂时无法为你服务。如改变主意，可重新查看并同意协议。</p>
                </div>
              ) : <PrivacyText />}
            </div>
          </GlassCard>
          {declined ? (
            <Btn size="lg" className="mt-4 w-full" onClick={() => setDeclined(false)}>重新查看协议</Btn>
          ) : (
            <div className="mt-4 flex gap-3">
              <Btn size="lg" className="flex-1" onClick={() => setDeclined(true)}>不同意</Btn>
              <Btn size="lg" material="tinted" className="flex-1 bg-[#0b84ff] text-white"
                onClick={() => { try { localStorage.setItem(PRIVACY_KEY, '1') } catch { /* ignore */ } setAgreed(true) }}>
                同意并继续
              </Btn>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="app-frame overflow-hidden text-neutral-900 dark:text-white">
      <div className="app-bg" aria-hidden />
      {/* 通知用原生官方 GlassToaster：gather={false} 是官方 prop，关闭页面聚集/涟漪
          动画（黑色波纹来源）；tint={1} 是官方 prop，每条条状通知背景不透明。
          align 官方 prop：桌面大屏右上角（end），移动端左上角（start）。 */}
      <GlassToaster gather={false} tint={1} offset={16} maxVisible={3} side="top" align={isDesktop ? 'end' : 'start'} title="肥嘟嘟助手"
        labels={{ less: '收起', clear: '清除' }} />
      <div className="relative flex h-full w-full">
        {isDesktop && (
          <aside className="h-full w-72 shrink-0">{sidebar}</aside>
        )}
        {!isDesktop && drawer && (
          <div className="fixed inset-x-0 top-0 z-30 md:hidden" style={{ height: 'var(--app-h, 100dvh)' }}>
            {/* 右侧普通遮罩，不做背景模糊；抽屉直接弹出，内部按钮保持不透明独立 */}
            <button aria-label="关闭侧边栏" className={`absolute inset-y-0 right-0 bg-black/20 ${drawerState === 'closing' ? 'drawer-mask-out' : 'drawer-mask-in'}`}
              style={{ left: 'min(82vw, 20rem)' }}
              onClick={() => closeDrawer()} />
            <div className={`${drawerState === 'closing' ? 'drawer-out' : 'drawer-in'} absolute inset-y-0 left-0 isolate w-[82vw] max-w-80 bg-[var(--secondary-system-background)] shadow-2xl`}>{sidebar}</div>
          </div>
        )}

        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <ErrorBoundary key={page} onBack={() => setPage('chat')}>
          {page === 'chat' && (
            <>
              <header className="material z-10 shrink-0 border-b border-black/5 dark:border-white/10 px-4 pt-[calc(var(--sat,0px)+0.5rem)] pb-2">
                <div className="mx-auto flex w-full max-w-2xl items-center gap-3 md:max-w-4xl">
                  <span className="flex w-[108px] shrink-0 justify-start">
                    <span className="md:hidden">
                      <Btn size="md" aria-label="历史对话" icon={<PanelLeft />}
                        onClick={() => openDrawer()} />
                    </span>
                  </span>
                  <button type="button" aria-label="切换模型" aria-haspopup="menu" aria-expanded={!!modelMenu}
                    title="点击切换模型"
                    className="flex min-w-0 flex-1 flex-col items-center rounded-3xl transition-transform duration-150 active:scale-[0.97]"
                    style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation' }}
                    onClick={e => {
                      const r = e.currentTarget.getBoundingClientRect()
                      setModelMenu(m => m ? null : { top: r.bottom + 8, centerX: r.left + r.width / 2 })
                    }}>
                    <span className={`grid size-11 place-items-center overflow-hidden rounded-full shadow-md ring-1 ring-black/5 ${incognito ? 'bg-neutral-300 dark:bg-neutral-600' : 'bg-white'}`}>
                      {incognito ? <EyeOff className="size-5 text-neutral-500" /> : <img src={LOGO} alt="肥嘟嘟助手" className="size-full object-cover" />}
                    </span>
                    <span className="mt-0.5 flex items-center justify-center gap-0.5 text-center text-[13px] font-medium leading-tight">
                      {brand}
                      <ChevronDown className={`size-3.5 shrink-0 opacity-45 transition-transform duration-200 ${modelMenu ? 'rotate-180' : ''}`} aria-hidden />
                    </span>
                    <span className="text-center text-[11px] leading-tight opacity-50">{status}</span>
                  </button>
                  <span className="flex w-[108px] shrink-0 justify-end">
                    <span className="flex items-center gap-3" role="group" aria-label="语音播报与隐身模式">
                      <Btn size="md" aria-label="语音播报" aria-pressed={settings.autoSpeak}
                        material={settings.autoSpeak ? 'tinted' : 'clear'}
                        style={settings.autoSpeak ? { '--glass-tint': '#0b84ff' } as any : undefined}
                        className={`w-10 rounded-full px-0 ${settings.autoSpeak ? 'bg-[#0b84ff] text-white' : 'text-neutral-500 dark:text-neutral-400'}`}
                        onClick={toggleAutoSpeak}>
                        {settings.autoSpeak ? <Volume2 /> : <VolumeX />}
                      </Btn>
                      <Btn size="md" aria-label="隐身模式" aria-pressed={incognito}
                        material={incognito ? 'tinted' : 'clear'}
                        style={incognito ? { '--glass-tint': '#0b84ff' } as any : undefined}
                        className={`w-10 rounded-full px-0 ${incognito ? 'bg-[#0b84ff] text-white' : 'text-neutral-500 dark:text-neutral-400'}`}
                        onClick={toggleIncognito}>
                        {incognito ? <EyeOff /> : <Eye />}
                      </Btn>
                    </span>
                  </span>
                </div>
              </header>

              {!settings.apiKey && !settings.demo && (
                <div className="mx-auto mt-3 w-full max-w-2xl shrink-0 px-4 md:max-w-4xl">
                  <div className="rounded-3xl bg-[var(--secondary-system-background)] p-4 text-sm leading-relaxed shadow-sm">
                    还没填 DeepSeek API Key。可以去{' '}
                    <a className="font-medium text-sky-600 dark:text-sky-300 underline" href="https://platform.deepseek.com" target="_blank" rel="noreferrer">platform.deepseek.com</a>{' '}
                    申请后到「设置」填入（只保存在这台设备上）；或先开演示模式体验界面和语音。
                    <div className="mt-3 flex gap-3">
                      <Btn size="md" onClick={() => patch({ demo: true })}>开启演示模式</Btn>
                      <Btn size="md" icon={<KeyRound />} onClick={() => setPage('settings')}>去填 Key</Btn>
                    </div>
                  </div>
                </div>
              )}

              <div className="relative flex min-h-0 flex-1 flex-col">
              <div ref={scrollRef} data-msg-scroll="" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4" onScroll={onMsgScroll}>
                <div className="mx-auto flex w-full max-w-2xl flex-col pb-3 pt-3 md:max-w-4xl">
                  {msgs.length === 0 && (
                    <div className="mt-16 text-center">
                      <span className={`mx-auto grid size-16 place-items-center overflow-hidden rounded-full shadow-xl ring-1 ring-black/5 ${incognito ? 'bg-neutral-300 dark:bg-neutral-600' : 'bg-white'}`}>
                        {incognito ? <EyeOff className="size-7 text-neutral-500 dark:text-neutral-300" /> : <img src={LOGO} alt="肥嘟嘟助手" className="size-full object-cover" />}
                      </span>
                      <p className="mt-4 text-lg font-semibold">
                        {incognito ? '隐身模式' : '你好，我是 肥嘟嘟助手'}
                      </p>
                    </div>
                  )}
                  {msgList}
                </div>
              </div>

              <span className="absolute bottom-3 right-3 z-10 transition-all duration-300"
                style={{
                  opacity: awayFromBottom ? 1 : 0,
                  transform: awayFromBottom ? 'translateY(0)' : 'translateY(12px)',
                  pointerEvents: awayFromBottom ? 'auto' : 'none',
                }}>
                <span className="relative block">
                  <Btn size="md" aria-label="回到底部" icon={<ArrowDown />}
                    className="w-10 px-0 rounded-full shadow-lg" onClick={scrollToBottom} />
                  {hasNewBelow && (
                    <span aria-label="有新消息" className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-[#ff3b30] ring-2 ring-white dark:ring-neutral-900" />
                  )}
                </span>
              </span>
              </div>

              <div className={`material shrink-0 border-t border-black/5 dark:border-white/10 px-3 pt-2 md:pb-[max(0.75rem,env(safe-area-inset-bottom))] ${kbOpen ? 'pb-2' : 'pb-[calc(5.25rem+env(safe-area-inset-bottom))]'}`}>
                <input ref={imgInputRef} type="file" accept="image/*" multiple hidden
                  onChange={e => { pickFiles(e.target.files, 'image'); e.target.value = '' }} />
                <input ref={camInputRef} type="file" accept="image/*" capture="environment" hidden
                  onChange={e => { pickFiles(e.target.files, 'image'); e.target.value = '' }} />
                <input ref={fileInputRef} type="file" multiple hidden
                  accept=".txt,.md,.json,.csv,.log,.xml,.html,.css,.js,.ts,.tsx,.py,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,text/*"
                  onChange={e => { pickFiles(e.target.files, 'file'); e.target.value = '' }} />
                {attachments.length > 0 && (
                  <div className="mx-auto -mt-1 mb-1 flex w-full max-w-2xl gap-2.5 md:max-w-4xl overflow-x-auto px-1 pt-2.5 pr-3 pb-1">
                    {attachments.map(a => (
                      <span key={a.id} className="relative shrink-0">
                        {a.kind === 'image' && a.dataUrl ? (
                          <img src={a.dataUrl} alt={a.name} className="size-16 rounded-2xl object-cover shadow-sm" />
                        ) : (
                          <span className="flex h-16 max-w-40 items-center gap-2 rounded-2xl bg-white/70 px-3 text-[13px] shadow-sm dark:bg-white/10">
                            <FileText className="size-5 shrink-0 opacity-60" />
                            <span className="min-w-0 truncate">{a.name}</span>
                          </span>
                        )}
                        <button aria-label={`移除附件 ${a.name}`}
                          className="absolute -right-2 -top-2 z-10 grid size-7 place-items-center rounded-full bg-neutral-800 text-white shadow-md ring-2 ring-[var(--system-background)] dark:bg-white dark:text-neutral-900"
                          onClick={() => setAttachments(prev => prev.filter(x => x.id !== a.id))}>
                          <X className="size-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="mx-auto flex w-full max-w-2xl items-end gap-3 md:max-w-4xl">
                  {/* 静止时 overflow visible：玻璃按钮的圆润阴影不被外层裁成方形；收起动画时才裁切 */}
                  <span className="shrink-0 transition-all duration-300 ease-out"
                    style={{
                      width: hasText ? 0 : 48,
                      opacity: hasText ? 0 : 1,
                      marginRight: hasText ? -12 : 0,
                      overflow: hasText ? 'hidden' : 'visible',
                      pointerEvents: hasText ? 'none' : 'auto',
                    }}>
                    <GlassMenu>
                      <GlassMenuTrigger className="w-12 px-0" aria-label="添加附件"><Plus /></GlassMenuTrigger>
                      <GlassMenuContent side="top">
                        <GlassMenuItem onSelect={() => imgInputRef.current?.click()}>
                          <ImageIcon className="size-4" /> 上传图片
                        </GlassMenuItem>
                        <GlassMenuItem onSelect={() => camInputRef.current?.click()}>
                          <Camera className="size-4" /> 拍照
                        </GlassMenuItem>
                        <GlassMenuItem onSelect={() => fileInputRef.current?.click()}>
                          <FileUp className="size-4" /> 上传文件
                        </GlassMenuItem>
                      </GlassMenuContent>
                    </GlassMenu>
                  </span>
                  <div className="min-w-0 flex-1">
                    <NativeTextarea ref={inputRef} aria-label="输入消息"
                      placeholder={listening ? '正在听，说吧…' : incognito ? '隐身消息，不保存' : '请输入文本'}
                      onCompositionStart={() => { composingRef.current = true }}
                      onCompositionEnd={() => { composingRef.current = false }}
                      onBlur={() => { composingRef.current = false }}
                      onInput={e => { resizeInput(); setHasInput(e.currentTarget.value.trim().length > 0) }}
                      onKeyDown={e => {
                        if (composingRef.current || e.nativeEvent.isComposing || e.keyCode === 229) return
                        if (e.key === 'Enter' && !e.shiftKey && !busy && hasText) {
                          e.preventDefault()
                          const t = inputRef.current?.value ?? ''; const atts = attachments
                          setInput(''); setAttachments([]); send(t, atts)
                        }
                      }} />
                  </div>
                  {busy ? (
                    <Btn size="lg" aria-label="停止" icon={<Square />} className="w-12 px-0"
                      onClick={() => abortRef.current?.abort()} />
                  ) : listening ? (
                    <Btn size="lg" aria-label="停止语音输入" icon={<Mic />} material="tinted"
                      style={{ '--glass-tint': '#0b84ff' } as any}
                      className="w-12 px-0 rounded-full bg-[#0b84ff] text-white"
                      onClick={() => { void toggleVoiceInput() }} />
                  ) : hasText ? (
                    <Btn size="lg" aria-label="发送" data-sfx="off" icon={<ArrowUp />} material="tinted"
                      style={{ '--glass-tint': '#0b84ff' } as any}
                      className="w-12 px-0 rounded-full bg-[#0b84ff] text-white"
                      onClick={() => {
                        const t = inputRef.current?.value ?? ''; const atts = attachments
                        setInput(''); setAttachments([]); send(t, atts)
                      }} />
                  ) : (
                    <Btn size="lg" aria-label="语音输入" icon={<Mic />}
                      className="w-12 px-0"
                      onClick={() => { void toggleVoiceInput() }} />
                  )}
                </div>
              </div>
            </>
          )}
          {page === 'call' && (
            <CallPage settings={settings} incognito={incognito} onGoSettings={() => setPage('settings')} send={(t, onDelta) => send(t, [], false, onDelta)} abortSend={() => abortRef.current?.abort()} />
          )}
          {page === 'settings' && (
            <SettingsPage settings={settings} patch={patch} installEvt={installEvt} onShowPrivacy={() => setShowPrivacy(true)}
              openDrawer={() => openDrawer()} />
          )}
          </ErrorBoundary>
        </main>
      </div>
      {album && (() => {
        const cur = album.imgs[album.idx]
        const go = (d: number) => setAlbum(a => a && ({ ...a, idx: (a.idx + d + a.imgs.length) % a.imgs.length }))
        const save = async () => {
          const src = cur.full || cur.thumb
          try {
            const r = await fetch(src)
            if (!r.ok) throw new Error(String(r.status))
            const blob = await r.blob()
            const a = document.createElement('a')
            a.href = URL.createObjectURL(blob)
            a.download = `feitutu-${album.idx + 1}.${(blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`
            a.click()
            setTimeout(() => URL.revokeObjectURL(a.href), 4000)
            toast('图片已保存')
          } catch {
            window.open(src, '_blank', 'noreferrer')
            toast('已打开原图', { description: '长按图片即可保存到相册' })
          }
        }
        return (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md"
            role="dialog" aria-label="图片相册" data-album=""
            onClick={e => { if (e.target === e.currentTarget) setAlbum(null) }}
            onTouchStart={e => { albumTouchX.current = e.touches[0].clientX }}
            onTouchEnd={e => {
              const x0 = albumTouchX.current; albumTouchX.current = null
              if (x0 == null) return
              const dx = e.changedTouches[0].clientX - x0
              if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1)
            }}>
            <div className="flex max-h-full w-full max-w-3xl flex-col items-center px-4 py-5">
              <div className="mb-3 flex w-full items-center justify-between text-white">
                <span className="text-sm font-medium tabular-nums">{album.idx + 1} / {album.imgs.length}</span>
                <button type="button" aria-label="关闭相册" onClick={() => setAlbum(null)}
                  className="grid size-10 place-items-center rounded-full bg-white/15 backdrop-blur-md">
                  <X className="size-5" />
                </button>
              </div>
              <div className="relative flex w-full items-center justify-center">
                {album.imgs.length > 1 && (
                  <button type="button" aria-label="上一张" onClick={() => go(-1)}
                    className="absolute left-0 z-10 grid size-10 place-items-center rounded-full bg-white/15 text-white backdrop-blur-md">
                    <ChevronLeft className="size-5" />
                  </button>
                )}
                <img key={cur.full || cur.thumb} src={cur.full || cur.thumb} alt={cur.title ?? '搜索图片'}
                  onError={e => { if (e.currentTarget.src !== cur.thumb) e.currentTarget.src = cur.thumb }}
                  className="max-h-[72dvh] w-auto max-w-full rounded-2xl object-contain shadow-2xl select-none"
                  draggable={false} />
                {album.imgs.length > 1 && (
                  <button type="button" aria-label="下一张" onClick={() => go(1)}
                    className="absolute right-0 z-10 grid size-10 place-items-center rounded-full bg-white/15 text-white backdrop-blur-md">
                    <ChevronRight className="size-5" />
                  </button>
                )}
              </div>
              {cur.title && <p className="mt-3 max-w-full truncate text-center text-sm text-white/80">{cur.title}</p>}
              <div className="mt-4 flex items-center gap-3">
                <button type="button" onClick={save}
                  className="flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-black">
                  <Download className="size-4" /> 保存图片
                </button>
                <a href={cur.url} target="_blank" rel="noreferrer"
                  className="flex h-11 items-center rounded-full bg-white/15 px-5 text-sm font-medium text-white backdrop-blur-md">
                  查看来源
                </a>
              </div>
            </div>
          </div>
        )
      })()}
      {bubbleMenu && msgs[bubbleMenu.idx] && (() => {
        const m = msgs[bubbleMenu.idx]
        const W = 224, n = m.role === 'assistant' ? 5 : 4, H = n * 40 + (n - 1) * 9 + 12
        const vw = window.innerWidth, vh = window.innerHeight
        const left = Math.min(Math.max(12, m.role === 'user' ? bubbleMenu.right - W : bubbleMenu.left), vw - W - 12)
        const above = bubbleMenu.top - H - 10
        const top = above >= 12 ? above : Math.min(bubbleMenu.bottom + 10, vh - H - 12)
        const item = 'relative flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 text-left font-medium whitespace-nowrap outline-none select-none active:bg-current/10 [&_svg]:size-4 [&_svg]:shrink-0'
        const act = (fn: () => void) => () => { setBubbleMenu(null); fn() }
        return (
          <div className="fixed inset-0 z-[90]" style={{ touchAction: 'none', overscrollBehavior: 'none' }}
            onPointerDown={e => { if (e.target === e.currentTarget) setBubbleMenu(null) }}
      onContextMenu={e => e.preventDefault()}>
            <GlassCard role="menu" aria-label="消息菜单" data-bubble-menu=""
              className="bubble-menu fixed min-w-44 rounded-3xl p-1.5 text-[15px] text-neutral-900 dark:text-white"
              style={{ left, top, width: W }}>
              <button role="menuitem" className={item} onClick={act(() => copyMsg(m.content))}><Copy /> 复制</button>
              <div className="mx-3.5 my-1 h-px shrink-0 bg-current/15" />
              <button role="menuitem" className={item} onClick={act(() => setSelectText(m.content))}><TextSelect /> 选择文本</button>
              <div className="mx-3.5 my-1 h-px shrink-0 bg-current/15" />
              <button role="menuitem" className={item} onClick={act(() => speak(m.content, settingsRef.current))}><Volume2 /> 朗读</button>
              {m.role === 'assistant' && (<>
                <div className="mx-3.5 my-1 h-px shrink-0 bg-current/15" />
                <button role="menuitem" className={item} onClick={act(() => regenerate(bubbleMenu.idx))}><RotateCcw /> 重新生成</button>
              </>)}
              <div className="mx-3.5 my-1 h-px shrink-0 bg-current/15" />
              <button role="menuitem" className={`${item} text-red-500`} onClick={act(() => deleteMsg(bubbleMenu.idx))}><Trash2 /> 删除</button>
            </GlassCard>
          </div>
        )
      })()}
      {modelMenu && (() => {
        const W = 264
        const left = Math.min(Math.max(12, modelMenu.centerX - W / 2), window.innerWidth - W - 12)
        const options = [
          { value: 'deepseek-flash', name: 'deepseek-flash', desc: '快速模型 · 回复快', icon: <Zap /> },
          { value: 'deepseek-v4-pro', name: 'deepseek-v4-pro', desc: '专业模型 · 更强（联网时自动用 flash）', icon: <Brain /> },
        ]
        return (
          <div className="fixed inset-0 z-[90]" style={{ touchAction: 'none', overscrollBehavior: 'none' }}
            onPointerDown={e => { if (e.target === e.currentTarget) setModelMenu(null) }}
      onContextMenu={e => e.preventDefault()}>
            <GlassCard role="menu" aria-label="切换模型" data-model-menu=""
              className="bubble-menu fixed min-w-44 rounded-3xl p-1.5 text-[15px] text-neutral-900 dark:text-white"
              style={{ left, top: modelMenu.top, width: W, transformOrigin: 'top center' }}>
              <p className="px-3.5 pt-2 pb-1 text-xs font-medium opacity-55 select-none">切换模型</p>
              {options.map((o, i) => (
                <div key={o.value}>
                  {i > 0 && <div className="mx-3.5 my-1 h-px shrink-0 bg-current/15" />}
                  <button role="menuitemradio" aria-checked={settings.model === o.value}
                    className="relative flex w-full cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 py-2 text-left font-medium outline-none select-none active:bg-current/10 [&_svg]:size-4 [&_svg]:shrink-0"
                    onClick={() => switchModel(o.value)}>
                    {o.icon}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium leading-tight">{o.name}</span>
                    </span>
                    {settings.model === o.value && <span className="ml-auto pl-4"><Check /></span>}
                  </button>
                </div>
              ))}
              <div className="mx-3.5 my-1 h-px shrink-0 bg-current/15" />
              <div className="relative flex items-center gap-2.5 rounded-2xl px-3.5 py-2 font-medium">
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium leading-tight">深度思考</span>
                </span>
                <Switch label="" labelSide="left" size="md"
                  checked={settings.thinking} onChange={v => patch({ thinking: v })} />
              </div>
              <div className="mx-3.5 my-1 h-px shrink-0 bg-current/15" />
              <div className="relative flex items-center gap-2.5 rounded-2xl px-3.5 py-2 font-medium">
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium leading-tight">联网搜索</span>
                </span>
                <Switch label="" labelSide="left" size="md"
                  checked={settings.webSearch} onChange={v => patch({ webSearch: v })} />
              </div>
              {settings.demo && (<>
                <div className="mx-3.5 my-1 h-px shrink-0 bg-current/15" />
                <button role="menuitem"
                  className="relative flex w-full cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 py-2 text-left font-medium outline-none select-none active:bg-current/10 [&_svg]:size-4 [&_svg]:shrink-0"
                  onClick={() => { patch({ demo: false }); setModelMenu(null); toast('已关闭演示模式', settings.apiKey ? undefined : { description: '去设置填写 API Key 后即可正常对话' }) }}>
                  <X />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-medium leading-tight">关闭演示模式</span>
                  </span>
                </button>
              </>)}
            </GlassCard>
          </div>
        )
      })()}
      <GlassDialog open={selectText !== null}
        onOpenChange={(o: boolean) => { if (!o) setSelectText(null) }}>
        <GlassDialogContent>
          <GlassDialogTitle>选择文本</GlassDialogTitle>
          <GlassDialogDescription>已全选，长按或右键即可复制，也可以拖动调整选区。</GlassDialogDescription>
          <div ref={selectRef}
            className="max-h-[50dvh] select-text overflow-y-auto whitespace-pre-wrap break-words rounded-2xl bg-black/5 p-3.5 text-left text-[15px] leading-relaxed dark:bg-white/10">
            {selectText ?? ''}
          </div>
          <GlassDialogFooter>
            <GlassDialogClose variant="quiet">关闭</GlassDialogClose>
            <GlassDialogClose variant="solid"
              onClick={() => selectText !== null && copyMsg(selectText)}>复制全部</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
      <nav className="fixed inset-x-0 bottom-0 z-20 flex justify-center pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden" style={kbOpen ? { visibility: 'hidden' } : undefined}>
        {/* 底栏轨道用官方 className 定制：近实底 tinted 背景，未选中图标文字也清晰可读 */}
        <GlassTabs aria-label="页面" size="lg" value={page} onValueChange={setPage} options={nav}
          className="bg-neutral-100/95 shadow-[0_8px_28px_rgb(0_0_0/.14)] ring-1 ring-black/5 backdrop-blur-xl dark:bg-zinc-800/95 dark:shadow-[0_8px_28px_rgb(0_0_0/.45)] dark:ring-white/10"
          highlightClassName="bg-[#0b84ff] shadow-[inset_0_0_0_1px_rgb(0_0_0/.08),0_2px_10px_rgb(11_132_255/.45)] dark:bg-neutral-700 dark:shadow-none"
           />
      </nav>
      {showInstallBubble && agreed && !standaloneApp && !inExtension && !kbOpen && !drawer && (
        <div className="install-bubble fixed inset-x-4 bottom-[calc(10.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-sm md:bottom-6">
          <GlassCard material="tinted" className="rounded-[28px] bg-[var(--secondary-system-background)] p-0 shadow-2xl">
            <div className="flex items-center gap-3 px-4 py-3.5">
              <img src={LOGO} alt="" className="size-11 shrink-0 rounded-full object-cover ring-1 ring-black/5" />
              <button className="min-w-0 flex-1 text-left" onClick={tapInstallBubble}>
                <span className="block text-[15px] font-semibold leading-snug">安装肥嘟嘟助手</span>
              </button>
              <Btn size="md" material="tinted" className="shrink-0 bg-[#0b84ff] text-white" onClick={tapInstallBubble}>安装</Btn>
              <button aria-label="关闭安装提示" className="grid size-8 shrink-0 place-items-center rounded-full opacity-50 active:bg-black/5 dark:active:bg-white/10" onClick={dismissInstallBubble}>
                <X className="size-4" />
              </button>
            </div>
          </GlassCard>
        </div>
      )}
      {showPrivacy && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-[2px] sm:items-center" onClick={() => setShowPrivacy(false)}>
          <GlassCard material="tinted" className="m-4 flex max-h-[85dvh] w-full max-w-md flex-col rounded-[28px] bg-[var(--secondary-system-background)] p-0 shadow-2xl"
            onClick={(e: any) => e.stopPropagation()}>
            <div className="flex items-center gap-3 px-5 pb-1 pt-5">
              <img src={LOGO} alt="" className="size-10 rounded-full object-cover ring-1 ring-black/5" />
              <div>
                <p className="text-[17px] font-semibold leading-tight">隐私协议与用户协议</p>
                <p className="text-[13px] opacity-50">肥嘟嘟助手 · 版本 {APP_VERSION}</p>
              </div>
            </div>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-5 py-2"><PrivacyText /></div>
            <div className="px-5 pb-5 pt-2">
              <Btn size="lg" material="tinted" className="w-full bg-[#0b84ff] text-white" onClick={() => setShowPrivacy(false)}>知道了</Btn>
            </div>
          </GlassCard>
        </div>
      )}
      {showInstallSteps && !inExtension && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-[2px] sm:items-center" onClick={() => setShowInstallSteps(false)}>
          <GlassCard material="tinted" className="m-4 w-full max-w-md rounded-[28px] bg-[var(--secondary-system-background)] p-0 shadow-2xl"
            onClick={(e: any) => e.stopPropagation()}>
            <div className="px-5 py-5">
              <p className="text-[17px] font-semibold">添加到主屏幕</p>
              <ol className="mt-3 space-y-2 text-left text-[15px] leading-relaxed">
                {['点底部或顶部的「分享」/「菜单」按钮', '在菜单里选「添加到主屏幕」或「安装应用」', '确认添加，桌面上就有了'].map((t, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#0b84ff] text-[13px] font-semibold text-white">{i + 1}</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ol>
              <Btn size="lg" material="tinted" className="mt-5 w-full bg-[#0b84ff] text-white"
                onClick={() => { setShowInstallSteps(false); dismissInstallBubble() }}>知道了</Btn>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  )
}

function Sidebar({ convs, activeId, page, setPage, nav, brand, kbOpen, incognito, onNew, onPick, onDelete, onShare }: {
  convs: Conv[]; activeId: string; page: Page; setPage: (p: Page) => void
  kbOpen?: boolean; incognito?: boolean
  nav: { value: Page; label: React.ReactNode; icon: React.ReactNode }[]
  brand: string; model: string
  onNew: () => void; onPick: (id: string) => void
  onDelete: (ids: string[]) => void; onShare: (c: Conv) => void
}) {
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const searching = q.trim().length > 0
  const list = useMemo(() => {
    const sorted = [...convs].sort((a, b) => b.updatedAt - a.updatedAt)
    const kw = q.trim().toLowerCase()
    if (!kw) return sorted
    return sorted.filter(c =>
      c.title.toLowerCase().includes(kw) ||
      c.msgs.some(m => m.content.toLowerCase().includes(kw)))
  }, [convs, q])
  // 对话被删后清掉失效的选中项
  useEffect(() => {
    setSelected(sel => {
      const alive = sel.filter(id => convs.some(c => c.id === id))
      return alive.length === sel.length ? sel : alive
    })
  }, [convs])
  const toggleSelect = (id: string, on: boolean) =>
    setSelected(sel => on ? (sel.includes(id) ? sel : [...sel, id]) : sel.filter(x => x !== id))
  const selectedConvs = convs.filter(c => selected.includes(c.id))
  return (
    <div className={`sidebar-solid flex h-full flex-col border-r border-black/5 dark:border-white/10 px-4 pt-[calc(var(--sat,0px)+0.75rem)] md:pb-4 ${kbOpen ? 'pb-2' : 'pb-[max(0.75rem,env(safe-area-inset-bottom))]'}`}>
      {/* 形象胶囊与搜索框同宽同高（40px）、左右边缘齐平 */}
      <div data-brand-capsule="" className="flex h-10 w-full items-center gap-2 rounded-full bg-black/5 pl-1.5 pr-1.5 ring-1 ring-black/5 dark:bg-white/10 dark:ring-white/10">
        {incognito ? <span className="grid size-7 shrink-0 place-items-center rounded-full bg-neutral-300 dark:bg-neutral-600"><EyeOff className="size-4 text-neutral-500 dark:text-neutral-300" /></span> : <img src={LOGO} alt="肥嘟嘟助手" className="size-7 shrink-0 rounded-full object-cover" />}
        <p className="min-w-0 flex-1 truncate text-[15px] font-semibold leading-none">{brand}</p>
        <button type="button" aria-label="新建对话" title="新建对话" onClick={onNew}
          className="grid size-9 shrink-0 place-items-center rounded-full transition-colors hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/10 dark:active:bg-white/15 md:flex md:h-9 md:w-auto md:px-2.5"
          style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation' }}>
          <SquarePen className="size-4 md:hidden" />
          <span className="hidden whitespace-nowrap text-sm font-medium leading-none md:inline">新建对话</span>
        </button>
      </div>
      <div className="mt-3">
        <NativeInput className="w-full !h-10" value={q} placeholder="搜索对话" aria-label="搜索对话"
          start={<Search />} clearLabel="清除搜索" onClear={() => setQ('')}
          onChange={e => setQ(e.target.value)} />
      </div>
      <div className="mt-3 hidden md:block">
        {/* 桌面导航横排胶囊：与形象胶囊、搜索框同宽齐平（40px），选中态与手机底栏一致 */}
        <GlassTabs aria-label="页面" size="md" value={page} onValueChange={setPage} options={nav}
          highlightClassName="bg-[#0b84ff] shadow-[inset_0_0_0_1px_rgb(0_0_0/.08),0_2px_10px_rgb(11_132_255/.45)] dark:bg-neutral-700 dark:shadow-none"
          className="w-full [&_[role=radio]]:flex-1" />
      </div>
      <div className="mb-1 mt-5 flex items-baseline justify-between px-3">
        <h2 className="text-[13px] font-medium uppercase tracking-wide opacity-50">对话</h2>
        {searching
          ? <p className="text-[12px] opacity-50" aria-live="polite">搜索到 {list.length} 个对话</p>
          : selected.length > 0 && <p className="text-[12px] opacity-50" aria-live="polite">已选 {selected.length} 个</p>}
      </div>
      {selected.length > 0 && (
        <div className="mb-2 flex items-center gap-3 px-1" role="toolbar" aria-label="已选对话操作">
          <Btn size="sm" className="px-3" aria-label={selected.length >= list.length ? '全不选' : '全选'} onClick={() => setSelected(selected.length >= list.length ? [] : list.map(c => c.id))}>{selected.length >= list.length ? '全不选' : '全选'}</Btn>
          <GlassDialog alert>
            <GlassDialogTrigger asChild>
              <Btn size="sm" className="px-3 text-red-500">删除</Btn>
            </GlassDialogTrigger>
            <GlassDialogContent>
              <GlassDialogTitle>{selected.length > 1 ? `删除选中的 ${selected.length} 个对话？` : '删除这个对话？'}</GlassDialogTitle>
              <GlassDialogDescription>
                {selected.length > 1
                  ? `选中的 ${selected.length} 个对话将被删除，无法恢复。`
                  : `「${selectedConvs[0]?.title ?? ''}」将被删除，无法恢复。`}
              </GlassDialogDescription>
              <GlassDialogFooter>
                <GlassDialogClose variant="quiet">取消</GlassDialogClose>
                <GlassDialogClose variant="destructive" value="confirm"
                  onClick={() => { onDelete(selected); setSelected([]) }}>删除</GlassDialogClose>
              </GlassDialogFooter>
            </GlassDialogContent>
          </GlassDialog>
          {selected.length === 1 && (
            <Btn size="sm" className="px-3" onClick={() => selectedConvs[0] && onShare(selectedConvs[0])}>分享</Btn>
          )}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-1">
        {list.length === 0 && (
          <p className="px-2 py-8 text-center text-sm opacity-50">
            {q ? '没有匹配的对话' : '暂无历史对话'}
          </p>
        )}
        {list.map(c => {
          const last = c.msgs[c.msgs.length - 1]
          const activeRow = c.id === activeId && page === 'chat'
          const checked = selected.includes(c.id)
          return (
            <div key={c.id}
              className={`group flex min-h-11 items-start gap-2.5 rounded-2xl px-3 py-2.5 ${activeRow ? 'bg-[#0b84ff] text-white' : checked ? 'bg-black/5 dark:bg-white/10' : 'hover:bg-black/5 dark:hover:bg-white/10'}`}>
              {/* 待选框：独立液态玻璃圆钮（官方 Checkbox 画布在无 WebGL 内核不绘制且无
                  CSS 兜底，会看不见；圆钮全环境可见，选中蓝底白勾） */}
              <Btn size="sm" role="checkbox" aria-checked={checked}
                aria-label={`选择对话 ${c.title}`}
                material={checked ? 'tinted' : 'clear'}
                icon={checked ? <Check /> : undefined}
                style={{ width: 24, height: 24, minWidth: 24, padding: 0 }}
                className={`mt-1 shrink-0 px-0 [&_svg]:size-3 ${checked ? 'bg-[#0b84ff] text-white ring-1 ring-[#0b84ff]' : activeRow ? 'bg-white/25 text-white ring-1 ring-white/50' : 'ring-1 ring-black/15 dark:ring-white/25'}`}
                onClick={() => toggleSelect(c.id, !checked)} />
              <button className="min-w-0 flex-1 text-left"
                onClick={() => selected.length > 0 ? toggleSelect(c.id, !checked) : onPick(c.id)}>
                <span className="block min-w-0">
                  <span className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{c.title}</span>
                    <span className={`shrink-0 text-[11px] ${activeRow ? 'text-white/75' : 'opacity-45'}`}>
                      {fmtListTime(c.updatedAt)}
                    </span>
                  </span>
                  <span className={`mt-0.5 line-clamp-2 text-[13px] leading-snug ${activeRow ? 'text-white/80' : 'opacity-55'}`}>
                    {last ? last.content.replace(/\s+/g, ' ').slice(0, 60) : '暂无消息'}
                  </span>
                </span>
              </button>
            </div>
          )
        })}
      </div>
      <div className="shrink-0 pt-2 md:hidden">
        {/* 吸底按钮在抽屉实底上用 tinted 玻璃：实感不透明，不被右侧模糊带透明 */}
        <Btn size="lg" material="tinted" className="w-full bg-white shadow-sm ring-1 ring-black/5 dark:bg-[#2c2c2e] dark:ring-white/10" icon={<SquarePen />} onClick={onNew}>新对话</Btn>
      </div>
    </div>
  )
}

function CallPage({ settings, incognito, send, abortSend, onGoSettings }: {
  settings: Settings; incognito?: boolean; onGoSettings: () => void
  send: (t: string, onDelta?: (t: string) => void) => Promise<string>
  abortSend: () => void
}) {
  type Phase = 'idle' | 'listening' | 'thinking' | 'speaking' | 'demo'
  const [phase, setPhase] = useState<Phase>('idle')
  const [muted, setMuted] = useState(false)
  const [speaker, setSpeaker] = useState(true)
  const [secs, setSecs] = useState(0)
  const [, setSubtitle] = useState('')
  const [level, setLevel] = useState(0)
  const [showCaps, setShowCaps] = useState(false)
  const [caps, setCaps] = useState<{ role: 'user' | 'assistant'; text: string }[]>([])
  const capsRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => { capsRef.current?.scrollTo({ top: capsRef.current.scrollHeight, behavior: 'smooth' }) }, [caps, showCaps])
  const pushCap = (role: 'user' | 'assistant', text: string) =>
    setCaps(cs => [...cs.slice(-30), { role, text }])
  const updateLastCap = (text: string) =>
    setCaps(cs => cs.length && cs[cs.length - 1].role === 'assistant'
      ? [...cs.slice(0, -1), { role: 'assistant', text }] : [...cs.slice(-30), { role: 'assistant', text }])
  const state = useRef({ alive: false, muted: false, speaker: true, rec: null as any, stream: null as MediaStream | null, raf: 0, ctx: null as AudioContext | null, onUnmute: null as (() => void) | null })
  const settingsRef = useRef(settings); settingsRef.current = settings
  const brand = settings.demo ? '演示模式' : '肥嘟嘟助手'
  // 未填 API Key / 未获麦克风权限时滑动接听不可用，点按弹出官方液态玻璃弹窗说明
  const [micPerm, setMicPerm] = useState<'granted' | 'prompt' | 'denied' | 'unknown'>('unknown')
  const [blockOpen, setBlockOpen] = useState(false)
  useEffect(() => {
    let status: PermissionStatus | null = null
    const onChange = () => { if (status) setMicPerm(status.state as typeof micPerm) }
    try {
      navigator.permissions?.query({ name: 'microphone' as PermissionName })
        .then(st => { status = st; setMicPerm(st.state as typeof micPerm); st.addEventListener?.('change', onChange) })
        .catch(() => setMicPerm('unknown'))
    } catch { setMicPerm('unknown') }
    // 插件授权页里允许后：广播通知 + 回到侧边栏时重新查询，滑块立即解锁
    let bc: BroadcastChannel | null = null
    try {
      bc = new BroadcastChannel('feidudu-mic')
      bc.onmessage = () => { setMicPerm('granted'); setBlockOpen(false); toast('麦克风已允许', { description: '现在可以滑动接听了' }) }
    } catch { /* noop */ }
    const onFocus = () => {
      try {
        navigator.permissions?.query({ name: 'microphone' as PermissionName })
          .then(st => setMicPerm(st.state as typeof micPerm)).catch(() => {})
      } catch { /* noop */ }
    }
    window.addEventListener('focus', onFocus)
    return () => {
      status?.removeEventListener?.('change', onChange)
      window.removeEventListener('focus', onFocus)
      try { bc?.close() } catch { /* noop */ }
    }
  }, [])
  const blockReason: 'api' | 'mic-denied' | 'mic-prompt' | null =
    settings.demo ? null
    : !settings.apiKey && settings.voiceEngine !== 'browser' ? 'api'
    : micPerm === 'denied' ? 'mic-denied'
    : micPerm !== 'granted' ? 'mic-prompt'
    : null
  const requestMic = async () => {
    // 插件侧边栏弹不出授权框：打开扩展授权页（普通标签页）在那里允许一次
    if (inExtension) {
      openMicAuthPage()
      toast('已打开麦克风授权页', { description: '在新标签页点「允许」后，回来即可滑动接听' })
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach(t => t.stop())
      setMicPerm('granted'); setBlockOpen(false)
      toast('麦克风已允许', { description: '现在可以滑动接听了' })
    } catch {
      setMicPerm('denied')
    }
  }

  const hangUp = useCallback(() => {
    const st = state.current; st.alive = false
    try { st.rec?.abort() } catch { /* noop */ }
    st.stream?.getTracks().forEach(t => t.stop())
    cancelAnimationFrame(st.raf); st.ctx = null; st.onUnmute = null // 共享 AudioContext 不关闭
    stopSpeak()
    st.speaker = true; setSpeaker(true); setSpeakerOutput(true)
    setPhase('idle'); setLevel(0); setSecs(0); setSubtitle(''); setCaps([])
  }, [])

  useEffect(() => () => hangUp(), [hangUp])
  useEffect(() => {
    if (settings.demo && phase !== 'idle' && phase !== 'demo') {
      hangUp()
      setSubtitle('演示模式下语音不可用，请先关闭演示模式并填写 API Key')
      toast('演示模式下语音不可用', { description: '通话已挂断，请先关闭演示模式并填写 API Key' })
    }
  }, [settings.demo, phase, hangUp])
  useEffect(() => {
    if (phase === 'idle') return
    const t = setInterval(() => setSecs(v => v + 1), 1000)
    return () => clearInterval(t)
  }, [phase === 'idle'])

  const listenOnce = async (preWav?: Blob | null): Promise<string> => {
    const st = state.current
    if (dsVoiceReady(settingsRef.current) && st.stream) {
      let wav = preWav ?? null
      if (!wav) {
        const handle = recordSegment(st.stream, {
          silenceMs: 700, maxMs: 30000, noSpeechMs: 15000,
          onLevel: lv => setLevel(lv),
        })
        st.rec = handle
        wav = await handle.done
      }
      setLevel(0)
      if (!wav || !st.alive) return ''
      setPhase('thinking'); setSubtitle('识别中…')
      try {
        const text = await dsTranscribe(settingsRef.current, wav)
        if (text) setSubtitle('') // 识别文字只进字幕悬浮窗，界面不显示
        return text
      } catch (e: any) {
        if (st.alive) {
          setSubtitle(`识别失败：${e?.message ?? e}`)
          toast('语音识别失败', { description: String(e?.message ?? e) })
          await new Promise(r => setTimeout(r, 1200))
        }
        return ''
      }
    }
    return new Promise(resolve => {
      if (!srSupported) { resolve(''); return }
      const rec = new SR(); st.rec = rec
      rec.lang = 'zh-CN'; rec.interimResults = true; rec.continuous = false
      let final = ''
      rec.onresult = (e: any) => {
        let t = ''
        for (const r of e.results) { t += r[0].transcript; if (r.isFinal) final = t }
      }
      rec.onerror = (e: any) => {
        if (st.alive && e.error !== 'aborted') {
          setSubtitle(`识别失败（${e.error}）。系统原生识别在大陆常连不上，建议到设置把语音引擎切到 DeepSeek`)
          toast(`语音识别失败（${e.error}）`, { description: '建议到设置把语音引擎切到 DeepSeek' })
        }
        resolve('')
      }
      rec.onend = () => resolve(final.trim())
      try { rec.start() } catch { resolve('') }
    })
  }

  const start = async () => {
    const st = state.current
    if (settingsRef.current.demo) {
      // 演示模式：滑动接听进入播报通话，语音播报并自动打开字幕显示提示
      unlockPlayback()
      st.alive = true; setSecs(0); setSpeakerOutput(st.speaker); playSfx('callStart')
      setShowCaps(true)
      setCaps([{ role: 'assistant', text: '你正在使用演示模式' }])
      setPhase('demo')
      // 演示播报用系统自带语音；微信/QQ 等非原生浏览器不可用时跳过不播、不崩溃，字幕照常显示
      if (canSystemVoice) { try { speak('你正在使用演示模式', settingsRef.current) } catch { /* 播不了就不播 */ } }
      return
    }
    if (!settingsRef.current.apiKey && settingsRef.current.voiceEngine !== 'browser') {
      setSubtitle('语音需要 API Key，识别和朗读都走 DeepSeek 官方接口。请先去设置填写。')
      toast('语音需要 API Key', { description: '请先去设置填写 DeepSeek API Key' })
      return
    }
    if (!dsVoiceReady(settingsRef.current) && !srSupported) {
      setSubtitle('当前设备不支持系统原生语音识别。' + srHint)
      toast('当前设备不支持系统原生语音识别', { description: srHint })
      return
    }
    try {
      st.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    } catch {
      if (inExtension) {
        openMicAuthPage()
        setSubtitle('已打开麦克风授权页。在新标签页允许后，回来再滑动接听。')
        toast('已打开麦克风授权页', { description: '在新标签页允许麦克风后，回来再滑动接听' })
      } else {
        setSubtitle('麦克风没授权。请允许使用麦克风，再重试。')
        toast('麦克风没授权', { description: '请允许使用麦克风，再重试' })
      }
      return
    }
    unlockPlayback()
    st.alive = true; setSecs(0); setSpeakerOutput(st.speaker); playSfx('callStart')
    try {
      const ctx = sharedAudioCtx(); st.ctx = ctx
      const src = ctx.createMediaStreamSource(st.stream)
      const an = ctx.createAnalyser(); an.fftSize = 256; src.connect(an)
      const data = new Uint8Array(an.frequencyBinCount)
      const tick = () => {
        if (!st.alive) return
        an.getByteTimeDomainData(data)
        let sum = 0; for (const v of data) sum += (v - 128) ** 2
        setLevel(Math.min(1, Math.sqrt(sum / data.length) / 40))
        st.raf = requestAnimationFrame(tick)
      }
      tick()
    } catch { /* meter optional */ }

    let pendingWav: Blob | null = null
    while (st.alive) {
      // 麦克风轨道被系统收回（来电/切后台/设备切换）时自动重新获取，不直接掉线
      if (dsVoiceReady(settingsRef.current) && (!st.stream || st.stream.getAudioTracks().every(t => t.readyState === 'ended'))) {
        try {
          st.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
          sharedAudioCtx()
        } catch {
          setPhase('listening'); setSubtitle('麦克风暂时不可用，正在重试…')
          await new Promise(r => setTimeout(r, 2000)); continue
        }
      }
      if (st.muted) { setPhase('listening'); setSubtitle('已静音，点取消静音恢复'); await new Promise(r => setTimeout(r, 600)); continue }
      setPhase('listening'); setSubtitle('聆听中，说吧…')
      const heard = await listenOnce(pendingWav); pendingWav = null
      if (!st.alive) break
      if (!heard) { await new Promise(r => setTimeout(r, 200)); continue }
      pushCap('user', heard)
      setPhase('thinking'); setSubtitle('')

      // 流式提前朗读：回复生成时攒够一段就喂给朗读队列预合成，不等整段。
      // 以前逐句串行合成，短句念完要干等下一句合成，断断续续；现在短句先
      // 合并（首段约 36 字尽快开口、后续约 72 字），队列里边播边预合成后续段。
      const speech = createSpeakStream(settingsRef.current)
      const pump = speech.done
      let barged = false
      let pendingSpeech = ''
      let firstChunk = true
      let flushTimer = 0
      const pushSpeech = (force = false) => {
        window.clearTimeout(flushTimer)
        while (pendingSpeech && !barged) {
          const threshold = firstChunk ? 36 : 72
          if (!force && pendingSpeech.length < threshold) break
          let chunk = pendingSpeech
          if (chunk.length > 110) {
            const cut = Math.max(chunk.lastIndexOf('。', 110), chunk.lastIndexOf('！', 110),
              chunk.lastIndexOf('？', 110), chunk.lastIndexOf('；', 110), chunk.lastIndexOf('，', 110))
            chunk = chunk.slice(0, cut >= 36 ? cut + 1 : 110)
          }
          pendingSpeech = pendingSpeech.slice(chunk.length)
          firstChunk = false
          setPhase('speaking')
          setSubtitle('') // 要念的文字只进字幕悬浮窗，界面不显示
          speech.push(chunk)
          if (!force) break
        }
        // 生成停顿（联网/思考）时攒着的话别一直等：1.2 秒没新句就先念已攒的
        if (pendingSpeech && !barged && !force) {
          flushTimer = window.setTimeout(() => pushSpeech(true), 1200)
        }
      }

      // 实时打断：生成+朗读全程持续监听，用户开口立即停播、中止生成并接住这句话。
      // 阈值 0.032（正常聆听 0.012）：0.018 时气息/环境小声都能误打断，
      // 提到 0.032 并要求持续 4 帧（约 0.35 秒）确认，正常说话仍能打断、
      // 气息声不触发。生成阶段开口同样算打断（旧版 guard 把它丢弃且不再触发，
      // 播报压着用户念）。
      let bargeRec: RecHandle | null = null
      const startBarge = () => {
        if (!dsVoiceReady(settingsRef.current) || !st.stream || st.muted || barged) return
        bargeRec = recordSegment(st.stream, {
          silenceMs: 700, maxMs: 30000, noSpeechMs: 120000,
          threshold: 0.032, graceMs: 350, loudFrames: 4,
          onLevel: lv => { if (barged) setLevel(lv) },
          onSpeechStart: () => {
            if (barged) return
            barged = true; pendingSpeech = ''
            window.clearTimeout(flushTimer)
            stopSpeak(); abortSend(); speech.finish()
            setPhase('listening'); setSubtitle('聆听中，说吧…')
          },
        })
        st.rec = bargeRec
      }
      startBarge()
      // 静音会 abort 掉打断监听，取消静音时重新开监听（否则本轮再也打不断）
      st.onUnmute = () => { if (!barged && st.alive) { bargeRec?.abort(); startBarge() } }

      let spokenUpTo = 0
      const feedSentences = (full: string, flush = false) => {
        const rest = full.slice(spokenUpTo)
        const parts = rest.match(/[^。！？；.!?;\n]+[。！？；.!?;\n]+/g) ?? []
        let used = 0
        for (const part of parts) {
          if (part.trim().length >= 2) { pendingSpeech += part.trim(); used += part.length }
          else break
        }
        spokenUpTo += used
        if (flush) {
          const tail = full.slice(spokenUpTo).trim()
          if (tail) pendingSpeech += tail
          spokenUpTo = full.length
          pushSpeech(true)
        } else pushSpeech()
      }
      const reply = await send(heard, t => {
        updateLastCap(t.replace(/[*#`]/g, ''))
        if (!barged) feedSentences(t)
      })
      if (!barged) feedSentences(reply, true)
      speech.finish()
      await pump
      st.onUnmute = null
      if (!st.alive) break
      if (barged && bargeRec) {
        // 打断的那句话已在录，录完直接识别进入下一轮
        const wav = await (bargeRec as RecHandle).done
        setLevel(0)
        pendingWav = wav
      } else {
        ;(bargeRec as RecHandle | null)?.abort()
      }
    }
  }

  const inCall = phase !== 'idle'
  const timer = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`
  const phaseText = !inCall ? '语音通话'
    : phase === 'demo' ? '演示模式'
    : muted ? '已静音'
    : phase === 'listening' ? '聆听中'
    : phase === 'thinking' ? '思考中…' : '说话中（开口可打断）'

  return (
    <div className="call-bg relative flex min-h-0 flex-1 flex-col items-center overflow-hidden px-4 text-neutral-900 dark:text-white pt-[calc(var(--sat,0px)+2.5rem)] pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:justify-center md:pb-10 md:pt-10">
      <button onClick={() => { if (phase === 'speaking') stopSpeak() }}
        aria-label="打断播报" className="relative mt-4 md:mt-0">
        <span className="absolute inset-0 -m-8 rounded-full bg-[#007aff]/25 dark:bg-[#0a84ff]/40 blur-3xl transition-opacity duration-150"
          style={{ opacity: phase === 'speaking' ? 0.8 : phase === 'listening' ? 0.35 + level * 0.65 : inCall ? 0.5 : 0.3 }} />
        <span className={`relative grid size-32 md:size-40 place-items-center overflow-hidden rounded-full bg-white shadow-2xl ring-1 ring-white/30 transition-transform ${phase === 'thinking' ? 'animate-pulse' : ''}`}
          style={{ transform: `scale(${1 + (phase === 'listening' ? level * 0.1 : 0)})` }}>
          {incognito ? <span className="grid size-full place-items-center bg-neutral-300 dark:bg-neutral-600"><EyeOff className="size-16 text-neutral-500 dark:text-neutral-300" /></span> : <img src={LOGO} alt="肥嘟嘟助手" className="size-full object-cover" />}
        </span>
      </button>
      <h1 className="mt-6 text-[32px] font-semibold leading-tight tracking-tight">{brand}</h1>
      <p className="mt-1.5 text-[15px] text-neutral-500 dark:text-white/70">
        {inCall ? `${phaseText} · ${timer}` : phaseText}
      </p>
      {inCall && (
        <div className="absolute right-4 top-[calc(var(--sat,0px)+1rem)] z-30">
          <Btn size="lg" aria-label="字幕" aria-pressed={showCaps}
            material={showCaps ? 'tinted' : 'clear'}
            style={showCaps ? { '--glass-tint': '#ffffff' } as any : undefined}
            className={`w-12 rounded-full px-0 ${showCaps ? 'bg-white text-black' : 'text-neutral-700 dark:text-white'}`}
            onClick={() => setShowCaps(v => !v)}>
            <Captions />
          </Btn>
        </div>
      )}
      {inCall && showCaps && (
        <GlassCard material="tinted" className="absolute inset-x-4 bottom-[calc(13.25rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-md rounded-3xl bg-black/55 p-0 text-left text-white md:relative md:inset-auto md:mx-0 md:mt-5 md:w-[min(28rem,100%)] md:max-w-none md:shrink-0 md:self-center">
          <div ref={capsRef} className="max-h-44 overflow-y-auto overscroll-contain px-4 py-3 md:max-h-[min(11rem,28vh)]">
            {caps.length === 0
              ? <p className="py-2 text-center text-sm text-white/70">字幕将显示在这里</p>
              : caps.map((c, i) => (
                <p key={i} className={`py-1 text-[15px] leading-relaxed ${i === caps.length - 1 ? 'font-medium text-white' : 'text-white/60'}`}>
                  <span className="mr-1.5 text-xs opacity-70">{c.role === 'user' ? '你' : '肥嘟嘟'}</span>{c.text}
                </p>
              ))}
          </div>
        </GlassCard>
      )}

      <div className="mt-auto flex shrink-0 flex-col items-center gap-5 pt-8 md:mt-8 md:pt-0">
        {!inCall ? (
          <div className="flex h-16 w-[264px] items-center justify-center" onPointerDown={blockReason ? () => setBlockOpen(true) : undefined}>
          <div className="w-[230px] shrink-0 origin-center scale-[1.15]">
          <GlassSlideToConfirm
            size="lg"
            fillClassName="bg-[#34c759] text-white"
            pendingLabel="正在接通"
            successLabel="已接通"
            disabled={!!blockReason}
            onConfirm={start}
          >
            滑动接听
          </GlassSlideToConfirm>
          </div>
          <GlassDialog open={blockOpen} onOpenChange={setBlockOpen}>
            <GlassDialogContent>
              <GlassDialogTitle>
                {blockReason === 'api' ? '还没填写 API Key'
                  : blockReason === 'mic-denied' ? '麦克风权限被拒绝'
                  : '需要麦克风权限'}
              </GlassDialogTitle>
              <GlassDialogDescription>
                {blockReason === 'api' ? '语音通话的识别和朗读走 DeepSeek 官方接口，先去设置填写 API Key，再回来滑动接听。'
                  : blockReason === 'mic-denied'
                    ? inExtension
                      ? '麦克风权限被拒绝。点下方按钮打开授权页，按页上说明在浏览器设置里改为允许，再回来滑动接听。'
                      : '浏览器已拒绝麦克风权限。请在浏览器地址栏的站点设置里允许麦克风，再回来滑动接听。'
                  : inExtension
                    ? '插件侧边栏无法弹出授权框。点下方按钮打开授权页，在新标签页允许一次，之后即可滑动接听。'
                    : '语音通话需要使用麦克风。允许后即可滑动接听。'}
              </GlassDialogDescription>
              <GlassDialogFooter>
                <GlassDialogClose>取消</GlassDialogClose>
                {blockReason === 'mic-prompt'
                  ? <GlassDialogClose variant="solid" action={requestMic}>{inExtension ? '打开授权页' : '允许麦克风'}</GlassDialogClose>
                  : blockReason === 'mic-denied'
                    ? inExtension
                      ? <GlassDialogClose variant="solid" action={requestMic}>打开授权页</GlassDialogClose>
                      : <GlassDialogClose variant="solid">知道了</GlassDialogClose>
                    : <GlassDialogClose variant="solid" action={() => onGoSettings()}>去设置</GlassDialogClose>}
              </GlassDialogFooter>
            </GlassDialogContent>
          </GlassDialog>
          </div>
        ) : (
          <div className="flex items-start gap-10">
            <div className="flex flex-col items-center gap-2">
              <Btn size="xl" aria-label={muted ? '取消静音' : '静音'} aria-pressed={muted}
                className="w-16 rounded-full px-0"
                onClick={() => { const m = !muted; setMuted(m); state.current.muted = m; if (m) { try { state.current.rec?.abort() } catch { /* noop */ } } else state.current.onUnmute?.() }}>
                {muted ? <MicOff /> : <Mic />}
              </Btn>
              <span className="text-xs text-neutral-600 dark:text-white/85">{muted ? '取消静音' : '静音'}</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <Btn size="xl" aria-label="挂断" data-sfx="off" material="tinted" onClick={() => { playSfx('hangup'); hangUp() }}
                style={{ '--glass-tint': '#ff3b30' } as any}
                className="w-16 rounded-full px-0 bg-[#ff3b30] text-white">
                <Phone className="rotate-[135deg]" />
              </Btn>
              <span className="text-xs text-neutral-600 dark:text-white/85">挂断</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <Btn size="xl" aria-label={speaker ? '扬声器已开，点按静音' : '扬声器已静音，点按播放声音'} aria-pressed={speaker}
                className="w-16 rounded-full px-0"
                onClick={() => { const v = !speaker; setSpeaker(v); state.current.speaker = v; setSpeakerOutput(v) }}>
                {speaker ? <Volume2 /> : <VolumeX />}
              </Btn>
              <span className="text-xs text-neutral-600 dark:text-white/85">{speaker ? '扬声器已开' : '扬声器已关'}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}


function platformKind(): 'ios' | 'harmony' | 'android' | 'other' {
  const ua = navigator.userAgent
  if (/HarmonyOS|ArkWeb/i.test(ua)) return 'harmony'
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'other'
}

function SettingsPage({ settings, patch, installEvt, openDrawer, onShowPrivacy }: {
  settings: Settings; patch: (p: Partial<Settings>) => void
  installEvt: any; openDrawer: () => void; onShowPrivacy: () => void
}) {
  const [keyDraft, setKeyDraft] = useState('')
  // 系统音色：仅系统浏览器环境读取，微信等内置 WebView 不调用 getVoices
  const [sysVoices, setSysVoices] = useState<SpeechSynthesisVoice[]>([])
  useEffect(() => {
    if (!canSystemVoice) return
    const load = () => setSysVoices(listSystemVoices())
    load()
    const synth = getSynth()
    synth?.addEventListener?.('voiceschanged', load)
    return () => synth?.removeEventListener?.('voiceschanged', load)
  }, [])
  const extractKey = (text: string) => text.match(/sk-[A-Za-z0-9_-]{8,}/)?.[0] ?? ''
  const saveKey = (raw: string) => {
    const key = extractKey(raw) || raw.trim()
    if (!key) { toast('还没输入 API Key', { description: '粘贴或输入 sk- 开头的 Key 再保存' }); return false }
    if (!key.startsWith('sk-')) { toast('这不像 DeepSeek API Key', { description: 'Key 应以 sk- 开头，请检查后重试' }); return false }
    patch({ apiKey: key, demo: false })
    setKeyDraft('')
    toast('API Key 已保存', { description: `已保存 ${key.slice(0, 3)}****${key.slice(-4)}，演示模式已关闭` })
    return true
  }
  const pasteKey = async () => {
    let text = ''
    try { text = await navigator.clipboard.readText() } catch {
      toast('读不到剪贴板', { description: '未获得剪贴板权限，请在下方输入框长按粘贴后点保存' }); return
    }
    const key = extractKey(text)
    if (!key) {
      toast('剪贴板里没有 API Key', { description: '没找到 sk- 开头的 Key。去 platform.deepseek.com 申请后复制，再回来点粘贴' })
      return
    }
    saveKey(key)
  }
  const clearKey = () => {
    setKeyDraft('')
    patch({ apiKey: '' })
    toast('API Key 已清空')
  }
  const masked = settings.apiKey ? `${settings.apiKey.slice(0, 3)}****${settings.apiKey.slice(-4)}` : ''
  const kind = platformKind()
  // 区分「已安装」与「正在 PWA 内」：已安装时网页端显示「在应用内打开」，PWA 内整组隐藏
  const [inApp, setInApp] = useState(() => isStandalone())
  const [installed, setInstalled] = useState(() => isStandalone() || wasInstalled())
  useEffect(() => {
    const mq = window.matchMedia?.('(display-mode: standalone)')
    const onMq = () => {
      const nowInApp = !!mq?.matches || isStandalone()
      setInApp(nowInApp)
      if (nowInApp) { markInstalled(); setInstalled(true) }
    }
    const onInstalled = () => { markInstalled(); setInstalled(true) }
    const onChange = () => { setInApp(isStandalone()); setInstalled(isStandalone() || wasInstalled()) }
    if (isStandalone()) markInstalled()
    void checkRelatedInstalled().then(ok => { if (ok) { markInstalled(); setInstalled(true) } })
    mq?.addEventListener?.('change', onMq)
    window.addEventListener('appinstalled', onInstalled)
    window.addEventListener('ckacka-installed-change', onChange)
    return () => {
      mq?.removeEventListener?.('change', onMq)
      window.removeEventListener('appinstalled', onInstalled)
      window.removeEventListener('ckacka-installed-change', onChange)
    }
  }, [])

  const install = async () => {
    if (!installEvt) return
    installEvt.prompt()
    const choice = await installEvt.userChoice.catch(() => null)
    if (choice?.outcome === 'accepted') toast('正在安装 肥嘟嘟助手')
  }

  const cats = [
    { value: 'deepseek', label: '模型' },
    { value: 'voice', label: '语音' },
    { value: 'look', label: '外观' },
    ...(inApp || inExtension ? [] : [{ value: 'app', label: '应用' }]),
  ]
  const [cat, setCat] = useState('deepseek')
  const scrollRef = useRef<HTMLDivElement>(null)
  const secRefs = useRef<Record<string, HTMLElement | null>>({})
  const jumpUntil = useRef(0)
  const headRef = useRef<HTMLDivElement>(null)
  const jumpCat = (v: string) => {
    jumpUntil.current = Date.now() + 1400
    setCat(v)
    const box = scrollRef.current
    const el = secRefs.current[v]
    if (!box || !el) return
    // 只滚动设置内容容器到对应分组，框架固定不动；不用 scrollIntoView（会连带滚动外层导致页面错位）
    const headH = headRef.current?.offsetHeight ?? 0
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - headH - 8
    box.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  }
  const spyCat = () => {
    const box = scrollRef.current
    if (!box) return
    if (Date.now() < jumpUntil.current) return
    const top = box.getBoundingClientRect().top
    let cur = 'deepseek'
    for (const c of cats) {
      const el = secRefs.current[c.value]
      if (el && el.getBoundingClientRect().top - top <= box.clientHeight * 0.6) cur = c.value
    }
    setCat(prev => (prev === cur ? prev : cur))
  }

  const group = 'overflow-hidden rounded-[20px] bg-[var(--secondary-grouped-background)] shadow-sm'
  const rowCls = 'flex min-h-12 items-center gap-3 px-4 py-2.5'
  const sep = 'border-t border-black/5 dark:border-white/10'
  const label = 'flex-1 text-[16px]'

  const steps: Record<string, string[]> = {
    ios: ['在 Safari 中打开本应用（不要在微信等 App 内打开）', '点底部工具栏的「分享」按钮（方框加向上箭头）', '在菜单里选「添加到主屏幕」', '点右上角「添加」，桌面上就有了'],
    android: ['打开本应用', '点右上角「⋮」菜单', '选「安装应用」或「添加到主屏幕」', '确认后桌面上就有了'],
    harmony: ['打开本应用', '点底部「菜单」', '选「添加到桌面」/「添加书签到桌面」', '确认后桌面上就有了；若提示安装应用，直接点安装'],
    other: ['打开本应用', '点地址栏右侧的安装图标，或菜单里的「安装应用」', '确认后桌面/开始菜单里就有了'],
  }
  const kindName = { ios: '苹果 iPhone / iPad', android: '安卓', harmony: '鸿蒙', other: '电脑 / 其他' }[kind]

  return (
    <div ref={scrollRef} onScroll={spyCat} className="settings-bg min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8">
      {/* 粘性顶栏遮罩横向铺满整个内容区，左右不留空隙 */}
      <div ref={headRef} className="settings-head sticky top-0 z-20 border-b border-black/5 px-4 pb-2.5 pt-[calc(var(--sat,0px)+0.75rem)] dark:border-white/10 md:px-5 md:pt-5">
        <div className="mx-auto w-full max-w-2xl md:max-w-4xl">
          <div className="flex items-center gap-3">
            <span className="md:hidden">
              <Btn size="md" aria-label="历史对话" icon={<PanelLeft />} onClick={openDrawer} />
            </span>
            <h1 className="text-[34px] font-bold leading-tight">设置</h1>
          </div>
          <GlassTabs aria-label="设置分类" size="md" value={cat} onValueChange={jumpCat} options={cats.map(c => ({ value: c.value, label: <span className={cat === c.value ? 'text-white' : undefined}>{c.label}</span> }))}
            highlightClassName="bg-[#0b84ff] shadow-[inset_0_0_0_1px_rgb(0_0_0/.08),0_2px_10px_rgb(11_132_255/.45)] dark:bg-neutral-700 dark:shadow-none"
            className="mt-3 w-full [&_[role=radio]]:flex-1" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-2xl px-4 md:max-w-4xl md:px-5">

        <h2 ref={el => { secRefs.current.deepseek = el }} className="mb-2 mt-6 scroll-mt-40 px-4 text-[13px] uppercase tracking-wide opacity-50">DeepSeek</h2>
        <section className={group}>
          <div className={`${rowCls} flex-col !items-stretch gap-3 py-3`}>
            <span className="flex items-center gap-2 text-[16px]"><KeyRound className="size-4.5 opacity-60" /> API Key
              {masked && <span className="text-sm opacity-50">已保存 {masked}</span>}
            </span>
            <Btn size="lg" className="w-full" onClick={pasteKey}>直接粘贴剪贴板里的 Key</Btn>
            <div className="flex items-center gap-3">
              <NativeInput className="min-w-0 flex-1" type="text" value={keyDraft} aria-label="API Key"
                autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                inputClassName="[-webkit-text-security:disc]"
                placeholder={masked ? `已保存 ${masked}` : 'sk-…'}
                clearLabel="清除输入" onClear={() => setKeyDraft('')}
                onChange={e => setKeyDraft(e.target.value)} />
              <Btn size="lg" aria-label="保存" material="tinted"
                className="bg-[#0b84ff] text-white"
                onClick={() => saveKey(keyDraft)}>保存</Btn>
            </div>
            {masked && (
              <button className="self-end text-xs opacity-45 underline" onClick={clearKey}>清除已保存的 Key</button>
            )}
          </div>
          <div className={`${rowCls} ${sep} flex-col !items-stretch gap-1.5 py-3`}>
            <GlassSelect label="模型" className="w-full" value={settings.model}
              onValueChange={v => v && patch({ model: v })}
              options={[
                { value: 'deepseek-flash', label: 'deepseek-flash（快速）' },
                { value: 'deepseek-v4-pro', label: 'deepseek-v4-pro（专业）' },
              ]} />
          </div>
          <div className={`${rowCls} ${sep}`}>
            <span className={label}>演示模式
            </span>
            <Switch label="" labelSide="left" size="md"
              checked={settings.demo} onChange={v => patch({ demo: v })} />
          </div>
          <div className={`${rowCls} ${sep}`}>
            <span className={label}>联网搜索
            </span>
            <Switch label="" labelSide="left" size="md"
              checked={settings.webSearch} onChange={v => patch({ webSearch: v })} />
          </div>
          <div className={`${rowCls} ${sep}`}>
            <span className={label}>深度思考
            </span>
            <Switch label="" labelSide="left" size="md"
              checked={settings.thinking} onChange={v => patch({ thinking: v })} />
          </div>
        </section>

        <h2 ref={el => { secRefs.current.voice = el }} className="mb-2 mt-8 scroll-mt-40 px-4 text-[13px] uppercase tracking-wide opacity-50">语音</h2>
        <section className={group}>
          <div className={`${rowCls} flex-col !items-stretch gap-1.5 py-3`}>
            <GlassSelect label="语音引擎" className="w-full"
              value={settings.voiceEngine}
              onValueChange={v => v && patch({ voiceEngine: v as Settings['voiceEngine'] })}
              options={[
                { value: 'auto', label: '自动' },
                { value: 'deepseek', label: 'DeepSeek 官方' },
                { value: 'browser', label: '系统原生' },
              ]} />
            <p className="text-xs leading-relaxed opacity-55">
              当前状态：{settings.demo ? '演示模式，语音不可用' : settings.voiceEngine === 'browser' ? '系统原生识别+朗读' : !settings.apiKey ? '未填 API Key，语音不可用' : 'DeepSeek 官方识别+朗读'}
            </p>
          </div>
          <div className={`${rowCls} ${sep} flex-col !items-stretch gap-1.5 py-3`}>
            <GlassSelect label="朗读音色" className="w-full"
              value={canSystemVoice ? settings.dsVoice : (settings.dsVoice === 'tide' ? 'tide' : 'stella')}
              onValueChange={v => { if (v) patch({ dsVoice: v }) }}
              options={[
                { value: 'stella', label: 'stella（DeepSeek 女声）' },
                { value: 'tide', label: 'tide（DeepSeek 男声）' },
                ...(canSystemVoice ? [
                  { value: 'sys:default', label: '系统默认音色' },
                  ...sysVoices.map(v => ({ value: `sys:${v.voiceURI}`, label: `系统 · ${v.name}` })),
                ] : []),
              ]} />
          </div>
          <div className={`${rowCls} ${sep}`}>
            <RangeSlider label="语速" size="md" showValue={false} min={5} max={20} step={1}
              value={Math.round(settings.rate * 10)}
              onChange={v => patch({ rate: v / 10 })} />
            <span className="w-8 text-right text-sm tabular-nums opacity-60">{settings.rate.toFixed(1)}</span>
          </div>
          {canSystemVoice && (settings.dsVoice.startsWith('sys:') || settings.voiceEngine === 'browser') && (
          <div className={`${rowCls} ${sep}`}>
            <RangeSlider label="音调" size="md" showValue={false} min={5} max={20} step={1}
              value={Math.round((settings.pitch || 1) * 10)}
              onChange={v => patch({ pitch: v / 10 })} />
            <span className="w-8 text-right text-sm tabular-nums opacity-60">{(settings.pitch || 1).toFixed(1)}</span>
          </div>
          )}
          <div className={`${rowCls} ${sep}`}>
            <span className={label}>语音播报
            </span>
            <Switch label="" labelSide="left" size="md"
              checked={settings.autoSpeak} onChange={v => patch({ autoSpeak: v })} />
          </div>
          <div className={`${rowCls} ${sep}`}>
            <span className={label}>系统音效
            </span>
            <Switch label="" labelSide="left" size="md"
              checked={settings.sfx} onChange={v => { patch({ sfx: v }); if (v) { setSfxEnabled(true); playSfx('toggleOn') } }} />
          </div>
          <div className={`${rowCls} ${sep}`}>
            <Btn size="md" icon={<Play />}
              onClick={() => speak('你好，我是 肥嘟嘟助手，这是当前音色。', settings)}>试听</Btn>
          </div>
        </section>

        <h2 ref={el => { secRefs.current.look = el }} className="mb-2 mt-8 scroll-mt-40 px-4 text-[13px] uppercase tracking-wide opacity-50">外观</h2>
        <section className={group}>
          <div className={rowCls}>
            <span className={label}>跟随系统
            </span>
            <Switch label="" labelSide="left" size="md"
              checked={settings.autoDark} onChange={v => patch({ autoDark: v })} />
          </div>
          {!settings.autoDark && (
          <div className={`${rowCls} ${sep}`}>
            <span className={label}>深色模式</span>
            <Switch label="" labelSide="left" size="md"
              checked={settings.dark} onChange={v => patch({ dark: v, autoDark: false })} />
          </div>
          )}
        </section>

        {!inApp && !inExtension && (<>
        <h2 ref={el => { secRefs.current.app = el }} className="mb-2 mt-8 scroll-mt-40 px-4 text-[13px] uppercase tracking-wide opacity-50">应用</h2>
        <section className={group}>
          <div className={`${rowCls} flex-col !items-stretch gap-2.5 py-3.5`}>
            <span className="flex items-center gap-2 text-[16px]">
              {installed
                ? <><ExternalLink className="size-4.5 opacity-60" /> 在应用内打开</>
                : <><Download className="size-4.5 opacity-60" /> 添加到桌面 / 安装应用</>}
            </span>
            {installed ? (
              <Btn size="lg" className="w-full" icon={<ExternalLink />}
                onClick={() => toast('请从桌面打开肥嘟嘟助手', { description: '点桌面上的肥嘟嘟助手图标即可在应用内打开', duration: 3500 })}>
                在应用内打开
              </Btn>
            ) : installEvt ? (
              <Btn size="lg" className="w-full" icon={<Download />} onClick={install}>
                一键安装到桌面
              </Btn>
            ) : (
              <GlassDialog>
                <GlassDialogTrigger asChild><Btn size="lg" icon={<Download />} className="w-full">
                  添加到桌面（{kindName}）
                </Btn></GlassDialogTrigger>
                <GlassDialogContent>
                  <GlassDialogTitle>添加到桌面</GlassDialogTitle>
                  <GlassDialogDescription>
                    {kindName}的操作步骤：
                  </GlassDialogDescription>
                  <ol className="space-y-2 text-left text-[15px] leading-relaxed">
                    {steps[kind].map((s, i) => (
                      <li key={i} className="flex gap-2.5">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#0b84ff] text-[13px] font-semibold text-white">{i + 1}</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                  <GlassDialogFooter>
                    <GlassDialogClose variant="solid">知道了</GlassDialogClose>
                  </GlassDialogFooter>
                </GlassDialogContent>
              </GlassDialog>
            )}
          </div>
          {window.matchMedia('(min-width: 768px)').matches && (
          <div className={`${rowCls} ${sep} flex-col !items-stretch gap-2.5 py-3.5`}>
            <span className="flex items-center gap-2 text-[16px]">
              <Globe className="size-4.5 opacity-60" /> 浏览器插件（Chrome / Edge）
            </span>
            <p className="text-[13px] leading-relaxed opacity-50">Edge 扩展已上线 Edge 商店，点击即可下载安装，在侧边栏里对话和语音通话。Chrome 用户或想手动安装的，也可一键下载插件包，解压后在浏览器扩展页开启开发者模式，点「加载已解压的扩展程序」选解压出的文件夹即可。</p>
            <Btn size="lg" className="w-full" icon={<ExternalLink />}
              onClick={() => window.open('https://microsoftedge.microsoft.com/addons/detail/%E8%82%A5%E5%98%9F%E5%98%9F%E5%8A%A9%E6%89%8B/ibmaepekkhgbkhoemciigachajfdohmi', '_blank', 'noopener')}>
              去 Edge 商店下载安装
            </Btn>
            <Btn size="lg" className="w-full" icon={<Download />}
              onClick={async () => {
                try {
                  await downloadBrowserExtension(APP_VERSION)
                  toast('插件已下载', { description: '解压后到 chrome://extensions 开启开发者模式，加载已解压的扩展程序', duration: 6000 })
                } catch {
                  toast('插件下载失败', { description: '网络异常，请稍后再试' })
                }
              }}>
              一键下载浏览器插件
            </Btn>
          </div>
          )}
        </section>
        </>)}

        <footer className="px-4 pb-2 pt-10 text-center">
          <p className="text-[13px] opacity-50">肥嘟嘟助手 · 版本 {APP_VERSION}</p>
          <p className="mt-1 text-[13px] opacity-50">当前模型 · {settings.model}</p>
          <p className="mt-1 text-[13px] opacity-50">© 树洞开发组 版权所有</p>
          <p className="mt-1 text-[13px] opacity-50">接口来自 DeepSeek</p>
          <button className="mt-2 text-[13px] text-[#007aff] dark:text-[#0a84ff]" onClick={onShowPrivacy}>隐私协议与用户协议</button>
        </footer>
      </div>
    </div>
  )
}
