# 仅按 Glisse 官方要求重做首页

## Context

上一版错误地把 Glisse 当作 CSS 皮肤：首页仍由 Vue 驱动，自定义 `glisse-*` 类和手写玻璃 CSS 代替了官方 React 组件。用户已明确要求先只重做首页，因此本次仅处理 `index.html` 及必要构建基础；其他 27 个页面不迁移、不改业务，也暂不部署到 main。

## 实施范围

### 1. 建立最小 Vite + React + TypeScript 基础

- 显式加入 `react`、`react-dom`、`glisse`、Vite、TypeScript 及必要类型依赖。
- 配置 Vite 多页面构建，保留现有 28 个 HTML 路径；本轮只有首页换成 React entry，其他入口内容不变。
- 新增首页专用 `src/entries/index.tsx`、`src/pages/index/IndexPage.tsx` 和布局 CSS。
- `index.html` 保留 title、meta、manifest、图标等 head 信息，只替换挂载节点和模块入口；删除 Vue CDN 与旧内联 Vue 应用。

### 2. 使用真实 Glisse 组件重建首页

首页直接 `import { ... } from "glisse"`，不使用自制 Glisse 皮肤：

- 顶栏：`Toolbar`，搜索使用受控 `SearchField`。
- 工具卡/发现卡：官方 `Glass`；可点击卡片用 `interactive`，收藏操作用 icon-only `Button`。
- 多分类选择：使用官方 `Select items={...}`，不滥用超过 5 项的 SegmentedControl。
- 首页/发现/我的：受控 `TabBar items`、`value`、`onValueChange`。
- 应用菜单：`SidebarProvider`、`Sidebar` 及官方子组件，保留 1024px 行为。
- 深色模式：`Switch checked`、`onCheckedChange`。
- 卡片新增/管理：`Modal`；新增/列表切换：`SegmentedControl`；表单：`Input value`、`onValueChange`。
- 删除确认：`Dialog` + `Button destructive`；关于等简单提示使用官方弹层。
- 加载：`Spinner`；主要按钮：`Button variant="filled"`。
- 官方没有的折叠面板和 Toast 保留小型自有实现，Toast 表面使用 Glass，不虚构官方组件。

### 3. 遵守官方 Glass 规则

- 在同源彩色页面背景/滚动内容容器上标记 `data-glisse-backdrop=""`。
- Glass 的圆角通过 `border-radius` 设置；不用 clip-path、额外 Glass 包裹控件或手写 blur。
- 主题只使用官方公开的 `--lg-*` 变量和 `data-theme`。
- 弹层使用 `open`/`onOpenChange`，不自行 showModal、绘制遮罩或设置 overlay z-index。
- 不覆盖 Glisse 内部 DOM、控件高度和材质；不添加 reduced-motion/transparency 规则。
- 首页相关的自制 `glisse-button`、`glisse-card`、`glisse-dialog` 等全部移除。共享错误 CSS 只有在确认其他未迁移页面不依赖本轮首页后再处理，本轮不影响其他页面。

### 4. 保留首页原有业务

- 原样迁移 22 个工具、默认发现卡、分类、URL 和文案。
- 保留 `favs`、`cards`、`userUID`、`theme` 存储协议，React 初始化时先读旧数据，不能覆盖已有内容。
- 保留搜索、分类、收藏、底部导航、卡片 CRUD、上下排序和空状态。
- 保留 iframe 展开加载、8 秒超时、定时器清理、PWA 安装提示、UID、滚动/返回顶部、主题跟随系统及焦点/Escape 行为。
- 不修改其他页面，不合并两套首页数据，不顺便更改业务算法。

## 验证

1. TypeScript 和 Vite 构建通过，构建后仍存在全部原始 HTML 路径。
2. 源码检查首页 entry 真实使用预期 Glisse JSX 组件，且构建依赖能到达 `node_modules/glisse`；无 Vue 挂载、自制皮肤或手写 backdrop-filter。
3. 浏览器验证桌面和移动视口、浅色/深色、实际折射背景、搜索、分类、收藏、三页导航、主题、卡片新增/编辑/删除/排序、弹层焦点和 Escape。
4. 重新加载验证旧本地存储数据不丢失，检查 iframe 加载/错误和 PWA 注册。
5. 只声明“首页官方组件重做完成”，不宣称其他页面已符合官方要求；等待用户确认首页效果后再决定是否推广或部署。
