// Packs the built game into one HTML file (dist-single/index.html) for easy sharing.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';

let html = await readFile('dist/index.html', 'utf8');
const assets = await readdir('dist/assets');
const load = (ext) => readFile(`dist/assets/${assets.find((f) => f.endsWith(ext))}`);

const font = (await load('.woff2')).toString('base64');
const css = (await load('.css')).toString().replace(/url\([^)]*\.woff2[^)]*\)/, () => `url(data:font/woff2;base64,${font})`);
const js = (await load('.js')).toString().replaceAll('</script', '<\\/script');

html = html
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace('</body>', () => `<script type="module">${js}</script>\n</body>`);
await mkdir('dist-single', { recursive: true });
await writeFile('dist-single/index.html', html);
console.log(`dist-single/index.html ${(html.length / 1024).toFixed(0)} KB`);
