import {
  Button,
  Dialog,
  Glass,
  Input,
  Modal,
  SearchField,
  SegmentedControl,
  Select,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  Spinner,
  Switch,
  TabBar,
  Toolbar,
  ToolbarTitle,
  useSidebar
} from "glisse";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import "./index.css";

type Page = "home" | "discover" | "profile";
type SettingsTab = "add" | "manage";
type IframeStatus = "loading" | "loaded" | "error";
type ToastType = "info" | "warning" | "error" | "success";

interface Tool {
  id: number;
  name: string;
  desc: string;
  icon: string;
  category: string;
  url: string;
}

interface DiscoverCard {
  id: number;
  title: string;
  url: string;
  icon: string;
  expanded: boolean;
}

interface CardForm {
  id: number | null;
  title: string;
  url: string;
  icon: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaConfig {
  title: string;
  description: ReactNode;
  icon: string;
  cancelText: string;
  install: boolean;
}

const iconPaths: Record<string, string> = {
  app: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
  setting: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19",
  home: "M3 11 12 3l9 8M5 10v10h14V10M9 20v-6h6v6",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0",
  heart: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z",
  "heart-filled": "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z",
  edit: "M4 20h4L19 9l-4-4L4 16v4ZM13 7l4 4",
  file: "M6 3h8l4 4v14H6zM14 3v5h5M9 12h6M9 16h6",
  shop: "M4 9v11h16V9M3 9l2-5h14l2 5M8 20v-6h8v6",
  qrcode: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 20h2",
  location: "M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12ZM12 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
  flag: "M5 21V4M5 5h11l-2 4 2 4H5",
  swap: "M4 7h14M14 3l4 4-4 4M20 17H6M10 13l-4 4 4 4",
  video: "M4 5h11v14H4zM15 10l5-3v10l-5-3",
  tv: "M3 6h18v13H3zM8 2l4 4 4-4M7 23h10",
  play: "M8 5v14l11-7Z",
  "play-circle": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM10 8l6 4-6 4Z",
  book: "M4 4h6a3 3 0 0 1 3 3v13a3 3 0 0 0-3-3H4zM20 4h-4a3 3 0 0 0-3 3v13a3 3 0 0 1 3-3h4z",
  translate: "M4 5h10M9 3v2M6 5c1 5 4 8 8 10M12 5c-1 5-4 8-8 10M14 20l4-9 4 9M15.5 17h5",
  "help-circle": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1.2-1.5 2.5M12 17h.01",
  cloud: "M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 10 4 4 0 0 1 19 18Z",
  camera: "M4 7h4l2-3h4l2 3h4v13H4zM12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
  gamepad: "M7 8h10a4 4 0 0 1 4 4v5a3 3 0 0 1-5 2l-1-1H9l-1 1a3 3 0 0 1-5-2v-5a4 4 0 0 1 4-4ZM7 12v4M5 14h4M16 13h.01M19 16h.01",
  star: "m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z",
  fullscreen: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  "arrow-up": "M12 19V5M5 12l7-7 7 7",
  moon: "M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z",
  download: "M12 3v12M7 10l5 5 5-5M4 21h16",
  share: "M12 15V3M7 8l5-5 5 5M5 12v8h14v-8",
  "info-circle": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v6M12 7h.01",
  "chevron-right": "m9 5 7 7-7 7",
  "chevron-up": "m5 15 7-7 7 7",
  "chevron-down": "m5 9 7 7 7-7",
  jump: "M14 4h6v6M20 4l-9 9M18 13v7H4V6h7",
  delete: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"
};

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={iconPaths[name] ?? iconPaths.app}
        fill={name === "heart-filled" ? "currentColor" : "none"}
      />
    </svg>
  );
}

