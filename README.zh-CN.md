<div align="center">

# Liquid Glass for the Web · 网页版液态玻璃

**React 版 iOS 26 液态玻璃组件：动画手感按真机逐帧测量的数据调过。**

[**在线演示**](https://diiiiiiylan.github.io/liquid-glass-web/) · [English](README.md)

<img src="docs/intro.gif" alt="一颗玻璃水珠放大 Liquid Glass 字样" width="860">

<sub>▶ 20 秒宣传片：[docs/intro.mp4](docs/intro.mp4)。它在[在线演示](https://diiiiiiylan.github.io/liquid-glass-web/)里是实时跑出来的，不是预先渲染的视频。</sub>

<br>

<img src="docs/demo.gif" alt="演示：下拉菜单、开关、滑块、弹出框、面板、深浅色" width="720">

<sub>实际操作：[docs/demo.mp4](docs/demo.mp4)</sub>

</div>

## 和别的"毛玻璃"有什么不一样

大多数液态玻璃的 CSS 写法只用了 `backdrop-filter: blur()`。这个项目做的是让它**用起来**像 iOS 的那部分：

- **真的有边缘折射**：用 SVG 位移贴图让玻璃边缘把背景"弯"过去，还带一点点彩色色散，不是一块平的磨砂板。
- **动画按真机数据调**：
  - 菜单和面板打开时，约 0.13 秒长到九成大小，轻轻冲过头 2.5% 再回来，0.42 秒左右停稳；
  - 收起更快，约 0.28 秒；
  - 这些数字和社区对 iOS 真机的逐帧测量一致。
- **控件是"长出来"的，不是淡入**：
  - 下拉菜单从按钮本身长出来；
  - 按钮按下会鼓起来，跟着手指被轻轻拉过去；
  - 开关和滑块的圆钮按住时会变成一颗玻璃水珠。
- **Apple 的尺寸**：
  - 开关 63×28、圆钮 39×24；
  - 连续曲率圆角；
  - 细边线正好落在屏幕像素上，不发虚。
- **一个透明度旋钮**：从 iOS 26 测试版 1 那种几乎全透，到很重的磨砂都能调；点 **Apple** 回到正式版默认。
- **深色、浅色**，中文、英文。

## 组件

| 组件 | 说明 |
|---|---|
| `KButton` | 玻璃胶囊按钮。按下鼓起 6%，跟着手指轻微挪动；滑出按钮或按住超过 0.6 秒松手不算点击。 |
| `Nav`（分段选择） | 一颗玻璃水珠在几段之间滑动，可以拖。 |
| `KMenu` | 从按钮长出来的下拉菜单。按住不放滑到选项上松开就选中；`trigger="hold"` 时点一下执行、按住才弹菜单。 |
| `KMorph` | 从按钮长出来的弹出框。 |
| `KSwitch` | iOS 26 开关，按住或拖动时圆钮变成会折射的水珠。 |
| `KSlider` | 滑块，水珠圆钮会放大下面的轨道。 |
| `KSearch` | 玻璃搜索框，按下时有亮光。 |
| `KSheet` | 底部面板：从按钮长出来，有半高、全高两档，拉到全高变成实色，关闭时缩回按钮。 |
| `KScroll` | 带细滚动条的滚动区域，不滚时自动隐藏。 |

## 运行

```bash
npm install
npm run dev      # 打开 http://localhost:5190
npm run build    # 打包成一个独立的 dist/index.html，双击就能打开
```

## 在自己的项目里用

还没有发布到 npm。把这几个文件复制进你的 React 项目：

```
src/glass.js   src/Kit.jsx   src/Nav.jsx   src/kit.css   src/styles.css
```

```jsx
import { KButton, KSwitch, KMenu } from './Kit';
import './styles.css';
import './kit.css';

<KButton variant="blue" onClick={play}>播放</KButton>
<KSwitch on={wifi} onChange={setWifi} label="无线局域网" />
<KMenu title="排序" value={sort} options={[['name', '名称'], ['date', '日期']]} onPick={setSort} />
```

`src/Gallery.jsx` 就是演示页，每个组件怎么用都在里面。

## 浏览器支持

| 浏览器 | 效果 |
|---|---|
| Chrome、Edge、Arc、Opera（Chromium 内核） | 完整效果，包括边缘折射 |
| Safari、Firefox | 退回普通磨砂玻璃，没有边缘折射（把 SVG 滤镜放进 `backdrop-filter` 目前只有 Chromium 支持） |

## 说明

- Apple 没有公布液态玻璃的具体参数，本项目的数据来源如下：
  - 尺寸来自 Apple 设计规范（HIG）里的官方配图；
  - 动画时间参考了社区对 iOS 真机的逐帧测量（见 [liquid_glass_widgets](https://github.com/sdegenaar/liquid_glass_widgets)）；
  - 透明度百分比是本项目自己的刻度。
- 不打包任何字体和图片：
  - 文字用系统自带字体，Apple 设备上是 SF + 苹方，Windows 上是 Segoe UI + 微软雅黑；
  - 背景是 CSS 画的。
- 代码注释是中文。

## 许可证

[MIT](LICENSE)

*本项目与 Apple Inc. 无关，也未获其认可。"Liquid Glass"、iOS、Apple 是 Apple Inc. 的商标。这是受 iOS 26 启发、从零写的独立网页实现。*
