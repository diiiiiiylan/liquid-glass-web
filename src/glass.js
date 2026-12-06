// Liquid Glass：和小样同一套做法。每块玻璃按自己的尺寸生成一张"位移图"，
// 用 SVG 滤镜把背后的画面在边缘一圈折射弯曲；按屏幕实际像素 + 3×3 超采样，边缘不起锯齿。
import { useLayoutEffect } from 'react';

function lensMap(w, h, r, bezel, sq) {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const W = Math.round(w * dpr), H = Math.round(h * dpr), N = 4;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
  for (let k = 0; k < d.length; k += 4) { d[k] = 128; d[k + 1] = 128; d[k + 2] = 0; d[k + 3] = 255; }   // 中间不折射
  const disp = (px, py) => {
    const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
    /* 角上按"连续曲率"（squircle，|x|⁴+|y|⁴）算，和 CSS 的 corner-shape: squircle 对上 */
    const cn = sq && qx > 0 && qy > 0 ? Math.pow(qx ** 4 + qy ** 4, .25) : Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
    const dist = r - (cn + Math.min(Math.max(qx, qy), 0));
    if (dist <= 0 || dist >= bezel) return [0, 0];
    let nx, ny;
    if (qx > 0 && qy > 0) { const a = sq ? qx ** 3 : qx, b = sq ? qy ** 3 : qy, l = Math.hypot(a, b); nx = a / l; ny = b / l; }
    else if (qx > qy) { nx = 1; ny = 0; } else { nx = 0; ny = 1; }
    nx *= Math.sign(px) || 1; ny *= Math.sign(py) || 1;
    /* 玻璃边的弧面：越靠外越弯，最外一圈收回一点，边缘不会被拉出硬台阶 */
    const t = 1 - dist / bezel, m = t * t * (3 - 2 * t) * (1 - .35 * Math.pow(t, 6));
    return [-nx * m, -ny * m];
  };
  /* 只算边上一圈（离四边都比 圆角/弧面宽 更远的点一定不折射），4×4 超采样，比以前快很多也更细 */
  const band = (Math.max(r, bezel) + 1) * dpr;
  for (let y = 0; y < H; y++) {
    const edgeY = Math.min(y, H - 1 - y) < band;
    for (let x = 0; x < W; x++) {
      if (!edgeY && Math.min(x, W - 1 - x) >= band) { x = W - 1 - Math.ceil(band); continue; }
      let sx = 0, sy = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const [a, b] = disp((x + (i + .5) / N) / dpr - w / 2, (y + (j + .5) / N) / dpr - h / 2);
        sx += a; sy += b;
      }
      const k = (y * W + x) * 4, mag = Math.min(1, Math.hypot(sx, sy) / (N * N) * 4);
      d[k] = 128 + (sx / (N * N)) * 127; d[k + 1] = 128 + (sy / (N * N)) * 127; d[k + 2] = Math.round(255 * mag);   // 蓝色 = 这里有没有折射（用来只柔化边上那一圈）
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

/* 水珠用的"凸透镜"位移图：整块像一颗鼓起来的玻璃。
   中间把下面的画面轻轻放大（mag），越靠边越往里收（edge 像素），最外一圈压得最紧。
   取样永远落在玻璃里面、不会越过中线，所以不会出现镜像的圆圈/括号。返回图和对应的 scale。 */
/* ek：边缘那圈折射的倍数（做色散时红、绿、蓝各用一张，只有边缘那圈不同，里面的字不带彩边）；S：三张共用的强度 */
/* M：元素四周多留的一圈（玻璃本身在里面），让边缘能"看到"玻璃外面一点的画面，再把它压进边缘里 */
function domeMap(w, h, r, edge, mag, ek = 1, S = (edge * 1.3 + Math.max(w, h) / 2 * (1 - 1 / mag) + 1) * 2, M = 0) {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const W = Math.round(w * dpr), H = Math.round(h * dpr), N = 3;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
  const off = (px, py) => {
    const qx = Math.abs(px) - ((w - 2 * M) / 2 - r), qy = Math.abs(py) - ((h - 2 * M) / 2 - r);
    const dist = r - (Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0));
    let ox = -px * (1 - 1 / mag), oy = -py * (1 - 1 / mag), band = dist <= 0 ? 1 : 0;   // 中间轻微放大
    if (dist < r) {
      let nx, ny;
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); nx = qx / l; ny = qy / l; }
      else if (qx > qy) { nx = 1; ny = 0; } else { nx = 0; ny = 1; }
      nx *= Math.sign(px) || 1; ny *= Math.sign(py) || 1;
      const t = Math.min(1, 1 - dist / r), m = M ? t * t : Math.pow(t, 2.6);   // 弧面坡度：中间平，靠边陡
      /* 有外圈时：边缘往外取样，把玻璃外面的画面压缩进边缘 → 透过水珠看，导航条的边框往里收、显得小一圈（Apple 的样子） */
      const sg = M ? 1 : -1;
      ox += sg * nx * m * edge * ek; oy += sg * ny * m * edge * ek;
      const u = Math.max(0, Math.min(1, (t - .5) / .35)); band = u * u * (3 - 2 * u);   // 边缘那一圈的权重（用来只在边上做柔化）
    }
    return [ox, oy, band];
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sx = 0, sy = 0, sb = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const [a, b, c] = off((x + (i + .5) / N) / dpr - w / 2, (y + (j + .5) / N) / dpr - h / 2);
      sx += a; sy += b; sb += c;
    }
    const k = (y * W + x) * 4;
    d[k] = 128 + 255 * (sx / (N * N)) / S; d[k + 1] = 128 + 255 * (sy / (N * N)) / S; d[k + 2] = 255 * sb / (N * N); d[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { url: c.toDataURL(), scale: S };
}

