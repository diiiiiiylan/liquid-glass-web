// 开场宣传片：网页里实时跑的，不是视频。所有玻璃都是真的折射，组件都是真的组件（由脚本"替你按"）。
// 时间线：黑场水珠 → 水珠划过大字（放大+色散）→ For the web. → 彩色背景亮起、组件弹簧入场并自己表演 → 三个大词 → 收尾按钮
import { useEffect, useRef, useState } from 'react';
import { Nav } from './Nav';
import { KButton, KSwitch, KSlider, KMenu } from './Kit';

const END = 18.6;                                                   // 收尾那一幕从第几秒开始
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);             // t 在 [a,b] 里走到哪了（0~1）
const out3 = p => 1 - (1 - p) ** 3;
const inOut = p => p < .5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
/* 弹簧曲线：从 0 弹到 1，d 秒左右停稳，z 是阻尼（<1 会轻轻冲过头） */
const spr = (t, d = .5, z = .72) => {
  if (t <= 0) return 0;
  const w = 2 * Math.PI / d, wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z * w / wd * Math.sin(wd * t));
};
/* 假装用户按了一下：直接给组件发指针事件 */
const fire = (el, type, dx = 0, dy = 0) => {
  if (!el) return;
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2 + dx, y = r.top + r.height / 2 + dy;
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 7, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true }));
};
const WORDS = ['Real refraction.', 'Real springs.', 'Every pixel.'];

