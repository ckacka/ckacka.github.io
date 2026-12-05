# 全站 Glisse UI 样式迁移计划

## Context

用户希望将工作区内所有项目的 UI 样式统一替换为 Glisse。经检查，`/workspace` 实际是一个无构建流程的静态站点，共有 28 个 HTML 入口，使用 Vue 3 + TDesign、WeUI 或原生 JavaScript/CSS，并非多个独立 npm 工程。

Glisse 1.0.2 是面向 React 的 Liquid Glass 组件库，同时提供可独立使用的 `dist/styles.css`、`lg-*` 类和 `--lg-*` 主题变量。本次目标是统一视觉样式，不重写业务逻辑，因此采用“Glisse 官方 CSS + 全站共享适配样式”的方式，保留现有 Vue/原生 JavaScript、页面 URL、本地存储数据和功能依赖，不引入全站 React 运行时。

## 范围

覆盖全部 28 个 HTML 页面，按现有实现分组推进：

- Vue 3 + TDesign：以 [index.html](/workspace/index.html)、[appmarket.html](/workspace/appmarket.html) 和 `tools/` 下相关页面为代表。
- WeUI：以 `tools/qrcode.html`、`tools/weather.html`、`tools/sdnote.html` 等页面为代表。
- 原生 JavaScript/自定义 CSS：以 [apphomepage3.0.html](/workspace/app/apphomepage3.0.html)、`manager/toolsandcards.html`、播放器、相机、短视频等页面为代表。
- iframe 外壳：游戏、铁路、图书等 5 个页面只迁移本站外壳；跨域 iframe 内部样式无法由本站修改。

## 实施步骤

### 1. 建立共享 Glisse 基础样式

- 将当前安装的 Glisse 1.0.2 官方 `styles.css` 复制为静态站点可部署的本地资源 `assets/vendor/glisse/styles.css`，避免页面运行时依赖 `node_modules`。
- 新增 `assets/css/glisse-theme.css`，集中定义全站背景、文字、玻璃卡片、顶栏、底部导航、筛选标签、弹层、空状态和通知等共享外观；材质与颜色使用 Glisse 的 `--lg-*` 变量和 `lg-glass` 等基础样式。
- 所有页面按“Glisse 官方 CSS → 页面功能布局 CSS → 共享适配 CSS”的顺序加载。保留 grid、sticky、safe-area、媒体、画布和编辑器等布局/功能样式，只替换旧配色、材质与控件外观。
- 主题统一由 `<html data-theme="light|dark">` 驱动，兼容已有主题持久化，避免暗色模式首屏闪烁。

### 2. 迁移两个首页并确定页面模式

- 先迁移 [apphomepage3.0.html](/workspace/app/apphomepage3.0.html)：保留全部 ID、DOM 事件、本地存储键和弹层逻辑，将 Material Design 3 token 与控件外观替换为 Glisse 变量、玻璃表面和控件样式。
- 再迁移 [index.html](/workspace/index.html)：保留 Vue 响应式状态和现有业务方法，将 TDesign 输入框、按钮、抽屉、开关、折叠、弹窗和消息提示替换为原生/Vue 标记与 Glisse 外观。
- 统一映射搜索框、分类筛选、工具卡片、收藏按钮、分段切换、底部胶囊导航、设置表单和确认弹层；Glisse 没有 Card、Toast、Accordion 等独立组件的部分，用共享玻璃样式实现，不虚构组件 API。
- 确认旧组件依赖已完全不再使用后，再移除对应页面的 TDesign/Material 样式和脚本引用。

### 3. 按页面族迁移其余入口

- 对剩余 Vue/TDesign 页面逐页替换 `<t-*>` 组件、插件消息调用和 `--td-*` 变量，保留 Vue、`v-model`、条件渲染和原有业务状态。
- 对 WeUI 页面同步替换相关 HTML 类、状态类和 `weui.*` 调用，避免只换 CSS 导致 JavaScript 选择器或提示功能失效。
- 对原生页面玻璃化按钮、表单、菜单、卡片和弹层；相机、电视、短视频、来电模拟等沉浸式页面只改控制层，保留取景器、播放器、动画和业务画面。
- 对 iframe 外壳统一玻璃顶栏、菜单和操作按钮，不尝试修改跨域内容。
- 保留 SortableJS、HLS、二维码、编辑器、Markdown、DOMPurify、代码高亮等功能依赖及其必要样式。

### 4. 更新离线缓存

- 修改 [service-worker.js](/workspace/service-worker.js)，提升缓存版本并加入本地 Glisse CSS 和共享主题 CSS，防止缓存优先策略继续返回旧 UI。
- 根据最终实际使用情况清理不再需要的旧字体/旧 UI 资源缓存，不处理与本次 UI 迁移无关的站点功能。

### 5. 清理与一致性检查

- 搜索并清理已完成迁移页面中的旧 TDesign、Material Design 和 WeUI 外观 token/引用；保留确实用于功能或兼容旧数据的内容。
- 确保所有页面具有一致的 Glisse 背景、前景、玻璃材质、按钮、表单、选中态和暗色主题，同时不破坏页面既有布局及功能。

## 关键文件

- 全部 28 个现有 HTML 入口，重点为 [index.html](/workspace/index.html)、[appmarket.html](/workspace/appmarket.html)、[apphomepage3.0.html](/workspace/app/apphomepage3.0.html) 和 `tools/` 下页面。
- 新增 `assets/vendor/glisse/styles.css`（来自当前 Glisse 发布包）。
- 新增 `assets/css/glisse-theme.css`（全站重复 UI 模式的唯一样式适配层）。
- 修改 [service-worker.js](/workspace/service-worker.js)。

## 验证

1. 通过 `python3 -m http.server 4173 --directory /workspace` 在 HTTP 环境运行站点，检查全部 28 个入口和本地 Glisse 资源无 404、无未解析组件或旧 UI 库异常。
2. 对桌面与移动视口进行浏览器截图检查，覆盖浅色/深色、320/375/768/1024/1440px，确认布局、文字对比度、玻璃效果和安全区正常。
3. 首页回归搜索、分类、收藏、导航、卡片新增/编辑/删除、抽屉、弹窗、主题切换和本地存储；其余工具页按各自功能验证表单、提示、下载、播放器、相机、拖拽和编辑器等关键流程。
4. 检查键盘焦点、弹层关闭、背景滚动锁定及减少动态效果偏好；确认全局样式没有破坏 iframe、视频、canvas、代码高亮和编辑器。
5. 验证新浏览器首次访问及旧 Service Worker 升级两条路径均能加载新 UI。
