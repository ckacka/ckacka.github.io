import { useCallback, useEffect, useRef, useState } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import {
  MessageCircle, Phone, Settings as SettingsIcon, Mic, Send, Volume2, Square,
  PhoneOff, MicOff, Plus, Trash2, Sparkles, KeyRound, Moon, Play,
} from 'lucide-react'

type Msg = { role: 'user' | 'assistant'; content: string }
type Page = 'chat' | 'call' | 'settings'
type Settings = {
  apiKey: string; model: string; voiceURI: string; rate: number; pitch: number
  dark: boolean; demo: boolean
}
const LS = { msgs: 'ckacka-msgs', set: 'ckacka-settings' }
const defaultSettings: Settings = {
  apiKey: '', model: 'deepseek-chat', voiceURI: '', rate: 1, pitch: 1,
  dark: false, demo: false,
}
function load<T>(k: string, fb: T): T {
  try { const v = localStorage.getItem(k); return v ? { ...fb, ...JSON.parse(v) } : fb } catch { return fb }
}

const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
const srSupported = !!SR
const srHint = '语音识别用的是浏览器自带服务：Chrome 的识别走 Google，中国大陆可能连不上；Edge / Safari 相对可用。识别失败时请换 Edge/Safari，或直接打字。'
function speak(text: string, s: Settings, onend?: () => void) {
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text.replace(/[*#`>_-]/g, '').slice(0, 600))
  u.lang = 'zh-CN'; u.rate = s.rate; u.pitch = s.pitch
  const v = speechSynthesis.getVoices().find(v => v.voiceURI === s.voiceURI)
  if (v) u.voice = v
  if (onend) { u.onend = onend; u.onerror = onend }
  speechSynthesis.speak(u)
}

async function streamChat(
  history: Msg[], s: Settings, onDelta: (t: string) => void, signal: AbortSignal,
): Promise<string> {
  if (s.demo || !s.apiKey) {
    const last = history[history.length - 1]?.content ?? ''
    const reply = `（演示模式）你说的是「${last}」。\n\n这是本地模拟回复，界面和语音都可以先体验。去「设置」填入 DeepSeek API Key 后，我就能真正回答了。Key 在 platform.deepseek.com 申请，只存在你这台设备的浏览器里。`
    let out = ''
    for (const ch of reply) {
      if (signal.aborted) break
      out += ch; onDelta(out)
      await new Promise(r => setTimeout(r, 18))
    }
    return out
  }
  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.apiKey}` },
    body: JSON.stringify({
      model: s.model, stream: true,
      messages: [
        { role: 'system', content: '你是 ckacka助手，一个简洁友好的中文 AI 助手。回答简明扼要，语音场景下更要口语化、短句。' },
        ...history.slice(-20),
      ],
    }),
  })
  if (!res.ok || !res.body) throw new Error(`DeepSeek 返回 ${res.status}，请检查 API Key 和余额`)
  const reader = res.body.getReader(); const dec = new TextDecoder()
  let buf = '', out = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    const lines = buf.split('\n'); buf = lines.pop() ?? ''
    for (const line of lines) {
      const t = line.trim()
      if (!t.startsWith('data:')) continue
      const data = t.slice(5).trim()
      if (data === '[DONE]') continue
      try {
        const delta = JSON.parse(data).choices?.[0]?.delta?.content ?? ''
        if (delta) { out += delta; onDelta(out) }
      } catch { /* partial */ }
    }
  }
  return out
}

function Md({ text }: { text: string }) {
  const inline = (s: string, k: number) => (
    <span key={k}>{s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) =>
      p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong>
      : p.startsWith('`') ? <code key={i} className="rounded bg-black/10 dark:bg-white/15 px-1 text-[13px]">{p.slice(1, -1)}</code>
      : p)}</span>
  )
  return (
    <div className="space-y-1.5 text-[15px] leading-relaxed break-words">
      {text.split('\n').map((line, i) => {
        if (/^#{1,3}\s/.test(line)) return <p key={i} className="font-semibold">{inline(line.replace(/^#+\s/, ''), i)}</p>
        if (/^[-*]\s/.test(line)) return <p key={i} className="pl-4 -indent-3">• {inline(line.slice(2), i)}</p>
        return line.trim() ? <p key={i}>{inline(line, i)}</p> : null
      })}
    </div>
  )
}