/* 按 Apple 原生水珠（_UILiquidLensView）的实测参数做的位移图：
   边缘 band 宽的一圈，越靠外越往里取样：偏移 = amount × (1 − √(1 − t²))，t = 1 − 深度/band；
   方向是边的法线和椭圆法线各一半（gradientOvalization 0.5），两端过渡更圆顺。
   色散：红、蓝两张图在最外 dband 那圈沿法线各错开 ±disp，越往里越少，到 dband 处为 0。
   蓝色通道存"边缘那圈"的权重，用来只在边上柔化，去掉一粒一粒的感觉。 */
function appleMap(w, h, r, P, chan, S) {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const W = Math.round(w * dpr), H = Math.round(h * dpr), N = 3;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
  const a2 = (w / 2) ** 2, b2 = (h / 2) ** 2;
  const off = (px, py) => {
    const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
    const dist = r - (Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0));
    if (dist >= Math.max(P.band, P.dband)) return [0, 0, 0];
    let nx, ny;
    if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); nx = qx / l; ny = qy / l; }
    else if (qx > qy) { nx = 1; ny = 0; } else { nx = 0; ny = 1; }
    nx *= Math.sign(px) || 1; ny *= Math.sign(py) || 1;
    let ex = px / a2, ey = py / b2; const el = Math.hypot(ex, ey) || 1; ex /= el; ey /= el;
    let mx = nx * (1 - P.oval) + ex * P.oval, my = ny * (1 - P.oval) + ey * P.oval; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
    const dd = Math.max(0, dist);
    const t = Math.max(0, 1 - dd / P.band), k = P.amount * (1 - Math.sqrt(Math.max(0, 1 - t * t)));
    const q = Math.max(0, 1 - dd / P.dband), dk = chan * P.disp * q * q;
    /* 色散方向按 Apple 实测：取"归一化位置"交换 x、y —— 长边中间和两端沿着边走，只有斜角才横穿边；
       这样导航条的亮边框被压进来时不会在长边上裂成一条红黄线 */
    let gx = py / (h / 2), gy = px / (w / 2); const gl = Math.hypot(gx, gy) || 1; gx /= gl; gy /= gl;
    const u = Math.max(0, Math.min(1, 1 - dd / P.band)), band = u * u * (3 - 2 * u);
    return [-mx * k + gx * dk, -my * k + gy * dk, band];
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sx = 0, sy = 0, sb = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const [a, b, e] = off((x + (i + .5) / N) / dpr - w / 2, (y + (j + .5) / N) / dpr - h / 2);
      sx += a; sy += b; sb += e;
    }
    const k = (y * W + x) * 4, n = N * N;
    d[k] = 128 + 255 * (sx / n) / S; d[k + 1] = 128 + 255 * (sy / n) / S; d[k + 2] = 255 * sb / n; d[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

function defs() {
  let el = document.getElementById('glass-defs');
  if (!el) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    svg.innerHTML = '<defs id="glass-defs"></defs>';
    document.body.prepend(svg);
    el = document.getElementById('glass-defs');
  }
  return el;
}

