import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { X } from 'lucide-react'
import { GlassLayer } from '@/components/liquid-glass/glass-layer'

/*
 * 原生输入框：真正的 <textarea>/<input> 直接接收键盘与中文拼音组合输入，
 * 不经过 UI SDK 输入控制器、受控值回写或玻璃层事件拦截——那些环节在部分
 * 手机输入法 / 内置 WebView 上会吞字（组合中的拼音被回写打断、焦点被
 * 动画抢走时整段丢失）。液态玻璃只做外观容器：官方 GlassLayer
 * swell={false}（不进融连池、不拦截指针），输入元素在它之上正常工作。
 */
const shell =
  'relative flex w-full items-center gap-2 rounded-full border border-black/10 bg-white/70 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/70 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900'

export const NativeTextarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function NativeTextarea({ className = '', ...rest }, ref) {
    return (
      <div data-glass-host="" className={`${shell} min-h-12 rounded-[24px] px-[18px]`}>
        <GlassLayer material="clear" tint={0.74} blur={3.5} swell={false} pull={false} />
        <textarea
          ref={ref}
          rows={1}
          enterKeyHint="send"
          autoComplete="off"
          autoCapitalize="sentences"
          className={`relative z-[1] max-h-[132px] min-h-12 min-w-0 flex-1 resize-none overflow-y-auto bg-transparent py-3 text-[16px] font-medium leading-6 outline-none placeholder:font-normal placeholder:text-current/50 ${className}`}
          {...rest}
        />
      </div>
    )
  },
)

type NativeInputProps = InputHTMLAttributes<HTMLInputElement> & {
  start?: ReactNode
  clearLabel?: string
  onClear?: () => void
  inputClassName?: string
}

export function NativeInput({ start, clearLabel, onClear, className = '', inputClassName = '', value, ...rest }: NativeInputProps) {
  const filled = value !== undefined && value !== ''
  return (
    <div data-glass-host="" className={`${shell} h-12 px-[18px] ${className}`}>
      <GlassLayer material="clear" tint={0.74} blur={3.5} swell={false} pull={false} />
      {start && <span className="relative z-[1] flex shrink-0 items-center opacity-60 [&_svg]:size-[18px]">{start}</span>}
      <input
        value={value}
        className={`relative z-[1] h-full min-w-0 flex-1 bg-transparent text-[16px] font-medium outline-none placeholder:font-normal placeholder:text-current/50 ${inputClassName}`}
        {...rest}
      />
      {onClear && filled && (
        <button type="button" aria-label={clearLabel ?? '清除'} onClick={onClear}
          className="relative z-[1] grid size-7 shrink-0 place-items-center rounded-full opacity-60 transition-opacity hover:opacity-100"
          style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation' }}>
          <X className="size-4" />
        </button>
      )}
    </div>
  )
}
