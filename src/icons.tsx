import {
  BookOpen,
  Calculator,
  Camera,
  CloudLightning,
  Clapperboard,
  Gamepad2,
  Globe,
  HandHeart,
  Landmark,
  LifeBuoy,
  Luggage,
  Newspaper,
  NotebookPen,
  PenLine,
  QrCode,
  CircleHelp,
  UtensilsCrossed,
  Ruler,
  ShoppingBag,
  ArrowDownAZ,
  Sparkles,
  Star,
  TrainFront,
  Languages,
  Tv,
  type LucideIcon,
} from 'lucide-react'

const iconMap: Record<string, LucideIcon> = {
  edit_note: PenLine,
  restaurant_menu: UtensilsCrossed,
  shopping_bag: ShoppingBag,
  qr_code: QrCode,
  train: TrainFront,
  luggage: Luggage,
  note: NotebookPen,
  sort_by_alpha: ArrowDownAZ,
  live_tv: Tv,
  tv: Tv,
  movie: Clapperboard,
  book: BookOpen,
  translate: Languages,
  sos: LifeBuoy,
  auto_awesome_motion: Sparkles,
  thunderstorm: CloudLightning,
  photo_camera: Camera,
  sports_esports: Gamepad2,
  stars: Star,
  volunteer_activism: HandHeart,
  square_foot: Ruler,
  question_mark: CircleHelp,
  calculate: Calculator,
  newspaper: Newspaper,
  museum: Landmark,
  public: Globe,
}

/** SF Symbols-style glyph: regular weight, round caps/joins (Lucide defaults). */
export function ToolIcon({
  name,
  className,
  strokeWidth = 1.8,
}: {
  name: string
  className?: string
  strokeWidth?: number
}) {
  const Icon = iconMap[name] ?? Globe
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden />
}
