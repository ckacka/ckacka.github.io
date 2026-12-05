# 按 Glisse 官方要求重做全站 UI

## Context

上一版实现存在根本性偏差：只复制了 Glisse 发布 CSS，并自行编写 `glisse-button`、`glisse-card`、`glisse-dialog` 等皮肤类；页面仍由 Vue/原生 JavaScript 驱动，没有实际导入和渲染 Glisse React 组件。手写 `backdrop-filter`、控件高度、弹层和 reduced-motion/transparency 规则也违反了官方 `skills/glisse/SKILL.md` 的明确要求。

本次不是继续修补那套 CSS，而是按官方组件模型重做。目标是：28 个现有页面全部真实使用 React + Glisse，保留原始 URL、业务数据、交互和本地存储，不再把“出现玻璃样式”当作迁移完成。

## 推荐架构

建立 Vite + React + TypeScript 多页面应用：

- 28 个 HTML 继续作为独立入口，保持 `/index.html`、`/appmarket.html`、`/tools/qrcode.html` 等 URL 不变。
- 每个入口通过 `createRoot` 挂载对应 React 页面；业务代码位于 `src/pages/`，入口文件只负责挂载。
- 显式声明 `react`、`react-dom`、`glisse` 和 Vite/TypeScript 依赖。
- 页面中真实使用 `import { Button, SearchField, Glass, ... } from "glisse"`，由官方组件注入样式；不再复制 vendor CSS。
- 保留多页面结构，不改成 SPA，避免破坏 `.html` 直链、刷新、PWA 和返回行为。

## 官方规范落实

1. 优先使用官方组件：操作使用 `Button`，搜索使用 `SearchField`，二至五项分段选择使用 `SegmentedControl`，底部导航使用 `TabBar`，顶栏使用 `Toolbar`，侧栏使用 `Sidebar` 系列，确认使用 `Dialog`，表单/面板使用 `Modal`，底部弹层使用 `Sheet`。
2. 只有卡片、说明面板等无对应组件的表面使用 `Glass`；可点击卡片使用 `Glass interactive`。不把 Button 等控件再包进 Glass。
3. 在同源彩色背景、图片、视频、canvas 或滚动内容容器上设置 `data-glisse-backdrop=""`；跨域资源必须满足 CORS，不伪造折射效果。
4. 使用 `items`、受控 `value/checked/open` 和官方事件 `onValueChange`、`onCheckedChange`、`onOpenChange`。
5. 主题只使用官方公开的 `--lg-*` API；布局使用独立 `--site-*` 变量。不覆盖组件内部 DOM、固定高度或材质样式。
6. 删除手写玻璃模糊、遮罩、overlay z-index、自制 spinner/button/dialog，以及自定义 reduced-motion/transparency 媒体查询；这些行为交给 Glisse。
7. 官方没有 Textarea、Toast、Accordion、Table、Tooltip、Popover、date picker。相应场景保留语义化自有实现：Toast 表面用 Glass，折叠面板保留 aria 状态，文本域和日期输入保留原生控件，不虚构 Glisse API。

## 实施步骤

### 1. 建立 React 多页面基础

- 更新 `package.json` 和 lockfile，新增 `vite.config.ts`、`tsconfig` 与页面清单。
- 配置全部 28 个 Rollup HTML input，`base: "/"`；构建后逐一检查 URL 仍存在。
- 建立 `src/entries/`、`src/pages/`、`src/shared/` 和 `public/`。
- 只抽象确有复用的内容：SVG Icon、存储安全读写、主题 hook、AppToast、Collapsible、DeepSeek 底层请求和 iframe 外壳。不发明 GlisseProvider 或 GlisseButton 等包装组件。

### 2. 以首页建立正确范式，但不提前宣称全站完成

将 `index.html` 的 Vue 状态和模板完整迁移到 React：