const made = new Set();
/** 给一个元素装上玻璃折射。radius 不传 = 胶囊（高度的一半）。 */
/* 折射用的是 SVG 滤镜，目前只有 Chromium 内核（Chrome / Edge / Arc / Opera）支持放进 backdrop-filter；
   Safari、Firefox 退回成普通磨砂玻璃，样子接近、只是没有边缘折射 */
const UA = navigator.userAgent;
export const REFRACT = /Chrome\//.test(UA) && !/Firefox\//.test(UA);
export function glassify(el, id, radius, blur = 2.5, opts = {}) {
  const w = el.offsetWidth, h = el.offsetHeight;
  if (!w || !h) return;
  if (!REFRACT) {
    el.style.backdropFilter = el.style.webkitBackdropFilter = opts.apple ? `blur(${blur + 1}px) saturate(1.4)` : `blur(calc(${blur + 3}px + var(--frost, 0px))) saturate(1.6) brightness(var(--lum, 1))`;
    return;
  }
  /* 按钮、导航底板这类玻璃再叠一层可调的磨砂（--frost）；水珠永远是清的，不叠 */
  el.style.backdropFilter = `url(#${ensureFilter(id, w, h, radius, blur, opts)})` + (opts.apple ? '' : ' blur(var(--frost, 0px)) brightness(var(--lum, 1))');
}

/** 预先生成某个尺寸的玻璃（空闲时做），用到时就不用现算，弹出不卡。 */
export function prewarm(id, sizes, radius, blur, opts) {
  const run = () => { const s = sizes.shift(); if (!s) return; ensureFilter(id, s[0], s[1], radius, blur, opts); (window.requestIdleCallback || setTimeout)(run); };
  (window.requestIdleCallback || setTimeout)(run);
}

