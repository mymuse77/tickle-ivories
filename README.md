# Tickle Ivories · 钢琴练习

在浏览器里练钢琴：上传自己的 MIDI 曲子，跟着下落的音符弹（类似 Synthesia），弹得对不对立刻就有反馈。也可以在虚拟钢琴上自由弹奏、配伴奏、录下来回放。

不需要后端，不需要账号，所有曲子和设置都只保存在你自己的浏览器里。

![跟练页：下落音符与实时统计](docs/screenshots/practice-follow.png)

## 功能

**曲库**
- 内置 3 首演示曲：《小星星》《欢乐颂》《卡农》（片段）
- 拖拽或点击上传 `.mid` / `.midi`，自动解析音符、轨道和 BPM
- 上传 `.mp3` / `.wav` / `.ogg` 音频，作为自由练习的伴奏
- 用 IndexedDB 保存，刷新不丢；每首曲子可删除，也可以设为默认曲目

**跟练模式**
- Canvas 2D 绘制下落音符，左右手用两种颜色区分；可按 MIDI 轨道或按音高分手，可在设置里切换
- 三种子模式：
  - **等待**：音符落到琴键时暂停，弹对才继续；和弦要全部按对
  - **跟随**：匀速播放，只记录对错，不暂停
  - **聆听**：自动演奏，只看谱
- 实时统计正确、错误、漏弹、准确率和连击；练完显示结算面板，包括准确率、用时和最容易错的音
- 播放 / 暂停、拖动进度、0.5x–1.5x 变速、A/B 选段循环
- 88 键键盘，可缩放、拖动显示范围，也可一键"适配曲目"

**自由练习**
- 全键盘自由弹奏，显示当前按下的音名（如 `C4 E4 G4`）和最近弹过的音
- 可同时播放上传的音频，或任意一首 MIDI 曲目作为伴奏
- 录制弹奏并回放，回放时琴键同步亮起

**输入与外观**
- 鼠标 / 触屏点琴键、电脑键盘、Web MIDI 外接键盘，三种输入都参与判定
- 两套皮肤：标准（简约深色）和方块世界（像素风，贴图全部由代码生成）

## 截图

| 曲库 | 等待模式 |
|---|---|
| ![曲库](docs/screenshots/library.png) | ![等待模式：停在和弦上等你弹对](docs/screenshots/practice-wait.png) |
| **结算面板** | **自由练习** |
| ![结算面板](docs/screenshots/results.png) | ![自由练习：音名与最近弹过的音](docs/screenshots/free.png) |
| **方块世界皮肤 · 曲库** | **方块世界皮肤 · 跟练** |
| ![方块世界皮肤曲库](docs/screenshots/minecraft-library.png) | ![方块世界皮肤跟练](docs/screenshots/minecraft-practice.png) |

## 快速开始

需要 Node.js 18.16 及以上。

```bash
git clone <your-repo-url> tickle-ivories
cd tickle-ivories
npm install
npm run dev
```

打开终端打印的地址（默认 `http://127.0.0.1:5173/`）。浏览器要求先有用户操作才能出声，所以进入页面后先随便点一下。

| 命令 | 作用 |
|---|---|
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 类型检查并构建到 `dist/` |
| `npm run preview` | 本地预览构建产物 |
| `npm test` | 运行单元测试（Vitest） |

构建产物是纯静态文件，可以直接部署到 GitHub Pages、Cloudflare Pages、Netlify 等平台。

## 怎么弹

**电脑键盘**（默认八度，按 `←` / `→` 整体升降八度，范围 ±2）

| 键位 | 音域 |
|---|---|
| `Z` `X` `C` `V` `B` `N` `M` `,` `.` `/`（黑键 `S` `D` `G` `H` `J` `L` `;`） | C3 – E4 |
| `Q` `W` `E` `R` `T` `Y` `U` `I` `O` `P` `[` `]`（黑键 `2` `3` `5` `6` `7` `9` `0` `=`） | C4 – G5 |

琴键上会标出对应的电脑按键。在跟练页按 `空格` 播放或暂停。

**MIDI 键盘**：点页头的"连接 MIDI 键盘"并允许浏览器访问。需要 Chrome、Edge 等支持 Web MIDI 的浏览器。

**练自己的曲子**：在曲库上传 `.mid` 文件，点"跟练"。多轨 MIDI 默认平均音高最高的轨道为右手、最低的轨道为左手，单轨 MIDI 默认以 C4 为界分手；分得不对就在跟练页的设置里换成按音高分手，或调整分界音。

## 技术栈

React 18 · TypeScript · Vite 6 · Tailwind CSS 3 · Tone.js（Sampler）· @tonejs/midi · idb（IndexedDB）· zustand · Vitest

几个实现要点：
- **音画同步**：下落动画用 `requestAnimationFrame` 绘制，时间轴以音频时钟（`AudioContext.currentTime`）为准，不用 `setInterval` 计时，所以变速和长时间播放都不会漂移。
- **音频降级**：钢琴采样加载失败或超时时，自动切换到内置合成音色，不会没有声音。
- **判定**：跟练引擎（`src/practice/session.ts`）不依赖 DOM 和 Tone.js，时钟、三种模式、判定窗口、A/B 循环都有单元测试覆盖。
- **自动播放策略**：用户第一次交互后才创建 AudioContext。

## 项目结构

```
src/
├── audio/        音频引擎：采样器、合成音色降级、音频时钟
├── instrument/   输入汇总：鼠标/触屏、电脑键盘、Web MIDI、琴键高亮
├── practice/     跟练引擎：时钟、模式、判定、统计、循环
├── songs/        曲目模型、内置演示曲、MIDI 导入、IndexedDB 曲库、分手
├── free/         自由练习：伴奏、录制、回放
├── skins/        皮肤（classic / minecraft）的 Canvas 绘制
├── components/   琴键、音符瀑布、范围条等组件
└── pages/        曲库页、跟练页、自由练习页
```

路由：`/` 曲库，`/practice/:songId` 跟练，`/free` 自由练习。

## 已知限制

- 外接 MIDI 键盘的延音踏板（CC 64）暂未处理。
- 方块世界皮肤下中文仍使用系统字体，因为目前没有可直接通过 npm 引入的开源像素中文字体。
- 只解析 MIDI 的音符；上传的音频只用作伴奏，不会转成音符。

## 致谢

- 钢琴采样：[Salamander Grand Piano](https://archive.org/details/SalamanderGrandPianoV3)，作者 Alexander Holm，采用 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 许可。仓库中的文件扩展名为 `.sample`，实际是 mp3：部分下载工具会拦截浏览器对 `.mp3` 等媒体文件的请求，改扩展名可以避开。
- 音频与 MIDI 解析：[Tone.js](https://tonejs.github.io/)、[@tonejs/midi](https://github.com/Tonejs/Midi)
- 字体：[Figtree](https://fonts.google.com/specimen/Figtree)、[Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans)（SIL Open Font License）
- 方块世界皮肤的灵感来自《我的世界》，但所有贴图都是程序生成的，不包含 Mojang 的任何素材。
