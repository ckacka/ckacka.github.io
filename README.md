# 树洞工具箱（Liquid Glass UI）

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