const toolsData: Tool[] = [
  { id: 1, name: "妙笔生花", desc: "AI 辅助的文本创作工具", icon: "edit", category: "AI", url: "https://ckacka.github.io/tools/mbsh.html" },
  { id: 2, name: "菜谱助手", desc: "智能菜谱生成与查询", icon: "file", category: "AI", url: "https://ckacka.github.io/tools/aifood.html" },
  { id: 3, name: "树洞应用市场", desc: "一个万能口袋", icon: "shop", category: "应用市场", url: "https://ckacka.github.io/appmarket.html" },
  { id: 4, name: "二维码生成器", desc: "快速生成二维码", icon: "qrcode", category: "二维码", url: "https://ckacka.github.io/tools/qrcode.html" },
  { id: 5, name: "商务候车区查询", desc: "查询铁路商务候车区", icon: "location", category: "铁路", url: "https://ckacka.github.io/tools/railwayswz.html" },
  { id: 6, name: "铁路温馨服务", desc: "铁路相关服务查询", icon: "flag", category: "铁路", url: "https://ckacka.github.io/tools/railwaywxfw.html" },
  { id: 7, name: "树洞便签", desc: "清爽的记事便签", icon: "file", category: "文字", url: "https://ckacka.github.io/tools/sdnote.html" },
  { id: 8, name: "随机生词", desc: "随机生成词汇", icon: "swap", category: "文字", url: "https://ckacka.github.io/tools/sjsc.html" },
  { id: 9, name: "南苑台配", desc: "音视频播放与服务", icon: "video", category: "音视频", url: "https://ckacka.github.io/tools/southparktw.html" },
  { id: 10, name: "数字电视", desc: "在线数字电视与广播", icon: "tv", category: "音视频", url: "https://ckacka.github.io/tools/tvradio.html" },
  { id: 11, name: "视频播放器", desc: "在线视频播放", icon: "play", category: "音视频", url: "https://ckacka.github.io/tools/videoplayer.html" },
  { id: 12, name: "免费小说王", desc: "免费小说王", icon: "book", category: "小说", url: "https://ckacka.github.io/tools/freebooks.html" },
  { id: 13, name: "树洞翻译", desc: "让语言不再是沟通的壁垒", icon: "translate", category: "翻译", url: "https://ckacka.github.io/tools/translate.html" },
  { id: 14, name: "树洞翻译急救包", desc: "出国翻译急救包", icon: "help-circle", category: "翻译", url: "https://ckacka.github.io/tools/tsos.html" },
  { id: 15, name: "树洞短视频", desc: "这里有一些好「康」的～", icon: "play-circle", category: "音视频", url: "https://ckacka.github.io/tools/shortvideo.html" },
  { id: 16, name: "树洞天气助手", desc: "冷暖先知", icon: "cloud", category: "天气", url: "https://ckacka.github.io/tools/weather.html" },
  { id: 17, name: "复古相机", desc: "复古3GS相机", icon: "camera", category: "相机", url: "https://ckacka.github.io/tools/oldcamera.html" },
  { id: 18, name: "隐秘的档案", desc: "休闲小游戏", icon: "gamepad", category: "游戏", url: "https://ckacka.github.io/games/ymdda.html" },
  { id: 19, name: "宇宙生日映像", desc: "查看你出生那晚的星空", icon: "star", category: "查询", url: "https://ckacka.github.io/tools/universebirthday.html" },
  { id: 20, name: "宝贝回家", desc: "寻找走失儿童", icon: "heart", category: "公益", url: "https://ckacka.github.io/tools/babycomehome.html" },
  { id: 21, name: "屏幕尺子", desc: "精准测量物体尺寸", icon: "fullscreen", category: "测量", url: "https://ckacka.github.io/tools/ruler.html" },
  { id: 22, name: "Aunt's call", desc: "おばさんからの電話", icon: "help-circle", category: "未分类", url: "https://ckacka.github.io/tools/egg/call.html" }
];

const defaultCards: DiscoverCard[] = [
  { id: 101, title: "计算器", url: "https://tool.browser.qq.com/calculator?addressbar=hide&callfrom=gongjuxiang", icon: "app", expanded: false },
  { id: 102, title: "今日快讯", url: "https://mb.yidianzixun.com/channel/Qoh9nRIW0gl%20ZrDkZU5T8Q?s=mb&appid=mibrowser&articletype%20=1&mibusinessld=miuibrowser&env=production", icon: "file", expanded: false },
  { id: 103, title: "每天认识一种文物", url: "https://ysxwyzl.4dage.com/4dwall/index.html", icon: "flag", expanded: false }
];

function safeGetArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? (value as T[]) : fallback;
  } catch (error) {
    console.warn(`localStorage[${key}] 解析失败`, error);
    return fallback;
  }
}

function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.warn(`localStorage[${key}] 写入失败`, error);
  }
}

function loadCards() {
  return safeGetArray<DiscoverCard>("cards", defaultCards.map((card) => ({ ...card })));
}