/* opts.bezel：折射的弧面多宽（默认按圆角算）；opts.chroma：边缘的彩色色散强度（0 = 没有），像透镜边上那圈彩虹 */
function ensureFilter(id, w, h, radius, blur, opts = {}) {
  const M0 = opts.margin || 0, r = Math.min(radius ?? (h - 2 * M0) / 2, (h - 2 * M0) / 2, (w - 2 * M0) / 2);
  const bezel = opts.bezel ? Math.min(opts.bezel, r) : Math.min(14, r * .42), chroma = opts.chroma || 0;
  const key = `${id}-${w}x${h}-${Math.round(r)}-${window.devicePixelRatio || 1}-${bezel.toFixed(1)}-${chroma}${opts.dome ? '-dome' : ''}${opts.clear ? '-clear' : ''}${opts.margin ? '-m' + opts.margin : ''}${opts.apple ? '-apple' : ''}${opts.sq ? '-sq' : ''}`;
  if (!made.has(key)) {
    made.add(key);
    const f = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
    f.id = key; f.setAttribute('x', '0'); f.setAttribute('y', '0'); f.setAttribute('width', '100%'); f.setAttribute('height', '100%');
    f.setAttribute('color-interpolation-filters', 'sRGB');
    const map = opts.apple || (opts.dome && chroma) ? null : opts.dome ? domeMap(w, h, r, opts.dome.edge, opts.dome.mag) : { url: lensMap(w, h, r, bezel, !!opts.sq && r < h / 2), scale: bezel * 4.2 }, S = map?.scale;
    if (opts.apple) {
      /* 尺寸越接近按住时的大小，边缘折射越接近 Apple 实测值；平时的小胶囊只轻轻弯 */
      /* h0 → h1：从平时的高度到按住鼓满的高度（导航水珠是 32 → 50；开关、滑块的圆钮是 24 → 38） */
      const A = opts.apple, h0 = A.h0 ?? 32, h1 = A.h1 ?? 50, sc = Math.max(.2, Math.min(1, (h - h0) / (h1 - h0)));
      const P = { band: Math.min(A.band, r * .62), amount: A.amount * sc, disp: A.disp * sc, dband: Math.min(A.dband, r * .8), oval: A.oval };
      const S = 2 * (P.amount + P.disp + 1);
      const maps = [1, 0, -1].map(ch => appleMap(w, h, r, P, ch, S));
      const sel = ['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0'];
      f.innerHTML = maps.map((u, i) => `
        <feImage href="${u}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m${i}"/>
        <feDisplacementMap in="SourceGraphic" in2="m${i}" scale="${S}" xChannelSelector="R" yChannelSelector="G" result="d${i}"/>
        <feColorMatrix in="d${i}" type="matrix" values="${sel[i]}" result="c${i}"/>`).join('') + `
        <feComposite in="c0" in2="c1" operator="arithmetic" k2="1" k3="1" result="rg"/>
        <feComposite in="rg" in2="c2" operator="arithmetic" k2="1" k3="1" result="d"/>
        <feGaussianBlur in="d" stdDeviation="${A.soft ?? .55}" result="db"/>
        <feColorMatrix in="m1" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="band"/>
        <feComposite in="db" in2="band" operator="in" result="e"/>
        <feComposite in="d" in2="band" operator="out" result="c"/>
        <feComposite in="e" in2="c" operator="arithmetic" k2="1" k3="1"/>`;
      defs().appendChild(f);
      return key;
    }
    if (opts.dome && opts.clear) {
      /* 清水玻璃水珠：不加色、不提亮。浏览器挪画面是一格一格取点的，边上会出颗粒；
         所以只在边缘那一圈把挪过的画面柔化一点点（位移图的蓝色通道 = 这一圈的权重），中间保持锐利 */
      /* 平时（小）边缘只轻轻弯；按住鼓起来（大）时边缘才强烈地把外面压进来 */
      const ih = h - 2 * (opts.margin || 0), e = opts.dome.edge * Math.max(.3, Math.min(1, (ih - 32) / 18));
      const m = domeMap(w, h, r, e, opts.dome.mag, 1, undefined, opts.margin || 0);
      f.innerHTML = `
        <feImage href="${m.url}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
        <feDisplacementMap in="SourceGraphic" in2="map" scale="${m.scale}" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feGaussianBlur in="d" stdDeviation=".6" result="db"/>
        <feColorMatrix in="map" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="band"/>
        <feComposite in="db" in2="band" operator="in" result="e"/>
        <feComposite in="d" in2="band" operator="out" result="c"/>
        <feComposite in="e" in2="c" operator="arithmetic" k1="0" k2="1" k3="1" k4="0"/>`;
      defs().appendChild(f);
      return key;
    }
    if (opts.dome && chroma) {
      /* 水珠：红绿蓝三张图只在边缘那圈差一点点 → 彩边只出现在最外缘，玻璃里面的字干净；
         最后提一点亮度和饱和度，像真玻璃那样把光聚进来 */
      const { edge, mag } = opts.dome, ch = [1 - chroma, 1, 1 + chroma];
      const m3 = ch.map(k => domeMap(w, h, r, edge, mag, k)), S3 = m3[1].scale;
      const sel = ['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0'];
      f.innerHTML = `<feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="b"/>` +
        m3.map((m, i) => `<feImage href="${m.url}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m${i}"/>
          <feDisplacementMap in="b" in2="m${i}" scale="${S3}" xChannelSelector="R" yChannelSelector="G" result="d${i}"/>
          <feColorMatrix in="d${i}" type="matrix" values="${sel[i]}" result="c${i}"/>`).join('') + `
        <feBlend in="c0" in2="c1" mode="screen" result="rg"/><feBlend in="rg" in2="c2" mode="screen" result="d"/>
        <feColorMatrix in="d" type="saturate" values="1.35" result="s"/>
        <feComponentTransfer in="s"><feFuncR type="linear" slope="1.07" intercept=".015"/><feFuncG type="linear" slope="1.07" intercept=".015"/><feFuncB type="linear" slope="1.07" intercept=".015"/></feComponentTransfer>`;
      defs().appendChild(f);
      return key;
    }
    f.innerHTML = `
      <feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="b"/>
      <feImage href="${map.url}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
      ${chroma ? `
      <feDisplacementMap in="b" in2="map" scale="${S * (1 - chroma)}" xChannelSelector="R" yChannelSelector="G" result="d1"/>
      <feColorMatrix in="d1" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cr"/>
      <feDisplacementMap in="b" in2="map" scale="${S}" xChannelSelector="R" yChannelSelector="G" result="d2"/>
      <feColorMatrix in="d2" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cg"/>
      <feDisplacementMap in="b" in2="map" scale="${S * (1 + chroma)}" xChannelSelector="R" yChannelSelector="G" result="d3"/>
      <feColorMatrix in="d3" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="cb"/>
      <feBlend in="cr" in2="cg" mode="screen" result="rg"/>
      <feBlend in="rg" in2="cb" mode="screen" result="d"/>` : `
      <feDisplacementMap in="b" in2="map" scale="${S}" xChannelSelector="R" yChannelSelector="G" result="d0"/>
      <feGaussianBlur in="d0" stdDeviation=".75" result="db"/>
      <feColorMatrix in="map" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="band"/>
      <feComposite in="db" in2="band" operator="in" result="e"/>
      <feComposite in="d0" in2="band" operator="out" result="c"/>
      <feComposite in="e" in2="c" operator="arithmetic" k2="1" k3="1" result="d"/>`}
      <feColorMatrix in="d" type="saturate" values="${opts.dome ? 1.25 : 1.6}"/>`;
      /* 浏览器挪画面是"一格一格取点"的，边上折射那一圈会出锯齿；只在那一圈再柔化一点点，中间保持清楚 */
    defs().appendChild(f);
  }
  return key;
}

