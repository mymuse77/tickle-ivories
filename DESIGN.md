---
name: Tickle Ivories
description: 跟着下落音符练自己的曲子的浏览器钢琴练习器
colors:
  lacquer: "#0d0f14"
  surface-1: "#151821"
  surface-2: "#1d212c"
  surface-3: "#282d3a"
  line: "#2e3442"
  ivory: "#f1ede4"
  ivory-muted: "#a9a698"
  ivory-faint: "#8a877d"
  ivory-ink: "#14161c"
  right-hand: "#ffb84d"
  left-hand: "#6f9dff"
  correct: "#4fd08a"
  wrong: "#ff5f5f"
  felt: "#5a1820"
  scrim: "rgb(0 0 0 / 0.4)"
typography:
  title:
    fontFamily: "'Figtree Variable', 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "24px"
    fontWeight: 600
  body:
    fontFamily: "'Figtree Variable', 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "14px"
    fontWeight: 400
  label:
    fontFamily: "'Figtree Variable', 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "13px"
    fontWeight: 500
  subtitle:
    fontFamily: "'Figtree Variable', 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "20px"
    fontWeight: 600
  heading:
    fontFamily: "'Figtree Variable', 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "18px"
    fontWeight: 600
  wordmark:
    fontFamily: "'Figtree Variable', 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "16px"
    fontWeight: 600
  row-title:
    fontFamily: "'Figtree Variable', 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "15px"
    fontWeight: 600
  caption:
    fontFamily: "'Figtree Variable', 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "12px"
    fontWeight: 500
  micro:
    fontFamily: "'Figtree Variable', 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "10px"
    fontWeight: 500
  readout:
    fontFamily: "'Figtree Variable', 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "48px"
    fontWeight: 600
  figure:
    fontFamily: "'Figtree Variable', sans-serif"
    fontSize: "56px"
    fontWeight: 600
    fontFeature: "tnum"
rounded:
  track: "2px"
  control: "8px"
  panel: "12px"
spacing:
  toolbar: "52px"
  transport: "44px"
  row: "64px"
components:
  button-primary:
    backgroundColor: "{colors.ivory}"
    textColor: "{colors.ivory-ink}"
    rounded: "{rounded.control}"
    height: "36px"
  button-secondary:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ivory}"
    rounded: "{rounded.control}"
    height: "36px"
  button-secondary-hover:
    backgroundColor: "{colors.surface-3}"
  segmented-selected:
    backgroundColor: "{colors.ivory}"
    textColor: "{colors.ivory-ink}"
    rounded: "{rounded.control}"
  panel:
    backgroundColor: "{colors.surface-1}"
    rounded: "{rounded.panel}"
---

# Design System: Tickle Ivories

## Overview

**Creative North Star: "夜里的钢琴，光只来自音符"**

界面是一架夜里的钢琴：蓝黑钢琴漆的底、象牙白的文字和主按钮、琴键上沿一条酒红毛毡。界面铬合金保持中性，所有彩色都留给舞台——下落的音符、被点亮的琴键、命中时长出来的光柱。

这是一个工作界面（Operate）。练琴的人视线在屏幕和手之间来回，所以控件是标准的按钮、分段选择、滑块，位置固定；个性只出现在字体、配色、密度和一个标志动作上：光从命中点长出来。

系统支持换肤。皮肤通过 `html[data-skin]` 切换同一组 CSS 变量，并各自提供一套 Canvas 画法（`src/skins/<id>/`）。默认皮肤「标准」如上；「方块世界」把同一套语义换成像素方块的材料：深板岩底、石英与黑曜石琴键、熔岩判定线、金块与青金石音符、阶梯式方块光照、直角与内斜面、Pixelify Sans。它的贴图全部由代码生成，不使用任何 Mojang 素材。

**Key Characteristics:**
- 颜色只回答两个问题：哪只手、弹对没有。
- 所有发光都在 Canvas 舞台上；DOM 铬合金不发光。
- 一个时间轴：画面、判定、声音都从音频时钟推导。
- 两套皮肤共用同一组语义令牌，不共用材质。

## Colors

钢琴本体的三种材料做中性色，四种功能色各司其职。

- **Lacquer `#0d0f14` / surface-1..3**：页面底与逐级抬升的面板、控件、悬停。
- **Ivory `#f1ede4`**：正文、主按钮填充、选中态。muted `#a9a698` 与 faint `#8a877d` 用于次要与三级文字。
- **Right hand `#ffb84d`（琥珀）/ Left hand `#6f9dff`（钴蓝）**：音符、琴键点亮、曲库缩略图。两色在明度上也有差异，不只靠色相区分。
- **Correct `#4fd08a` / Wrong `#ff5f5f`**：判定计数、错键闪烁、结算数字。
- **Felt `#5a1820`**：只用于琴键上沿的毛毡条。

