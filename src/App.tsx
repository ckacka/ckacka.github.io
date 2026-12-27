import { useEffect, useMemo, useRef, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  ArrowUpRight01Icon,
  ChevronRightIcon,
  Compass01Icon,
  Delete01Icon,
  Download01Icon,
  Edit01Icon,
  FavouriteIcon,
  Home01Icon,
  InformationCircleIcon,
  Moon02Icon,
  PaletteIcon,
  Search01Icon,
  SlidersHorizontalIcon,
  Sun03Icon,
  UserIcon,
} from '@hugeicons/core-free-icons'
import { GlassButton, GlassCard, GlassTabs } from '@/components/liquid-glass'
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { defaultCards, toolsData, type DiscoverCard, type Tool } from './data'
import { ToolIcon } from './icons'

type Page = 'homePage' | 'discoverPage' | 'profilePage' | 'searchPage'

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

const primaryButton = 'bg-[#007AFF] text-white dark:bg-[#0A84FF]'
const dangerButton = 'bg-[#FF3B30] text-white dark:bg-[#FF453A]'

export default function App() {
  const [page, setPage] = useState<Page>('homePage')
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const [favorites, setFavorites] = useState<number[]>(() => readJson('favs', []))
  const [discoverCards, setDiscoverCards] = useState<DiscoverCard[]>(() =>
    readJson('cards', defaultCards),
  )
  const [category, setCategory] = useState('全部')
  const [searchText, setSearchText] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState('add')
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
    document.body.dataset.theme = dark ? 'dark' : ''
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
        current.map((card) =>
          card.id === editCardId ? { ...card, title, url, icon } : card,
        ),
      )
    } else {
      setDiscoverCards((current) => [
        ...current,
        { id: Date.now(), title, url, icon, expanded: false },
      ])
    }
    resetCardForm()
    setSettingsTab('manage')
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

  const iconGradients = [
    'bg-gradient-to-br from-[#0A84FF] to-[#5E5CE6]',
    'bg-gradient-to-br from-[#FF9F0A] to-[#FF453A]',
    'bg-gradient-to-br from-[#BF5AF2] to-[#FF375F]',
    'bg-gradient-to-br from-[#30D158] to-[#64D2FF]',
    'bg-gradient-to-br from-[#64D2FF] to-[#0A84FF]',
    'bg-gradient-to-br from-[#FFD60A] to-[#FF9F0A]',
  ]
  const gradientFor = (tool: Tool) => iconGradients[tool.id % iconGradients.length]

  const renderTools = (tools: Tool[], ranked = false) => {
    if (tools.length === 0) {
      return (
        <div className="py-10 text-center text-neutral-500 dark:text-neutral-400">
          未找到相关内容
        </div>
      )
    }
    return (
      <ol className="md:grid md:grid-cols-2 md:gap-x-10 xl:grid-cols-3">
        {tools.map((tool, index) => {
          const isFavorite = favorites.includes(tool.id)
          return (
            <li key={tool.id} className="flex items-center gap-3 py-3">
              {ranked && (
                <span className="w-5 shrink-0 text-center text-[15px] font-semibold text-neutral-500 dark:text-neutral-400">
                  {index + 1}
                </span>
              )}
              <span
                className={`flex size-[60px] shrink-0 items-center justify-center rounded-[22%] text-white shadow-sm ${gradientFor(tool)}`}
              >
                <ToolIcon name={tool.icon} className="size-8" />
              </span>
              <span className="min-w-0 flex-1 border-b border-black/10 pb-3 dark:border-white/15">
                <span className="block truncate text-[17px] leading-snug">{tool.name}</span>
                <span className="block truncate text-[15px] leading-snug text-neutral-500 dark:text-neutral-400">
                  {tool.desc}
                </span>
                <span className="mt-0.5 block text-[13px] text-neutral-400 dark:text-neutral-500">
                  {tool.category}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <GlassButton
                  size="sm"
                  material={isFavorite ? 'tinted' : undefined}
                  aria-label={isFavorite ? `取消收藏${tool.name}` : `收藏${tool.name}`}
                  className={`w-8 !px-0 ${isFavorite ? dangerButton : ''}`}
                  onClick={() => toggleFavorite(tool.id)}
                >
                  <HugeiconsIcon icon={FavouriteIcon} />
                </GlassButton>
                <GlassButton
                  size="sm"
                  material="tinted"
                  className="min-w-[72px] bg-[#007AFF]/10 font-bold text-[#007AFF] dark:bg-[#0A84FF]/25 dark:text-[#64D2FF]"
                  onClick={() => window.open(tool.url, '_blank')}
                >
                  打开
                </GlassButton>
              </span>
            </li>
          )
        })}
      </ol>
    )
  }

  const sectionTitleClass = 'mt-8 mb-1 text-[22px] font-bold tracking-tight'
  const featuredTools = (favoriteTools.length > 0 ? favoriteTools : toolsData).slice(0, 3)
  const todayLabel = new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date())

  const pageTitle =
    page === 'homePage'
      ? '工具箱'
      : page === 'discoverPage'
        ? '发现'
        : page === 'profilePage'
          ? '我的'
          : '搜索'
  const navOptions = [
    { value: 'homePage' as Page, label: '首页', icon: <HugeiconsIcon icon={Home01Icon} /> },
    { value: 'discoverPage' as Page, label: '发现', icon: <HugeiconsIcon icon={Compass01Icon} /> },
    { value: 'profilePage' as Page, label: '我的', icon: <HugeiconsIcon icon={UserIcon} /> },
    { value: 'searchPage' as Page, label: '搜索', icon: <HugeiconsIcon icon={Search01Icon} /> },
  ]
  const categoryChips = (
    <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {categories.map((item) => (
        <GlassButton
          key={item}
          size="md"
          material={category === item ? 'tinted' : undefined}
          className={`shrink-0 ${category === item ? primaryButton : ''}`}
          onClick={() => setCategory(item)}
        >
          {item}
        </GlassButton>
      ))}
    </div>
  )

  return (
    <div className="relative min-h-dvh bg-white pb-[100px] text-neutral-900 md:pb-12 dark:bg-black dark:text-neutral-50">
      {/* 平板 / 电脑端：顶栏导航 */}
      <header className="sticky top-0 z-[1000] hidden border-b border-black/5 bg-white/70 backdrop-blur-xl md:block dark:border-white/10 dark:bg-black/60">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-4 px-8">
          <button
            type="button"
            className="flex shrink-0 cursor-pointer items-baseline gap-2 text-left"
            onClick={() => changePage('homePage')}
          >
            <span className="text-xl font-bold tracking-tight">ckacka工具箱</span>
            <span className="hidden text-[13px] text-neutral-500 lg:inline dark:text-neutral-400">
              {todayLabel}
            </span>
          </button>
          <GlassTabs
            aria-label="主导航"
            size="lg"
            value={page}
            onValueChange={(value: Page) => changePage(value)}
            options={navOptions}
          />
          <GlassButton
            size="lg"
            aria-label="切换主题"
            className="w-12 shrink-0 !px-0"
            onClick={toggleTheme}
          >
            <HugeiconsIcon icon={dark ? Sun03Icon : Moon02Icon} />
          </GlassButton>
        </div>
      </header>

      {/* 手机端：大标题头 */}
      <header className="px-5 pt-[calc(env(safe-area-inset-top)+1rem)] md:hidden">
        <div className="mx-auto flex items-end justify-between gap-2">
          <div>
            <p className="text-[13px] font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
              {todayLabel}
            </p>
            <h1 className="text-[34px] leading-tight font-bold tracking-tight">{pageTitle}</h1>
          </div>
          <GlassButton
            size="lg"
            aria-label="切换主题"
            className="w-12 shrink-0 !px-0"
            onClick={toggleTheme}
          >
            <HugeiconsIcon icon={dark ? Sun03Icon : Moon02Icon} />
          </GlassButton>
        </div>
      </header>

      {/* 平板 / 电脑端：页标题 */}
      <div className="mx-auto hidden w-full max-w-[1200px] px-8 pt-8 md:block">
        <h1 className="text-[34px] leading-tight font-bold tracking-tight">{pageTitle}</h1>
      </div>

      <main className="relative mx-auto w-full max-w-[1200px] px-5 md:px-8">
        {page === 'homePage' && (
          <>
            <div className="pt-3">{categoryChips}</div>

            {category === '全部' && (
              <>
                <h2 className={sectionTitleClass}>精选推荐</h2>
                <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pt-3 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
                  {featuredTools.map((tool) => (
                    <article
                      key={tool.id}
                      className={`relative flex h-[420px] w-[min(320px,85vw)] shrink-0 snap-center flex-col justify-end overflow-hidden rounded-[28px] p-6 text-white shadow-lg md:h-[380px] md:w-auto ${gradientFor(tool)}`}
                    >
                      <span className="absolute top-6 left-6 flex size-20 items-center justify-center rounded-[22%] bg-white/25">
                        <ToolIcon name={tool.icon} className="size-11" />
                      </span>
                      <p className="text-[13px] font-semibold tracking-wide uppercase opacity-80">
                        {tool.category}
                      </p>
                      <h3 className="mt-1 text-[28px] leading-tight font-bold tracking-tight">
                        {tool.name}
                      </h3>
                      <p className="mt-1 text-[15px] opacity-90">{tool.desc}</p>
                      <div className="mt-4 flex items-center gap-2">
                        <GlassButton
                          size="md"
                          material="tinted"
                          className="bg-white font-bold text-neutral-900"
                          onClick={() => window.open(tool.url, '_blank')}
                        >
                          打开
                        </GlassButton>
                        <GlassButton
                          size="md"
                          material={favorites.includes(tool.id) ? 'tinted' : undefined}
                          aria-label={
                            favorites.includes(tool.id)
                              ? `取消收藏${tool.name}`
                              : `收藏${tool.name}`
                          }
                          className={`w-10 !px-0 ${favorites.includes(tool.id) ? dangerButton : ''}`}
                          onClick={() => toggleFavorite(tool.id)}
                        >
                          <HugeiconsIcon icon={FavouriteIcon} />
                        </GlassButton>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}

            <h2 className={sectionTitleClass}>
              {category === '全部' ? '热门工具' : `${category}工具`}
            </h2>
            <p className="mb-1 text-[15px] text-neutral-500 dark:text-neutral-400">
              {homeTools.length} 个工具
            </p>
            {renderTools(homeTools, true)}
          </>
        )}

        {page === 'discoverPage' && (
          <div className="pt-4">
            <div className="mb-4 flex items-center justify-end">
              <GlassButton
                size="md"
                onClick={() => {
                  resetCardForm()
                  setSettingsTab('add')
                  setSettingsOpen(true)
                }}
              >
                <HugeiconsIcon icon={SlidersHorizontalIcon} />
                管理
              </GlassButton>
            </div>
            {discoverCards.length === 0 ? (
              <div className="py-10 text-center text-neutral-500 dark:text-neutral-400">
                暂无卡片，请点击右上角管理
              </div>
            ) : (
              <GlassAccordion
                variant="tiles"
                multiple
                value={discoverCards.filter((card) => card.expanded).map((card) => String(card.id))}
                onValueChange={(values: string[]) =>
                  setDiscoverCards((current) =>
                    current.map((card) => ({ ...card, expanded: values.includes(String(card.id)) })),
                  )
                }
              >
                {discoverCards.map((card) => (
                  <GlassAccordionItem key={card.id} value={String(card.id)} className="relative">
                    <GlassAccordionTrigger className="pr-24">
                      <span className="flex items-center gap-3">
                        <span className="text-[#007AFF] dark:text-[#64D2FF]">
                          <ToolIcon name={card.icon} className="size-6" />
                        </span>
                        {card.title}
                      </span>
                    </GlassAccordionTrigger>
                    <span className="absolute top-2 right-10 z-10">
                      <GlassButton
                        size="sm"
                        aria-label="在浏览器打开"
                        className="w-8 !px-0"
                        onClick={(event) => {
                          event.stopPropagation()
                          window.open(card.url, '_blank')
                        }}
                      >
                        <HugeiconsIcon icon={ArrowUpRight01Icon} />
                      </GlassButton>
                    </span>
                    <GlassAccordionContent>
                      <div className="relative overflow-hidden rounded-[28px] bg-white">
                        {!loadedFrames[card.id] && (
                          <span className="absolute top-1/2 left-1/2 z-0 size-10 -translate-x-1/2 -translate-y-1/2 animate-spin rounded-full border-4 border-[#007AFF]/20 border-t-[#007AFF]" />
                        )}
                        <iframe
                          title={card.title}
                          src={card.url}
                          className="relative block h-[500px] w-full border-none bg-white"
                          onLoad={() =>
                            setLoadedFrames((current) => ({ ...current, [card.id]: true }))
                          }
                        />
                      </div>
                    </GlassAccordionContent>
                  </GlassAccordionItem>
                ))}
              </GlassAccordion>
            )}
          </div>
        )}

        {page === 'searchPage' && (
          <div className="pt-3 md:pt-5">
            <GlassInput
              size="lg"
              aria-label="搜索工具"
              placeholder="搜索工具"
              value={searchText}
              clearLabel="清除搜索"
              start={<HugeiconsIcon icon={Search01Icon} />}
              onValueChange={(value: string) => setSearchText(value)}
              className="w-full md:max-w-[560px]"
            />
            {categoryChips}
            <h2 className={sectionTitleClass}>
              {searchText.trim() === '' ? '热门工具' : '搜索结果'}
            </h2>
            <p className="mb-1 text-[15px] text-neutral-500 dark:text-neutral-400">
              {searchTools.length} 个工具
            </p>
            {renderTools(searchTools, searchText.trim() === '')}
          </div>
        )}

        {page === 'profilePage' && (
          <>
            <div className="flex flex-col items-center rounded-b-3xl bg-[#F2F2F7] px-4 pt-10 pb-8 dark:bg-[#1C1C1E]">
              <span className="mb-4 flex size-24 items-center justify-center rounded-full bg-[#007AFF]/10 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#64D2FF]">
                <HugeiconsIcon icon={UserIcon} className="size-12" />
              </span>
              <h2 className="text-xl font-medium">欢迎使用</h2>
              <p className="mt-1 text-center">版本号：v3.0</p>
            </div>

            <h2 className={sectionTitleClass}>我的收藏</h2>
            {renderTools(favoriteTools)}

            <h2 className={sectionTitleClass}>设置</h2>
            <ul className="flex flex-col gap-2">
              <li className="flex items-center rounded-3xl bg-[#F2F2F7] p-4 dark:bg-[#1C1C1E]">
                <span className="mr-4 text-[#007AFF] dark:text-[#64D2FF]">
                  <HugeiconsIcon icon={PaletteIcon} className="size-6" />
                </span>
                <span className="flex-1">
                  <span className="block font-medium">深色模式</span>
                  <span className="block text-xs opacity-70">跟随系统或手动切换</span>
                </span>
                <Switch label="" checked={dark} onChange={toggleTheme} />
              </li>
              <li className="flex items-center rounded-3xl bg-[#F2F2F7] p-4 dark:bg-[#1C1C1E]">
                <span className="mr-4 text-[#007AFF] dark:text-[#64D2FF]">
                  <HugeiconsIcon icon={Download01Icon} className="size-6" />
                </span>
                <span className="flex-1">
                  <span className="block font-medium">安装应用</span>
                  <span className="block text-xs opacity-70">
                    {isPwaInstalled
                      ? '应用已安装'
                      : deferredPrompt
                        ? '可安装到设备'
                        : '浏览器不支持安装'}
                  </span>
                </span>
                <GlassButton
                  size="md"
                  disabled={isPwaInstalled || !deferredPrompt}
                  onClick={() => void handleInstall()}
                >
                  {isPwaInstalled ? '已安装' : deferredPrompt ? '安装' : '不支持'}
                </GlassButton>
              </li>
              <li>
                <button
                  type="button"
                  className="flex w-full cursor-pointer items-center rounded-3xl bg-white/70 p-4 text-left shadow-sm ring-1 ring-black/5 dark:bg-white/10 dark:ring-white/10"
                  onClick={() => setAboutOpen(true)}
                >
                  <span className="mr-4 text-[#007AFF] dark:text-[#64D2FF]">
                    <HugeiconsIcon icon={InformationCircleIcon} className="size-6" />
                  </span>
                  <span className="flex-1">
                    <span className="block font-medium">关于应用</span>
                    <span className="block text-xs opacity-70">查看版本信息</span>
                  </span>
                  <HugeiconsIcon
                    icon={ChevronRightIcon}
                    className="text-neutral-500 dark:text-neutral-400"
                  />
                </button>
              </li>
            </ul>
          </>
        )}
      </main>

      {/* 手机端：悬浮玻璃底栏 */}
      <nav className="pointer-events-none fixed right-0 bottom-0 left-0 z-[1000] flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden">
        <span className="pointer-events-auto">
          <GlassTabs
            aria-label="主导航"
            size="md"
            value={page}
            onValueChange={(value: Page) => changePage(value)}
            options={navOptions}
            className="shadow-lg shadow-black/10 dark:shadow-black/40"
          />
        </span>
      </nav>

      <GlassDialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <GlassDialogContent>
          <GlassDialogTitle>卡片管理</GlassDialogTitle>
          <div className="flex justify-center">
            <GlassTabs
              aria-label="卡片管理"
              size="md"
              value={settingsTab}
              onValueChange={setSettingsTab}
              options={[
                { value: 'add', label: '新增' },
                { value: 'manage', label: '列表' },
              ]}
            />
          </div>
          {settingsTab === 'add' ? (
            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-2 font-medium">
                标题
                <GlassInput
                  size="md"
                  aria-label="标题"
                  placeholder="例如：每日新闻"
                  value={cardTitle}
                  clearLabel="清除标题"
                  onValueChange={(value: string) => setCardTitle(value)}
                  className="w-full"
                />
              </label>
              <label className="flex flex-col gap-2 font-medium">
                链接 URL
                <GlassInput
                  size="md"
                  type="url"
                  aria-label="链接 URL"
                  placeholder="https://..."
                  value={cardUrl}
                  clearLabel="清除链接"
                  onValueChange={(value: string) => setCardUrl(value)}
                  className="w-full"
                />
              </label>
              <label className="flex flex-col gap-2 font-medium">
                图标 (Material Symbol)
                <GlassInput
                  size="md"
                  aria-label="图标"
                  placeholder="选填，默认显示地球图标 (public)"
                  value={cardIcon}
                  clearLabel="清除图标"
                  onValueChange={(value: string) => setCardIcon(value)}
                  className="w-full"
                />
              </label>
              <GlassButton
                size="lg"
                material="tinted"
                className={`w-full ${primaryButton}`}
                onClick={saveCard}
              >
                {editCardId !== null ? '更新卡片' : '保存卡片'}
              </GlassButton>
              {editCardId !== null && (
                <GlassButton size="lg" className="w-full" onClick={resetCardForm}>
                  取消编辑
                </GlassButton>
              )}
            </div>
          ) : (
            <div className="flex max-h-[55vh] flex-col gap-2 overflow-y-auto pr-1">
              {discoverCards.map((card, index) => (
                <div
                  key={card.id}
                  className="flex items-center rounded-2xl bg-black/5 p-3 dark:bg-white/10"
                >
                  <span className="flex flex-col gap-2">
                    <GlassButton
                      size="sm"
                      aria-label="上移"
                      disabled={index === 0}
                      className="w-8 !px-0"
                      onClick={() => moveCard(index, -1)}
                    >
                      <HugeiconsIcon icon={ArrowUp01Icon} />
                    </GlassButton>
                    <GlassButton
                      size="sm"
                      aria-label="下移"
                      disabled={index === discoverCards.length - 1}
                      className="w-8 !px-0"
                      onClick={() => moveCard(index, 1)}
                    >
                      <HugeiconsIcon icon={ArrowDown01Icon} />
                    </GlassButton>
                  </span>
                  <span className="min-w-0 flex-1 px-3">
                    <span className="block truncate font-medium">{card.title}</span>
                    <span className="block truncate text-[11px] opacity-70">{card.url}</span>
                  </span>
                  <span className="flex gap-2">
                    <GlassButton
                      size="sm"
                      aria-label={`编辑${card.title}`}
                      className="w-8 !px-0"
                      onClick={() => {
                        setCardTitle(card.title)
                        setCardUrl(card.url)
                        setCardIcon(card.icon)
                        setEditCardId(card.id)
                        setSettingsTab('add')
                      }}
                    >
                      <HugeiconsIcon icon={Edit01Icon} />
                    </GlassButton>
                    <GlassButton
                      size="sm"
                      material="tinted"
                      aria-label={`删除${card.title}`}
                      className={`w-8 !px-0 ${dangerButton}`}
                      onClick={() => {
                        setPendingDeleteId(card.id)
                        setDeleteOpen(true)
                      }}
                    >
                      <HugeiconsIcon icon={Delete01Icon} />
                    </GlassButton>
                  </span>
                </div>
              ))}
            </div>
          )}
          <GlassDialogFooter>
            <GlassDialogClose>关闭</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog open={aboutOpen} onOpenChange={setAboutOpen}>
        <GlassDialogContent>
          <GlassDialogTitle>关于</GlassDialogTitle>
          <GlassDialogDescription>
            ckacka工具箱 v3.0
            <span className="mt-2 block">基于 Liquid Glass UI 设计规范构建。</span>
          </GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose variant="solid">关闭</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <GlassDialogContent>
          <GlassDialogTitle>确认删除</GlassDialogTitle>
          <GlassDialogDescription>确定删除此卡片吗？</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => setPendingDeleteId(null)}>取消</GlassDialogClose>
            <GlassDialogClose
              variant="solid"
              onClick={() => {
                if (pendingDeleteId !== null) {
                  setDiscoverCards((current) =>
                    current.filter((card) => card.id !== pendingDeleteId),
                  )
                  setPendingDeleteId(null)
                }
              }}
            >
              删除
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {installPromptOpen && deferredPrompt && !isPwaInstalled && (
        <GlassCard className="fixed bottom-24 left-1/2 z-[1100] w-[min(400px,calc(100%-2rem))] -translate-x-1/2 p-4 md:bottom-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/10 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#64D2FF]">
              <HugeiconsIcon icon={Download01Icon} className="size-5" />
            </span>
            <div>
              <h3 className="font-semibold">安装应用</h3>
              <p className="mt-1 text-sm opacity-70">将ckacka工具箱安装到您的设备</p>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <GlassButton size="lg" className="flex-1" onClick={() => setInstallPromptOpen(false)}>
              取消
            </GlassButton>
            <GlassButton
              size="lg"
              material="tinted"
              className={`flex-1 ${primaryButton}`}
              onClick={() => void handleInstall()}
            >
              安装
            </GlassButton>
          </div>
        </GlassCard>
      )}
    </div>
  )
}
