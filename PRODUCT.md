# Product

<!-- impeccable:product-schema 1 -->

> 本文件由需求文档推断而来（用户要求开发过程中不停下来确认）。标注「假设」的条目未经用户逐条确认。

## Platform

web

## Stack

用户指定：React + Vite + TypeScript、Tone.js（Sampler + 合成音色降级）、@tonejs/midi、Canvas 2D、Tailwind CSS。
无后端、无账号，数据全部保存在浏览器本地（IndexedDB + localStorage）。
本机 Node 为 18.16，因此固定 Vite 6 / React 18 / Tailwind 3.4 / react-router 6。

## Users

钢琴初学者与自学者，在电脑或平板前练琴：有的接了 MIDI 键盘，有的只用电脑键盘或触屏。
他们的视线在屏幕上的下落音符和自己的手之间来回切换，一次练习持续十几分钟到一小时。（假设：以个人自学为主，不面向课堂教学。）

## Product Purpose

把用户自己的曲子（MIDI）变成可以跟着弹的下落音符谱，并即时告诉他弹得对不对。
成功的标准：上传一首曲子后几秒内就能开始跟练；一遍练完知道自己准确率多少、哪几个音最容易错。

## Positioning

练的是用户自己上传的曲子，全部在本地浏览器完成，不需要注册、不上传到任何服务器。

## Operating Context

- 桌面端优先，兼容平板触屏。
- 三种输入并存：鼠标/触屏点琴键、电脑键盘映射、Web MIDI 外接键盘。
- 三种跟练方式：等待模式（弹对才前进）、跟随模式（匀速，只记对错）、聆听模式（只看只听）。
- 自由练习：无判定，可叠加上传的音频伴奏，可录制并回放。

## Capabilities and Constraints

- 88 键范围为 MIDI 21–108，A4 = 440Hz = MIDI 69。
- 时间轴以音频时钟为准，下落动画用 requestAnimationFrame。
- 上传的音频文件只作伴奏，不解析音符。
- 所有音频在用户首次交互后才初始化。
- 界面语言：简体中文。
- 未决定：《温布进行曲》（Masquerade）为版权曲目，未内置音符数据；用户上传其 MIDI 后可设为默认曲目。

## Brand Commitments

- 项目名 tickle-ivories。
- 深色主题；默认皮肤为标准简约风，另有一套 Minecraft 风格皮肤；整体要有光影质感。
- Minecraft 皮肤只取其像素方块的视觉语言，不使用 Mojang 的官方贴图、字体或商标。

## Evidence on Hand

- 内置 3 首公版演示曲：《小星星》《欢乐颂》《卡农》片段（代码内置音符数据）。
- 钢琴采样：Salamander Grand Piano（CC BY 3.0），自托管于 `public/samples/salamander/`。
- 没有用户数据、评价或统计数字，界面不得编造。

## Product Principles

1. 时间轴只有一个真相：音频时钟。画面、判定、声音都从它推导。
2. 颜色只表达两件事：哪只手、弹得对不对。
3. 反馈必须在按键的那一刻出现，在琴键上，而不是在别处的面板里。
4. 永远不能无声：采样加载失败就用合成音色。
5. 用户的曲子留在用户的浏览器里。

## Accessibility & Inclusion

- 左右手除颜色外不依赖其他通道区分，因此两种手色需在明度上也有差异；判定结果同时有文字计数。
- 所有工具栏控件可用键盘操作并有可见焦点。
