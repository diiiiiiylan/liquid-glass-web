// 分段选择（导航条那颗水珠）和小玻璃按钮。
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useGlass, glassify, prewarm, spring } from './glass';

/* ---------- 玻璃按钮：按下鼓起（弹簧），高光跟着鼠标 ---------- */
export function GlassButton({ id, className = '', style, children, radius, blur = 2.5, ...rest }) {
  const ref = useRef(null);
  useGlass(ref, 'lg-' + id, radius, blur, [children]);
  const s = useMemo(() => spring(1, x => { if (ref.current) ref.current.style.transform = `scale(${x})`; }, 520, 22), []);
  return (
    <button ref={ref} className={`glass ${className}`} style={style} {...rest}
      onPointerEnter={() => { if (!rest.disabled) s.set(1.025); }}
      onPointerDown={e => { if (!rest.disabled) s.set(1.07); rest.onPointerDown?.(e); }}
      onPointerUp={() => s.set(1.025)} onPointerLeave={() => s.set(1)}>
      {children}
    </button>
  );
}

/* ---------- 导航：液体玻璃水滴 ----------
   平时：一块浅色玻璃垫在当前页下面；点别的页时，前沿快、后沿慢，拉长着滑过去再收回。
   按住：鼓成一颗透明水珠（变大、变透、阴影加深，能看到下面画面被折射），可以左右拖；
   松手：落到最近的那一页，水珠缩回、轻轻回弹。 */
const PAD = 2, SIDE = 15, LIFT_W = 24, LIFT_H = 18, LENS_M = 0, LENS_OPT = { apple: { band: 9, amount: 8, disp: 1, dband: 10, oval: .5 } }, LENS_BLUR = 0;   // Apple 实测是给大一号的水珠用的（band 11.2 / 17.5 / 色散 2.7），按我们的尺寸缩小
/* 每格宽度 = 文字宽 + 两边各 15 像素（像 Apple 分段按钮，胶囊贴着字） */
function measure(labels) {
  const c = document.createElement('canvas').getContext('2d');
  c.font = `600 13px ${getComputedStyle(document.body).fontFamily}`;
  return labels.map(l => Math.max(56, Math.ceil(c.measureText(l).width) + SIDE * 2));
}
/* 在元素上挖掉一个胶囊形的洞（alpha = 挖多深），中心 (cx, cy)、宽 w、高 h，坐标是元素自己的。
   三块（左半圆、中间、右半圆）重叠 1 像素合并后再挖，接缝没有细线 */
