# ckacka工具箱（Liquid Glass UI）

原单文件 Material Design 界面已按原布局与功能，改用 Liquid Glass UI 组件库重新适配。

## 技术要求

- React 19
- Tailwind CSS v4
- `@/` 导入别名指向 `src/`

Liquid Glass 组件已通过官方 shadcn CLI 安装到 `src/components/liquid-glass/`：

```bash
npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/liquid-glass.json
```

## 运行

```bash
npm install
npm run dev
```

## 构建

```bash
npm run build
```

构建产物在 `dist/`。原有的 `manifest.json`、`icon.png` 与 `service-worker.js` 部署时放在站点根目录即可，代码中的引用保持不变。

## 部署到 GitHub Pages

不要把源码直接当静态页面上传：浏览器不能直接运行 React / TypeScript 源码，必须先构建。

两种方式选一种：

1. **自动构建**：把本项目源码上传到 GitHub 仓库的 `main` 分支，在仓库 **Settings → Pages → Build and deployment → Source** 里选择 **GitHub Actions**。仓库已包含 `.github/workflows/deploy.yml`，推送后会自动 `npm ci && npm run build` 并发布 `dist/`。
2. **手动上传构建产物**：本地运行 `npm install && npm run build`，只把 `dist/` 里面的文件（`index.html`、`assets/` 等）上传到托管根目录，不要再套一层 `dist` 文件夹。

`vite.config.ts` 已设置 `base: './'`，构建产物在 `https://<用户名>.github.io/<仓库名>/` 这样的子路径下也能加载资源。