export default function Intro({ onDone }) {
  const root = useRef(null), lens = useRef(null), lensRim = useRef(null), hero = useRef(null), sub = useRef(null), art = useRef(null),
    cluster = useRef(null), cards = useRef([]), words = useRef([]), fin = useRef(null), finKids = useRef([]), skip = useRef(null),
    sw1 = useRef(null), menuBox = useRef(null);
  const [sw, setSw] = useState(false), [sw2, setSw2] = useState(true), [vol, setVol] = useState(30), [page, setPage] = useState('week'), [sort, setSort] = useState('date');
  const offset = useRef(0), leaving = useRef(false);

  useEffect(() => { const d = document.documentElement, prev = d.dataset.theme; d.dataset.theme = 'dark'; return () => { d.dataset.theme = prev; }; }, []);

  useEffect(() => {
    let raf, t0 = performance.now();
    const acts = [   // [秒, 动作]：替用户操作真实组件
      [9.5, () => setSw(true)],
      [9.9, () => fire(menuBox.current?.querySelector('button'), 'pointerdown')],
      [10.05, () => fire(menuBox.current?.querySelector('button'), 'pointerup')],
      [10.3, () => setPage('month')],
      [10.6, () => setVol(78)],
      [11.3, () => { const o = document.querySelectorAll('.icluster .kmenu .it'); o[2] && fire(o[2], 'pointerdown'); }],
      [11.42, () => { const o = document.querySelectorAll('.icluster .kmenu .it'); o[2] && (fire(o[2], 'pointerup'), o[2].click()); }],
      [11.6, () => { fire(sw1.current, 'pointerdown'); }],
      [11.75, () => fire(sw1.current, 'pointermove', -6)],
      [11.95, () => fire(sw1.current, 'pointermove', -22)],
      [12.25, () => fire(sw1.current, 'pointerup', -22)],
      [12.2, () => setPage('day')],
      [12.5, () => setVol(22)],
      [13.0, () => setSw2(false)],
      [13.4, () => setPage('week')],
    ];
    let next = 0;
    const W = () => window.innerWidth, H = () => window.innerHeight;
    const frame = now => {
      const t = (now - t0) / 1000 + offset.current;
      while (next < acts.length && acts[next][0] <= t) { if (t - acts[next][0] < .5) acts[next][1](); next++; }

      /* 1. 水珠：黑场里出现，呼吸，然后划过大字 */
      const L = lens.current, R = lensRim.current, size = Math.min(W() * .2, 240);
      if (L && R && t < 6.5) {
        const appear = spr(t - .4, .7, .62), gone = spr(t - 5.15, .5, .9);
        const p = inOut(seg(t, 2.9, 5.2));                                    // 从左划到右
        const span = Math.min(W() * .62, 900);
        const x0 = t < 2.9 ? W() / 2 - inOut(seg(t, 1.9, 2.9)) * span / 2 : W() / 2 - span / 2 + p * span;   // 先挪到最左，再一口气划到最右
        const v = t > 2.9 && t < 5.2 ? Math.abs(6 * p * (1 - p)) : 0;          // 速度越快越扁
        const breathe = 1 + .025 * Math.sin(t * 3.2) * (1 - seg(t, 1.8, 2.4));
        const s = appear * (1 - gone) * breathe;
        /* 放大镜：一份放大 1.22 倍的同款大字，只在水珠的椭圆里露出来；边上再叠一圈红蓝错位，像透镜边缘的色散 */
        const rx = size / 2 * s * (1 + v * .14), ry = size / 2 * s * (1 - v * .07), cx = x0, cy = H() / 2 - H() * .04;
        L.style.setProperty('--cx', cx.toFixed(1) + 'px'); L.style.setProperty('--cy', cy.toFixed(1) + 'px');
        L.style.setProperty('--rx', Math.max(rx, .01).toFixed(1) + 'px'); L.style.setProperty('--ry', Math.max(ry, .01).toFixed(1) + 'px');
        L.style.visibility = R.style.visibility = s > .005 ? 'visible' : 'hidden';
        R.style.width = (2 * rx).toFixed(1) + 'px'; R.style.height = (2 * ry).toFixed(1) + 'px';
        R.style.transform = `translate(${(cx - rx).toFixed(1)}px, ${(cy - ry).toFixed(1)}px)`;
        R.style.opacity = (.55 + .45 * seg(t, .4, 1.4)).toFixed(3);
        if (hero.current) L.querySelectorAll('.icopy').forEach(c => { c.style.cssText = hero.current.style.cssText; });
      } else if (L && R && L.style.visibility !== 'hidden') { L.style.visibility = R.style.visibility = 'hidden';
      }
      /* 2. 大字：从很淡、字距很开，收紧成型 */
      if (hero.current) {
        const a = out3(seg(t, 2.0, 3.0)), o = seg(t, 7.2, 7.9);
        hero.current.style.opacity = (a * (1 - o)).toFixed(3);
        hero.current.style.letterSpacing = (.06 - .085 * out3(seg(t, 2.0, 4.2))).toFixed(4) + 'em';
        hero.current.style.filter = `blur(${(6 * (1 - a) + 10 * o).toFixed(2)}px)`;
        hero.current.style.transform = `translateY(${(-H() * .04 - 60 * inOut(o)).toFixed(1)}px) scale(${(1.04 - .04 * out3(seg(t, 2.0, 4.6)) - .06 * o).toFixed(4)})`;
      }
      if (sub.current) {
        const a = out3(seg(t, 5.4, 6.3)), o = seg(t, 7.3, 7.9);
        sub.current.style.opacity = (a * (1 - o)).toFixed(3);
        sub.current.style.filter = `blur(${(10 * (1 - a) + 10 * o).toFixed(2)}px)`;
        sub.current.style.transform = `translateY(${(H() * .06 + 18 * (1 - a) - 50 * inOut(o)).toFixed(1)}px)`;
      }
      /* 3. 彩色背景亮起 */
      if (art.current) {
        const a = inOut(seg(t, 7.5, 9.0));
        art.current.style.opacity = a.toFixed(3);
        const S = Math.max(W() / 1100, H() / 760) * 1.08;   // 背景按 1100×760 画的：放大到盖满画面
        art.current.style.transform = `scale(${(S * (1.18 - .18 * out3(seg(t, 7.5, 10.5)) + .02 * Math.sin(t * .4))).toFixed(4)}) rotate(${(t * .6).toFixed(2)}deg)`;
      }
      /* 4. 组件群：倾斜着飞进来、站稳，表演完散掉 */
      const ci = seg(t, 8.0, 9.4), co = inOut(seg(t, 14.0, 14.7));
      if (cluster.current) {
        cluster.current.style.transform = `perspective(1200px) rotateX(${(14 * (1 - out3(ci))).toFixed(2)}deg) translateY(${(40 * (1 - out3(ci)) - 30 * co).toFixed(1)}px) scale(${(1 - .08 * co).toFixed(4)})`;
        cluster.current.style.opacity = (1 - co).toFixed(3);
        cluster.current.style.filter = co > 0 ? `blur(${(14 * co).toFixed(2)}px)` : 'none';
        cluster.current.style.visibility = t > 7.9 && co < 1 ? 'visible' : 'hidden';
      }
      cards.current.forEach((c, i) => {
        if (!c) return;
        const k = spr(t - 8.1 - i * .11, .6, .66);
        c.style.opacity = clamp(k * 1.4, 0, 1).toFixed(3);
        c.style.transform = `translateY(${(60 * (1 - k)).toFixed(1)}px) scale(${(.86 + .14 * k).toFixed(4)})`;
        c.style.filter = k < .98 ? `blur(${(8 * clamp(1 - k, 0, 1)).toFixed(2)}px)` : 'none';
      });
      /* 5. 三个大词，一个接一个 */
      words.current.forEach((w, i) => {
        if (!w) return;
        const a = 14.8 + i * 1.25, k = out3(seg(t, a, a + .45)), o = seg(t, a + .95, a + 1.25);
        w.style.opacity = (k * (1 - o)).toFixed(3);
        w.style.filter = `blur(${(12 * (1 - k) + 12 * o).toFixed(2)}px)`;
        w.style.transform = `scale(${(1.12 - .12 * k - .05 * o).toFixed(4)})`;
        w.style.visibility = k > 0 && o < 1 ? 'visible' : 'hidden';
      });
      /* 6. 收尾 */
      if (fin.current) fin.current.style.visibility = t > END - .1 ? 'visible' : 'hidden';
      finKids.current.forEach((c, i) => {
        if (!c) return;
        const k = spr(t - END - i * .12, .65, .7);
        c.style.opacity = clamp(k * 1.3, 0, 1).toFixed(3);
        c.style.transform = `translateY(${(26 * (1 - k)).toFixed(1)}px)`;
        c.style.filter = k < .98 ? `blur(${(10 * clamp(1 - k, 0, 1)).toFixed(2)}px)` : 'none';
      });
      if (skip.current) skip.current.style.opacity = t < END - .3 ? (seg(t, 1, 2) * .9).toFixed(3) : '0';
      if (t < END + 2) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const jump = () => { offset.current = END - (performance.now() - t0) / 1000; next = 999; setSw(true); setVol(50); setPage('week'); };
    skip.current && (skip.current.onclick = jump);
    const key = e => { if (e.key === 'Escape' || e.key === ' ') jump(); };
    addEventListener('keydown', key);
    return () => { cancelAnimationFrame(raf); removeEventListener('keydown', key); };
  }, []);

  const go = () => {
    if (leaving.current) return; leaving.current = true;
    root.current.classList.add('ileave'); setTimeout(onDone, 650);
  };

  return (
    <div className="intro win" ref={root}>
      <div className="art iart" ref={art} aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <h1 className="ihero" ref={hero}>Liquid Glass</h1>
      <div className="isub" ref={sub}>For the web.</div>
      <div className="ilens" ref={lens} aria-hidden="true">
        <div className="imag"><div className="imz"><h1 className="ihero icopy">Liquid Glass</h1></div></div>
        <div className="imag ifr r"><div className="imz"><h1 className="ihero icopy">Liquid Glass</h1></div></div>
        <div className="imag ifr b"><div className="imz"><h1 className="ihero icopy">Liquid Glass</h1></div></div>
        <div className="ishade" />
      </div>
      <div className="ilensrim" ref={lensRim} />

      <div className="icluster" ref={cluster}>
        <div className="irow">
          <div className="icard" ref={e => cards.current[0] = e}><Nav inline page={page} pages={['day', 'week', 'month']} labels={['Day', 'Week', 'Month']} onChange={setPage} /></div>
          <div className="icard" ref={e => cards.current[1] = e}><span ref={sw1} style={{ display: 'inline-flex' }}><KSwitch on={sw} onChange={setSw} label="Wi-Fi" /></span></div>
          <div className="icard" ref={e => cards.current[2] = e}><KSwitch on={sw2} onChange={setSw2} label="Bluetooth" /></div>
        </div>
        <div className="irow">
          <div className="icard" ref={e => cards.current[3] = e}><KSlider value={vol} onChange={setVol} label="Volume" width={320} /></div>
          <div className="icard" ref={e => { cards.current[4] = e; menuBox.current = e; }}><KMenu title="Sort" value={sort} options={[['name', 'Name'], ['date', 'Date'], ['size', 'Size'], ['kind', 'Kind']]} onPick={setSort} /></div>
        </div>
        <div className="irow">
          <div className="icard" ref={e => cards.current[5] = e}><KButton>Share</KButton></div>
          <div className="icard" ref={e => cards.current[6] = e}><KButton variant="blue"><svg width="12" height="13" viewBox="0 0 12 13"><path d="M2 1.5l9 5-9 5z" fill="#fff" /></svg>Play</KButton></div>
          <div className="icard" ref={e => cards.current[7] = e}><KButton variant="red">Stop</KButton></div>
        </div>
      </div>

      {WORDS.map((w, i) => <div key={w} className="iword" ref={e => words.current[i] = e}>{w}</div>)}

      <div className="ifin" ref={fin}>
        <div className="ifin-t" ref={e => finKids.current[0] = e}>Liquid Glass</div>
        <div className="ifin-s" ref={e => finKids.current[1] = e}>The iOS 26 material, rebuilt for the web.</div>
        <div className="ifin-b" ref={e => finKids.current[2] = e}>
          <KButton variant="blue" onClick={go}>Try it</KButton>
          <KButton onClick={() => window.open('https://github.com/diiiiiiylan/liquid-glass-web', '_blank')}>GitHub</KButton>
        </div>
      </div>

      <button className="iskip" ref={skip}>Skip</button>
    </div>
  );
}
