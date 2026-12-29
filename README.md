# ckacka助手

接入 DeepSeek 的语音 AI 助手，部署在 GitHub Pages：https://ckacka.github.io/

## 功能

- **对话**：iMessage 样式纯圆角气泡（蓝/灰气泡、时间分隔、已送达、打字指示），流式回复、轻量 Markdown、每条回复可朗读；长按气泡（桌面右键）可复制、选择文本、朗读、重新生成
- **语音播报 / 隐身模式**：对话页右上角两个开关按钮——播报开启后每句回复自动播放；隐身开启后当前对话不保存、不进历史，切换或刷新即消失
- **附件**：输入栏 + 号可上传图片、拍照、上传文件，发送前可预览移除，气泡里展示图片/文件名。文本类文件内容会读入发给模型；DeepSeek 官方模型不支持看图，图片只作附件展示并如实提示
- **输入状态**：输入文字时 + 号自动收起，发送键变为蓝色上箭头圆钮
- **多会话历史**：侧边栏（手机抽屉 / 电脑常驻）列出历史对话，支持搜索、删除（确认弹窗）、分享（系统分享或复制）；会话存浏览器 localStorage
- **语音输入**：输入框旁麦克风，实时转文字填入输入框
- **语音电话**：全屏通话界面，麦克风采集（WebRTC `getUserMedia`）+ 音量波形光晕，识别 → DeepSeek → 语音合成循环对话；支持打断播报、静音、挂断、通话中切换音色
- **音色切换**：列出系统中文语音，可调语速/音调，设置里可试听
- **响应式**：手机底部液态玻璃导航（对话 / 语音电话 / 设置），平板/电脑左侧栏 + 主区
- **Liquid Glass UI**：全部控件使用 [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass) 官方组件（液态玻璃开关、通知 Toast、弹窗、菜单、选择器、滑杆、按钮、输入框、标签页、徽章）；开启演示模式时左上角弹通知、标题直接变为「演示模式」
- **PWA / 添加到桌面**：设置里一键安装（安卓 Chrome / 鸿蒙支持时）或分平台步骤引导（苹果 Safari 分享→添加到主屏幕、安卓菜单→安装应用、鸿蒙华为浏览器菜单→添加到桌面）；manifest 含 192/512（含 maskable）图标，service worker 缓存应用壳

## 技术

React 19 + TypeScript + Tailwind CSS v4 + Vite。纯静态站、没有后端：
浏览器直连 DeepSeek API（`https://api.deepseek.com/chat/completions`，流式 SSE，
模型 `deepseek-chat` / `deepseek-reasoner` 可切换）。

## API Key 怎么用

1. 去 https://platform.deepseek.com 注册并申请 API Key（充值少量余额即可）
2. 打开本站「设置」，把 Key 填进去
3. Key **只存在你这台设备的浏览器 localStorage**，不写进代码、不上传任何服务器

没填 Key 时可开启「演示模式」本地模拟回复，先体验界面和语音。

## 语音在中国大陆的可用性

- **语音识别**用浏览器 Web Speech API（`webkitSpeechRecognition`，zh-CN）。
  Chrome 的识别走 Google 服务，中国大陆可能连不上；**Edge / Safari 相对可用**，
  推荐用 Edge（安卓/电脑）或 Safari（iPhone）。识别失败时界面会提示，可改打字。
- **语音合成**用系统 `speechSynthesis`，本地发声，大陆可用；音色取决于设备系统语音，
  Edge / Safari 的中文音色通常更全。
- **DeepSeek API** 是国内服务，大陆直连可用。
- 语音电话需要 HTTPS + 麦克风授权。

## 开发

```bash
npm install
npm run dev    # 本地开发
npm run build  # 构建到 dist/
```

仓库根目录是构建产物（GitHub Pages 直接发布），源码同仓保留（Vite 入口为 `index.source.html`）。
