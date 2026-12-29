// 调试检测：检测到打开调试模式（开发者工具）时，自动暂停调试程序。
// 移动端（远程调试 / Web Inspector / 微信调试等）与电脑端一致。
//
// 原理：
// 1. `debugger` 断点探针——开发者工具打开时执行到 debugger 会断点暂停
//    调试程序；关闭时 debugger 是空操作，正常使用与通话不受任何影响。
//    用执行耗时判断是否被断点暂停过（被暂停后恢复，耗时明显变大）。
// 2. 窗口尺寸差——电脑端停靠式开发者工具会让 outer 与 inner 尺寸差变大。
// 3. 移动调试面板——eruda / vConsole 等注入的全局对象。
// 任一命中即进入高频 debugger 断点循环：调试程序刚恢复就再次被暂停；
// 关闭开发者工具后 debugger 恢复空操作，检测自动退出高频循环，页面照常运行。
// 注意：暂停的是调试程序（断点），不是暂停页面功能。

const SIZE_GAP_THRESHOLD = 170 // px，停靠式开发者工具的典型尺寸差
const PAUSE_ELAPSED_THRESHOLD = 100 // ms，debugger 被断点暂停后恢复的耗时下限
const CHECK_INTERVAL = 800 // ms，常规检测间隔，开销可忽略
const PAUSE_INTERVAL = 100 // ms，命中后的断点暂停循环间隔

export function hasDevToolsSizeGap(
  outerWidth: number,
  innerWidth: number,
  outerHeight: number,
  innerHeight: number,
): boolean {
  return (
    outerWidth - innerWidth > SIZE_GAP_THRESHOLD ||
    outerHeight - innerHeight > SIZE_GAP_THRESHOLD
  )
}

export function wasPausedByDebugger(elapsedMs: number): boolean {
  return elapsedMs > PAUSE_ELAPSED_THRESHOLD
}

function hasMobileDebugPanel(): boolean {
  const w = window as unknown as Record<string, unknown>
  return Boolean(w.eruda || w.vConsole || w.__vConsole)
}

let started = false

export function startAntiDebug(): void {
  if (started || typeof window === 'undefined') return
  started = true

  let pauseTimer: number | undefined

  const enterPauseLoop = () => {
    if (pauseTimer !== undefined) return
    pauseTimer = window.setInterval(() => {
      // 断点暂停调试程序；开发者工具关闭时为空操作
      debugger
    }, PAUSE_INTERVAL)
  }

  const leavePauseLoop = () => {
    if (pauseTimer === undefined) return
    window.clearInterval(pauseTimer)
    pauseTimer = undefined
  }

  const check = () => {
    const sizeGap = hasDevToolsSizeGap(
      window.outerWidth,
      window.innerWidth,
      window.outerHeight,
      window.innerHeight,
    )
    const start = performance.now()
    // 探针断点：开发者工具打开时在此暂停调试程序
    debugger
    const paused = wasPausedByDebugger(performance.now() - start)

    if (sizeGap || paused || hasMobileDebugPanel()) {
      enterPauseLoop()
    } else {
      leavePauseLoop()
    }
  }

  check()
  window.setInterval(check, CHECK_INTERVAL)
}
