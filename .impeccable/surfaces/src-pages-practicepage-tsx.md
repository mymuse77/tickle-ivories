---
version: 1
slug: "src-pages-practicepage-tsx"
primary_target: "src/pages/PracticePage.tsx"
related_targets: ["src/pages/LibraryPage.tsx","src/pages/FreePage.tsx"]
---

# Surface: 跟练页 /practice/:songId（同一套世界覆盖曲库页 / 与自由练习页 /free）

Mode: Operate。用户在任务中：眼睛看下落音符，手在琴上。
Audience / job: 自学者跟着自己的曲子练琴，要即时知道弹对没有。
Constraints: 深色主题、默认标准简约风、可换肤（Minecraft 风）、光影质感、桌面优先兼容平板、Canvas 2D 渲染、中文界面。方向由需求文档直接指定，未经过 concept-seed 抽选，也未做用户确认轮（用户要求不停下来确认）。

## Direction contract

THESIS: 屏幕是一架夜里的钢琴，光只来自音符。拒绝「霓虹描边 + 一个强调色的灰色面板」这套默认做法：界面铬合金保持中性，颜色只回答两个问题——哪只手、弹对没有。

OWN-WORLD: 标准皮肤取钢琴本体的材料：蓝黑钢琴漆底（#0d0f14）、象牙白文字与主按钮（#f1ede4）、琴键上沿一条酒红毛毡（#5a1820）。右手琥珀 #ffb84d，左手钴蓝 #6f9dff，正确薄荷绿 #4fd08a，错误珊瑚红 #ff5f5f。字体 Figtree + 系统中文黑体，数字等宽。Minecraft 皮肤换成另一套材料：深板岩底、石英与黑曜石琴键、熔岩判定线、方块音符、阶梯式方块光照、Pixelify Sans，直角与内斜面。

STORY: 进来就看到自己的曲子在往下落；按下第一个键，琴键和音符同时亮起；一遍练完，知道准确率和最常错的音。

FIRST VIEWPORT: 整屏无滚动。顶部一条工具栏（返回、曲名、模式分段、速度、循环、统计），其下一条进度条（播放键在最左）；中间最大的区域是下落音符画布；底部是通栏琴键，琴键上沿即判定线；琴键下方一条细的 88 键范围条。

FORM: 下落音符练琴器（Synthesia 式），需求指定的唯一形态。Signature move：光从命中点长出来——音符触线时，对应琴键亮起手色，一道光柱沿该键的车道向上淡出并带出碎屑；Minecraft 皮肤下同一动作变为方块碎屑与阶梯光照。seed: none (unavailable)

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved
- 《温布进行曲》（Masquerade）音符数据未内置（版权曲目），以「设为默认曲目」承接。
- Minecraft 皮肤的中文仍用系统字体（未找到可用的开源像素中文字体 npm 包）。
