// 液态玻璃组件：按钮、开关、滑块、搜索框、从按钮长出来的菜单/弹出框、底部面板。
// 玻璃全部用 glass.js 那一套（和导航水珠同一种）；动作全部用弹簧。
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { glassify, prewarm, spring, useGlass } from './glass';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const snap = (arr, v) => arr.reduce((b, x) => Math.abs(x - v) < Math.abs(b - v) ? x : b, arr[0]);
const range = (a, b, s) => { const r = []; for (let v = a; v <= b; v += s) r.push(v); return r; };
const SQ = { sq: true };
/* 按住多久才算"长按"：单击只滑过去，不鼓成水珠 */
export const HOLD = 120;
/* 按钮和展开的浮层用同一种玻璃：同样的模糊、同样的底色 */
const BLUR = 2.5, GLASS_CSS = `blur(var(--pblur, 8px)) saturate(1.6) brightness(var(--lum, 1))`;   // 菜单、面板的模糊跟着透明度滑块走
/* 浮层挂到窗口最外层（.win），坐标都按窗口算，也不会被卡片裁掉 */
function useWinHost(ref) {
  const [host, setHost] = useState(null);
  useLayoutEffect(() => { setHost(ref.current?.closest('.win') || document.body); }, [ref]);
  return host;
}
const rectIn = (el, host) => { const a = el.getBoundingClientRect(), b = host.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };

/* ---------- 按钮：按下鼓起；按住往四周拉，会朝那个方向轻轻拉长、另一边轻轻变扁（一点点，不浮夸），松手弹回 ---------- */
/* 按下手感（按钮、搜索框共用）：
   - 按下：轻轻鼓起 6%，带一下很小的回弹（Apple："scales and bounces"）；手指下面亮起来，亮光跟着手指走，松手慢慢退掉；
   - 按住往四周拉：只跟着挪一点点（最多 1.2 像素）、沿拉的方向拉长不到 1%，越拉越拉不动——是"有点弹性"，不是软果冻；
   - capture：按下后指针被它"抓住"（按钮用）；搜索框里要能选字，所以不抓。 */