**The Two Questions Rule.** 彩色只表示「哪只手」或「对不对」。按钮、导航、选中态一律用象牙白，不引入第五种强调色。

方块世界皮肤的对应值见 `src/index.css` 的 `[data-skin='minecraft']`：主按钮为草绿 `#3d7a22` 配白字，右手金 `#fcd94a`，左手青金石蓝 `#5ab0ff`，正确绿宝石 `#3fe07a`，错误红石 `#ff4433`，判定线熔岩 `#e8641a`。

## Typography

一个家族走到底：Figtree Variable 负责拉丁字母与数字，中文落到系统黑体。界面基准 14px，标签 13px，说明小字 12px，画布与进度条上的标记 10px；曲目行标题 15px、字标 16px、面板标题 18px、默认曲目标题 20px、页面标题 24px，均为 600。只有两处大字：自由练习的当前音名（48px）和结算面板的准确率（56px）。

**The Tabular Rule.** 所有会跳动的数字（时间、计数、准确率、速度）都用 `tnum`，宽度不随数值变化。

方块世界皮肤的拉丁字母与数字换成 Pixelify Sans Variable，并带 1px 硬投影；中文仍是系统字体。

## Layout

- 跟练页与自由练习页占满视口、不滚动：工具栏 52px → 走带条 44px → 舞台（弹性）→ 琴键 → 24px 范围条。
- 曲库页内容列最宽 960px；曲目是同一个面板里的行（64px），不是一张张卡片。
- 1024px 以下隐藏曲名旁的元信息与音频状态文字；900px 以下速度与循环换到第二行，统计的文字标签换成图标。
- 触屏主按钮与分段选项至少 44px 高，滑块保留较大的触摸区。窄屏把速度和循环收在走带条的按钮中。

## Elevation & Depth

铬合金是平的：面板靠 1px `line` 边框分层，不叠加阴影。只有浮在舞台上方的两个面板（结算面板、练习设置弹层）带一层柔和投影。工具栏顶部有一条 4% 的内高光，舞台顶部有 14px 的内阴影，让舞台看起来坐在铬合金下面。

深度主要发生在 Canvas 里：琴键有唇边与毛毡下的投影，按下时唇边消失、投影变长；音符有加色光晕；命中时光柱沿车道向上淡出，判定线上荡开一圈涟漪。

**The No-shadowBlur Rule.** Canvas 里的光与影一律用渐变和加色混合画，不用 `shadowBlur`。

方块世界皮肤里所有渐变都换成阶梯：2px 内斜面、分段的方块光照、量化到 0.25 的透明度。

## Shapes

标准皮肤：控件圆角 8px，面板 12px，滑块圆形，音符条圆角 `min(6px, 宽度×0.35)`。方块世界皮肤：全部直角，像素对齐到整数。圆角通过 `--radius-control` / `--radius-panel` / `--radius-thumb` 切换，组件里不写死。

## Components

- **Button**：primary（象牙白填充）、secondary（surface-2 + 边框）、ghost；sm 28px / md 36px；仅图标按钮必须有 `aria-label`。
- **Segmented**：单选组语义，选中项与主按钮同色。用于模式、分手方式、皮肤。
- **Slider / Select**：样式化的原生控件。
- **PianoKeyboard / NoteHighway / PlayedStage**：Canvas 组件，从 `keyLights` 与 `PracticeSession` 逐帧读取状态，画法由当前皮肤的 painter 提供。
- **RangeBar**：88 键缩略图上的可拖动窗口，用来平移和缩放可见键域。
- **TouchStage** 以底部判定区承接每条轨道，重叠音分轨，可触控、点击或按轨道键。短音有清晰的音头，长音的尾端按谱面时值行进。命中时指尖亮起、轨道下压并显示早晚反馈，持音到尾才完成一次判定。标准皮肤用光晕、涟漪与碎光，方块世界用阶梯光与像素碎片。减少动态效果时仍显示字样、持音和琴键状态。
- **SongThumb**：由曲目音符生成的钢琴卷帘缩略图，按手上色。
- **ResultPanel**：盖在舞台上的结算面板，不是整页模态。

## Do's and Don'ts

- Do 新增彩色之前先问：它表示哪只手，还是对错？都不是就用象牙白。
- Do 新皮肤同时提供 CSS 变量块和一套 painter，材质自己画或自己生成。
- Do 让新的数字读数使用 `tnum`。
- Don't 给 DOM 面板加发光、渐变文字或毛玻璃。
- Don't 在组件里写死圆角或阴影，走皮肤变量。
- Don't 用 `setInterval` 推进任何与音乐时间有关的东西。
- Don't 在方块世界皮肤里使用 Mojang 的贴图、字体或商标。