- `Toolbar` + `SearchField`：顶栏和搜索。
- `Glass interactive` + icon-only `Button`：工具卡、收藏和发现卡。
- `TabBar`：首页/发现/我的。
- `SidebarProvider`/`Sidebar`：应用菜单，保留 1024px 行为。
- `Switch`：主题；`Modal`：卡片管理和彩蛋；`Dialog`：删除/关于；`SegmentedControl`：新增/列表；`Input`：表单。
- 原样保留 22 个工具、默认发现卡、`favs`、`cards`、`userUID`、`theme`、搜索过滤、收藏、CRUD、排序、iframe 8 秒超时、PWA、滚动和焦点行为。
- React lazy initializer 先读取旧存储，避免首屏空状态覆盖用户数据。

### 3. 按页面族完成全部入口

- 首页族：`appmarket.html`、旧版首页、管理页；保留各自数据，不合并两套首页。
- AI/文本页：AI 助手、妙笔生花、AI 大厨、翻译、便签；保留各自模型、prompt、流式/非流式请求、AbortController、编辑器和历史协议。
- 数据工具页：二维码、天气、壁纸、尺子、随机生词、宇宙生日、寻亲；保留生成、下载、canvas、校准和接口逻辑。
- 媒体页：视频播放器、南苑台配、短视频、电视、相机、来电模拟；只转换普通控制层，保留播放器 SDK、video/canvas、手势和媒体生命周期。
- iframe 外壳：游戏、图书、铁路等 5 页共享配置驱动外壳，使用 Toolbar、Menu、Button；不操作跨域 iframe 内部。

每页以错误迁移前的实现为功能基线核对，不盲目整站回滚，也不借重做更换业务算法。

### 4. 清理错误实现

全部页面完成并确认无引用后：

- 删除 `assets/css/glisse-theme.css` 和 `assets/vendor/glisse/`。
- 删除自制 `glisse-*` 皮肤类、Vue CDN/`Vue.createApp`、手写 dialog directive 和不合规 CSS。
- 保留纯布局、网格、安全区和业务组件必要样式。
- 废止旧的“CSS 皮肤迁移”方案，防止后续继续沿用。

### 5. 修正离线缓存和发布流程

- Service Worker 改为 HTML network-first、带 hash 的构建资源 cache-first；不无差别缓存媒体、Range 和动态响应，并验证旧缓存用户升级。
- 新增 GitHub Actions：安装依赖、测试、构建、检查 28 个入口、上传 `dist` 并部署 Pages。
- 全部验收后，将整合分支合并并推送 `main`，Pages 改用 GitHub Actions 发布 `dist`，再验证线上 28 个 URL。任何页面族完成都不提前发布为“全站完成”。

## 关键文件

- 修改：`package.json`、28 个 HTML、`service-worker.js`。
- 新增：`vite.config.ts`、页面清单、`src/entries/`、`src/pages/`、`src/shared/`、`public/`、`.github/workflows/deploy.yml`。
- 首页代表实现：`src/pages/index/IndexPage.tsx`。
- 删除：错误的共享皮肤 CSS 和复制 vendor CSS。

## 验证与完成条件

1. **证明使用真实组件**：静态/AST 检查每个页面实际 JSX 使用预期 Glisse 组件；构建依赖图必须到达 `node_modules/glisse`，未使用的假 import 不能通过。
2. **禁止旧错误模式**：源码中无 Vue 挂载、自制 Glisse 皮肤、vendor CSS、手写 backdrop-filter、内部组件选择器、不合规媒体查询和 overlay z-index。
3. **业务回归**：首页存储/搜索/收藏/CRUD/PWA；AI mock fetch 与流式取消；二维码和便签旧数据；管理页导入导出；播放器、相机、iframe 的关键路径。
4. **浏览器验收**：Chromium、WebKit、Firefox 和 320/375/768/1024/1440px；检查浅色/深色、折射背景、键盘、焦点、Escape、top layer 和移动安全区。
5. **发布验收**：构建产物和线上均检查 28/28 URL、React 页面和关键流程，验证新用户、旧 Service Worker 升级和离线路径。

最终完成条件必须是：**28/28 页面真实 React + Glisse、28/28 原 URL 保留、业务测试通过、构建产物发布成功。**
