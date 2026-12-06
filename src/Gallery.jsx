// Liquid Glass 演示页：所有组件摆在一页，直接点、拖着试。
import { useEffect, useRef, useState } from 'react';
import { Nav } from './Nav';
import { KButton, KSwitch, KSlider, KSearch, KMorph, KMenu, KSheet, KScroll } from './Kit';

/* 界面文字：英文 / 中文两套，按浏览器语言自动选，右上角可切换 */
const T = {
  en: { title: 'Liquid Glass', light: 'Light', dark: 'Dark',
    btnLab: 'Buttons · swell when pressed, stretch a little toward your finger', share: 'Share', play: 'Play', stop: 'Stop', reset: 'Reset', disabled: 'Disabled',
    segLab: 'Segmented control · one glass droplet, drag it', seg: ['Day', 'Week', 'Month'],
    menuLab: 'Pull-down menu · opens on press; slide to an item and release to pick', sort: 'Sort', sortOpts: ['Name', 'Date', 'Size', 'Kind'], quality: 'Quality', qOpts: ['Auto', 'High', 'Medium', 'Low'],
    swLab: 'Switches · the knob turns into a droplet while held', wifi: 'Wi-Fi', bt: 'Bluetooth',
    popLab: 'Popover · grows out of its button', about: 'About', popTitle: 'Liquid Glass', popText: 'A web recreation of the iOS 26 material: refraction at the edges, a little light, a lot of restraint.', hints: 'Show hints', ok: 'OK',
    slLab: 'Slider · the knob turns into a droplet while dragging', volume: 'Volume',
    searchLab: 'Search field', search: 'Search',
    sheetLab: 'Sheet · grows from its button; pull up for full height, drag down to dismiss', open: 'Settings', sheetTitle: 'Settings', items: n => n + ' items', done: 'Done',
    rows: [['Appearance', 'Automatic'], ['Text Size', 'Default'], ['Bold Text', 'Off'], ['Wallpaper', 'Gradient'], ['Display Zoom', 'Standard'], ['Night Shift', 'Sunset to Sunrise'], ['Auto-Lock', '30 seconds'], ['Raise to Wake', 'On'], ['True Tone', 'On'], ['Always On', 'Off'], ['Refresh Rate', 'ProMotion'], ['Sounds', 'Default'], ['Haptics', 'Always'], ['Language', 'English'], ['Region', 'United States']],
    holdLab: 'Long-press menu · tap to act, hold half a second for more', camera: 'Capture', camOpts: ['Photo', 'Video', 'Portrait'], tapped: 'Tapped: Capture', picked: v => 'Held, picked: ' + v,
    glassLab: 'Glass transparency · every component follows (Apple has not published exact values; the percentage is this demo\'s own scale)', transp: 'Transparency', appleDefault: ' · iOS 26 default' },
  zh: { title: '液态玻璃组件', light: '浅色', dark: '深色',
    btnLab: '按钮 · 按下会鼓起来，按住拖一点会被拉过去', share: '分享', play: '播放', stop: '停止', reset: '重置', disabled: '不可用',
    segLab: '分段选择 · 一颗玻璃水珠，可以拖', seg: ['日', '周', '月'],
    menuLab: '下拉菜单 · 一按下就长出来；不松手滑到选项上，松开就选中', sort: '排序', sortOpts: ['名称', '日期', '大小', '类型'], quality: '画质', qOpts: ['自动', '高', '中', '低'],
    swLab: '开关 · 按住时圆钮变成水珠，可以拖', wifi: '无线局域网', bt: '蓝牙',
    popLab: '弹出框 · 从按钮长出来', about: '关于', popTitle: '液态玻璃', popText: '用网页还原 iOS 26 的玻璃材质：边缘折射、一点点光、足够克制。', hints: '显示提示', ok: '好',
    slLab: '滑块 · 拖动时圆钮变成水珠', volume: '音量',
    searchLab: '搜索框', search: '搜索',
    sheetLab: '面板 · 从按钮长出来；往上拉到全高，往下拖缩回按钮', open: '设置', sheetTitle: '设置', items: n => '共 ' + n + ' 项', done: '完成',
    rows: [['外观', '自动'], ['文字大小', '默认'], ['粗体文本', '关闭'], ['墙纸', '渐变'], ['显示缩放', '标准'], ['夜览', '日落到日出'], ['自动锁定', '30 秒'], ['抬起唤醒', '打开'], ['原彩显示', '打开'], ['全天候显示', '关闭'], ['刷新率', 'ProMotion'], ['声音', '默认'], ['触感', '始终'], ['语言', '简体中文'], ['地区', '中国大陆']],
    holdLab: '长按菜单 · 点一下直接执行，按住半秒弹出更多选项', camera: '拍摄', camOpts: ['照片', '视频', '人像'], tapped: '点了一下：拍摄', picked: v => '长按选了：' + v,
    glassLab: '玻璃透明度 · 所有组件一起变（Apple 没公布具体数值，百分比是本页自己的刻度）', transp: '透明度', appleDefault: ' · iOS 26 默认' },
};
/* 玻璃透明度：只有一个"Apple"档（iOS 26 正式版的默认样子），其余用滑块自己调。百分比是本页自己的刻度 */
const APPLE = 60;
const glassVars = v => { const t = v / 100, k = (1 - t) ** 1.5, r = document.documentElement.style;
  r.setProperty('--tint', (.04 + .5 * (1 - t)).toFixed(3));              // 玻璃自己的底色有多浓
  r.setProperty('--frost', (14 * k).toFixed(2) + 'px');                  // 按钮、导航条额外的磨砂
  r.setProperty('--pblur', (1.5 + 24.5 * k).toFixed(2) + 'px'); };       // 菜单、面板的模糊：Apple 档约 8（开发者实测），调到最透时几乎不糊

