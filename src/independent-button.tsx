import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { GlassLayer, GlassSwap, type GlassMaterial } from '@/components/liquid-glass/glass-layer'

/*
 * 独立按钮：每个按钮都是独立的，绝不与相邻按钮粘连融连（跨图层也不行）。
 *
 * 根因：液态玻璃引擎的内聚（COHESION）把全页面所有 button:true 的玻璃放进
 * 同一个融连池（engine.ts cohere()），不分图层、不看遮挡——只要两个按钮在
 * 屏幕投影上靠近（间隙 < 融连软度，上限 6px；按下膨胀/拖拽拉扯还会再靠近），
 * 就会熔成一体、形状被切。官方 GlassButton 没有关闭内聚的 prop，其内部
 * GlassLayer 默认 swell（button:true）必然进池。
 *
 * 正规解法：用官方导出的 GlassLayer 并传其文档化 prop swell={false}
 * （“false keeps the glass still under the pointer”）——该玻璃的 view.button
 * 为 false，永远不进融连池，与任何按钮、任何图层都互不影响。外观仍是官方
 * 液态玻璃材质（clear/tinted、tint、GlassSwap 标签动画），尺寸档位与官方
 * GlassButton 一致；按下反馈用 scale 过渡（官方 GlassDialog 按钮同款）。
 */
export type BtnSize = 'sm' | 'md' | 'lg' | 'xl'

const sizes: Record<BtnSize, string> = {
  sm: 'h-8 gap-1.5 px-4 text-[13px] [&_svg]:size-3.5',
  md: 'h-10 gap-2 px-5 text-sm [&_svg]:size-4',
  lg: 'h-12 gap-2 px-6 text-[15px] [&_svg]:size-[18px]',
  xl: 'h-16 gap-2.5 px-8 text-lg [&_svg]:size-5',
}

// 与官方 GlassButton 相同的玻璃未绘制时/无 WebGL2 时的 CSS 外观。
const fallback: Record<GlassMaterial, string> = {
  clear:
    'border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: '',
}

export type BtnProps = {
  children?: ReactNode
  material?: GlassMaterial
  size?: BtnSize
  icon?: ReactNode
  iconPosition?: 'start' | 'end'
  tint?: number
  className?: string
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'>

export function Btn({
  children,
  material = 'clear',
  size = 'md',
  icon,
  iconPosition = 'end',
  tint,
  className = '',
  type = 'button',
  ...rest
}: BtnProps) {
  const corners = /(^|\s)!?rounded-/.test(className) ? '' : 'rounded-full'
  const classes = `inline-flex shrink-0 cursor-pointer items-center justify-center ${corners} font-semibold whitespace-nowrap select-none outline-none transition-transform duration-150 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:shrink-0 ${sizes[size]} ${fallback[material]} ${className}`
  return (
    <button data-glass-host="" type={type} className={classes} {...rest}>
      {/* swell={false}：不进引擎融连池，永远独立成形；pull 随之关闭 */}
      <GlassLayer material={material} tint={tint} swell={false} pull={false} />
      {icon && iconPosition === 'start' && <GlassSwap>{icon}</GlassSwap>}
      {children !== undefined && children !== null && <GlassSwap>{children}</GlassSwap>}
      {icon && iconPosition === 'end' && <GlassSwap>{icon}</GlassSwap>}
    </button>
  )
}
