import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import Gallery from './Gallery';
import Intro from './Intro';
import './styles.css';
import './kit.css';

/* 细线宽度 = 一个屏幕像素（150% 缩放时 0.667px），边线正好落在像素上，不会发虚、不会一节粗一节细 */
const hair = () => document.documentElement.style.setProperty('--hair', (1 / (window.devicePixelRatio || 1)).toFixed(4) + 'px');
hair(); addEventListener('resize', hair);

/* 等字体就绪再显示（分段选择要按真实字宽量尺寸）；最多等 1.5 秒 */
Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]).then(() => createRoot(document.getElementById('root')).render(<Root />));

/* 先放开场宣传片，点 Try it 进组件页；网址带 #play 时直接进组件页 */
function Root() {
  const [intro, setIntro] = useState(location.hash !== '#play');
  return intro ? <Intro onDone={() => { history.replaceState(null, '', '#play'); setIntro(false); }} /> : <div className="gin"><Gallery /></div>;
}