function pillHole(el, alpha, cx, cy, w, h) {
  if (!el) return;
  if (alpha < .01) { el.style.maskImage = el.style.webkitMaskImage = 'none'; return; }
  const r = Math.round(h / 2), lx = Math.round(cx - w / 2), wd = Math.max(2 * r, Math.round(cx + w / 2) - lx), ty = Math.round(cy - h / 2);
  const a = `rgba(0,0,0,${alpha.toFixed(3)})`;
  const disc = at => `radial-gradient(circle at ${at} 50%, ${a} ${r - .6}px, transparent ${r + .6}px)`;
  const img = `linear-gradient(#000, #000), ${disc('100%')}, linear-gradient(${a}, ${a}), ${disc('0%')}`;
  const pos = `0 0, ${lx}px ${ty}px, ${lx + r - 1}px ${ty}px, ${lx + wd - r}px ${ty}px`;
  const size = `100% 100%, ${r}px ${2 * r}px, ${wd - 2 * r + 2}px ${2 * r}px, ${r}px ${2 * r}px`;
  Object.assign(el.style, { maskImage: img, webkitMaskImage: img, maskPosition: pos, webkitMaskPosition: pos, maskSize: size, webkitMaskSize: size,
    maskRepeat: 'no-repeat', webkitMaskRepeat: 'no-repeat', maskComposite: 'exclude, add, add, add' });
}
export function Nav({ page, pages, labels, onChange, inline }) {
  const bg = useRef(null), lens = useRef(null), rim = useRef(null), tabsEl = useRef(null), mag = useRef(null), wrap = useRef(null), tabs = useRef([]), top = useRef(null);
  const n = pages.length;
  const geo = useMemo(() => {
    const w = measure(labels), x = []; let acc = PAD;
    w.forEach(v => { x.push(acc); acc += v; });
    return { w, x, c: x.map((v, i) => v + w[i] / 2), W: acc + PAD };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labels.join('|')]);   // 只看文字本身：父组件每半秒刷新一次状态，不能因此重建弹簧（以前就是这样才会拖着拖着跳回去）
  const { w: TWs, x: X, c: C, W } = geo;
  const st = useRef({ L: X[0], R: X[0] + TWs[0], vL: 0, vR: 0, lift: 0, cur: pages.indexOf(page), down: null, gw: 0 });
  useGlass(bg, 'lg-nav', null, 7, [W]);
  /* 水珠的玻璃只在这些尺寸生成（宽每 8 像素一档、高每 4 像素一档 + 每格的准确宽度），空闲时先做好；
     档与档之间用一点点缩放补齐。按住时水珠是真的变大（不是把小图放大），所以边缘不会发虚、起锯齿 */
  const grid = useMemo(() => {
    const g = new Set(TWs); for (let v = 40; v <= (Math.max(...TWs) + LIFT_W) * 2; v += 8) g.add(v);
    return [...g].sort((a, b) => a - b);
  }, [TWs]);
  useEffect(() => {
    const hs = [32, 38, 44, 50, 56];
    prewarm('lg-lens', hs.flatMap(h => grid.map(v => [v + 2 * LENS_M, h + 2 * LENS_M])), null, LENS_BLUR, LENS_OPT);
  }, [grid]);
  const sp = useMemo(() => {
    const snap = (arr, v) => arr.reduce((b, x) => Math.abs(x - v) < Math.abs(b - v) ? x : b, arr[0]);
    const paint = () => {
      const s = st.current, { L, R, vL, vR, lift } = s, el = lens.current; if (!el) return;
      const w = R - L, cx = (L + R) / 2;
      const i0 = C.reduce((b, c, i) => Math.abs(c - cx) < Math.abs(C[b] - cx) ? i : b, 0);
      const stretch = Math.max(0, w / TWs[i0] - 1);
      const wob = Math.min((Math.abs(vL) + Math.abs(vR)) / 9000, .06);             // 跑动时微微鼓起
      /* 按住：宽 +24、高 32→50，上下左右都伸出导航条外面（导航条高 36，选中块和边框之间 2 像素，Apple 的分段控件就是这样） */
      const Wd = (w + LIFT_W * lift) * (1 + wob);
      const Ht = (32 + LIFT_H * lift) * (1 + wob - Math.min(.12, stretch * .12));   // 拉长时变扁，像水
      const gw = snap(grid, Wd), gh = Math.max(32, Math.min(56, 32 + Math.round((Ht - 32) / 6) * 6));
      if (gw !== s.gw || gh !== s.gh) {
        /* 玻璃元素四周多 10 像素（让边缘能取到外面的画面），再裁成水珠的形状；边框、高光、彩虹边在另一层 rim 上 */
        s.gw = gw; s.gh = gh; el.style.width = gw + 2 * LENS_M + 'px'; el.style.height = gh + 2 * LENS_M + 'px';
        el.style.clipPath = `inset(${LENS_M}px round ${gh / 2}px)`; el.style.borderRadius = gh / 2 + LENS_M + 'px';   // 背后折射只认圆角：不设会露出方形的一块
        glassify(el, 'lg-lens', null, LENS_BLUR, LENS_OPT);
        if (rim.current) { rim.current.style.width = gw + 'px'; rim.current.style.height = gh + 'px'; }
      }
      const sc = `scale(${(Wd / gw).toFixed(4)}, ${(Ht / gh).toFixed(4)})`;
      el.style.transform = `translate(${cx - gw / 2 - LENS_M}px, ${-(gh - 32) / 2 - LENS_M}px) ${sc}`;
      el.style.setProperty('--lift', lift.toFixed(3));
      if (rim.current) { rim.current.style.transform = `translate(${cx - gw / 2}px, ${-(gh - 32) / 2}px) ${sc}`; rim.current.style.setProperty('--lift', lift.toFixed(3)); }
      /* 按住时，导航条在水珠底下"让开"一个同样形状的洞：水珠透出后面清晰的画面，只有水珠外面的导航条是糊的（Apple 就是这样） */
      const hole = Math.max(0, Math.min(1, (lift - .04) * 1.6)), nb = bg.current;
      /* 水珠浮在导航条上面，导航条本身完全不变（不挖洞、透明度和边框都保持原样）；水珠只是把它看到的东西折射一下 */
      /* 字：平时上面一层清晰的字（top）只显示选中那个；按住时换成放大 1.16 倍的一份（mag，Apple 的做法），
         mag 放在水珠下面、只在水珠范围里显示，所以会被水珠折射：拖到边上时字会被玻璃边弯折、带一丝色散。
         底下原来的字在水珠范围内挖掉，免得叠两层 */
      const lv = Math.max(0, Math.min(1, lift * 2.2));
      const tp = top.current, mg = mag.current;
      if (mg) {
        if (lv > .01) {
          const hw = Wd / 2, hh = Ht / 2, rr = Math.min(hh, 18);
          mg.style.clipPath = `inset(${Math.max(0, 18 - hh).toFixed(1)}px ${(W - cx - hw).toFixed(1)}px ${Math.max(0, 18 - hh).toFixed(1)}px ${(cx - hw).toFixed(1)}px round ${rr.toFixed(1)}px)`;
          mg.style.visibility = '';
        } else mg.style.visibility = 'hidden';
      }
      pillHole(tabsEl.current, lv, cx, 18, Wd, Ht);
      tabs.current.forEach((t, i) => {
        if (!t) return;
        const near = Math.max(0, 1 - Math.abs(C[i] - cx) / TWs[i]);
        t.style.color = `rgb(var(--fgc) / ${.78 + .22 * near})`;
        const c = tp?.children[i]; if (c) c.style.opacity = (near * (1 - lv)).toFixed(3);
        const m = mg?.children[i]; if (m) { m.style.opacity = lv.toFixed(3); m.style.transform = `scale(${(1 + .16 * Math.max(0, lift)).toFixed(4)})`; }
        t.style.opacity = (1 - near * (1 - lv)).toFixed(3);                               // 平时选中那个字由上面清晰层显示，底下这个藏起来
      });
    };
    return {
      l: spring(X[0], (x, v) => { st.current.L = x; st.current.vL = v; paint(); }, 300, 26),
      r: spring(X[0] + TWs[0], (x, v) => { st.current.R = x; st.current.vR = v; paint(); }, 300, 26),
      lift: spring(0, x => { st.current.lift = x; paint(); }, 380, 20),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo, grid]);
  const moveTo = (i, mode) => {
    const s = st.current, right = X[i] > s.L;
    if (mode === 'drag') { sp.l.tune(520, 38); sp.r.tune(520, 38); }
    else { sp.l.tune(right ? 240 : 520, right ? 24 : 34); sp.r.tune(right ? 520 : 240, right ? 34 : 24); }
    sp.l.set(X[i]); sp.r.set(X[i] + TWs[i]);
  };
  useLayoutEffect(() => {
    const i = pages.indexOf(page), s = st.current;
    if (lens.current.dataset.ready !== '1') { lens.current.dataset.ready = '1'; sp.l.jump(X[i]); sp.r.jump(X[i] + TWs[i]); s.cur = i; return; }
    if (i === s.cur) return;
    if (!s.down) moveTo(i); s.cur = i;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pages, sp]);

  const xIn = e => e.clientX - wrap.current.getBoundingClientRect().left;
  const nearest = cx => C.reduce((b, c, i) => Math.abs(c - cx) < Math.abs(C[b] - cx) ? i : b, 0);
  /* 拖动时水珠宽度在相邻两格之间平滑过渡 */
  const widthAt = cx => {
    for (let i = 0; i < n - 1; i++) if (cx <= C[i + 1]) { const t = Math.max(0, (cx - C[i]) / (C[i + 1] - C[i])); return TWs[i] + (TWs[i + 1] - TWs[i]) * t; }
    return TWs[n - 1];
  };
  const onDown = e => {
    if (e.button !== 0) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 模拟事件没有真实指针 */ }
    const x = xIn(e);
    let idx = X.findIndex((v, i) => x >= v && x < v + TWs[i]); if (idx < 0) idx = nearest(x);
    /* 单击只滑过去；按住满 120 毫秒或开始拖，才鼓成水珠 */
    st.current.down = { x0: x, idx, drag: false, lifted: false };
    clearTimeout(st.current.holdT); st.current.holdT = setTimeout(liftUp, 120);
  };
  const liftUp = () => {
    const d = st.current.down; if (!d || d.lifted) return;
    d.lifted = true; clearTimeout(st.current.holdT); sp.lift.tune(420, 22); sp.lift.set(1);
  };
  const onMove = e => {
    const d = st.current.down; if (!d) return;
    const x = xIn(e);
    if (!d.drag && Math.abs(x - d.x0) > 4) { d.drag = true; liftUp(); }
    if (!d.drag) return;
    const cx = Math.max(C[0], Math.min(C[n - 1], x)), hw = widthAt(cx) / 2;
    sp.l.tune(640, 44); sp.r.tune(640, 44);                                           // 两边一样硬，跟手不晃
    sp.l.set(cx - hw); sp.r.set(cx + hw);
  };
  const onUp = () => {
    const d = st.current.down; if (!d) return;
    st.current.down = null;
    const i = d.drag ? nearest((st.current.L + st.current.R) / 2) : d.idx;
    /* 点一下换页：和 Apple 一样一气呵成——选中块先微微鼓起、变透明，紧接着边滑边过去，快到时落回原样 */
    if (!d.lifted && i !== st.current.cur) {
      clearTimeout(st.current.holdT); clearTimeout(st.current.pulseT);
      sp.lift.tune(700, 36); sp.lift.set(.55);
      setTimeout(() => moveTo(i, 'tap'), 50);
      st.current.pulseT = setTimeout(() => { sp.lift.tune(260, 19); sp.lift.set(0); }, 230);
    } else moveTo(i, d.drag ? 'drag' : 'tap');
    st.current.cur = i;
    if (pages[i] !== page) onChange(pages[i]);
    clearTimeout(st.current.holdT);
    if (d.lifted) setTimeout(() => { sp.lift.tune(300, 16); sp.lift.set(0); }, d.drag ? 60 : 140);   // 落下时轻轻回弹
  };
  return (
    <div ref={wrap} className={`navwrap${inline ? ' inl' : ''}`} style={inline ? { width: W } : { left: `calc(50% - ${W / 2}px)`, width: W }}>
      <div ref={bg} className="glass navbg" />
      {/* 导航条的细边框单独一层：按住时只挖掉磨砂底，边框一直在，透过水珠看到的那段会被折射得往里收 */}
      <div className="navrim" aria-hidden="true" />
      <div ref={tabsEl} className="tabs" role="tablist" aria-label="页面" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        {pages.map((p, i) => (
          <button key={p} ref={el => (tabs.current[i] = el)} className="tab" role="tab" aria-selected={p === page} style={{ width: TWs[i] }}
            onClick={e => { if (e.detail === 0) onChange(p); }}>{labels[i]}</button>
        ))}
      </div>
      <div ref={mag} className="tabs mag" aria-hidden="true" style={{ visibility: 'hidden' }}>{labels.map((l, i) => <span key={l} className="tab" style={{ width: TWs[i] }}>{l}</span>)}</div>
      <div ref={lens} className="glass lens" aria-hidden="true" />
      <div ref={rim} className="lensrim" aria-hidden="true" />
      <div ref={top} className="tabs top" aria-hidden="true">{labels.map((l, i) => <span key={l} className="tab" style={{ width: TWs[i] }}>{l}</span>)}</div>
    </div>
  );
}