export default function App() {
  const [page, setPage] = useState<Page>('chat')
  const [settings, setSettings] = useState<Settings>(() => load(LS.set, defaultSettings))
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    try { return JSON.parse(localStorage.getItem(LS.msgs) ?? '[]') } catch { return [] }
  })
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [notice, setNotice] = useState('')
  const abortRef = useRef<AbortController | null>(null)
  const recRef = useRef<any>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const settingsRef = useRef(settings); settingsRef.current = settings
  const msgsRef = useRef(msgs); msgsRef.current = msgs

  useEffect(() => { localStorage.setItem(LS.set, JSON.stringify(settings)) }, [settings])
  useEffect(() => { localStorage.setItem(LS.msgs, JSON.stringify(msgs.slice(-100))) }, [msgs])
  useEffect(() => { document.documentElement.classList.toggle('dark', settings.dark) }, [settings.dark])
  useEffect(() => { scrollRef.current?.scrollTo({ top: 1e9, behavior: 'smooth' }) }, [msgs, page])
  const patch = (p: Partial<Settings>) => setSettings(s => ({ ...s, ...p }))

  const send = useCallback(async (text: string): Promise<string> => {
    const q = text.trim(); if (!q) return ''
    const history = [...msgsRef.current, { role: 'user' as const, content: q }]
    setMsgs([...history, { role: 'assistant', content: '' }])
    setBusy(true)
    const ctrl = new AbortController(); abortRef.current = ctrl
    try {
      return await streamChat(history, settingsRef.current, t =>
        setMsgs(m => [...m.slice(0, -1), { role: 'assistant', content: t }]), ctrl.signal)
    } catch (e: any) {
      const msg = `出错了：${e?.message ?? e}`
      setMsgs(m => [...m.slice(0, -1), { role: 'assistant', content: msg }])
      return msg
    } finally { setBusy(false) }
  }, [])

  const toggleVoiceInput = () => {
    if (listening) { recRef.current?.stop(); return }
    if (!srSupported) { setNotice('这个浏览器不支持语音识别。' + srHint); return }
    const rec = new SR()
    rec.lang = 'zh-CN'; rec.interimResults = true; rec.continuous = false
    rec.onresult = (e: any) => {
      let t = ''
      for (const r of e.results) t += r[0].transcript
      setInput(t)
    }
    rec.onerror = (e: any) => { setListening(false); setNotice(`语音识别失败（${e.error}）。` + srHint) }
    rec.onend = () => setListening(false)
    recRef.current = rec; setNotice(''); setListening(true)
    try { rec.start() } catch { setListening(false) }
  }

  const nav = [
    { value: 'chat' as Page, label: '对话', icon: <MessageCircle /> },
    { value: 'call' as Page, label: '语音电话', icon: <Phone /> },
    { value: 'settings' as Page, label: '设置', icon: <SettingsIcon /> },
  ]

  return (
    <div className="min-h-dvh text-neutral-900 dark:text-white">
      <div className="app-bg" aria-hidden />
      <div className="relative mx-auto flex min-h-dvh max-w-6xl">
        <aside className="hidden md:flex w-60 shrink-0 flex-col gap-4 p-5">
          <div className="flex items-center gap-2.5 px-1 pt-2">
            <span className="grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-sky-400 to-violet-500 text-white shadow-lg">
              <Sparkles className="size-5" />
            </span>
            <div>
              <p className="font-semibold leading-tight">ckacka助手</p>
              <p className="text-xs opacity-60">DeepSeek 语音 AI</p>
            </div>
          </div>
          <GlassTabs aria-label="页面" orientation="vertical" size="lg" value={page}
            onValueChange={setPage} options={nav} />
          <p className="mt-auto px-1 text-xs leading-relaxed opacity-50">
            {settings.demo || !settings.apiKey ? '演示模式 · 未填 API Key' : `模型 ${settings.model}`}
          </p>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          {page === 'chat' && (
            <>
              <header className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2 md:pt-5">
                <h1 className="text-xl font-bold md:text-2xl">ckacka助手</h1>
                <div className="flex gap-2">
                  <GlassButton size="sm" icon={<Plus />} onClick={() => setMsgs([])}>新对话</GlassButton>
                  <GlassButton size="sm" icon={<Trash2 />} aria-label="清空历史"
                    onClick={() => { setMsgs([]); localStorage.removeItem(LS.msgs) }} />
                </div>
              </header>
              {!settings.apiKey && !settings.demo && (
                <div className="mx-4 mb-2 rounded-2xl bg-white/55 dark:bg-white/10 backdrop-blur-md p-3.5 text-sm leading-relaxed shadow-sm">
                  还没填 DeepSeek API Key。可以去{' '}
                  <a className="font-medium text-sky-600 dark:text-sky-300 underline" href="https://platform.deepseek.com" target="_blank" rel="noreferrer">platform.deepseek.com</a>{' '}
                  申请后到「设置」填入（只存这台设备浏览器）；或先开
                  <button className="mx-1 font-medium text-sky-600 dark:text-sky-300 underline"
                    onClick={() => patch({ demo: true })}>演示模式</button>
                  体验界面和语音。
                </div>
              )}
              <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pb-4">
                <div className="mx-auto flex max-w-2xl flex-col gap-3 pt-2">
                  {msgs.length === 0 && (
                    <div className="mt-16 text-center">
                      <span className="mx-auto grid size-16 place-items-center rounded-[22px] bg-gradient-to-br from-sky-400 to-violet-500 text-white shadow-xl">
                        <Sparkles className="size-8" />
                      </span>
                      <p className="mt-4 text-lg font-semibold">你好，我是 ckacka助手</p>
                      <p className="mt-1 text-sm opacity-60">打字、按麦克风说话，或去「语音电话」直接聊</p>
                    </div>
                  )}
                  {msgs.map((m, i) => (
                    <div key={i} className={m.role === 'user' ? 'self-end max-w-[85%]' : 'self-start max-w-[92%]'}>
                      <div className={m.role === 'user'
                        ? 'rounded-3xl rounded-br-lg bg-sky-500 px-4 py-2.5 text-white shadow-md'
                        : 'rounded-3xl rounded-bl-lg bg-white/65 dark:bg-white/10 backdrop-blur-md px-4 py-3 shadow-sm'}>
                        {m.content ? <Md text={m.content} /> : <span className="animate-pulse text-sm opacity-60">思考中…</span>}
                      </div>
                      {m.role === 'assistant' && m.content && (
                        <button className="mt-1 ml-1 inline-flex items-center gap-1 text-xs opacity-60 hover:opacity-100"
                          onClick={() => speak(m.content, settingsRef.current)}>
                          <Volume2 className="size-3.5" /> 朗读
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              {notice && <p className="mx-4 mb-2 rounded-xl bg-amber-100/80 dark:bg-amber-500/20 px-3 py-2 text-xs leading-relaxed">{notice}</p>}
              <div className="px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-5">
                <div className="mx-auto flex max-w-2xl items-center gap-2">
                  <GlassButton size="lg" aria-label="语音输入" onClick={toggleVoiceInput}
                    className={listening ? '!bg-red-500/80 text-white animate-pulse' : ''} icon={<Mic />} />
                  <div className="min-w-0 flex-1">
                    <GlassInput size="lg" className="w-full" value={input} placeholder={listening ? '正在听，说吧…' : '输入消息，或按麦克风说话'}
                      onChange={(e: any) => setInput(e.target.value)}
                      onKeyDown={(e: any) => {
                        if (e.key === 'Enter' && !busy && input.trim()) { const t = input; setInput(''); send(t) }
                      }} />
                  </div>
                  {busy ? (
                    <GlassButton size="lg" aria-label="停止" icon={<Square />} onClick={() => abortRef.current?.abort()} />
                  ) : (
                    <GlassButton size="lg" aria-label="发送" icon={<Send />}
                      onClick={() => { if (input.trim()) { const t = input; setInput(''); send(t) } }} />
                  )}
                </div>
              </div>
            </>
          )}
          {page === 'call' && (
            <CallPage settings={settings} patch={patch} send={send} goSettings={() => setPage('settings')} />
          )}
          {page === 'settings' && <SettingsPage settings={settings} patch={patch} />}
        </main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-20 flex justify-center pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        <GlassTabs aria-label="页面" size="lg" value={page} onValueChange={setPage} options={nav} />
      </nav>
    </div>
  )
}

function CallPage({ settings, patch, send, goSettings }: {
  settings: Settings; patch: (p: Partial<Settings>) => void
  send: (t: string) => Promise<string>; goSettings: () => void
}) {
  type Phase = 'idle' | 'listening' | 'thinking' | 'speaking'
  const [phase, setPhase] = useState<Phase>('idle')
  const [muted, setMuted] = useState(false)
  const [subtitle, setSubtitle] = useState('点下方按钮开始语音电话')
  const [level, setLevel] = useState(0)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const state = useRef({ alive: false, muted: false, rec: null as any, stream: null as MediaStream | null, raf: 0, ctx: null as AudioContext | null })
  const settingsRef = useRef(settings); settingsRef.current = settings

  const hangUp = useCallback(() => {
    const st = state.current; st.alive = false
    try { st.rec?.abort() } catch { /* noop */ }
    st.stream?.getTracks().forEach(t => t.stop())
    cancelAnimationFrame(st.raf); st.ctx?.close().catch(() => {})
    speechSynthesis.cancel()
    setPhase('idle'); setLevel(0); setSubtitle('已挂断，点下方按钮可再次拨打')
  }, [])

  useEffect(() => {
    const upd = () => setVoices(speechSynthesis.getVoices().filter(v => v.lang.startsWith('zh')))
    upd(); speechSynthesis.addEventListener('voiceschanged', upd)
    return () => { speechSynthesis.removeEventListener('voiceschanged', upd); hangUp() }
  }, [hangUp])

  const listenOnce = (): Promise<string> => new Promise(resolve => {
    const st = state.current
    if (!srSupported) { resolve(''); return }
    const rec = new SR(); st.rec = rec
    rec.lang = 'zh-CN'; rec.interimResults = true; rec.continuous = false
    let final = ''
    rec.onresult = (e: any) => {
      let t = ''
      for (const r of e.results) { t += r[0].transcript; if (r.isFinal) final = t }
      if (t) setSubtitle(`你：${t}`)
    }
    rec.onerror = (e: any) => {
      if (st.alive && e.error !== 'aborted') setSubtitle(`识别失败（${e.error}）。${srHint}`)
      resolve('')
    }
    rec.onend = () => resolve(final.trim())
    try { rec.start() } catch { resolve('') }
  })

  const start = async () => {
    const st = state.current
    if (!srSupported) { setSubtitle('这个浏览器不支持语音识别。' + srHint); return }
    try {
      st.stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setSubtitle('麦克风没授权。请允许浏览器使用麦克风（需 HTTPS），再重试。')
      return
    }
    st.alive = true
    try {
      const ctx = new AudioContext(); st.ctx = ctx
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

    while (st.alive) {
      if (st.muted) { setPhase('listening'); setSubtitle('已静音，点麦克风恢复'); await new Promise(r => setTimeout(r, 600)); continue }
      setPhase('listening'); setSubtitle('聆听中，说吧…')
      const heard = await listenOnce()
      if (!st.alive) break
      if (!heard) { await new Promise(r => setTimeout(r, 400)); continue }
      setPhase('thinking'); setSubtitle(`你：${heard}`)
      const reply = await send(heard)
      if (!st.alive) break
      setPhase('speaking'); setSubtitle(reply.replace(/[*#`]/g, '').slice(0, 200))
      await new Promise<void>(res => speak(reply, settingsRef.current, res))
    }
  }

  const glow = phase === 'speaking' ? 0.55 : phase === 'listening' ? 0.25 + level * 0.9 : phase === 'thinking' ? 0.4 : 0.15
  const phaseText = { idle: '未通话', listening: muted ? '已静音' : '聆听中', thinking: '思考中', speaking: '说话中（点头像可打断）' }[phase]

  return (
    <div className="flex flex-1 flex-col items-center px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8">
      <h1 className="self-start text-xl font-bold md:text-2xl">语音电话</h1>
      <button onClick={() => { if (phase === 'speaking') speechSynthesis.cancel() }} aria-label="打断播报" className="relative mt-10 md:mt-16">
        <span className="absolute inset-0 -m-6 rounded-full bg-gradient-to-br from-sky-400 to-violet-500 blur-2xl transition-opacity duration-150"
          style={{ opacity: glow }} />
        <span className={`relative grid size-36 md:size-44 place-items-center rounded-full bg-gradient-to-br from-sky-400 to-violet-500 text-white shadow-2xl transition-transform ${phase === 'thinking' ? 'animate-pulse' : ''}`}
          style={{ transform: `scale(${1 + (phase === 'listening' ? level * 0.12 : 0)})` }}>
          <Sparkles className="size-16" />
        </span>
      </button>
      <p className="mt-8 font-medium">{phaseText}</p>
      <p className="mt-2 min-h-16 max-w-md text-center text-sm leading-relaxed opacity-75">{subtitle}</p>
      <p className="max-w-md text-center text-xs leading-relaxed opacity-50">{srHint}</p>
      <div className="mt-auto flex flex-col items-center gap-4 pt-6">
        {voices.length > 0 && (
          <label className="flex items-center gap-2 text-sm">音色
            <select value={settings.voiceURI} onChange={e => patch({ voiceURI: e.target.value })}
              className="max-w-52 rounded-full bg-white/60 dark:bg-white/10 backdrop-blur px-3 py-1.5 text-sm outline-none">
              <option value="">系统默认</option>
              {voices.map(v => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
            </select>
          </label>
        )}
        <div className="flex items-center gap-3">
          {phase === 'idle' ? (
            <GlassButton size="xl" icon={<Phone />} onClick={start}>开始通话</GlassButton>
          ) : (
            <>
              <GlassButton size="lg" aria-label="静音" icon={muted ? <MicOff /> : <Mic />}
                className={muted ? '!bg-red-500/80 text-white' : ''}
                onClick={() => { const m = !muted; setMuted(m); state.current.muted = m; if (m) try { state.current.rec?.abort() } catch { /* noop */ } }} />
              <GlassButton size="xl" icon={<PhoneOff />} onClick={hangUp} className="!bg-red-500/85 text-white">挂断</GlassButton>
            </>
          )}
          <GlassButton size="lg" icon={<SettingsIcon />} onClick={goSettings}>设置</GlassButton>
        </div>
      </div>
    </div>
  )
}

function SettingsPage({ settings, patch }: { settings: Settings; patch: (p: Partial<Settings>) => void }) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  useEffect(() => {
    const upd = () => setVoices(speechSynthesis.getVoices().filter(v => v.lang.startsWith('zh')))
    upd(); speechSynthesis.addEventListener('voiceschanged', upd)
    return () => speechSynthesis.removeEventListener('voiceschanged', upd)
  }, [])
  const row = 'rounded-3xl bg-white/55 dark:bg-white/10 backdrop-blur-md p-4 shadow-sm space-y-3'
  return (
    <div className="flex-1 overflow-y-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))] md:pt-5 md:pb-8">
      <h1 className="text-xl font-bold md:text-2xl">设置</h1>
      <div className="mx-auto mt-4 flex max-w-2xl flex-col gap-4">
        <section className={row}>
          <h2 className="flex items-center gap-2 font-semibold"><KeyRound className="size-4" /> DeepSeek</h2>
          <label className="block text-sm">API Key
            <input type="password" value={settings.apiKey} placeholder="sk-…"
              onChange={e => patch({ apiKey: e.target.value.trim() })}
              className="mt-1.5 w-full rounded-2xl bg-white/70 dark:bg-white/10 px-3.5 py-2.5 outline-none" />
          </label>
          <p className="text-xs leading-relaxed opacity-60">
            Key 只存在这台设备的浏览器 localStorage，不会上传到本站服务器（本站没有服务器），请求由浏览器直连 DeepSeek。
            没有 Key？去 <a className="underline text-sky-600 dark:text-sky-300" href="https://platform.deepseek.com" target="_blank" rel="noreferrer">platform.deepseek.com</a> 注册申请。
          </p>
          <label className="flex items-center justify-between text-sm">模型
            <select value={settings.model} onChange={e => patch({ model: e.target.value })}
              className="rounded-full bg-white/70 dark:bg-white/10 px-3 py-1.5 outline-none">
              <option value="deepseek-chat">deepseek-chat（快）</option>
              <option value="deepseek-reasoner">deepseek-reasoner（深度思考）</option>
            </select>
          </label>
          <label className="flex items-center justify-between text-sm">演示模式（不联网，本地模拟回复）
            <input type="checkbox" checked={settings.demo} onChange={e => patch({ demo: e.target.checked })}
              className="size-5 accent-sky-500" />
          </label>
        </section>
        <section className={row}>
          <h2 className="flex items-center gap-2 font-semibold"><Volume2 className="size-4" /> 语音</h2>
          <label className="flex items-center justify-between gap-3 text-sm">音色（系统中文语音）
            <select value={settings.voiceURI} onChange={e => patch({ voiceURI: e.target.value })}
              className="max-w-56 rounded-full bg-white/70 dark:bg-white/10 px-3 py-1.5 outline-none">
              <option value="">系统默认</option>
              {voices.map(v => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
            </select>
          </label>
          {voices.length === 0 && <p className="text-xs opacity-60">没检测到中文音色，将使用系统默认语音。Edge / Safari 的中文音色通常更全。</p>}
          <label className="block text-sm">语速 {settings.rate.toFixed(1)}
            <input type="range" min={0.5} max={2} step={0.1} value={settings.rate}
              onChange={e => patch({ rate: +e.target.value })} className="w-full accent-sky-500" />
          </label>
          <label className="block text-sm">音调 {settings.pitch.toFixed(1)}
            <input type="range" min={0.5} max={2} step={0.1} value={settings.pitch}
              onChange={e => patch({ pitch: +e.target.value })} className="w-full accent-sky-500" />
          </label>
          <GlassButton size="md" icon={<Play />}
            onClick={() => speak('你好，我是 ckacka助手，这是当前音色。', settings)}>试听</GlassButton>
          <p className="text-xs leading-relaxed opacity-60">{srHint}</p>
        </section>
        <section className={row}>
          <h2 className="flex items-center gap-2 font-semibold"><Moon className="size-4" /> 外观</h2>
          <label className="flex items-center justify-between text-sm">深色模式
            <input type="checkbox" checked={settings.dark} onChange={e => patch({ dark: e.target.checked })}
              className="size-5 accent-sky-500" />
          </label>
        </section>
      </div>
    </div>
  )
}