function getUserUID() {
  try {
    let uid = localStorage.getItem("userUID");
    if (!uid || !/^\d{9}$/.test(uid)) {
      uid = String(Math.floor(100000000 + Math.random() * 900000000));
      localStorage.setItem("userUID", uid);
    }
    return uid;
  } catch {
    return String(Math.floor(100000000 + Math.random() * 900000000));
  }
}

function getInitialDark() {
  try {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme) return savedTheme === "dark";
  } catch {
    // Use the system setting when storage is unavailable.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (!window.isSecureContext) {
    console.warn("Service Worker 需要 HTTPS 或 localhost 环境");
    return;
  }
  navigator.serviceWorker.register("/service-worker.js")
    .then((registration) => {
      console.log("Service Worker 注册成功:", registration.scope);
      registration.update().catch((error) => console.warn("Service Worker 更新检查失败:", error));
    })
    .catch((error) => console.error("Service Worker 注册失败:", error));
}

function ToolCard({
  tool,
  favorited,
  onToggleFavorite,
  onOpen
}: {
  tool: Tool;
  favorited: boolean;
  onToggleFavorite: (id: number) => void;
  onOpen: (tool: Tool) => void;
}) {
  return (
    <Glass
      interactive
      className="tool-card"
      role="button"
      tabIndex={0}
      aria-label={`打开${tool.name}`}
      onClick={() => onOpen(tool)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(tool);
        }
      }}
    >
      <Button
        size="sm"
        className={`favorite-button${favorited ? " favorited" : ""}`}
        icon={<Icon name={favorited ? "heart-filled" : "heart"} size={18} />}
        aria-label={favorited ? "取消收藏" : "收藏"}
        onClick={(event) => {
          event.stopPropagation();
          onToggleFavorite(tool.id);
        }}
        onKeyDown={(event) => event.stopPropagation()}
      />
      <div className="tool-icon"><Icon name={tool.icon} size={26} /></div>
      <div className="tool-name">{tool.name}</div>
      <div className="tool-desc">{tool.desc}</div>
    </Glass>
  );
}

