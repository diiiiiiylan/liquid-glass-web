<div align="center">

# Liquid Glass for the Web

**iOS 26–style Liquid Glass components for React — with motion tuned against frame-by-frame measurements of the real thing.**

[**Live demo**](https://diiiiiiylan.github.io/liquid-glass-web/) · [中文说明](README.zh-CN.md)

<img src="docs/intro.gif" alt="A glass droplet magnifies the words Liquid Glass" width="860">

<sub>▶ Watch the 20-second film: [docs/intro.mp4](docs/intro.mp4) — it plays live in the [demo](https://diiiiiiylan.github.io/liquid-glass-web/), every pixel real glass, nothing pre-rendered.</sub>

<br>

<img src="docs/demo.gif" alt="Liquid Glass demo: menu, switch, slider, popover, sheet, light and dark" width="720">

<sub>Hands-on: [docs/demo.mp4](docs/demo.mp4)</sub>

</div>

## Why this one

Most "liquid glass" CSS snippets stop at `backdrop-filter: blur()`. This project goes after the parts that make it *feel* like iOS:

- **Real edge refraction** – an SVG displacement map bends the background at the rim, with a faint chromatic fringe, instead of a flat frosted pane.
- **Measured motion** – menus and sheets open on an underdamped spring (ω ≈ 17, ζ ≈ 0.76: ~90 % size at 130 ms, a 2.5 % overshoot, settled by ~420 ms) and close faster (ω ≈ 18, ζ ≈ 0.86, ~280 ms), matching published frame traces of native iOS.
- **Controls morph, they don't fade** – a menu *grows out of its button*; the button squash-and-stretches toward your pointer; switch and slider knobs lift into a glass droplet while held.
- **Apple geometry** – 63 × 28 switch with a 39 × 24 knob, continuous ("squircle") corners, hairline rims that land on device pixels.
- **One transparency dial** – from the near-clear iOS 26 beta 1 look to heavily frosted. The **Apple** button resets to the shipping default.
- **Light & dark**, English & 中文.

## Components

| Component | What it does |
|---|---|
| `KButton` | Glass capsule. Swells 6 % on press, follows the pointer slightly, cancels if you slide off or hold > 600 ms. |
| `Nav` (segmented control) | One glass droplet slides between segments; drag it. |
| `KMenu` | Pull-down menu that morphs out of its button. Press, slide to an item, release to pick. `trigger="hold"`: tap acts, hold opens. |
| `KMorph` | Popover that grows from its button. |
| `KSwitch` | iOS 26 switch; knob becomes a refracting droplet while held or dragged. |
| `KSlider` | Slider with a droplet knob that magnifies the track beneath it. |
| `KSearch` | Glass search field with press highlight. |
| `KSheet` | Bottom sheet that grows from a button, has medium/large detents, turns opaque at full height and shrinks back into the button when dismissed. |
| `KScroll` | Scroll area with a thin auto-hiding indicator. |

## Run it

```bash
npm install
npm run dev      # http://localhost:5190
npm run build    # single self-contained dist/index.html
```

## Use it in your project

It's not on npm yet. Copy these files into your React app:

```
src/glass.js   src/Kit.jsx   src/Nav.jsx   src/kit.css   src/styles.css
```

```jsx
import { KButton, KSwitch, KMenu } from './Kit';
import './styles.css';
import './kit.css';

<KButton variant="blue" onClick={play}>Play</KButton>
<KSwitch on={wifi} onChange={setWifi} label="Wi-Fi" />
<KMenu title="Sort" value={sort} options={[['name', 'Name'], ['date', 'Date']]} onPick={setSort} />
```

`src/Gallery.jsx` is the demo page and shows every component with its props.

## Browser support

| Browser | Result |
|---|---|
| Chrome, Edge, Arc, Opera (Chromium) | Full effect, including edge refraction |
| Safari, Firefox | Falls back to frosted glass without refraction (SVG filters in `backdrop-filter` are Chromium-only) |

## Notes

- Apple has not published Liquid Glass parameters. Sizes come from Apple's Human Interface Guidelines artwork; spring timings come from community frame-by-frame measurements of native iOS (see [liquid_glass_widgets](https://github.com/sdegenaar/liquid_glass_widgets)). The transparency percentage is this project's own scale.
- No fonts or images are bundled. Text uses the system font (SF + PingFang on Apple devices, Segoe UI + Microsoft YaHei on Windows), and the background is drawn in CSS.
- Code comments are in Chinese. PRs translating them are welcome.

## License

[MIT](LICENSE)

*Not affiliated with or endorsed by Apple Inc. "Liquid Glass", iOS and Apple are trademarks of Apple Inc. This is an independent, from-scratch web recreation inspired by iOS 26.*
