import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/* 打包成一个 index.html（脚本、样式、背景图全塞进去），双击就能用浏览器打开，不需要服务器 */
const singleFile = () => ({
  name: 'single-file',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = Object.values(bundle).find(f => f.fileName.endsWith('.html'));
    let s = html.source;
    for (const [name, f] of Object.entries(bundle)) {
      if (f.type === 'chunk' && name.endsWith('.js')) {
        const re = new RegExp(`<script[^>]*src="[^"]*${name.replace(/[.\/]/g, '\$&')}"[^>]*></script>`);
        s = s.replace(re, () => `<script type="module">${f.code.replace(/<\/script/gi, '<\/script')}</script>`);
        delete bundle[name];
      } else if (name.endsWith('.css')) {
        const re = new RegExp(`<link[^>]*href="[^"]*${name.replace(/[.\/]/g, '\$&')}"[^>]*>`);
        s = s.replace(re, () => `<style>${String(f.source).replace(/url\(\.\.\//g, 'url(./')}</style>`);   // 样式搬进页面后，路径要从页面这一级算
        delete bundle[name];
      }
    }
    html.source = s;
  },
});

export default defineConfig({
  base: './',
  plugins: [react(), singleFile()],
  clearScreen: false,
  server: { port: 5190, strictPort: true },
  build: { target: 'chrome120', outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 8 * 1024 * 1024, modulePreload: false, cssCodeSplit: false },
});
