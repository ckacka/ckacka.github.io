import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App, { ErrorBoundary } from './App.tsx'
import { startAntiDebug } from './anti-debug.ts'

// 检测到打开调试模式时自动暂停调试程序（移动端与电脑端一致）
startAntiDebug()

// 除输入框与可选择内容外，全站长按不弹系统复制菜单（气泡长按走自定义菜单）
document.addEventListener('contextmenu', (e) => {
  const t = e.target as HTMLElement | null
  if (t?.closest('input, textarea, [contenteditable="true"], .select-text')) return
  e.preventDefault()
})

// 禁止放大缩小窗口：双指手势、Ctrl+滚轮、双击缩放全部拦截
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false })
}
document.addEventListener('touchmove', (e) => {
  if (e.touches.length > 1) e.preventDefault()
}, { passive: false })
document.addEventListener('wheel', (e) => {
  if (e.ctrlKey) e.preventDefault()
}, { passive: false })
document.addEventListener('dblclick', (e) => e.preventDefault())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

// 应用已挂载：淡出并移除 index.html 里的首次加载启动屏
requestAnimationFrame(() => {
  const splash = document.getElementById('app-splash')
  if (!splash) return
  splash.classList.add('splash-hide')
  window.setTimeout(() => splash.remove(), 400)
})
