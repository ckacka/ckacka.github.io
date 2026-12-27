import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  CircleUserRound,
  Compass,
  Download,
  Heart,
  House,
  Info,
  Moon,
  Palette,
  Pencil,
  Search,
  SlidersHorizontal,
  Sun,
  Trash2,
  X,
} from 'lucide-react'
import { defaultCards, toolsData, type DiscoverCard, type Tool } from './data'
import { ToolIcon } from './icons'

/*
 * ckacka工具箱 — rebuilt from scratch following Apple Human Interface
 * Guidelines (Layout): adaptive layout by size class, 16pt layout
 * margins on iPhone / 20pt+ on larger screens, safe-area insets,
 * 44pt hit targets, SF text styles, iOS system colors, grouped
 * inset lists, large titles, tab bar on compact width and a top
 * toolbar with segmented navigation on regular width.
 * Icons are SF Symbols-style glyphs (regular weight, round caps).
 */

type Page = 'home' | 'discover' | 'profile' | 'search'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

/* iOS system color palette for icon tiles */
const tileColors = [
  'bg-[#007AFF]',
  'bg-[#FF9500]',
  'bg-[#AF52DE]',
  'bg-[#34C759]',
  'bg-[#5AC8FA]',
  'bg-[#FF2D55]',
  'bg-[#5856D6]',
  'bg-[#FFCC00]',
]
const tileColor = (tool: Tool) => tileColors[tool.id % tileColors.length]

const NAV: { value: Page; label: string; icon: typeof House }[] = [
  { value: 'home', label: '首页', icon: House },
  { value: 'discover', label: '发现', icon: Compass },
  { value: 'profile', label: '我的', icon: CircleUserRound },
  { value: 'search', label: '搜索', icon: Search },
]

const PAGE_TITLE: Record<Page, string> = {
  home: '工具箱',
  discover: '发现',
  profile: '我的',
  search: '搜索',
}