/** React 用法：尺寸变了自动重新生成。 */
export function useGlass(ref, id, radius, blur, deps = [], opts) {
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    glassify(el, id, radius, blur, opts);
    const ro = new ResizeObserver(() => glassify(el, id, radius, blur, opts));
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** 弹簧（半隐式欧拉，每帧 4 小步）：set 动画到目标，jump 直接到位，tune 改软硬。 */
export function spring(v, onUpdate, k = 420, c = 32) {
  let x = v, vel = 0, target = v, raf = 0, last = 0;
  function step(t) {
    const dt = Math.min(.032, (t - last) / 1000 || .016); last = t;
    for (let n = 0; n < 4; n++) { const h = dt / 4, a = -k * (x - target) - c * vel; vel += a * h; x += vel * h; }
    onUpdate(x, vel);
    if (Math.abs(vel) > .01 || Math.abs(x - target) > .01) raf = requestAnimationFrame(step);
    else { x = target; vel = 0; onUpdate(x, 0); raf = 0; }
  }
  return {
    set(t) { target = t; if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } },
    jump(t) { cancelAnimationFrame(raf); raf = 0; x = target = t; vel = 0; onUpdate(x, 0); },
    tune(nk, nc) { k = nk; c = nc; },
    /* 给一个初速度（像手指把它甩出去）：Apple 的菜单是"一下子弹开"再慢慢停稳，不是从静止慢慢加速 */
    kick(v0) { vel = v0; if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } },
    get value() { return x; },
  };
}