export default function Gallery() {
  const [lang, setLang] = useState(() => localStorage.getItem('lg-lang') || (/^zh/i.test(navigator.language) ? 'zh' : 'en'));
  useEffect(() => { localStorage.setItem('lg-lang', lang); document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'; document.title = T[lang].title; }, [lang]);
  const t = T[lang];
  const opts = (keys, names) => keys.map((k, i) => [k, names[i]]);
  const SORT = opts(['name', 'date', 'size', 'kind'], t.sortOpts), QUAL = opts(['auto', 'high', 'mid', 'low'], t.qOpts), CAM = opts(['photo', 'video', 'portrait'], t.camOpts);
  const [seg, setSeg] = useState('week');
  const [sw1, setSw1] = useState(true), [sw2, setSw2] = useState(false), [sw3, setSw3] = useState(true);
  const [vol, setVol] = useState(35);
  const [sort, setSort] = useState('date'), [qual, setQual] = useState('auto');
  const [q, setQ] = useState(''), [q2, setQ2] = useState('');
  const [sheet, setSheet] = useState(false);
  const [last, setLast] = useState(null);
  const sheetBtn = useRef(null);
  const [glass, setGlass] = useState(() => { const v = +localStorage.getItem('lg-glass2'); return v > 0 ? v : APPLE; });
  useEffect(() => { glassVars(glass); localStorage.setItem('lg-glass2', glass); }, [glass]);
  const [theme, setTheme] = useState(() => localStorage.getItem('lg-theme') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('lg-theme', theme);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'light' ? '#f3eef0' : '#050816'); }, [theme]);
  const shown = t.rows.filter(([k, v]) => !q2 || (k + ' ' + v).toLowerCase().includes(q2.toLowerCase()));
  const wv = window.chrome?.webview;   // 在作者的无标题栏窗口里运行时才有

  return (
    <div className="win gal" id="win" data-page="gal">
      <div className="art" aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <div className="shade" />
      {wv && <div className="gdrag" onPointerDown={e => { if (e.button === 0) wv.postMessage(e.detail > 1 ? 'max' : 'drag'); }} />}
      {wv && <div className="glights">
        <button className="gl close" aria-label="Close" onClick={() => wv.postMessage('close')}><svg viewBox="0 0 12 12"><path d="M3.6 3.6l4.8 4.8M8.4 3.6l-4.8 4.8" /></svg></button>
        <button className="gl min" aria-label="Minimize" onClick={() => wv.postMessage('min')}><svg viewBox="0 0 12 12"><path d="M3 6h6" /></svg></button>
        <button className="gl zoom" aria-label="Zoom" onClick={() => wv.postMessage('max')}><svg viewBox="0 0 12 12"><path d="M6 3v6M3 6h6" /></svg></button>
      </div>}
      <div className="gtitle">{t.title}</div>
      <div className="gtheme">
        <Nav inline page={lang} pages={['en', 'zh']} labels={['EN', '中']} onChange={setLang} />
        <Nav key={'t' + lang} inline page={theme} pages={['light', 'dark']} labels={[t.light, t.dark]} onChange={setTheme} />
      </div>

      <div className="ggrid">
        <section className="gcell wide">
          <div className="glab">{t.btnLab}</div>
          <div className="grow">
            <KButton>{t.share}</KButton>
            <KButton variant="blue"><svg width="12" height="13" viewBox="0 0 12 13"><path d="M2 1.5l9 5-9 5z" fill="#fff" /></svg>{t.play}</KButton>
            <KButton variant="red"><svg width="11" height="11" viewBox="0 0 11 11"><rect x="1" y="1" width="9" height="9" rx="2" fill="#fff" /></svg>{t.stop}</KButton>
            <KButton small>{t.reset}</KButton>
            <KButton small disabled>{t.disabled}</KButton>
          </div>
        </section>

        <section className="gcell">
          <div className="glab">{t.segLab}</div>
          <div className="grow"><Nav key={lang} inline page={seg} pages={['day', 'week', 'month']} labels={t.seg} onChange={setSeg} /></div>
        </section>

        <section className="gcell">
          <div className="glab">{t.menuLab}</div>
          <div className="grow">
            <KMenu key={'s' + lang} title={t.sort} value={sort} options={SORT} onPick={setSort} />
            <KMenu key={'q' + lang} title={t.quality} value={qual} options={QUAL} onPick={setQual} width={180} />
          </div>
        </section>

        <section className="gcell">
          <div className="glab">{t.swLab}</div>
          <div className="grow">
            <span className="gsw"><KSwitch on={sw1} onChange={setSw1} label={t.wifi} />{t.wifi}</span>
            <span className="gsw"><KSwitch on={sw2} onChange={setSw2} label={t.bt} />{t.bt}</span>
          </div>
        </section>

        <section className="gcell">
          <div className="glab">{t.popLab}</div>
          <div className="grow">
            <KMorph key={lang} width={280} label={<>{t.about}</>}>
              {close => <div className="kpop">
                <div className="kpt">{t.popTitle}</div>
                <p>{t.popText}</p>
                <div className="kprow"><span>{t.hints}</span><KSwitch on={sw3} onChange={setSw3} label={t.hints} /></div>
                <div className="kpbtns"><KButton small onClick={close}>{t.ok}</KButton></div>
              </div>}
            </KMorph>
          </div>
        </section>

        <section className="gcell">
          <div className="glab">{t.slLab}</div>
          <div className="grow"><KSlider value={vol} onChange={setVol} label={t.volume} width={300} /><span className="gval">{vol}%</span></div>
        </section>

        <section className="gcell">
          <div className="glab">{t.searchLab}</div>
          <div className="grow"><KSearch value={q} onChange={setQ} placeholder={t.search} /></div>
        </section>

        <section className="gcell">
          <div className="glab">{t.sheetLab}</div>
          <div className="grow"><KButton key={lang} elRef={sheetBtn} onClick={() => setSheet(true)}>{t.open}</KButton></div>
        </section>

        <section className="gcell">
          <div className="glab">{t.holdLab}</div>
          <div className="grow">
            <KMenu key={'c' + lang} trigger="hold" label={t.camera} value="" options={CAM} width={190}
              onAction={() => setLast(['tap'])} onPick={v => setLast(['pick', v])} />
            <span className="gval">{last && (last[0] === 'tap' ? t.tapped : t.picked(CAM.find(o => o[0] === last[1])[1]))}</span>
          </div>
        </section>

        <section className="gcell wide">
          <div className="glab">{t.glassLab}</div>
          <div className="grow">
            <KButton small variant={glass === APPLE ? 'blue' : 'plain'} onClick={() => setGlass(APPLE)}>Apple</KButton>
            <KSlider value={glass} onChange={setGlass} min={5} max={100} label={t.transp} width={300} />
            <span className="gval">{t.transp} {glass}%{glass === APPLE ? t.appleDefault : ''}</span>
          </div>
        </section>
      </div>

      <KSheet open={sheet} onClose={() => setSheet(false)} from={sheetBtn} label={t.open}>
        <div className="kshead"><h2>{t.sheetTitle}</h2><small>{t.items(t.rows.length)}</small><KButton small onClick={() => setSheet(false)}>{t.done}</KButton></div>
        <div className="kssearch"><KSearch value={q2} onChange={setQ2} placeholder={t.search} width="100%" flat /></div>
        <KScroll className="kslist">{shown.map(([k, v]) => <div className="env" key={k}><span className="k">{k}</span><span className="v">{v}</span></div>)}</KScroll>
      </KSheet>
    </div>
  );
}