export const LONG = 600;                  // 按住超过这么久再松手，算"长按"，按钮不执行
function usePress(ref, { scale = 1.06, hover = 1.02, capture = true, disabled } = {}) {
  const down = useRef(null), over = useRef(false);
  const sp = useMemo(() => {
    const st = { s: 1, x: 0, y: 0, ex: 0, ey: 0 };
    const paint = () => {
      const el = ref.current; if (!el) return;
      const e = Math.hypot(st.ex, st.ey), th = Math.atan2(st.ey, st.ex), t = `translate(${st.x.toFixed(2)}px, ${st.y.toFixed(2)}px)`;
      /* 沿拉的方向拉长 e，垂直方向收 0.6e（体积差不多不变） */
      el.style.transform = e > 1e-4
        ? `${t} rotate(${th.toFixed(4)}rad) scale(${(st.s * (1 + e)).toFixed(4)}, ${(st.s * (1 - e * .6)).toFixed(4)}) rotate(${(-th).toFixed(4)}rad)`
        : `${t} scale(${st.s.toFixed(4)})`;
    };
    const mk = (v, key, k, c) => spring(v, n => { st[key] = n; paint(); }, k, c);
    return { s: mk(1, 's', 600, 30), x: mk(0, 'x', 900, 48), y: mk(0, 'y', 900, 48), ex: mk(0, 'ex', 900, 48), ey: mk(0, 'ey', 900, 48) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const light = e => { const el = ref.current, r = el.getBoundingClientRect(), k = el.offsetWidth / r.width || 1;
    el.style.setProperty('--mx', ((e.clientX - r.left) * k).toFixed(1) + 'px'); el.style.setProperty('--my', ((e.clientY - r.top) * k).toFixed(1) + 'px'); };
  const release = () => {
    down.current = null; sp.s.set(over.current ? hover : 1);
    sp.x.set(0); sp.y.set(0); sp.ex.set(0); sp.ey.set(0);
    const el = ref.current; if (el) { el.style.setProperty('--press', 0); delete el.dataset.down; }
  };
  const handlers = {
    onPointerEnter: () => { over.current = true; if (!disabled && !down.current) sp.s.set(hover); },
    onPointerLeave: () => { over.current = false; if (!down.current) sp.s.set(1); else if (!capture) release(); },
    onPointerDown: e => {
      if (disabled || e.button !== 0) return false;
      if (capture) try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 模拟事件 */ }
      down.current = { x: e.clientX, y: e.clientY, t: performance.now() };
      sp.s.tune(600, 30); sp.s.set(scale); light(e);
      ref.current.style.setProperty('--press', 1); ref.current.dataset.down = '';
      return true;
    },
    onPointerMove: e => {
      const d = down.current; if (!d) return false;
      light(e);
      const dx = e.clientX - d.x, dy = e.clientY - d.y, len = Math.hypot(dx, dy); if (len < .5) return true;
      const ux = dx / len, uy = dy / len, pull = 1.2 * Math.tanh(len / 40), str = .008 * Math.tanh(len / 60);
      sp.x.set(ux * pull); sp.y.set(uy * pull); sp.ex.set(ux * str); sp.ey.set(uy * str);
      return true;
    },
  };
  return { handlers, down, release };
}

/* 按钮：只有"点一下"才执行——在按钮上按下、在按钮上松开，而且没按太久。按住滑出按钮再松手、或者按住超过 0.6 秒，都不算。 */
export function KButton({ variant = 'plain', small, className = '', style, children, onClick, disabled, elRef, onPress, onDrag, onRelease, ...rest }) {
  const own = useRef(null), ref = elRef || own, cancel = useRef(false);
  useGlass(ref, small ? 'lg-kbs' : 'lg-kb', null, BLUR, [children]);
  const { handlers: h, down, release } = usePress(ref, { disabled });
  const up = e => {
    const d = down.current;
    if (d && e.type === 'pointerup') {
      const r = ref.current.getBoundingClientRect(), inside = e.clientX >= r.left - 2 && e.clientX <= r.right + 2 && e.clientY >= r.top - 2 && e.clientY <= r.bottom + 2;
      const held = performance.now() - d.t;
      cancel.current = !inside || held > LONG;
      onRelease?.(e, { inside, held });
    } else cancel.current = true;
    release();
  };
  const cls = { plain: '', blue: ' tint', red: ' stop' }[variant] || '';
  return (
    <button ref={ref} className={`glass kit kbtn${small ? ' sm' : ''}${cls} ${className}`} style={style} disabled={disabled} {...rest}
      onClick={e => { if (cancel.current) { cancel.current = false; return; } onClick?.(e); }}
      onPointerEnter={h.onPointerEnter} onPointerLeave={h.onPointerLeave}
      onPointerDown={e => { cancel.current = false; if (h.onPointerDown(e)) onPress?.(e); }}
      onPointerMove={e => { if (h.onPointerMove(e)) onDrag?.(e); }}
      onPointerUp={up} onPointerCancel={up}>
      {children}
    </button>
  );
}

/* ---------- 圆钮水珠（开关、滑块共用）：平时白色胶囊 38×24，按住或拖动时鼓成 64×42 的透明水珠，边上带彩虹色散 ---------- */
/* 两种圆钮：开关的（iOS 26：白钮 37×24，按住鼓成 52×36）和滑块的（小一号：28×18，按住 38×26） */
const mkKnob = (id, w, h, W, H, ap) => ({ id, w, h, W, H, ws: range(w - 1 - (w - 1) % 2, W + 18, 2), hs: range(h - 2, H, 2),
  opt: { apple: { oval: .5, soft: .8, h0: h, h1: H, ...ap } }, warm: false });
const KNOB = mkKnob('lg-knob', 39, 24, 54, 36, { band: 9, amount: 8, disp: 2.4, dband: 12 });
const SKNOB = mkKnob('lg-sknob', 28, 18, 38, 26, { band: 7, amount: 6, disp: 1.8, dband: 9 });
function warmKnob(K) {
  if (K.warm) return; K.warm = true;
  prewarm(K.id, K.hs.flatMap(h => K.ws.map(w => [w, h])), null, 0, K.opt);
}
/* lift：鼓起程度 0~1；stretch：跑得快时横向拉长一点，像水。返回这一帧水珠的实际宽高 */
function useKnob(K = KNOB) {
  const lens = useRef(null), rim = useRef(null), white = useRef(null), g = useRef({ w: 0, h: 0 });
  useEffect(() => warmKnob(K), [K]);
  const paint = (cx, cy, lift, stretch = 0) => {
    const el = lens.current; if (!el) return { Wd: 0, Ht: 0, lv: 0 };
    const lv = clamp(lift * 2.2, 0, 1);
    const Wd = K.w + (K.W - K.w) * lift + stretch, Ht = K.h + (K.H - K.h) * lift - stretch * .25;
    const w = snap(K.ws, Wd), h = snap(K.hs, Ht), els = [el, rim.current, white.current];
    if (w !== g.current.w || h !== g.current.h) {
      g.current = { w, h };
      els.forEach(e => { e.style.width = w + 'px'; e.style.height = h + 'px'; });
      el.style.clipPath = `inset(0 round ${h / 2}px)`; el.style.borderRadius = h / 2 + 'px';   // 背后折射只认圆角，不认 clip-path：不设圆角会露出方形的一块
      glassify(el, K.id, null, 0, K.opt);
    }
    const t = `translate(${(cx - w / 2).toFixed(2)}px, ${(cy - h / 2).toFixed(2)}px) scale(${(Wd / w).toFixed(4)}, ${(Ht / h).toFixed(4)})`;
    els.forEach(e => { e.style.transform = t; });
    el.style.visibility = lv > .01 ? 'visible' : 'hidden';
    rim.current.style.opacity = lv.toFixed(3);
    white.current.style.opacity = (1 - lv).toFixed(3);
    return { Wd, Ht, lv };
  };
  const parts = <>
    <span ref={lens} className="glass klens" aria-hidden="true" />
    <span ref={white} className="kwhite" aria-hidden="true" />
    <span ref={rim} className="krim" aria-hidden="true" />
  </>;
  return { paint, parts };
}
/* 按下以后：拖动或按满 HOLD 毫秒才鼓起来；单击不鼓 */
function holdToLift(st, sp) {
  return {
    start() { clearTimeout(st.holdT); st.holdT = setTimeout(() => this.lift(), HOLD); },
    lift() { const d = st.down; if (!d || d.lifted) return; d.lifted = true; clearTimeout(st.holdT); sp.lift.tune(420, 22); sp.lift.set(1); },
    end(d, delay) { clearTimeout(st.holdT); if (d.lifted) setTimeout(() => { sp.lift.tune(300, 17); sp.lift.set(0); }, delay); },
    /* 点一下（没按住）：和 Apple 一样一气呵成——圆钮先微微鼓起、变透明，边滑边过去，到位前落回白钮。比按住时小、快 */
    pulse() { clearTimeout(st.pulseT); sp.lift.tune(700, 36); sp.lift.set(.55); st.pulseT = setTimeout(() => { sp.lift.tune(260, 19); sp.lift.set(0); }, 210); },
  };
}

/* ---------- 开关：单击直接滑过去；按住或拖动时圆钮变成水珠 ---------- */
const TW = 63, TH = 28, X0 = 2 + KNOB.w / 2, X1 = TW - 2 - KNOB.w / 2;
export function KSwitch({ on, onChange, label, disabled }) {
  const box = useRef(null), knob = useKnob();
  const st = useRef({ x: on ? X1 : X0, v: 0, lift: 0, down: null });
  const sp = useMemo(() => {
    const paint = () => {
      const s = st.current;
      knob.paint(s.x, TH / 2, s.lift, s.lift > .01 ? Math.min(8, Math.abs(s.v) / 160) : 0);
      box.current?.style.setProperty('--f', clamp((s.x - X0) / (X1 - X0), 0, 1).toFixed(3));   // 轨道颜色跟着圆钮走
    };
    return { paint, x: spring(st.current.x, (x, v) => { st.current.x = x; st.current.v = v; paint(); }, 520, 30), lift: spring(0, x => { st.current.lift = x; paint(); }, 420, 22) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const hold = useMemo(() => holdToLift(st.current, sp), [sp]);
  useLayoutEffect(() => { sp.paint(); }, [sp]);
  useEffect(() => { if (!st.current.down && !st.current.slideT) { sp.x.tune(420, 30); sp.x.set(on ? X1 : X0); } st.current.slideT = 0; }, [on, sp]);
  const end = () => {
    const d = st.current.down; if (!d) return;
    st.current.down = null;
    const next = d.moved ? st.current.x > (X0 + X1) / 2 : !on;
    const tap = !d.lifted && next !== on;
    sp.x.tune(420, 30);
    if (tap) { hold.pulse(); clearTimeout(st.current.slideT); st.current.slideT = setTimeout(() => sp.x.set(next ? X1 : X0), 50); }   // 先鼓起来一点，紧接着滑
    else sp.x.set(next ? X1 : X0);
    hold.end(d, d.moved ? 60 : 120);
    if (next !== on) onChange(next);
  };
  return (
    <button ref={box} className="kit ksw" role="switch" aria-checked={on} aria-label={label} disabled={disabled}
      onClick={e => { if (e.detail === 0) onChange(!on); }}
      onPointerDown={e => {
        if (disabled || e.button !== 0) return;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 模拟事件 */ }
        st.current.down = { x0: e.clientX, kx: st.current.x, moved: false, lifted: false };
        hold.start();
      }}
      onPointerMove={e => {
        const d = st.current.down; if (!d) return;
        const dx = e.clientX - d.x0; if (Math.abs(dx) > 3) { d.moved = true; hold.lift(); }
        if (!d.moved) return;
        const x = d.kx + dx, over = x < X0 ? x - X0 : x > X1 ? x - X1 : 0;     // 拉过头时有阻力
        sp.x.tune(900, 52); sp.x.set(clamp(x, X0, X1) + 4 * Math.tanh(over / 14));
      }}
      onPointerUp={end} onPointerCancel={end}>
      {knob.parts}
    </button>
  );
}

/* ---------- 滑块：单击轨道直接滑过去；按住或拖动时圆钮变成水珠，
   透过水珠看到的轨道被放大（Apple 是 1.16 倍左右，这里轨道很细，放大到 1.3 倍才看得出来），边上带彩虹色散 ---------- */
export function KSlider({ value, onChange, min = 0, max = 100, width = 280, label }) {
  const box = useRef(null), track = useRef(null), fill = useRef(null), magw = useRef(null), magi = useRef(null), fill2 = useRef(null), knob = useKnob(SKNOB);
  const A = SKNOB.w / 2, B = width - SKNOB.w / 2, H = 38;
  const toX = v => A + (B - A) * (v - min) / (max - min), toV = x => Math.round(min + (max - min) * clamp((x - A) / (B - A), 0, 1));
  const st = useRef({ x: toX(value), v: 0, lift: 0, down: null });
  const sp = useMemo(() => {
    const paint = () => {
      const s = st.current, cy = H / 2;
      const { Wd, Ht, lv } = knob.paint(s.x, cy, s.lift, s.lift > .01 ? Math.min(7, Math.abs(s.v) / 180) : 0);
      const fw = Math.max(0, s.x).toFixed(2) + 'px';
      if (fill.current) fill.current.style.width = fw;
      if (fill2.current) fill2.current.style.width = fw;
      const mw = magw.current, mi = magi.current, tr = track.current; if (!mw || !mi || !tr) return;
      if (lv > .01) {
        /* 放大的那份轨道只在水珠范围里显示；原来的轨道在水珠下面让开，免得叠两层 */
        const l = s.x - Wd / 2, r = s.x + Wd / 2;
        mw.style.visibility = 'visible'; mw.style.opacity = lv.toFixed(3);
        mw.style.clipPath = `inset(${Math.max(0, cy - Ht / 2).toFixed(1)}px ${Math.max(0, width - r).toFixed(1)}px ${Math.max(0, H - cy - Ht / 2).toFixed(1)}px ${Math.max(0, l).toFixed(1)}px round ${(Ht / 2).toFixed(1)}px)`;
        mi.style.transformOrigin = `${s.x.toFixed(2)}px ${cy}px`; mi.style.transform = `scale(${(1 + .25 * s.lift).toFixed(4)})`;
        const a = `rgba(0,0,0,${(1 - lv).toFixed(3)})`, m = `linear-gradient(90deg, #000 ${(l + 1).toFixed(1)}px, ${a} ${(l + 1).toFixed(1)}px, ${a} ${(r - 1).toFixed(1)}px, #000 ${(r - 1).toFixed(1)}px)`;
        tr.style.maskImage = tr.style.webkitMaskImage = m;
      } else { mw.style.visibility = 'hidden'; tr.style.maskImage = tr.style.webkitMaskImage = 'none'; }
    };
    return { paint, x: spring(st.current.x, (x, v) => { st.current.x = x; st.current.v = v; paint(); }, 600, 40), lift: spring(0, x => { st.current.lift = x; paint(); }, 420, 22) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const hold = useMemo(() => holdToLift(st.current, sp), [sp]);
  useLayoutEffect(() => { sp.paint(); }, [sp]);
  useEffect(() => { if (!st.current.down) sp.x.set(toX(value)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [value, sp]);
  const xIn = e => e.clientX - box.current.getBoundingClientRect().left;
  const end = () => {
    const d = st.current.down; if (!d) return;
    st.current.down = null;
    hold.end(d, 40);
  };
  return (
    <div ref={box} className="kit kslider" style={{ width }} role="slider" aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} tabIndex={0}
      onKeyDown={e => { const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0; if (d) { e.preventDefault(); onChange(clamp(value + d * Math.max(1, (max - min) / 20), min, max)); } }}
      onPointerDown={e => {
        if (e.button !== 0) return;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 模拟事件 */ }
        const x = xIn(e), onKnob = Math.abs(x - st.current.x) < SKNOB.w / 2 + 6;
        st.current.down = { x0: x, off: onKnob ? st.current.x - x : 0, moved: false, lifted: false };
        hold.start();
        if (!onKnob) { sp.x.tune(420, 30); sp.x.set(clamp(x, A, B)); onChange(toV(x)); }   // 单击轨道：圆钮直接滑过去
      }}
      onPointerMove={e => {
        const d = st.current.down; if (!d) return;
        const x = xIn(e);
        if (!d.moved && Math.abs(x - d.x0) > 3) { d.moved = true; hold.lift(); }
        if (!d.moved) return;
        sp.x.tune(1200, 64); sp.x.set(clamp(x + d.off, A, B));
        const v = toV(x + d.off); if (v !== value) onChange(v);
      }}
      onPointerUp={end} onPointerCancel={end}>
      <span ref={track} className="ktrack"><span ref={fill} className="kfill" /></span>
      <span ref={magw} className="kmagw" aria-hidden="true"><span ref={magi} className="kmagi"><span className="ktrack"><span ref={fill2} className="kfill" /></span></span></span>
      {knob.parts}
    </div>
  );
}

/* ---------- 搜索框：玻璃胶囊，点进去边线变亮、轻轻弹一下 ---------- */
export function KSearch({ value, onChange, placeholder = '搜索', width = 260, autoFocus, flat }) {
  const ref = useRef(null);
  useGlass(flat ? { current: null } : ref, 'lg-ksearch', null, 6, [width]);   // flat：放在面板里时只是一块浅色底，不折射（Apple 面板里的搜索框也是这样）
  const { handlers: h, release } = usePress(ref, { scale: 1.03, hover: 1.01, capture: false });
  return (
    <label ref={ref} className={`glass kit ksearch${flat ? ' flat' : ''}`} style={{ width }} onPointerEnter={h.onPointerEnter} onPointerLeave={h.onPointerLeave}
      onPointerDown={h.onPointerDown} onPointerMove={h.onPointerMove} onPointerUp={release} onPointerCancel={release}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="6" cy="6" r="4.6" stroke="currentColor" strokeWidth="1.6" fill="none" /><path d="M9.5 9.5L13 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      <input value={value} placeholder={placeholder} autoFocus={autoFocus} onChange={e => onChange(e.target.value)}
      />
      {value ? <button className="kclear" aria-label="清除" onClick={e => { e.preventDefault(); onChange(''); }}>
        <svg width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="8" fill="rgba(235,235,245,.36)" /><path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="#1c1c1e" strokeWidth="1.5" strokeLinecap="round" /></svg>
      </button> : null}
    </label>
  );
}

/* ---------- 从按钮长出来的浮层（下拉菜单、弹出框都用它） ----------
   按 Apple 的说法（WWDC25「Meet Liquid Glass」「Build a UIKit app with the new design」）：
   - 按钮本身"变成"浮层（the button morphs into the overlay），一下子弹开（pops open），内容留在手指点的地方；
   - 不是淡入淡出，而是玻璃"显形"：内容从一点模糊、略小，变成清楚、正常大小；
   - 浮层越大，玻璃越厚：阴影更深。
   弹簧按 Apple 的写法（时长 + 回弹，WWDC23「Animate with springs」），打开时带初速度，所以是"先快后慢"的非线性，不是匀速放大；
   任何时候都能反向：弹簧带着当时的速度掉头，不会跳。
   trigger：'tap' 点一下打开（弹出框）；'press' 一按下就打开（下拉菜单，Apple 的 showsMenuAsPrimaryAction），
            不松手直接滑到选项上松开就选中；'hold' 点一下执行 onAction，按住 0.45 秒才弹出菜单（像 Safari 的标签页按钮）。 */
/* Apple 弹簧：时长 d 秒、回弹 b（0 = 不回弹，0.15 利落，0.3 明显有弹性）→ 劲度、阻尼（质量 1） */
const aspring = (d, b = 0) => [(2 * Math.PI / d) ** 2, b >= 0 ? 4 * Math.PI * (1 - b) / d : 4 * Math.PI / (d * (1 + b))];
// 参照开发者对真机 iOS 的逐帧拆解：打开 ω≈17 阻尼≈0.76（约 420ms 停稳），收起 ω≈18 阻尼≈0.86（约 280ms 收完）
const OPEN_X = aspring(.37, .24), OPEN_Y = aspring(.40, .22), CLOSE_X = aspring(.35, .14), CLOSE_Y = aspring(.29, .1);
const KICK_X = 8, KICK_Y = 6;   // 打开时的初速度：按拆解的真机曲线（33ms 走到约 37%、133ms 到 90%、之后轻轻冲过 2.5% 再回来）；纵向略慢半拍
export const HOLD_MENU = 450;
/* 下拉菜单：按下后按钮先鼓一下，停这么一小会儿再弹开（Apple 也有这一点点间隔，太快会显得"啪"一下） */
export const POP_DELAY = 80;             // 'hold' 模式：按住多久弹出菜单
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export function KMorph({ label, width, align = 'left', radius = 24, children, className = '', trigger = 'tap', onAction, variant }) {
  const trig = useRef(null), layer = useRef(null), inner = useRef(null), body = useRef(null), lab = useRef(null);
  const host = useWinHost(trig);
  const [open, setOpen] = useState(false);
  const g = useRef(null), want = useRef(false), tH = useRef(0), openedAt = useRef(0), press = useRef(null), pass = useRef(false), popT = useRef(0);
  const sp = useMemo(() => {
    const st = { qx: 0, qy: 0, vx: 0, vy: 0 };
    const paint = () => {
      const G = g.current, L = layer.current; if (!G || !L) return;
      const { qx, qy } = st, cx = Math.max(0, qx), cy = Math.max(0, qy), m = clamp(Math.min(qx, qy), 0, 1);
      /* 挤压：往下长得快时稍微变窄，横向冲得快时稍微变矮（体积差不多不变，像液体），最多几个百分点 */
      const sqW = 1 - .014 * clamp(st.vy, -3.5, 3.5) * clamp(cy * 4, 0, 1), sqH = 1 - .01 * clamp(st.vx, -3.5, 3.5) * clamp(cx * 4, 0, 1);
      const W = (G.f.w + (G.t.w - G.f.w) * cx) * sqW, Hh = (G.f.h + (G.t.h - G.f.h) * cy) * sqH;
      const X = G.f.x + (G.t.x - G.f.x) * cx + (G.a.x > G.t.x + G.t.w / 2 ? (G.f.w + (G.t.w - G.f.w) * cx) - W : 0);   // 靠右展开时，挤压从左边收
      const Y = G.f.y + (G.t.y - G.f.y) * cy;
      /* 圆角：前一段还保持胶囊（像按钮鼓起来），过半以后才变成浮层的圆角 */
      const rm = smooth((m - .15) / .7), rr = Math.min(G.f.h / 2 + (radius * 1.528 - G.f.h / 2) * rm, Hh / 2);   // Apple 连续圆角：写成 1.528 倍 + superellipse(1.7)
      Object.assign(L.style, { left: X + 'px', top: Y + 'px', width: W + 'px', height: Hh + 'px', borderRadius: rr + 'px' });
      L.style.setProperty('corner-shape', `superellipse(${(1 + .7 * rm).toFixed(3)})`);   // 1 = 胶囊的普通圆 → 1.7 = Apple 连续圆角
      L.style.setProperty('--p', clamp(qy, 0, 1).toFixed(3));
      /* 内容"显形"：从按钮那一角、略小（0.94）、带一点模糊，变清楚；停稳后完全不加滤镜，字是锐的 */
      const ic = inner.current, rev = smooth((m - .22) / .5), sc = .94 + .06 * smooth(m);
      ic.style.left = G.t.x - X + 'px'; ic.style.top = G.t.y - Y + 'px';
      ic.style.transformOrigin = `${G.a.x - G.t.x}px ${G.a.y - G.t.y}px`;
      ic.style.transform = sc > .9995 ? '' : `scale(${sc.toFixed(4)})`;
      body.current.style.opacity = rev.toFixed(3);
      body.current.style.filter = rev > .995 ? '' : `blur(${(4 * (1 - rev)).toFixed(2)}px)`;
      lab.current.style.left = G.f.x - X + 'px'; lab.current.style.top = G.f.y - Y + 'px';
      const lv = clamp(1 - Math.max(qx, qy) / .4, 0, 1);   // 收回途中按钮上的字早一点回来，中间不会只剩一块空玻璃
      lab.current.style.opacity = lv.toFixed(3);
      lab.current.style.filter = lv > .995 || lv < .005 ? '' : `blur(${(3 * (1 - lv)).toFixed(2)}px)`;
      /* 收回时缩到和按钮只差一两像素就交还给按钮 */
      const shown = want.current || Math.max(qx, qy) > .02;
      L.style.visibility = shown ? 'visible' : 'hidden';
      L.style.pointerEvents = want.current ? '' : 'none';                                   // 收的途中点下去，点到的是按钮本身（可以马上再展开）
      if (trig.current) trig.current.style.opacity = shown ? 0 : 1;
    };
    return { st,
      x: spring(0, (v, vel) => { st.qx = v; st.vx = vel; paint(); }, ...OPEN_X),
      y: spring(0, (v, vel) => { st.qy = v; st.vy = vel; paint(); }, ...OPEN_Y) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [radius]);
  useLayoutEffect(() => {
    if (!host || !inner.current) return;
    tH.current = inner.current.offsetHeight;
  }, [host, radius, width]);

  /* 按钮的位置按它"没被按下、没被拉动"时的大小算（按下时会放大 8%，不能拿那个当起点，否则收回时对不上） */
  const place = () => {
    const el = trig.current, b = el.getBoundingClientRect(), hb = host.getBoundingClientRect();
    const f = { x: b.left + b.width / 2 - el.offsetWidth / 2 - hb.left, y: b.top + b.height / 2 - el.offsetHeight / 2 - hb.top, w: el.offsetWidth, h: el.offsetHeight };
    const Wd = width, Hd = inner.current.offsetHeight || tH.current, HW = host.clientWidth, HH = host.clientHeight;
    let x = align === 'right' ? f.x + f.w - Wd : f.x, y = f.y;
    x = clamp(x, 12, HW - 12 - Wd); y = clamp(y, 12, HH - 12 - Hd);
    const a = { x: align === 'right' ? f.x + f.w : f.x, y: f.y };
    g.current = { f, t: { x, y, w: Wd, h: Hd }, a: { x: clamp(a.x, x, x + Wd), y: clamp(a.y, y, y + Hd) } };
    lab.current.style.width = f.w + 'px'; lab.current.style.height = f.h + 'px';
  };
  const show = () => {
    const fresh = Math.max(sp.st.qx, sp.st.qy) <= .02;                                      // 完全收好了才重新量位置；收到一半就直接掉头
    if (fresh) { place(); sp.x.jump(0); sp.y.jump(0); }
    layer.current.dataset.fresh = ''; openedAt.current = performance.now(); want.current = true; setOpen(true);
    sp.x.tune(...OPEN_X); sp.y.tune(...OPEN_Y); sp.x.set(1); sp.y.set(1);
    if (fresh) { sp.x.kick(KICK_X); sp.y.kick(KICK_Y); }                                    // 一下子弹开
  };
  const hide = () => { if (!want.current) return; want.current = false; setOpen(false); hot(null);
    sp.y.tune(...CLOSE_Y); sp.x.tune(...CLOSE_X); sp.x.set(0); sp.y.set(0); };   // 收起：不回弹，先往上收、再横向缩回按钮
  useEffect(() => {
    if (!open) return;
    const away = e => { if (!layer.current?.contains(e.target) && !trig.current?.contains(e.target)) hide(); };
    const esc = e => { if (e.key === 'Escape') hide(); };
    addEventListener('pointerdown', away, true); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', away, true); removeEventListener('keydown', esc); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /* 按住不放、滑到选项上：那一项高亮；在选项上松手 = 选中它 */
  const hot = el => {
    const L = layer.current; if (!L) return;
    L.querySelectorAll('[data-hot]').forEach(x => { if (x !== el) delete x.dataset.hot; });
    if (el) { el.dataset.hot = ''; delete L.dataset.fresh; }
  };
  const pickAt = e => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.it, button');
    return el && layer.current?.contains(el) ? el : null;
  };
  const onPress = e => {
    if (trigger === 'press') { press.current = { x: e.clientX, y: e.clientY }; if (want.current) { press.current = null; hide(); } else { clearTimeout(popT.current); popT.current = setTimeout(show, POP_DELAY); } }
    if (trigger === 'hold') {
      const p = press.current = { x: e.clientX, y: e.clientY, opened: false };
      p.t = setTimeout(() => { p.opened = true; show(); }, HOLD_MENU);
    }
  };
  const onDrag = e => {
    const p = press.current; if (!p) return;
    if (trigger === 'hold' && !p.opened) { if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) { clearTimeout(p.t); press.current = null; } return; }
    if (!want.current) return;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return;          // 没滑动 = 只是点了一下：松手不选，菜单留着
    p.moved = true; layer.current.dataset.drag = '';
    hot(pickAt(e));
  };
  const onRelease = (e, info) => {
    const p = press.current; press.current = null; if (!p) return;
    if (trigger === 'hold' && !p.opened) { clearTimeout(p.t); if (info?.inside !== false) onAction?.(); return; }
    delete layer.current?.dataset.drag;
    const el = want.current && p.moved ? pickAt(e) : null;
    hot(null);
    if (el) { pass.current = true; el.click(); pass.current = false; }
  };

  return <>
    <KButton elRef={trig} className={className} variant={variant} aria-haspopup="true" aria-expanded={open}
      onPress={onPress} onDrag={onDrag} onRelease={onRelease}
      onClick={() => { if (trigger === 'tap') (want.current ? hide() : show()); }}>
      <span className="ktrig">{label}</span>
    </KButton>
    {host ? createPortal(
      <div ref={layer} className="glass kit kmorph" style={{ visibility: 'hidden', backdropFilter: GLASS_CSS }} role="dialog"
        onClickCapture={e => { if (!pass.current && performance.now() - openedAt.current < 250) { e.stopPropagation(); e.preventDefault(); } }}   /* 刚展开的一瞬间不接受点选：双击按钮时第二下不会误点到第一项 */
        onPointerMove={e => { if (e.movementX || e.movementY) delete layer.current.dataset.fresh; }}>
        <div ref={lab} className="kmlab" aria-hidden="true">{label}</div>
        <div ref={inner} className="kmin" style={{ width, '--r': radius + 'px' }}><div ref={body}>{children(hide)}</div></div>
      </div>, host) : null}
  </>;
}

/* 下拉菜单：KMorph + 一列选项（当前值打勾，指着的那项蓝色高亮）。选项圆角 = 外框圆角 − 内边距（和外框同心）。
   默认一按下就展开（trigger 'press'）；也可以 'hold'：点一下执行 onAction，按住才出菜单 */
const tick = <svg width="12" height="10" viewBox="0 0 12 10"><path d="M1.2 5.2l3.3 3.3L10.8 1.6" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const chev = <svg width="9" height="12" viewBox="0 0 9 12" aria-hidden="true"><path d="M1.5 4.2L4.5 1.5l3 2.7M1.5 7.8l3 2.7 3-2.7" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>;
export function KMenu({ title, value, options, onPick, width = 220, align, trigger = 'press', onAction, label, variant }) {
  const name = (options.find(o => o[0] === value) || [value, value])[1];
  return (
    <KMorph width={width} align={align} trigger={trigger} onAction={onAction} variant={variant}
      label={label ?? <>{title ? <span className="kmt">{title}</span> : null}{name}{chev}</>}>
      {close => <div className="kmenu" role="menu">
        {options.map(([v, l]) => (
          <button key={v} className="it" role="menuitemradio" aria-checked={v === value} onClick={() => { onPick(v); close(); }}>
            <span className="ck">{v === value ? tick : null}</span><span>{l}</span>
          </button>
        ))}
      </div>}
    </KMorph>
  );
}

/* ---------- 面板（启动参数这类）：照 Apple iOS 26 的做法（WWDC25「Build a SwiftUI app with the new design」）----------
   1. 从点的那个按钮里长出来（和菜单同一套变形弹簧），不是从窗口底部升上来；
   2. 打开是半高：四周和窗口边留一圈空，玻璃背景，大的连续圆角；
   3. 抓住上面的横条（或标题那一行）往上拉到全高：玻璃慢慢变成不透明，贴到窗口两边和底边；
   4. 往下拖过一段、或往下一甩，就缩回原来的按钮里；点外面、按 Esc、点"完成"也一样。
   from：触发它的按钮（ref）；label：按钮上的字（缩回时在玻璃里淡回来） */
const SHEET_D = aspring(.48, .14), SHEET_OFF = aspring(.42, .12);
export function KSheet({ open, onClose, children, from, label, width = 680, height = 400, radius = 34 }) {
  const anchor = useRef(null), layer = useRef(null), inner = useRef(null), body = useRef(null), lab = useRef(null), scrim = useRef(null);
  const host = useWinHost(anchor);
  const g = useRef(null), want = useRef(false), drag = useRef(null);
  const sp = useMemo(() => {
    const st = { qx: 0, qy: 0, vx: 0, vy: 0, d: 0, off: 0 };
    const lerp = (a, b, t) => a + (b - a) * t;
    const paint = () => {
      const G = g.current, L = layer.current; if (!G || !L) return;
      const { qx, qy } = st, cx = Math.max(0, qx), cy = Math.max(0, qy), m = clamp(Math.min(qx, qy), 0, 1);
      const dd = clamp(st.d, 0, 1), over = st.d > 1 ? (st.d - 1) * (G.L.h - G.M.h) : 0;    // 拉过全高：顶边再往上一点点（有阻力）
      const T = { x: lerp(G.M.x, G.L.x, dd), y: lerp(G.M.y, G.L.y, dd) + st.off - over, w: lerp(G.M.w, G.L.w, dd), h: lerp(G.M.h, G.L.h, dd) + over };
      const B = G.B, X = lerp(B.x, T.x, cx), W = lerp(B.w, T.w, cx), Y = lerp(B.y, T.y, cy), H = lerp(B.h, T.h, cy);
      /* 圆角：先保持按钮的胶囊，过半后变成面板的连续圆角；拉到全高时底下两个角变直（贴到窗口底边） */
      const rm = smooth((m - .15) / .7), R = radius * 1.528, top = Math.min(lerp(B.h / 2, R, rm), H / 2), bot = Math.min(lerp(B.h / 2, R * (1 - dd), rm), H / 2);
      Object.assign(L.style, { left: X + 'px', top: Y + 'px', width: W + 'px', height: H + 'px', borderRadius: `${top}px ${top}px ${bot}px ${bot}px` });
      L.style.setProperty('corner-shape', `superellipse(${(1 + .7 * rm).toFixed(3)})`);
      /* 半高是透明玻璃；拉到全高慢慢变成不透明（Apple："becoming opaque and anchoring to the edge"） */
      L.style.setProperty('background', `color-mix(in srgb, var(--solid) ${(dd * dd * 100).toFixed(2)}%, rgb(var(--g) / var(--ta)))`, 'important');   // 拉到全高时变成实色
      L.style.setProperty('--p', m.toFixed(3));
      /* 内容：按最终位置排好，从按钮那里略小、略糊地"显形"出来 */
      const ic = inner.current, rev = smooth((m - .22) / .5), sc = .94 + .06 * smooth(m);
      Object.assign(ic.style, { left: T.x - X + 'px', top: T.y - Y + 'px', width: T.w + 'px', height: T.h + 'px',
        transformOrigin: `${B.x + B.w / 2 - T.x}px ${B.y + B.h / 2 - T.y}px`, transform: sc > .9995 ? '' : `scale(${sc.toFixed(4)})` });
      body.current.style.opacity = rev.toFixed(3);
      body.current.style.filter = rev > .995 ? '' : `blur(${(4 * (1 - rev)).toFixed(2)}px)`;
      Object.assign(lab.current.style, { left: B.x - X + 'px', top: B.y - Y + 'px', width: B.w + 'px', height: B.h + 'px' });
      const lv = clamp(1 - Math.max(qx, qy) / .4, 0, 1);
      lab.current.style.opacity = lv.toFixed(3);
      lab.current.style.filter = lv > .995 || lv < .005 ? '' : `blur(${(3 * (1 - lv)).toFixed(2)}px)`;
      const shown = want.current || Math.max(qx, qy) > .02;
      L.style.visibility = shown ? 'visible' : 'hidden';
      L.style.pointerEvents = want.current ? '' : 'none';
      if (from?.current) from.current.style.opacity = shown ? 0 : '';
      /* 背后压暗：半高时只暗一点（还看得到后面），全高时更暗 */
      if (scrim.current) { scrim.current.style.opacity = (clamp(Math.max(qx, qy), 0, 1) * (.35 + .65 * dd) * clamp(1 - st.off / 400, 0, 1)).toFixed(3); scrim.current.style.visibility = shown ? 'visible' : 'hidden'; scrim.current.style.pointerEvents = want.current ? '' : 'none'; }   // 收的途中可以直接再点按钮重新打开
    };
    return { st, paint,
      x: spring(0, (v, vel) => { st.qx = v; st.vx = vel; paint(); }, ...OPEN_X),
      y: spring(0, (v, vel) => { st.qy = v; st.vy = vel; paint(); }, ...OPEN_Y),
      d: spring(0, v => { st.d = v; paint(); }, ...SHEET_D),
      off: spring(0, v => { st.off = v; paint(); }, ...SHEET_OFF) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [radius]);

  /* 量位置：按钮（按它没被按下时的大小）、半高、全高 三个框 */
  const place = () => {
    const el = from.current, b = el.getBoundingClientRect(), hb = host.getBoundingClientRect(), HW = host.clientWidth, HH = host.clientHeight;
    const B = { x: b.left + b.width / 2 - el.offsetWidth / 2 - hb.left, y: b.top + b.height / 2 - el.offsetHeight / 2 - hb.top, w: el.offsetWidth, h: el.offsetHeight };
    const w = Math.min(width, HW - 24), h = Math.min(height, HH - 80);
    g.current = { B, M: { x: (HW - w) / 2, y: HH - 12 - h, w, h }, L: { x: 0, y: 44, w: HW, h: HH - 44 } };
  };
  const show = () => {
    if (!host || !from?.current) return;
    const fresh = Math.max(sp.st.qx, sp.st.qy) <= .02;
    if (fresh) { place(); sp.x.jump(0); sp.y.jump(0); sp.d.jump(0); sp.off.jump(0); }
    want.current = true;
    sp.x.tune(...OPEN_X); sp.y.tune(...OPEN_Y); sp.x.set(1); sp.y.set(1);
    if (fresh) { sp.x.kick(KICK_X * .8); sp.y.kick(KICK_Y * 1.6); }                        // 面板主要是往上长：纵向也给一点初速度
  };
  const hide = () => {
    if (!want.current) return; want.current = false; drag.current = null;
    sp.y.tune(...CLOSE_Y); sp.x.tune(...CLOSE_X); sp.x.set(0); sp.y.set(0);
  };
  useEffect(() => { if (open) show(); else hide(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open, host]);
  useEffect(() => {
    if (!open) return;
    const esc = e => e.key === 'Escape' && onClose();
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [open, onClose]);

  /* 拖动：往上 = 拉高（半高 → 全高）；在半高再往下 = 整块跟着手往下走，松手时拖得够远或甩得够快就缩回按钮 */
  const range = () => g.current.L.h - g.current.M.h;
  const grab = {
    onPointerDown: e => {
      if (e.button !== 0 || e.target.closest('button, input') || !want.current) return;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 模拟事件 */ }
      drag.current = { y0: e.clientY, p0: sp.st.d * range() - sp.st.off, t: performance.now(), last: e.clientY, v: 0 };
    },
    onPointerMove: e => {
      const dr = drag.current; if (!dr) return;
      const now = performance.now(), dt = Math.max(1, now - dr.t);
      dr.v = dr.v * .6 + (e.clientY - dr.last) / dt * 1000 * .4; dr.t = now; dr.last = e.clientY;
      const p = dr.p0 - (e.clientY - dr.y0), R = range();
      if (p >= 0) { sp.off.jump(0); sp.d.jump(p <= R ? p / R : 1 + 24 * Math.tanh((p - R) / 60) / R); }   // 拉过全高有阻力
      else { sp.d.jump(0); sp.off.jump(-p); }                                                          // 半高往下：跟手
    },
    onPointerUp: () => {
      const dr = drag.current; if (!dr) return; drag.current = null;
      const R = range(), v = dr.v, p = sp.st.d * R - sp.st.off;
      if (sp.st.off > 110 || (sp.st.off > 0 && v > 700) || (sp.st.d < .02 && v > 1100)) { onClose(); return; }
      const proj = p - v * .2, to = proj > R / 2 ? 1 : 0;                                              // 按"甩出去会停在哪"选最近的一档
      sp.off.tune(...SHEET_OFF); sp.off.set(0); sp.off.kick(sp.st.off > 0 ? v : 0);
      sp.d.tune(...SHEET_D); sp.d.set(to); if (sp.st.off <= 0) sp.d.kick(-v / R);
    },
  };
  grab.onPointerCancel = grab.onPointerUp;

  return <>
    <span ref={anchor} hidden />
    {host ? createPortal(<>
      <div ref={scrim} className="kscrim" onPointerDown={() => want.current && onClose()} style={{ opacity: 0, visibility: 'hidden' }} />
      <div ref={layer} className="glass kit ksheet" role="dialog" style={{ visibility: 'hidden', backdropFilter: GLASS_CSS }}>
        <div ref={lab} className="kmlab" aria-hidden="true">{label}</div>
        <div ref={inner} className="ksin">
          <div ref={body} className="ksbody">
            <div className="ksdrag" {...grab}><div className="kgrab"><span /></div>{Array.isArray(children) ? children[0] : null}</div>
            {Array.isArray(children) ? children.slice(1) : children}
          </div>
        </div>
      </div>
    </>, host) : null}
  </>;
}

/* ---------- 滚动区：不用系统那条粗滚动条；和 Apple 一样，平时看不到，滚动时右边出现一条细细的半透明线，停下一会儿就淡出 ---------- */
export function KScroll({ className = '', children }) {
  const box = useRef(null), bar = useRef(null), t = useRef(0);
  const sync = show => {
    const el = box.current, b = bar.current; if (!el || !b) return;
    const ch = el.clientHeight, sh = el.scrollHeight;
    if (sh <= ch + 1) { b.style.opacity = 0; return; }
    const h = Math.max(36, ch * ch / sh), y = el.scrollTop / (sh - ch) * (ch - h - 12) + 6;
    b.style.height = h + 'px'; b.style.transform = `translateY(${(el.offsetTop + y).toFixed(1)}px)`;
    if (show) { b.style.opacity = 1; clearTimeout(t.current); t.current = setTimeout(() => { if (bar.current) bar.current.style.opacity = 0; }, 900); }
  };
  useLayoutEffect(() => sync(false));
  return <>
    <div ref={box} className={`kscroll ${className}`} onScroll={() => sync(true)}>{children}</div>
    <div ref={bar} className="kbar" aria-hidden="true" />
  </>;
}