function IndexContent() {
  const { isMobile, openMobile, setOpenMobile } = useSidebar();
  const [currentPage, setCurrentPage] = useState<Page>("home");
  const [filterCategory, setFilterCategory] = useState("全部");
  const [searchText, setSearchText] = useState("");
  const [favoriteSearchText, setFavoriteSearchText] = useState("");
  const [favorites, setFavorites] = useState<number[]>(() => safeGetArray("favs", []));
  const [initialCards] = useState<DiscoverCard[]>(loadCards);
  const [discoverCards, setDiscoverCards] = useState<DiscoverCard[]>(initialCards);
  const [expandedCards, setExpandedCards] = useState<number[]>(() =>
    initialCards.filter((card) => card.expanded).map((card) => card.id)
  );
  const [iframeStatus, setIframeStatus] = useState<Record<number, IframeStatus>>({});
  const [scrolled, setScrolled] = useState(false);
  const [showBackTop, setShowBackTop] = useState(false);
  const [userUID] = useState(getUserUID);
  const [toast, setToast] = useState<{ text: string; type: ToastType }>({ text: "", type: "info" });
  const [isDark, setIsDark] = useState(getInitialDark);

  const [settingsVisible, setSettingsVisible] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("add");
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [aboutVisible, setAboutVisible] = useState(false);
  const [easterVisible, setEasterVisible] = useState(false);
  const [pwaVisible, setPwaVisible] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState<CardForm>({ id: null, title: "", url: "", icon: "" });

  const [eggCount, setEggCount] = useState(0);
  const [isPwaInstalled, setIsPwaInstalled] = useState(() => {
    const iosNavigator = navigator as Navigator & { standalone?: boolean };
    return window.matchMedia("(display-mode: standalone)").matches || iosNavigator.standalone === true;
  });
  const [isIos] = useState(() =>
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
  const [pwaConfig, setPwaConfig] = useState<PwaConfig>({
    title: "安装应用",
    description: "",
    icon: "download",
    cancelText: "取消",
    install: false
  });

  const iframeTimers = useRef<Record<number, number>>({});
  const toastTimer = useRef<number | null>(null);
  const eggTimer = useRef<number | null>(null);
  const eggLastClickTime = useRef(0);
  const deferredPrompt = useRef<BeforeInstallPromptEvent | null>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  const categories = useMemo(
    () => ["全部", ...new Set(toolsData.map((tool) => tool.category))],
    []
  );
  const categoryItems = useMemo(
    () => categories.map((category) => ({ value: category, label: category })),
    [categories]
  );
  const filteredTools = useMemo(() => {
    const keyword = searchText.toLowerCase().trim();
    return toolsData.filter((tool) => {
      const matchCategory = filterCategory === "全部" || tool.category === filterCategory;
      const matchText = !keyword ||
        tool.name.toLowerCase().includes(keyword) ||
        tool.desc.toLowerCase().includes(keyword);
      return matchCategory && matchText;
    });
  }, [filterCategory, searchText]);
  const favoriteTools = useMemo(() => {
    const keyword = favoriteSearchText.toLowerCase().trim();
    return toolsData.filter((tool) => favorites.includes(tool.id))
      .filter((tool) => !keyword ||
        tool.name.toLowerCase().includes(keyword) ||
        tool.desc.toLowerCase().includes(keyword));
  }, [favoriteSearchText, favorites]);

  const showToast = useCallback((text: string, type: ToastType = "info") => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ text, type });
    toastTimer.current = window.setTimeout(() => setToast({ text: "", type: "info" }), 2600);
  }, []);

  const clearIframeTimers = useCallback(() => {
    Object.keys(iframeTimers.current).forEach((key) => {
      clearTimeout(iframeTimers.current[Number(key)]);
      delete iframeTimers.current[Number(key)];
    });
  }, []);

  const startIframeTimeout = useCallback((id: number) => {
    if (iframeTimers.current[id]) clearTimeout(iframeTimers.current[id]);
    setIframeStatus((current) => ({ ...current, [id]: "loading" }));
    iframeTimers.current[id] = window.setTimeout(() => {
      setIframeStatus((current) =>
        current[id] === "loaded" ? current : { ...current, [id]: "error" }
      );
      delete iframeTimers.current[id];
    }, 8000);
  }, []);

  useEffect(() => safeSet("favs", JSON.stringify(favorites)), [favorites]);
  useEffect(() => safeSet("cards", JSON.stringify(discoverCards)), [discoverCards]);

  useEffect(() => {
    setDiscoverCards((cards) => {
      let changed = false;
      const next = cards.map((card) => {
        const expanded = expandedCards.includes(card.id);
        if (card.expanded === expanded) return card;
        changed = true;
        return { ...card, expanded };
      });
      return changed ? next : cards;
    });

    setIframeStatus((current) => {
      let changed = false;
      const next = { ...current };
      Object.keys(next).forEach((key) => {
        const id = Number(key);
        if (!expandedCards.includes(id)) {
          delete next[id];
          changed = true;
          if (iframeTimers.current[id]) {
            clearTimeout(iframeTimers.current[id]);
            delete iframeTimers.current[id];
          }
        }
      });
      return changed ? next : current;
    });

    expandedCards.forEach((id) => {
      if (iframeStatus[id] !== "loaded" && iframeStatus[id] !== "loading") {
        startIframeTimeout(id);
      }
    });
    // iframeStatus is read from the render that changed expansion; status updates must not restart timers.
  }, [expandedCards, startIframeTimeout]);

  useEffect(() => () => {
    clearIframeTimers();
    if (toastTimer.current) clearTimeout(toastTimer.current);
    if (eggTimer.current) clearTimeout(eggTimer.current);
  }, [clearIframeTimers]);

  useLayoutEffect(() => {
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  }, [isDark]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) => {
      try {
        if (localStorage.getItem("theme")) return;
      } catch {
        // Follow the system when storage is unavailable.
      }
      setIsDark(event.matches);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    registerServiceWorker();
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      deferredPrompt.current = event as BeforeInstallPromptEvent;
    };
    const onInstalled = () => {
      setIsPwaInstalled(true);
      deferredPrompt.current = null;
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 10);
      setShowBackTop(window.scrollY > 300);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!isMobile || !openMobile) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isMobile, openMobile]);

  const onIframeLoad = (id: number) => {
    if (iframeTimers.current[id]) {
      clearTimeout(iframeTimers.current[id]);
      delete iframeTimers.current[id];
    }
    setIframeStatus((current) => ({ ...current, [id]: "loaded" }));
  };

  const toggleFav = (id: number) => {
    setFavorites((current) =>
      current.includes(id) ? current.filter((favorite) => favorite !== id) : [...current, id]
    );
  };

  const openTool = (tool: Tool) => {
    if (tool.url) window.open(tool.url, "_blank", "noopener");
    else showToast(`工具 ${tool.name} 缺少链接信息。`, "warning");
  };

  const switchPage = (page: Page) => {
    if (page !== "discover") {
      setIframeStatus({});
      clearIframeTimers();
    } else {
      expandedCards.forEach((id) => {
        if (iframeStatus[id] !== "loaded") startIframeTimeout(id);
      });
    }
    setCurrentPage(page);
    window.scrollTo(0, 0);
  };

  const onThemeChange = (checked: boolean) => {
    const theme = checked ? "dark" : "light";
    setIsDark(checked);
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // The visual theme still changes when storage is unavailable.
    }
  };

  const resetForm = () => setForm({ id: null, title: "", url: "", icon: "" });

  const openSettings = () => {
    setSettingsVisible(true);
    setSettingsTab("add");
    resetForm();
  };

  const saveCard = () => {
    const title = form.title.trim();
    const url = form.url.trim();
    const icon = form.icon.trim() || "app";
    if (!title || !url) {
      showToast("请输入标题和链接", "warning");
      return;
    }

    if (form.id) {
      setDiscoverCards((cards) => cards.map((card) =>
        card.id === form.id ? { ...card, title, url, icon } : card
      ));
    } else {
      setDiscoverCards((cards) => [...cards, {
        id: Date.now(),
        title,
        url,
        icon,
        expanded: false
      }]);
    }
    showToast("保存成功", "success");
    resetForm();
    setSettingsTab("manage");
  };

  const editCard = (id: number) => {
    const card = discoverCards.find((item) => item.id === id);
    if (!card) return;
    setForm({ id: card.id, title: card.title, url: card.url, icon: card.icon });
    setSettingsTab("add");
  };

  const askDelete = (id: number) => {
    setPendingDeleteId(id);
    setDeleteVisible(true);
  };

  const confirmDelete = () => {
    if (pendingDeleteId === null) return;
    const id = pendingDeleteId;
    setDiscoverCards((cards) => cards.filter((card) => card.id !== id));
    setExpandedCards((cards) => cards.filter((cardId) => cardId !== id));
    setIframeStatus((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
    if (iframeTimers.current[id]) {
      clearTimeout(iframeTimers.current[id]);
      delete iframeTimers.current[id];
    }
    setPendingDeleteId(null);
    setDeleteVisible(false);
    showToast("已删除", "success");
  };

  const moveCard = (index: number, direction: number) => {
    const target = index + direction;
    if (target < 0 || target >= discoverCards.length) return;
    setExpandedCards([]);
    setDiscoverCards((cards) => {
      const next = [...cards];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const openExternal = (url: string) => window.open(url, "_blank", "noopener");

  const openAbout = () => {
    setAboutVisible(true);
    if (isMobile) setOpenMobile(false);
  };

  const onAvatarClick = () => {
    const now = Date.now();
    const nextCount = now - eggLastClickTime.current > 3000 ? 1 : eggCount + 1;
    eggLastClickTime.current = now;
    setEggCount(nextCount >= 10 ? 0 : nextCount);
    if (eggTimer.current) clearTimeout(eggTimer.current);
    eggTimer.current = window.setTimeout(() => setEggCount(0), 3000);
    if (nextCount >= 10) setEasterVisible(true);
  };

  const showInstallDialog = () => {
    if (isMobile) setOpenMobile(false);
    if (isIos) {
      setPwaConfig({
        title: "安装到主屏幕",
        icon: "share",
        description: <>1. 点击浏览器底部或顶部的分享按钮<br />2. 在弹出菜单中选择 <strong>“添加到主屏幕”</strong></>,
        cancelText: "知道了",
        install: false
      });
    } else if (deferredPrompt.current) {
      setPwaConfig({
        title: "安装应用",
        icon: "download",
        description: "将树洞工具箱安装到您的设备，获得更快捷的访问体验。",
        cancelText: "取消",
        install: true
      });
    } else {
      setPwaConfig({
        title: "提示",
        icon: "info-circle",
        description: "您的浏览器暂不支持快速安装，可以尝试使用浏览器菜单中的“添加到主屏幕”功能。",
        cancelText: "知道了",
        install: false
      });
    }
    setPwaVisible(true);
  };

  const doInstall = async () => {
    const promptEvent = deferredPrompt.current;
    if (!promptEvent) {
      setPwaVisible(false);
      return;
    }
    try {
      await promptEvent.prompt();
      const result = await promptEvent.userChoice;
      if (result.outcome === "accepted") setIsPwaInstalled(true);
    } catch (error) {
      console.warn("PWA 安装流程失败:", error);
    } finally {
      deferredPrompt.current = null;
      setPwaVisible(false);
    }
  };

  const onSidebarKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (!isMobile || event.key !== "Tab" || !sidebarRef.current) return;
    const items = Array.from(sidebarRef.current.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), a[href], [tabindex="0"]'
    )).filter((element) => element.offsetParent !== null);
    if (!items.length) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === sidebarRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <>
      <Sidebar
        ref={sidebarRef}
        className="app-sidebar"
        collapsible="offcanvas"
        aria-label="应用菜单"
        onKeyDown={onSidebarKeyDown}
      >
        <SidebarHeader>
          <div className="sidebar-title-row">
            <span className="sidebar-title">树洞工具箱</span>
            <SidebarTrigger icon={<Icon name="menu" size={18} />} aria-label="打开或关闭菜单" />
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <div className="drawer-profile">
                <div className="avatar-wrap">
                  <Button
                    className="avatar-button"
                    icon={<Icon name="user" size={24} />}
                    aria-label="用户头像"
                    onClick={onAvatarClick}
                  />
                  {eggCount >= 3 && <span className="click-counter">{eggCount}</span>}
                </div>
                <div>
                  <div className="drawer-name">欢迎使用</div>
                  <div className="drawer-version">版本号：v4.0</div>
                </div>
              </div>
              <SidebarMenu>
                <SidebarMenuItem>
                  <div className="theme-setting">
                    <span className="theme-setting-label"><Icon name="moon" size={20} />深色模式</span>
                    <Switch checked={isDark} onCheckedChange={onThemeChange} aria-label="深色模式" />
                  </div>
                </SidebarMenuItem>
                {!isPwaInstalled && (
                  <SidebarMenuItem>
                    <SidebarMenuButton onClick={showInstallDialog}>
                      <Icon name="download" size={20} />
                      <span>安装应用</span>
                      <Icon name="chevron-right" size={17} />
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={openAbout}>
                    <Icon name="info-circle" size={20} />
                    <span>关于应用</span>
                    <Icon name="chevron-right" size={17} />
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="app-sidebar-footer">
          <div>树洞工具箱 ©2026 · Glisse UI</div>
          <div className="drawer-footer-sub">UID: {userUID}</div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="app-inset">
        <Toolbar
          className={`app-toolbar${scrolled ? " scrolled" : ""}`}
          items={[
            <SidebarTrigger icon={<Icon name="menu" size={18} />} aria-label="打开菜单" />,
            currentPage === "home" ? (
              <div className="toolbar-search">
                <SearchField
                  className="toolbar-search-field"
                  value={searchText}
                  onValueChange={setSearchText}
                  placeholder="搜索工具..."
                  autoComplete="off"
                  aria-label="搜索工具"
                />
              </div>
            ) : currentPage === "profile" ? (
              <div className="toolbar-search">
                <SearchField
                  className="toolbar-search-field"
                  value={favoriteSearchText}
                  onValueChange={setFavoriteSearchText}
                  placeholder="搜索收藏..."
                  autoComplete="off"
                  aria-label="搜索收藏"
                />
              </div>
            ) : (
              <ToolbarTitle title="发现" />
            ),
            "spacer",
            currentPage === "discover" ? (
              <Button
                icon={<Icon name="setting" size={20} />}
                aria-label="卡片管理"
                title="卡片管理"
                onClick={openSettings}
              />
            ) : null
          ]}
        />

        <div className="page-wrap">
          {currentPage === "home" && (
            <>
              <div className="filters-section">
                <div className="content-container">
                  <Select
                    className="category-select"
                    items={categoryItems}
                    value={filterCategory}
                    onValueChange={setFilterCategory}
                    aria-label="工具分类"
                  />
                </div>
              </div>
              <div className="content-container">
                <div className="tools-grid">
                  {filteredTools.map((tool) => (
                    <ToolCard
                      key={tool.id}
                      tool={tool}
                      favorited={favorites.includes(tool.id)}
                      onToggleFavorite={toggleFav}
                      onOpen={openTool}
                    />
                  ))}
                  {filteredTools.length === 0 && <div className="empty-tip">未找到相关内容</div>}
                </div>
              </div>
            </>
          )}

          {currentPage === "discover" && (
            <div className="content-container discover-wrap">
              {discoverCards.length ? discoverCards.map((card) => {
                const expanded = expandedCards.includes(card.id);
                return (
                  <Glass key={card.id} variant="regular" className="discover-card">
                    <div className="discover-header">
                      <button
                        type="button"
                        className="discover-toggle"
                        aria-expanded={expanded}
                        aria-controls={`discover-panel-${card.id}`}
                        onClick={() => setExpandedCards((cards) =>
                          cards.includes(card.id) ? cards.filter((id) => id !== card.id) : [...cards, card.id]
                        )}
                      >
                        <span className="discover-title">
                          <Icon name={card.icon} size={20} />
                          <span>{card.title}</span>
                        </span>
                        <span className={`collapse-arrow${expanded ? " expanded" : ""}`}>
                          <Icon name="chevron-down" size={18} />
                        </span>
                      </button>
                      <Button
                        size="sm"
                        icon={<Icon name="jump" size={18} />}
                        aria-label="在新窗口打开"
                        title="在新窗口打开"
                        onClick={() => openExternal(card.url)}
                      />
                    </div>
                    <div id={`discover-panel-${card.id}`} className="discover-content" hidden={!expanded}>
                      <div className="webview-wrap">
                        {iframeStatus[card.id] !== "loaded" && (
                          <div className="webview-loading">
                            {iframeStatus[card.id] === "error" ? (
                              <div className="iframe-error">
                                <p>页面加载失败，可能不支持被嵌入。你可以尝试在新窗口打开。</p>
                                <Button variant="filled" onClick={() => openExternal(card.url)}>在新窗口打开</Button>
                              </div>
                            ) : (
                              <Spinner size="lg" role="status" aria-label="加载中" />
                            )}
                          </div>
                        )}
                        {expanded && (
                          <iframe
                            src={card.url}
                            title={card.title}
                            className="webview"
                            onLoad={() => onIframeLoad(card.id)}
                          />
                        )}
                      </div>
                    </div>
                  </Glass>
                );
              }) : <div className="empty-tip">暂无卡片，请点击右上角管理</div>}
            </div>
          )}

          {currentPage === "profile" && (
            <div className="content-container">
              <h2 className="section-title">我的收藏</h2>
              <div className="tools-grid">
                {favoriteTools.map((tool) => (
                  <ToolCard
                    key={tool.id}
                    tool={tool}
                    favorited
                    onToggleFavorite={toggleFav}
                    onOpen={openTool}
                  />
                ))}
                {favoriteTools.length === 0 && <div className="empty-tip">还没有收藏任何工具</div>}
              </div>
            </div>
          )}
        </div>
      </SidebarInset>

      <TabBar
        className="main-tab-bar"
        aria-label="主导航"
        items={[
          { value: "home", label: "首页", icon: <Icon name="home" size={20} /> },
          { value: "discover", label: "发现", icon: <Icon name="app" size={20} /> },
          { value: "profile", label: "我的", icon: <Icon name="user" size={20} /> }
        ]}
        value={currentPage}
        onValueChange={(value) => switchPage(value as Page)}
      />

      {showBackTop && (
        <Button
          variant="filled"
          className="back-top"
          icon={<Icon name="arrow-up" size={20} />}
          aria-label="返回顶部"
          title="返回顶部"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        />
      )}

      <Modal
        className="settings-modal"
        open={settingsVisible}
        onOpenChange={setSettingsVisible}
        title="卡片管理"
      >
        <Modal.Body>
          <SegmentedControl
            className="settings-tabs"
            aria-label="卡片管理"
            items={[{ value: "add", label: "新增" }, { value: "manage", label: "列表" }]}
            value={settingsTab}
            onValueChange={(value) => setSettingsTab(value as SettingsTab)}
          />
          {settingsTab === "add" ? (
            <form id="card-add-panel" onSubmit={(event) => { event.preventDefault(); saveCard(); }}>
              <div className="form-item">
                <label className="form-label" htmlFor="card-title">标题</label>
                <Input
                  className="form-input"
                  id="card-title"
                  value={form.title}
                  onValueChange={(title) => setForm((current) => ({ ...current, title }))}
                  placeholder="例如：每日新闻"
                  autoFocus
                />
              </div>
              <div className="form-item">
                <label className="form-label" htmlFor="card-url">链接 URL</label>
                <Input
                  className="form-input"
                  id="card-url"
                  type="text"
                  value={form.url}
                  onValueChange={(url) => setForm((current) => ({ ...current, url }))}
                  placeholder="https://..."
                />
              </div>
              <div className="form-item">
                <label className="form-label" htmlFor="card-icon">图标名称</label>
                <Input
                  className="form-input"
                  id="card-icon"
                  value={form.icon}
                  onValueChange={(icon) => setForm((current) => ({ ...current, icon }))}
                  placeholder="选填，默认 app"
                />
              </div>
              <Button type="submit" variant="filled" className="block-button">
                {form.id ? "更新卡片" : "保存卡片"}
              </Button>
              {form.id && (
                <Button type="button" className="block-button cancel-edit" onClick={resetForm}>取消编辑</Button>
              )}
            </form>
          ) : (
            <div id="card-manage-panel">
              {discoverCards.map((card, index) => (
                <div key={card.id} className="manage-item">
                  <div className="order-buttons">
                    <Button
                      size="sm"
                      icon={<Icon name="chevron-up" size={16} />}
                      disabled={index === 0}
                      aria-label="上移"
                      onClick={() => moveCard(index, -1)}
                    />
                    <Button
                      size="sm"
                      icon={<Icon name="chevron-down" size={16} />}
                      disabled={index === discoverCards.length - 1}
                      aria-label="下移"
                      onClick={() => moveCard(index, 1)}
                    />
                  </div>
                  <div className="manage-info">
                    <div className="manage-title">{card.title}</div>
                    <div className="manage-url">{card.url}</div>
                  </div>
                  <Button
                    size="sm"
                    icon={<Icon name="edit" size={18} />}
                    aria-label="编辑"
                    onClick={() => editCard(card.id)}
                  />
                  <Button
                    size="sm"
                    destructive
                    icon={<Icon name="delete" size={18} />}
                    aria-label="删除"
                    onClick={() => askDelete(card.id)}
                  />
                </div>
              ))}
              {discoverCards.length === 0 && <div className="empty-tip">暂无卡片</div>}
            </div>
          )}
        </Modal.Body>
      </Modal>

      <Dialog
        open={deleteVisible}
        onOpenChange={setDeleteVisible}
        title="确认删除"
        description="确定要删除此卡片吗？此操作不可撤销。"
        actions={<>
          <Button onClick={() => setDeleteVisible(false)}>取消</Button>
          <Button destructive onClick={confirmDelete}>删除</Button>
        </>}
      />

      <Dialog
        open={aboutVisible}
        onOpenChange={setAboutVisible}
        title="关于"
        actions={<Button variant="filled" onClick={() => setAboutVisible(false)}>知道了</Button>}
      >
        <div className="about-content">
          <strong>树洞工具箱 v4.0</strong>
          <p>一个安静的工具箱，采用 Glisse UI。</p>
          <small>UID：{userUID}</small>
        </div>
      </Dialog>

      <Modal
        className="easter-modal"
        open={easterVisible}
        onOpenChange={setEasterVisible}
        title="彩蛋"
      >
        <Modal.Body>
          <iframe
            className="easter-iframe"
            title="恐龙小游戏"
            src="https://dinosaur.game/zh/dinosaur-game"
            allow="fullscreen"
          />
        </Modal.Body>
      </Modal>

      <Dialog
        className="pwa-dialog"
        open={pwaVisible}
        onOpenChange={setPwaVisible}
        title={pwaConfig.title}
        description={pwaConfig.description}
        actions={<>
          <Button onClick={() => setPwaVisible(false)}>{pwaConfig.cancelText}</Button>
          {pwaConfig.install && <Button variant="filled" onClick={doInstall}>安装</Button>}
        </>}
      >
        <div className="pwa-icon"><Icon name={pwaConfig.icon} size={40} /></div>
      </Dialog>

      {toast.text && (
        <Glass className="app-toast" data-type={toast.type} role="status" aria-live="polite">
          {toast.text}
        </Glass>
      )}
    </>
  );
}

export function IndexPage() {
  return (
    <>
      <div className="app-background" data-glisse-backdrop="" aria-hidden="true" />
      <SidebarProvider className="app-layout" defaultOpen breakpoint={1024} shortcut={false}>
        <IndexContent />
      </SidebarProvider>
    </>
  );
}
