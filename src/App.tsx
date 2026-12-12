import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  ArrowUpRight01Icon,
  Cancel01Icon,
  ChevronRightIcon,
  Compass01Icon,
  Delete01Icon,
  Download01Icon,
  Edit01Icon,
  FavouriteIcon,
  Home01Icon,
  InformationCircleIcon,
  Menu01Icon,
  PaletteIcon,
  Search01Icon,
  Settings01Icon,
  Share01Icon,
  UserCircleIcon,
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

type Page = 'homePage' | 'discoverPage' | 'profilePage'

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
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [backToTopVisible, setBackToTopVisible] = useState(false)
  const [dark, setDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('theme')
    if (saved) return saved === 'dark'
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })
  const [favorites, setFavorites] = useState<number[]>(() => readJson('favs', []))
  const [discoverCards, setDiscoverCards] = useState<DiscoverCard[]>(() =>
    readJson('cards', defaultCards),
  )
  const [filterCategory, setFilterCategory] = useState('全部')
  const [searchText, setSearchText] = useState('')
  const [favoriteSearchText, setFavoriteSearchText] = useState('')

  const [clearCacheOpen, setClearCacheOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [easterEggOpen, setEasterEggOpen] = useState(false)
  const [easterEggKey, setEasterEggKey] = useState(0)
  const [loadingText, setLoadingText] = useState<string | null>(null)

  const [settingsTab, setSettingsTab] = useState<'add' | 'manage'>('add')
  const [editCardId, setEditCardId] = useState<number | null>(null)
  const [cardTitle, setCardTitle] = useState('')
  const [cardUrl, setCardUrl] = useState('')
  const [cardIcon, setCardIcon] = useState('')
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null)
  const [loadedFrames, setLoadedFrames] = useState<Record<number, boolean>>({})

  const [isIos] = useState(
    () =>
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  )
  const [isPwaInstalled, setIsPwaInstalled] = useState(
    () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true,
  )
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installPromptOpen, setInstallPromptOpen] = useState(false)

  const [avatarClickCount, setAvatarClickCount] = useState(() =>
    Number(localStorage.getItem('easterEggClickCount') || 0),
  )
  const avatarLastClick = useRef(0)
  const avatarTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.body.dataset.theme = dark ? 'dark' : ''
  }, [dark])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => {
      if (!localStorage.getItem('theme')) setDark(event.matches)
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    localStorage.setItem('favs', JSON.stringify(favorites))
  }, [favorites])

  useEffect(() => {
    localStorage.setItem('cards', JSON.stringify(discoverCards))
  }, [discoverCards])

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [drawerOpen])

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 10)
      setBackToTopVisible(window.scrollY > 300)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      const onLoad = () => {
        navigator.serviceWorker.register(`${import.meta.env.BASE_URL}service-worker.js`).catch(() => {})
      }
      window.addEventListener('load', onLoad)
      return () => window.removeEventListener('load', onLoad)
    }
  }, [])

  useEffect(() => {
    if (isPwaInstalled) return
    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setIsPwaInstalled(true)
      setDeferredPrompt(null)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [isPwaInstalled])

  const categories = useMemo(
    () => ['全部', ...new Set(toolsData.map((tool) => tool.category))],
    [],
  )

  const homeTools = useMemo(
    () =>
      toolsData.filter((tool) => {
        const matchCategory = filterCategory === '全部' || tool.category === filterCategory
        const keyword = searchText.toLowerCase().trim()
        const matchText =
          tool.name.toLowerCase().includes(keyword) ||
          tool.desc.toLowerCase().includes(keyword)
        return matchCategory && matchText
      }),
    [filterCategory, searchText],
  )

  const favoriteTools = useMemo(() => {
    const keyword = favoriteSearchText.toLowerCase().trim()
    return toolsData
      .filter((tool) => favorites.includes(tool.id))
      .filter(
        (tool) =>
          !keyword ||
          tool.name.toLowerCase().includes(keyword) ||
          tool.desc.toLowerCase().includes(keyword),
      )
  }, [favorites, favoriteSearchText])

  const toggleTheme = useCallback((next: boolean) => {
    setDark(next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
  }, [])

  const toggleFavorite = useCallback((id: number) => {
    setFavorites((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }, [])

  const changePage = useCallback((next: Page) => {
    setPage(next)
    window.scrollTo(0, 0)
  }, [])

  const handleAvatarClick = useCallback(() => {
    const now = Date.now()
    let count = avatarClickCount
    if (now - avatarLastClick.current > 3000) count = 0
    count += 1
    avatarLastClick.current = now
    window.clearTimeout(avatarTimer.current)
    if (count === 10) {
      setEasterEggOpen(true)
      setEasterEggKey((value) => value + 1)
      count = 0
    } else {
      avatarTimer.current = window.setTimeout(() => {
        setAvatarClickCount(0)
        localStorage.setItem('easterEggClickCount', '0')
      }, 3000)
    }
    setAvatarClickCount(count)
    localStorage.setItem('easterEggClickCount', String(count))
  }, [avatarClickCount])

  const handleInstall = useCallback(async () => {
    if (!deferredPrompt) {
      setInstallPromptOpen(false)
      return
    }
    await deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    if (choice.outcome === 'accepted') setIsPwaInstalled(true)
    setDeferredPrompt(null)
    setInstallPromptOpen(false)
  }, [deferredPrompt])

  const clearAllDataAndReload = useCallback(async () => {
    try {
      setClearCacheOpen(false)
      setLoadingText('正在清除数据并重新加载...')
      localStorage.clear()
      sessionStorage.clear()
      if (window.indexedDB) {
        try {
          const databases = indexedDB.databases ? await indexedDB.databases() : []
          for (const database of databases) {
            if (database.name) indexedDB.deleteDatabase(database.name)
          }
        } catch {
          ;['myDatabase', 'cacheDb', 'appData'].forEach((name) =>
            indexedDB.deleteDatabase(name),
          )
        }
      }
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations()
        for (const registration of registrations) await registration.unregister()
        if ('caches' in window) {
          const cacheNames = await caches.keys()
          for (const cacheName of cacheNames) await caches.delete(cacheName)
        }
      }
      document.cookie.split(';').forEach((cookie) => {
        const name = cookie.split('=')[0]?.trim()
        if (name) {
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`
        }
      })
      await new Promise((resolve) => setTimeout(resolve, 1000))
      setLoadingText('数据清除完成，正在重新加载...')
      setTimeout(() => {
        window.location.href = `${window.location.href.split('?')[0]}?t=${Date.now()}`
        window.location.reload()
      }, 2000)
    } catch (error) {
      console.error('清除数据时出错:', error)
      setLoadingText('清除数据时出错，正在重新加载...')
      setTimeout(() => window.location.reload(), 2000)
    }
  }, [])

  const storageSize = useMemo(() => {
    if (!clearCacheOpen) return '0.00 KB'
    let total = 0
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (key) total += (localStorage.getItem(key)?.length ?? 0) * 2
    }
    return `${(total / 1024).toFixed(2)} KB`
  }, [clearCacheOpen])

  const resetCardForm = useCallback(() => {
    setCardTitle('')
    setCardUrl('')
    setCardIcon('')
    setEditCardId(null)
  }, [])

  const saveCard = useCallback(() => {
    const title = cardTitle.trim()
    const url = cardUrl.trim()
    const icon = cardIcon.trim() || 'public'
    if (!title || !url) {
      alert('请输入标题和链接')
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
  }, [cardIcon, cardTitle, cardUrl, editCardId, resetCardForm])

  const moveCard = useCallback((index: number, direction: -1 | 1) => {
    setDiscoverCards((current) => {
      const next = [...current]
      const target = index + direction
      if (target < 0 || target >= next.length) return current
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }, [])

  const renderTools = (tools: Tool[]) => {
    if (tools.length === 0) {
      return (
        <div className="col-span-full py-10 text-center text-neutral-500 dark:text-neutral-400">
          未找到相关内容
        </div>
      )
    }
    return tools.map((tool) => {
      const isFavorite = favorites.includes(tool.id)
      return (
        <article
          key={tool.id}
          role="button"
          tabIndex={0}
          onClick={() => {
            if (tool.url) window.open(tool.url, '_self')
            else alert(`工具 ${tool.name} 缺少链接信息。`)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') window.open(tool.url, '_self')
          }}
          className="relative flex cursor-pointer flex-col items-center rounded-[28px] border border-white/70 bg-white/70 px-4 py-6 text-center shadow-sm transition duration-200 select-none hover:-translate-y-1 hover:bg-white/85 active:scale-[0.98] dark:border-white/15 dark:bg-neutral-900/70 dark:hover:bg-neutral-800/80"
        >
          <span className="absolute top-2 right-2">
            <GlassButton
              size="sm"
              material={isFavorite ? 'tinted' : 'clear'}
              aria-label={isFavorite ? `取消收藏${tool.name}` : `收藏${tool.name}`}
              className={`w-8 !px-0 ${isFavorite ? dangerButton : ''}`}
              onClick={(event) => {
                event.stopPropagation()
                toggleFavorite(tool.id)
              }}
            >
              <HugeiconsIcon icon={FavouriteIcon} />
            </GlassButton>
          </span>
          <span className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#64D2FF]">
            <ToolIcon name={tool.icon} className="size-7" />
          </span>
          <h3 className="mb-1 text-base font-medium text-neutral-900 dark:text-white">
            {tool.name}
          </h3>
          <p className="line-clamp-2 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
            {tool.desc}
          </p>
        </article>
      )
    })
  }

  return (
    <div className="relative isolate min-h-dvh overflow-x-clip bg-[#F2F2F7] pb-28 text-neutral-900 dark:bg-black dark:text-white">
      {/* Plain colour behind the glass, so clear glass has something to bend. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <span className="absolute -top-32 -left-24 size-96 rounded-full bg-[#64D2FF] opacity-45 dark:opacity-25" />
        <span className="absolute top-24 right-[-8rem] size-[28rem] rounded-full bg-[#BF5AF2] opacity-35 dark:opacity-25" />
        <span className="absolute bottom-[-10rem] left-[18%] size-[26rem] rounded-full bg-[#FF9F0A] opacity-30 dark:opacity-20" />
        <span className="absolute right-[12%] bottom-24 size-72 rounded-full bg-[#30D158] opacity-25 dark:opacity-15" />
      </div>

      {drawerOpen && (
        <button
          type="button"
          aria-label="关闭侧边栏"
          className="fixed inset-0 z-[2100] bg-black/40"
          onClick={() => setDrawerOpen(false)}
        />
      )}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-[2200] flex w-[280px] max-w-[85%] flex-col border-r border-black/10 bg-[#F2F2F7] shadow-2xl transition-transform duration-300 dark:border-white/10 dark:bg-neutral-900 ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-20 items-center justify-between px-4 pt-[env(safe-area-inset-top)]">
          <span className="text-[22px] font-medium text-[#007AFF] dark:text-[#64D2FF]">
            树洞工具箱
          </span>
          <GlassButton
            size="md"
            aria-label="关闭"
            className="w-10 !px-0"
            onClick={() => setDrawerOpen(false)}
          >
            <HugeiconsIcon icon={Cancel01Icon} />
          </GlassButton>
        </div>
        <div className="flex items-center gap-4 border-y border-black/10 p-4 dark:border-white/10">
          <button
            type="button"
            aria-label="头像"
            onClick={handleAvatarClick}
            className="relative flex size-14 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#64D2FF]"
          >
            <HugeiconsIcon icon={UserIcon} className="size-8" />
            {avatarClickCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#007AFF] px-1 text-xs font-bold text-white">
                {avatarClickCount}
              </span>
            )}
          </button>
          <div>
            <div className="font-medium">欢迎使用</div>
            <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              版本号：v3.0
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          <div className="flex items-center px-5 py-4">
            <HugeiconsIcon icon={PaletteIcon} className="mr-4 text-[#007AFF] dark:text-[#64D2FF]" />
            <span className="flex-1">深色模式</span>
            <Switch label="" checked={dark} onChange={toggleTheme} />
          </div>
          <button
            type="button"
            className="flex w-full cursor-pointer items-center px-5 py-4 text-left hover:bg-black/5 dark:hover:bg-white/10"
            onClick={() => {
              setClearCacheOpen(true)
              setDrawerOpen(false)
            }}
          >
            <HugeiconsIcon icon={Delete01Icon} className="mr-4 text-[#007AFF] dark:text-[#64D2FF]" />
            <span className="flex-1">重置应用</span>
            <HugeiconsIcon icon={ChevronRightIcon} className="text-neutral-400" />
          </button>
          {!isPwaInstalled && (
            <button
              type="button"
              className="flex w-full cursor-pointer items-center px-5 py-4 text-left hover:bg-black/5 dark:hover:bg-white/10"
              onClick={() => {
                setDrawerOpen(false)
                setInstallPromptOpen(true)
              }}
            >
              <HugeiconsIcon icon={Download01Icon} className="mr-4 text-[#007AFF] dark:text-[#64D2FF]" />
              <span className="flex-1">安装应用</span>
              <HugeiconsIcon icon={ChevronRightIcon} className="text-neutral-400" />
            </button>
          )}
          <button
            type="button"
            className="flex w-full cursor-pointer items-center px-5 py-4 text-left hover:bg-black/5 dark:hover:bg-white/10"
            onClick={() => {
              setAboutOpen(true)
              setDrawerOpen(false)
            }}
          >
            <HugeiconsIcon icon={InformationCircleIcon} className="mr-4 text-[#007AFF] dark:text-[#64D2FF]" />
            <span className="flex-1">关于应用</span>
            <HugeiconsIcon icon={ChevronRightIcon} className="text-neutral-400" />
          </button>
        </div>
      </aside>

      <header
        className={`sticky top-0 z-[1000] flex items-center gap-2 px-4 pt-[env(safe-area-inset-top)] transition ${
          scrolled ? 'bg-white/55 shadow-sm dark:bg-black/45' : ''
        }`}
      >
        <div className="flex h-16 shrink-0 items-center">
          <GlassButton
            size="lg"
            aria-label="菜单"
            className="w-12 !px-0"
            onClick={() => setDrawerOpen(true)}
          >
            <HugeiconsIcon icon={Menu01Icon} />
          </GlassButton>
        </div>
        <div className="flex h-16 min-w-0 flex-1 items-center justify-center">
          {page === 'homePage' && (
            <GlassInput
              size="lg"
              aria-label="搜索工具"
              placeholder="搜索工具..."
              value={searchText}
              clearLabel="清除搜索"
              start={<HugeiconsIcon icon={Search01Icon} />}
              onValueChange={(value: string) => setSearchText(value)}
              className="w-full max-w-xl"
            />
          )}
          {page === 'profilePage' && (
            <GlassInput
              size="lg"
              aria-label="搜索收藏"
              placeholder="搜索收藏..."
              value={favoriteSearchText}
              clearLabel="清除搜索"
              start={<HugeiconsIcon icon={Search01Icon} />}
              onValueChange={(value: string) => setFavoriteSearchText(value)}
              className="w-full max-w-xl"
            />
          )}
          {page === 'discoverPage' && <h1 className="text-xl font-normal">发现</h1>}
        </div>
        <div className="flex h-16 w-12 shrink-0 items-center justify-end">
          {page === 'discoverPage' && (
            <GlassButton
              size="lg"
              aria-label="卡片管理"
              className="w-12 !px-0"
              onClick={() => {
                setSettingsOpen(true)
                setSettingsTab('add')
                resetCardForm()
              }}
            >
              <HugeiconsIcon icon={Settings01Icon} />
            </GlassButton>
          )}
        </div>
      </header>

      {backToTopVisible && (
        <span className="fixed right-5 bottom-28 z-[1500] sm:right-[30px] sm:bottom-[120px]">
          <GlassButton
            size="lg"
            aria-label="返回顶部"
            className="w-12 !px-0"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <HugeiconsIcon icon={ArrowUp01Icon} />
          </GlassButton>
        </span>
      )}

      <main className="mx-auto w-full max-w-[1200px] px-4">
        {page === 'homePage' && (
          <>
            <div className="sticky top-[calc(64px+env(safe-area-inset-top))] z-[900] -mx-4 px-4">
              <div className="flex gap-2 overflow-x-auto px-1 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {categories.map((category) => {
                  const active = filterCategory === category
                  return (
                    <GlassButton
                      key={category}
                      size="md"
                      material={active ? 'tinted' : 'clear'}
                      className={active ? primaryButton : ''}
                      onClick={() => setFilterCategory(category)}
                    >
                      {category}
                    </GlassButton>
                  )
                })}
              </div>
            </div>
            <section className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] sm:gap-6">
              {renderTools(homeTools)}
            </section>
          </>
        )}

        {page === 'discoverPage' && (
          <section className="pt-2">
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
                    current.map((card) => ({
                      ...card,
                      expanded: values.includes(String(card.id)),
                    })),
                  )
                }
              >
                {discoverCards.map((card) => (
                  <GlassAccordionItem key={card.id} value={String(card.id)} className="relative">
                    <GlassAccordionTrigger className="pr-24">
                      <span className="flex items-center gap-3">
                        <span className="text-[#007AFF] dark:text-[#64D2FF]">
                          <ToolIcon name={card.icon} />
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
                      <div className="relative h-[500px] overflow-hidden rounded-b-[28px] bg-white">
                        {!loadedFrames[card.id] && (
                          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-spin text-[#007AFF]">
                            <HugeiconsIcon icon={Settings01Icon} />
                          </span>
                        )}
                        <iframe
                          title={card.title}
                          src={card.url}
                          className="h-full w-full border-none bg-white"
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
          </section>
        )}

        {page === 'profilePage' && (
          <section className="pt-2">
            <h2 className="mb-3 text-xl font-semibold">我的收藏</h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] sm:gap-6">
              {renderTools(favoriteTools)}
            </div>
          </section>
        )}
      </main>

      <nav className="pointer-events-none fixed right-0 bottom-0 left-0 z-[1000] flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-6">
        <span className="pointer-events-auto">
          <GlassTabs
            aria-label="主导航"
            size="lg"
            value={page}
            onValueChange={changePage}
            options={[
              { value: 'homePage', label: '首页', icon: <HugeiconsIcon icon={Home01Icon} /> },
              { value: 'discoverPage', label: '发现', icon: <HugeiconsIcon icon={Compass01Icon} /> },
              { value: 'profilePage', label: '我的', icon: <HugeiconsIcon icon={UserCircleIcon} /> },
            ]}
          />
        </span>
      </nav>

      <GlassDialog open={clearCacheOpen} onOpenChange={setClearCacheOpen}>
        <GlassDialogContent>
          <GlassDialogTitle>清除全部数据</GlassDialogTitle>
          <GlassDialogDescription>
            此操作将清除所有本地存储的数据，包括收藏、发现卡片、主题设置等，并重新加载页面。此操作不可撤销。
          </GlassDialogDescription>
          <div className="rounded-2xl bg-black/5 p-4 text-sm dark:bg-white/10">
            <div className="mb-2 flex justify-between">
              <span className="text-neutral-500 dark:text-neutral-400">收藏数据</span>
              <span className="font-medium">{favorites.length} 项</span>
            </div>
            <div className="mb-2 flex justify-between">
              <span className="text-neutral-500 dark:text-neutral-400">发现卡片</span>
              <span className="font-medium">{discoverCards.length} 项</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500 dark:text-neutral-400">本地存储</span>
              <span className="font-medium">{storageSize}</span>
            </div>
          </div>
          <GlassDialogFooter>
            <GlassDialogClose>取消</GlassDialogClose>
            <GlassDialogClose variant="solid" onClick={() => void clearAllDataAndReload()}>
              清除全部数据
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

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
            树洞工具箱 v3.0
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
          <GlassDialogDescription>确定要删除此卡片吗？此操作不可撤销。</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose
              onClick={() => {
                setPendingDeleteId(null)
              }}
            >
              取消
            </GlassDialogClose>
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

      <GlassDialog open={easterEggOpen} onOpenChange={setEasterEggOpen}>
        <GlassDialogContent>
          <GlassDialogTitle>彩蛋</GlassDialogTitle>
          <div className="relative overflow-hidden rounded-[28px] bg-white">
            <iframe
              key={easterEggKey}
              title="恐龙游戏"
              src="https://dinosaur.game/zh/dinosaur-game"
              allow="fullscreen"
              className="block h-[250px] w-full border-none bg-white"
            />
            <span className="absolute top-3 right-3">
              <GlassButton
                size="md"
                aria-label="关闭"
                className="w-10 !px-0"
                onClick={() => setEasterEggOpen(false)}
              >
                <HugeiconsIcon icon={Cancel01Icon} />
              </GlassButton>
            </span>
          </div>
          <GlassDialogFooter>
            <GlassDialogClose variant="solid">关闭</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {installPromptOpen && (
        <GlassCard className="fixed bottom-28 left-1/2 z-[1100] w-[min(400px,calc(100%-2rem))] -translate-x-1/2 p-4">
          <div className="flex items-center gap-3">
            <span className="text-[#007AFF] dark:text-[#64D2FF]">
              <HugeiconsIcon icon={isIos ? Share01Icon : Download01Icon} className="size-6" />
            </span>
            <div>
              <h3 className="font-semibold">
                {isIos ? '安装到主屏幕' : deferredPrompt ? '安装应用' : '提示'}
              </h3>
              {isIos ? (
                <p className="mt-1 text-sm leading-relaxed opacity-70">
                  1. 点击浏览器底部或顶部的分享按钮
                  <br />
                  2. 在弹出菜单中选择 <strong>“添加到主屏幕”</strong>
                </p>
              ) : (
                <p className="mt-1 text-sm opacity-70">
                  {deferredPrompt
                    ? '将树洞工具箱安装到您的设备，获得更快捷的访问体验。'
                    : '您的浏览器不支持快速安装，您可以尝试使用浏览器菜单中的“添加到主屏幕”功能。'}
                </p>
              )}
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <GlassButton size="lg" className="flex-1" onClick={() => setInstallPromptOpen(false)}>
              {deferredPrompt && !isIos ? '取消' : '知道了'}
            </GlassButton>
            {deferredPrompt && !isIos && (
              <GlassButton
                size="lg"
                material="tinted"
                className={`flex-1 ${primaryButton}`}
                onClick={() => void handleInstall()}
              >
                安装
              </GlassButton>
            )}
          </div>
        </GlassCard>
      )}

      {loadingText && (
        <div className="fixed inset-0 z-[3000] flex flex-col items-center justify-center bg-black/50 text-white">
          <span className="mb-4 size-12 animate-spin rounded-full border-4 border-white/30 border-t-white" />
          <div>{loadingText}</div>
        </div>
      )}
    </div>
  )
}