export default function App() {
  const [page, setPage] = useState<Page>('home')
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const [favorites, setFavorites] = useState<number[]>(() => readJson('favs', []))
  const [discoverCards, setDiscoverCards] = useState<DiscoverCard[]>(() =>
    readJson('cards', defaultCards),
  )
  const [category, setCategory] = useState('全部')
  const [searchText, setSearchText] = useState('')
  const [sheet, setSheet] = useState<null | 'manage' | 'about' | 'delete'>(null)
  const [manageTab, setManageTab] = useState<'add' | 'list'>('add')
  const [cardTitle, setCardTitle] = useState('')
  const [cardUrl, setCardUrl] = useState('')
  const [cardIcon, setCardIcon] = useState('')
  const [editCardId, setEditCardId] = useState<number | null>(null)
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null)
  const [loadedFrames, setLoadedFrames] = useState<Record<number, boolean>>({})
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isPwaInstalled, setIsPwaInstalled] = useState(false)
  const [installPromptOpen, setInstallPromptOpen] = useState(false)
  const installPromptShown = useRef(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  useEffect(() => {
    localStorage.setItem('favs', JSON.stringify(favorites))
  }, [favorites])

  useEffect(() => {
    localStorage.setItem('cards', JSON.stringify(discoverCards))
  }, [discoverCards])

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register(`${import.meta.env.BASE_URL}service-worker.js`)
        .catch(() => {})
    }
    if (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    ) {
      setIsPwaInstalled(true)
      return
    }
    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
      if (!installPromptShown.current) {
        installPromptShown.current = true
        window.setTimeout(() => setInstallPromptOpen(true), 3000)
      }
    }
    const onInstalled = () => {
      setIsPwaInstalled(true)
      setDeferredPrompt(null)
      setInstallPromptOpen(false)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const categories = useMemo(
    () => ['全部', ...new Set(toolsData.map((tool) => tool.category))],
    [],
  )
  const homeTools = useMemo(
    () => toolsData.filter((tool) => category === '全部' || tool.category === category),
    [category],
  )
  const searchTools = useMemo(
    () =>
      toolsData.filter((tool) => {
        const matchCategory = category === '全部' || tool.category === category
        const text = searchText.toLowerCase().trim()
        const matchText =
          tool.name.toLowerCase().includes(text) || tool.desc.toLowerCase().includes(text)
        return matchCategory && matchText
      }),
    [category, searchText],
  )
  const favoriteTools = useMemo(
    () => toolsData.filter((tool) => favorites.includes(tool.id)),
    [favorites],
  )
  const featuredTools = (favoriteTools.length > 0 ? favoriteTools : toolsData).slice(0, 3)
  const todayLabel = new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date())

  const toggleTheme = () => {
    setDark((current) => {
      localStorage.setItem('theme', current ? 'light' : 'dark')
      return !current
    })
  }
  const toggleFavorite = (id: number) =>
    setFavorites((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  const changePage = (next: Page) => {
    setPage(next)
    window.scrollTo(0, 0)
  }
  const handleInstall = async () => {
    if (!deferredPrompt) {
      window.alert('您的浏览器不支持PWA安装功能，或应用已安装。')
      return
    }
    await deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    if (choice.outcome === 'accepted') {
      setIsPwaInstalled(true)
      setInstallPromptOpen(false)
    }
    setDeferredPrompt(null)
  }
  const resetCardForm = () => {
    setCardTitle('')
    setCardUrl('')
    setCardIcon('')
    setEditCardId(null)
  }
  const saveCard = () => {
    const title = cardTitle.trim()
    const url = cardUrl.trim()
    const icon = cardIcon.trim() || 'public'
    if (!title || !url) {
      window.alert('请输入标题和链接')
      return
    }
    if (editCardId !== null) {
      setDiscoverCards((current) =>
        current.map((card) => (card.id === editCardId ? { ...card, title, url, icon } : card)),
      )
    } else {
      setDiscoverCards((current) => [
        ...current,
        { id: Date.now(), title, url, icon, expanded: false },
      ])
    }
    resetCardForm()
    setManageTab('list')
  }
  const moveCard = (index: number, direction: -1 | 1) => {
    setDiscoverCards((current) => {
      const next = [...current]
      const target = index + direction
      if (target < 0 || target >= next.length) return current
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  /* ---------- shared pieces (HIG: grouped inset list rows) ---------- */

  const sectionHeader = (title: string, action?: ReactNode) => (
    <div className="mt-8 mb-2 flex items-end justify-between px-1">
      <h2 className="text-[22px] leading-[28px] font-bold tracking-tight text-(--label)">
        {title}
      </h2>
      {action}
    </div>
  )

  const openPill = (tool: Tool) => (
    <button
      type="button"
      className="h-[30px] min-w-[72px] shrink-0 cursor-pointer rounded-full bg-(--tertiary-fill) px-4 text-[15px] font-semibold text-(--system-blue) transition active:opacity-60"
      onClick={() => window.open(tool.url, '_blank')}
    >
      打开
    </button>
  )

  const favoriteButton = (tool: Tool) => {
    const active = favorites.includes(tool.id)
    return (
      <button
        type="button"
        aria-label={active ? `取消收藏${tool.name}` : `收藏${tool.name}`}
        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition active:opacity-60"
        onClick={() => toggleFavorite(tool.id)}
      >
        <Heart
          className={`size-[22px] ${active ? 'fill-(--system-red) text-(--system-red)' : 'text-(--tertiary-label)'}`}
          strokeWidth={1.8}
        />
      </button>
    )
  }

  /** App Store-style row inside a grouped inset list. */
  const toolRow = (tool: Tool, last: boolean) => (
    <li key={tool.id} className="flex items-center gap-3 pl-4">
      <span
        className={`squircle flex size-[52px] shrink-0 items-center justify-center text-white ${tileColor(tool)}`}
      >
        <ToolIcon name={tool.icon} className="size-[28px]" />
      </span>
      <span
        className={`flex min-w-0 flex-1 items-center gap-1 py-2.5 pr-2 ${
          last ? '' : 'border-b-[0.5px] border-(--separator)'
        }`}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] leading-[22px] text-(--label)">
            {tool.name}
          </span>
          <span className="block truncate text-[15px] leading-[20px] text-(--secondary-label)">
            {tool.desc}
          </span>
          <span className="block text-[13px] leading-[18px] text-(--secondary-label)">
            {tool.category}
          </span>
        </span>
        {favoriteButton(tool)}
        {openPill(tool)}
      </span>
    </li>
  )

  const toolGroup = (tools: Tool[]) =>
    tools.length === 0 ? (
      <div className="rounded-[12px] bg-(--secondary-grouped-background) px-4 py-10 text-center text-[15px] text-(--secondary-label)">
        未找到相关内容
      </div>
    ) : (
      <ul className="overflow-hidden rounded-[12px] bg-(--secondary-grouped-background)">
        {tools.map((tool, index) => toolRow(tool, index === tools.length - 1))}
      </ul>
    )

  const categoryChips = (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:px-0">
      {categories.map((item) => (
        <button
          key={item}
          type="button"
          className={`h-8 shrink-0 cursor-pointer rounded-full px-3.5 text-[15px] transition active:opacity-60 ${
            category === item
              ? 'bg-(--system-blue) font-semibold text-white'
              : 'bg-(--tertiary-fill) text-(--label)'
          }`}
          onClick={() => setCategory(item)}
        >
          {item}
        </button>
      ))}
    </div>
  )

  const themeButton = (
    <button
      type="button"
      aria-label="切换主题"
      className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--system-blue) transition active:opacity-60"
      onClick={toggleTheme}
    >
      {dark ? <Sun className="size-6" strokeWidth={1.8} /> : <Moon className="size-6" strokeWidth={1.8} />}
    </button>
  )

  /* ---------- pages ---------- */

  const homePage = (
    <>
      {category === '全部' && (
        <>
          {sectionHeader('精选推荐')}
          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
            {featuredTools.map((tool) => (
              <article
                key={tool.id}
                className="w-[min(320px,85vw)] shrink-0 snap-center overflow-hidden rounded-[20px] bg-(--secondary-grouped-background) md:w-auto"
              >
                <div className={`flex h-[180px] items-center justify-center text-white ${tileColor(tool)}`}>
                  <ToolIcon name={tool.icon} className="size-20" strokeWidth={1.2} />
                </div>
                <div className="flex items-center gap-2 p-4">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold tracking-wide text-(--secondary-label) uppercase">
                      {tool.category}
                    </span>
                    <span className="block truncate text-[20px] leading-[25px] font-semibold text-(--label)">
                      {tool.name}
                    </span>
                    <span className="block truncate text-[15px] text-(--secondary-label)">
                      {tool.desc}
                    </span>
                  </span>
                  {favoriteButton(tool)}
                  {openPill(tool)}
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {sectionHeader(category === '全部' ? '全部工具' : `${category}工具`)}
      <div className="mb-3">{categoryChips}</div>
      <div className="md:grid md:grid-cols-2 md:gap-4 xl:grid-cols-3">
        {homeTools.length === 0 ? (
          toolGroup(homeTools)
        ) : (
          <>
            <div className="md:hidden">{toolGroup(homeTools)}</div>
            {Array.from({ length: 3 }, (_, col) => (
              <div key={col} className="hidden md:block">
                {toolGroup(homeTools.filter((_, i) => i % 3 === col))}
              </div>
            ))}
          </>
        )}
      </div>
      <p className="mt-3 px-1 text-[13px] text-(--secondary-label)">{homeTools.length} 个工具</p>
    </>
  )

  const discoverPage = (
    <>
      {sectionHeader(
        '发现',
        <button
          type="button"
          className="flex h-11 cursor-pointer items-center gap-1 text-[17px] text-(--system-blue) transition active:opacity-60"
          onClick={() => {
            resetCardForm()
            setManageTab('add')
            setSheet('manage')
          }}
        >
          <SlidersHorizontal className="size-5" strokeWidth={1.8} />
          管理
        </button>,
      )}
      {discoverCards.length === 0 ? (
        <div className="rounded-[12px] bg-(--secondary-grouped-background) px-4 py-10 text-center text-[15px] text-(--secondary-label)">
          暂无卡片，请点击右上角管理
        </div>
      ) : (
        <ul className="overflow-hidden rounded-[12px] bg-(--secondary-grouped-background)">
          {discoverCards.map((card, index) => (
            <li
              key={card.id}
              className={index === discoverCards.length - 1 ? '' : 'border-b-[0.5px] border-(--separator)'}
            >
              <div className="flex items-center gap-3 pl-4">
                <span className="squircle flex size-[40px] shrink-0 items-center justify-center bg-(--system-blue) text-white">
                  <ToolIcon name={card.icon} className="size-[22px]" />
                </span>
                <button
                  type="button"
                  className="flex min-h-11 flex-1 cursor-pointer items-center gap-2 py-3 text-left transition active:opacity-60"
                  onClick={() =>
                    setDiscoverCards((current) =>
                      current.map((item) =>
                        item.id === card.id ? { ...item, expanded: !item.expanded } : item,
                      ),
                    )
                  }
                >
                  <span className="flex-1 text-[17px] text-(--label)">{card.title}</span>
                  <ChevronDown
                    className={`size-5 text-(--tertiary-label) transition-transform ${card.expanded ? 'rotate-180' : ''}`}
                    strokeWidth={1.8}
                  />
                </button>
                <button
                  type="button"
                  aria-label="在浏览器打开"
                  className="mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--system-blue) transition active:opacity-60"
                  onClick={() => window.open(card.url, '_blank')}
                >
                  <ArrowUpRight className="size-[22px]" strokeWidth={1.8} />
                </button>
              </div>
              {card.expanded && (
                <div className="relative mx-4 mb-4 overflow-hidden rounded-[12px] bg-white">
                  {!loadedFrames[card.id] && (
                    <span className="absolute top-1/2 left-1/2 z-0 size-8 -translate-x-1/2 -translate-y-1/2 animate-spin rounded-full border-[3px] border-(--tertiary-fill) border-t-(--system-blue)" />
                  )}
                  <iframe
                    title={card.title}
                    src={card.url}
                    className="relative block h-[500px] w-full border-none bg-white"
                    onLoad={() => setLoadedFrames((current) => ({ ...current, [card.id]: true }))}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )

  const searchPage = (
    <>
      <div className="pt-2 md:max-w-[560px]">
        <label className="flex h-10 items-center gap-1.5 rounded-[10px] bg-(--tertiary-fill) px-2.5">
          <Search className="size-[18px] shrink-0 text-(--secondary-label)" strokeWidth={1.8} />
          <input
            aria-label="搜索工具"
            placeholder="搜索"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-[17px] text-(--label) outline-none placeholder:text-(--secondary-label)"
          />
          {searchText && (
            <button
              type="button"
              aria-label="清除搜索"
              className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--secondary-label) transition active:opacity-60"
              onClick={() => setSearchText('')}
            >
              <X className="size-[18px]" strokeWidth={1.8} />
            </button>
          )}
        </label>
      </div>
      <div className="mt-3">{categoryChips}</div>
      {sectionHeader(searchText.trim() === '' ? '热门工具' : '搜索结果')}
      {toolGroup(searchTools)}
      <p className="mt-3 px-1 text-[13px] text-(--secondary-label)">{searchTools.length} 个工具</p>
    </>
  )

  const settingsRow = (
    icon: ReactNode,
    color: string,
    title: string,
    subtitle: string,
    trailing: ReactNode,
    last = false,
  ) => (
    <li className="flex items-center gap-3 pl-4">
      <span className={`flex size-[29px] shrink-0 items-center justify-center rounded-[7px] text-white ${color}`}>
        {icon}
      </span>
      <span
        className={`flex min-h-11 flex-1 items-center gap-2 py-2 pr-4 ${
          last ? '' : 'border-b-[0.5px] border-(--separator)'
        }`}
      >
        <span className="flex-1">
          <span className="block text-[17px] leading-[22px] text-(--label)">{title}</span>
          <span className="block text-[13px] leading-[18px] text-(--secondary-label)">{subtitle}</span>
        </span>
        {trailing}
      </span>
    </li>
  )

  const profilePage = (
    <>
      <div className="mt-2 flex flex-col items-center rounded-[12px] bg-(--secondary-grouped-background) px-4 py-8">
        <span className="flex size-[72px] items-center justify-center rounded-full bg-(--tertiary-fill) text-(--secondary-label)">
          <CircleUserRound className="size-12" strokeWidth={1.2} />
        </span>
        <h2 className="mt-3 text-[20px] leading-[25px] font-semibold text-(--label)">欢迎使用</h2>
        <p className="text-[15px] text-(--secondary-label)">ckacka工具箱 v3.0</p>
      </div>

      {sectionHeader('我的收藏')}
      {favoriteTools.length === 0 ? (
        <div className="rounded-[12px] bg-(--secondary-grouped-background) px-4 py-8 text-center text-[15px] text-(--secondary-label)">
          还没有收藏，点工具旁的心形即可收藏
        </div>
      ) : (
        toolGroup(favoriteTools)
      )}

      {sectionHeader('设置')}
      <ul className="overflow-hidden rounded-[12px] bg-(--secondary-grouped-background)">
        {settingsRow(
          <Palette className="size-[18px]" strokeWidth={1.8} />,
          'bg-[#5856D6]',
          '深色模式',
          '手动切换外观',
          <button
            type="button"
            role="switch"
            aria-checked={dark}
            aria-label="深色模式"
            className={`relative h-[31px] w-[51px] shrink-0 cursor-pointer rounded-full transition-colors ${
              dark ? 'bg-[#34C759]' : 'bg-(--fill)'
            }`}
            onClick={toggleTheme}
          >
            <span
              className={`absolute top-[2px] size-[27px] rounded-full bg-white shadow transition-all ${
                dark ? 'left-[22px]' : 'left-[2px]'
              }`}
            />
          </button>,
        )}
        {settingsRow(
          <Download className="size-[18px]" strokeWidth={1.8} />,
          'bg-[#007AFF]',
          '安装应用',
          isPwaInstalled ? '应用已安装' : deferredPrompt ? '可安装到设备' : '浏览器不支持安装',
          <button
            type="button"
            disabled={isPwaInstalled || !deferredPrompt}
            className="h-[30px] shrink-0 cursor-pointer rounded-full bg-(--tertiary-fill) px-4 text-[15px] font-semibold text-(--system-blue) transition active:opacity-60 disabled:cursor-default disabled:text-(--tertiary-label)"
            onClick={() => void handleInstall()}
          >
            {isPwaInstalled ? '已安装' : deferredPrompt ? '安装' : '不支持'}
          </button>,
        )}
        {settingsRow(
          <Info className="size-[18px]" strokeWidth={1.8} />,
          'bg-[#8E8E93]',
          '关于应用',
          '查看版本信息',
          <button
            type="button"
            aria-label="关于应用"
            className="flex size-11 shrink-0 cursor-pointer items-center justify-center transition active:opacity-60"
            onClick={() => setSheet('about')}
          >
            <ChevronRight className="size-5 text-(--tertiary-label)" strokeWidth={1.8} />
          </button>,
          true,
        )}
      </ul>
    </>
  )

  /* ---------- sheets (iOS modal presentation) ---------- */

  const sheetShell = (title: string, children: ReactNode) => (
    <div className="fixed inset-0 z-[1200] flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label="关闭"
        className="absolute inset-0 cursor-pointer bg-black/40"
        onClick={() => setSheet(null)}
      />
      <div className="relative max-h-[88dvh] w-full max-w-[560px] overflow-y-auto rounded-t-[20px] bg-(--secondary-system-background) p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:rounded-[20px]">
        <div className="mx-auto mb-3 h-[5px] w-9 rounded-full bg-(--fill) md:hidden" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[20px] leading-[25px] font-semibold text-(--label)">{title}</h2>
          <button
            type="button"
            aria-label="关闭"
            className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-(--tertiary-fill) text-(--secondary-label) transition active:opacity-60"
            onClick={() => setSheet(null)}
          >
            <X className="size-[18px]" strokeWidth={2} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )

  const textField = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    placeholder: string,
    type = 'text',
  ) => (
    <label className="flex flex-col gap-1.5">
      <span className="px-1 text-[13px] text-(--secondary-label)">{label}</span>
      <input
        type={type}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 rounded-[10px] bg-(--secondary-grouped-background) px-3 text-[17px] text-(--label) outline-none placeholder:text-(--tertiary-label)"
      />
    </label>
  )

  const manageSheet = sheetShell(
    '卡片管理',
    <>
      <div className="mb-4 flex rounded-[9px] bg-(--tertiary-fill) p-[2px]" role="tablist" aria-label="卡片管理">
        {(
          [
            { value: 'add', label: '新增' },
            { value: 'list', label: '列表' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={manageTab === tab.value}
            className={`h-8 flex-1 cursor-pointer rounded-[7px] text-[15px] transition ${
              manageTab === tab.value
                ? 'bg-(--tertiary-system-background) font-semibold text-(--label) shadow-sm'
                : 'text-(--label)'
            }`}
            onClick={() => setManageTab(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {manageTab === 'add' ? (
        <div className="flex flex-col gap-4">
          {textField('标题', cardTitle, setCardTitle, '例如：每日新闻')}
          {textField('链接 URL', cardUrl, setCardUrl, 'https://...', 'url')}
          {textField('图标名称', cardIcon, setCardIcon, '选填，默认地球图标')}
          <button
            type="button"
            className="h-12 cursor-pointer rounded-[12px] bg-(--system-blue) text-[17px] font-semibold text-white transition active:opacity-70"
            onClick={saveCard}
          >
            {editCardId !== null ? '更新卡片' : '保存卡片'}
          </button>
          {editCardId !== null && (
            <button
              type="button"
              className="h-12 cursor-pointer rounded-[12px] bg-(--secondary-grouped-background) text-[17px] text-(--system-blue) transition active:opacity-70"
              onClick={resetCardForm}
            >
              取消编辑
            </button>
          )}
        </div>
      ) : (
        <ul className="overflow-hidden rounded-[12px] bg-(--secondary-grouped-background)">
          {discoverCards.map((card, index) => (
            <li
              key={card.id}
              className={`flex items-center gap-2 py-2 pr-2 pl-4 ${
                index === discoverCards.length - 1 ? '' : 'border-b-[0.5px] border-(--separator)'
              }`}
            >
              <span className="flex flex-col">
                <button
                  type="button"
                  aria-label="上移"
                  disabled={index === 0}
                  className="flex size-8 cursor-pointer items-center justify-center text-(--system-blue) transition active:opacity-60 disabled:text-(--tertiary-label)"
                  onClick={() => moveCard(index, -1)}
                >
                  <ChevronDown className="size-5 rotate-180" strokeWidth={1.8} />
                </button>
                <button
                  type="button"
                  aria-label="下移"
                  disabled={index === discoverCards.length - 1}
                  className="flex size-8 cursor-pointer items-center justify-center text-(--system-blue) transition active:opacity-60 disabled:text-(--tertiary-label)"
                  onClick={() => moveCard(index, 1)}
                >
                  <ChevronDown className="size-5" strokeWidth={1.8} />
                </button>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] text-(--label)">{card.title}</span>
                <span className="block truncate text-[13px] text-(--secondary-label)">{card.url}</span>
              </span>
              <button
                type="button"
                aria-label={`编辑${card.title}`}
                className="flex size-11 cursor-pointer items-center justify-center text-(--system-blue) transition active:opacity-60"
                onClick={() => {
                  setCardTitle(card.title)
                  setCardUrl(card.url)
                  setCardIcon(card.icon)
                  setEditCardId(card.id)
                  setManageTab('add')
                }}
              >
                <Pencil className="size-5" strokeWidth={1.8} />
              </button>
              <button
                type="button"
                aria-label={`删除${card.title}`}
                className="flex size-11 cursor-pointer items-center justify-center text-(--system-red) transition active:opacity-60"
                onClick={() => {
                  setPendingDeleteId(card.id)
                  setSheet('delete')
                }}
              >
                <Trash2 className="size-5" strokeWidth={1.8} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>,
  )

  /* ---------- chrome: toolbar (regular) / large title + tab bar (compact) ---------- */

  return (
    <div className="min-h-dvh bg-(--grouped-background) pb-[calc(76px+env(safe-area-inset-bottom))] text-(--label) md:pb-12">
      {/* Regular width (iPad / Mac): top toolbar, segmented navigation */}
      <header className="material sticky top-0 z-[1000] hidden border-b-[0.5px] border-(--separator) md:block">
        <div className="mx-auto flex h-[60px] w-full max-w-[1100px] items-center justify-between gap-4 px-6">
          <button
            type="button"
            className="flex shrink-0 cursor-pointer items-baseline gap-2 text-left"
            onClick={() => changePage('home')}
          >
            <span className="text-[20px] leading-[25px] font-bold tracking-tight">ckacka工具箱</span>
            <span className="hidden text-[13px] text-(--secondary-label) lg:inline">{todayLabel}</span>
          </button>
          <nav aria-label="主导航" className="flex rounded-full bg-(--tertiary-fill) p-[3px]">
            {NAV.map((item) => {
              const Icon = item.icon
              const selected = page === item.value
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-current={selected ? 'page' : undefined}
                  className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[15px] transition ${
                    selected
                      ? 'bg-(--tertiary-system-background) font-semibold text-(--label) shadow-sm'
                      : 'text-(--secondary-label) hover:text-(--label)'
                  }`}
                  onClick={() => changePage(item.value)}
                >
                  <Icon className="size-5" strokeWidth={1.8} />
                  {item.label}
                </button>
              )
            })}
          </nav>
          {themeButton}
        </div>
      </header>

      {/* Compact width (iPhone): large title header */}
      <header className="px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:hidden">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[13px] font-semibold tracking-wide text-(--secondary-label) uppercase">
              {todayLabel}
            </p>
            <h1 className="text-[34px] leading-[41px] font-bold tracking-tight">{PAGE_TITLE[page]}</h1>
          </div>
          {themeButton}
        </div>
      </header>

      <div className="mx-auto hidden w-full max-w-[1100px] px-6 pt-6 md:block">
        <h1 className="text-[34px] leading-[41px] font-bold tracking-tight">{PAGE_TITLE[page]}</h1>
      </div>

      <main className="mx-auto w-full max-w-[1100px] px-4 md:px-6">
        {page === 'home' && homePage}
        {page === 'discover' && discoverPage}
        {page === 'search' && searchPage}
        {page === 'profile' && profilePage}
      </main>

      {/* Compact width: floating tab bar */}
      <nav
        aria-label="主导航"
        className="material fixed right-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-4 z-[1000] mx-auto max-w-[420px] rounded-full border-[0.5px] border-(--separator) shadow-lg shadow-black/10 md:hidden dark:shadow-black/50"
      >
        <div className="flex">
          {NAV.map((item) => {
            const Icon = item.icon
            const selected = page === item.value
            return (
              <button
                key={item.value}
                type="button"
                aria-current={selected ? 'page' : undefined}
                className={`flex min-h-[56px] flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full transition active:opacity-60 ${
                  selected ? 'text-(--system-blue)' : 'text-(--secondary-label)'
                }`}
                onClick={() => changePage(item.value)}
              >
                <Icon className="size-[26px]" strokeWidth={selected ? 2.1 : 1.8} />
                <span className={`text-[10px] leading-[13px] ${selected ? 'font-semibold' : ''}`}>
                  {item.label}
                </span>
              </button>
            )
          })}
        </div>
      </nav>

      {sheet === 'manage' && manageSheet}
      {sheet === 'about' &&
        sheetShell(
          '关于',
          <div className="flex flex-col items-center py-4 text-center">
            <span className="squircle flex size-[72px] items-center justify-center bg-(--system-blue) text-white">
              <House className="size-10" strokeWidth={1.5} />
            </span>
            <p className="mt-4 text-[20px] font-semibold text-(--label)">ckacka工具箱</p>
            <p className="mt-1 text-[15px] text-(--secondary-label)">版本 3.0</p>
            <p className="mt-3 text-[15px] text-(--secondary-label)">
              遵循 Apple Human Interface Guidelines 设计
            </p>
          </div>,
        )}
      {sheet === 'delete' &&
        sheetShell(
          '确认删除',
          <>
            <p className="text-[17px] text-(--label)">确定删除此卡片吗？</p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                className="h-12 cursor-pointer rounded-[12px] bg-(--secondary-grouped-background) text-[17px] font-semibold text-(--system-red) transition active:opacity-70"
                onClick={() => {
                  if (pendingDeleteId !== null) {
                    setDiscoverCards((current) =>
                      current.filter((card) => card.id !== pendingDeleteId),
                    )
                    setPendingDeleteId(null)
                  }
                  setSheet('manage')
                  setManageTab('list')
                }}
              >
                删除
              </button>
              <button
                type="button"
                className="h-12 cursor-pointer rounded-[12px] bg-(--secondary-grouped-background) text-[17px] text-(--system-blue) transition active:opacity-70"
                onClick={() => {
                  setPendingDeleteId(null)
                  setSheet('manage')
                  setManageTab('list')
                }}
              >
                取消
              </button>
            </div>
          </>,
        )}

      {installPromptOpen && deferredPrompt && !isPwaInstalled && (
        <div className="material fixed bottom-[calc(84px+env(safe-area-inset-bottom))] left-1/2 z-[1100] w-[min(400px,calc(100%-2rem))] -translate-x-1/2 rounded-[20px] border-[0.5px] border-(--separator) p-4 shadow-xl md:bottom-8">
          <div className="flex items-center gap-3">
            <span className="squircle flex size-11 shrink-0 items-center justify-center bg-(--system-blue) text-white">
              <Download className="size-6" strokeWidth={1.8} />
            </span>
            <div>
              <h3 className="text-[17px] font-semibold text-(--label)">安装应用</h3>
              <p className="text-[15px] text-(--secondary-label)">将ckacka工具箱安装到您的设备</p>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              className="h-11 flex-1 cursor-pointer rounded-[12px] bg-(--tertiary-fill) text-[17px] text-(--system-blue) transition active:opacity-70"
              onClick={() => setInstallPromptOpen(false)}
            >
              取消
            </button>
            <button
              type="button"
              className="h-11 flex-1 cursor-pointer rounded-[12px] bg-(--system-blue) text-[17px] font-semibold text-white transition active:opacity-70"
              onClick={() => void handleInstall()}
            >
              安装
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
