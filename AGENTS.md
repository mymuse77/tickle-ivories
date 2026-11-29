# tickle-ivories

浏览器里的钢琴练习应用（React + Vite + TypeScript + Tone.js + Canvas 2D + Tailwind）。产品背景见 `PRODUCT.md`，视觉系统见 `DESIGN.md`。

## 命令

- `npm run dev` — 开发服务器（本机 5173/5174 常被其他程序占用，可加 `-- --host 127.0.0.1 --port 5175`）
- `npm run build` — `tsc --noEmit && vite build`，必须零 TypeScript 报错
- `npm test` — vitest，纯逻辑单元测试（`src/**/*.test.ts`）
- `npm run preview` — 预览生产构建

## 环境约束

- 本机默认 Node 18.16。依赖版本按此固定（Vite 6 / React 18 / Tailwind 3.4 / react-router 6 / vitest 3），升级前先确认 Node 版本；没有 ESLint（ESLint 9 需要 Node ≥ 18.18）。
- 钢琴采样放在 `public/samples/salamander/*.sample`（实际是 mp3）。扩展名故意不用 `.mp3`：IDM 之类的下载工具会劫持浏览器对媒体扩展名的请求并返回空的 204。

## 结构

- `src/audio/engine.ts` — 唯一的音频出口；首次用户交互后才创建 AudioContext；采样加载失败或超时回退合成音色。
- `src/instrument/` — 所有输入（鼠标/触屏、电脑键盘、Web MIDI）汇入 `instrument`，`keyLights` 保存琴键点亮状态。
- `src/practice/session.ts` — 跟练引擎（时钟、三种模式、判定、统计、循环），不依赖 Tone/DOM，有完整单测。时间轴以 `audio.now()` 为准，不要用 `setInterval` 计时。
- `src/skins/<id>/` — 每套皮肤的 Canvas painter；语义色在 `src/index.css` 的 `[data-skin]` 变量块。
- `src/songs/` — 曲目模型、内置曲、MIDI 导入、IndexedDB（`idb`）曲库。
- `src/free/` — 自由练习的伴奏、录制与回放。

## 验证

改动后至少跑 `npm run build` 和 `npm test`。开发构建会把当前跟练会话挂在 `window.__tiSession`，便于端到端脚本读取时间与统计。
