import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/

// 展平 CSS @layer：微信 X5 等较旧内核不认 @layer 会整块丢弃 Tailwind 工具类导致页面变白；
// 按原顺序展开后现代内核视觉不变，旧内核也能正常显示原来的液态玻璃效果。
function flattenCssLayers() {
  return {
    name: 'flatten-css-layers',
    generateBundle(_options: unknown, bundle: Record<string, any>) {
      for (const item of Object.values(bundle)) {
        if (item.type !== 'asset' || !item.fileName.endsWith('.css')) continue
        let css = String(item.source)
        css = css.replace(/@layer\s+[\w-]+(\s*,\s*[\w-]+)*;/g, '')
        let out = ''
        let i = 0
        while (i < css.length) {
          const m = /@layer\s+[\w-]+\s*\{/.exec(css.slice(i))
          if (!m) { out += css.slice(i); break }
          const start = i + m.index
          out += css.slice(i, start)
          let depth = 1
          let j = start + m[0].length
          const innerStart = j
          while (j < css.length && depth > 0) {
            if (css[j] === '{') depth++
            else if (css[j] === '}') depth--
            j++
          }
          out += css.slice(innerStart, j - 1)
          i = j
        }
        item.source = out
      }
    },
  }
}

export default defineConfig({
  // Relative asset paths, so the built site also works under a GitHub Pages
  // project path such as https://<user>.github.io/<repo>/.
  base: './',
  plugins: [react(), tailwindcss(), flattenCssLayers()],
  build: {
    // 降低产物语法目标：微信 X5 等较旧内核也能解析（可选链/逻辑赋值等由 esbuild 降级），
    // CSS 同步降到旧内核可懂的写法，视觉效果保持原样、不做降级模式。
    target: 'es2017',
    cssTarget: ['chrome86', 'safari14'],
    // 保留 debugger 断点语句：调试检测靠它暂停调试程序，压缩器默认会删掉
    rolldownOptions: {
      output: {
        minify: { compress: { dropDebugger: false } },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
})
