import { mkdir, writeFile } from 'node:fs/promises';
const dir = new URL('../public/fonts/', import.meta.url);
await mkdir(dir, { recursive: true });
const sources = [
  'https://api.fontshare.com/v2/css?f[]=cabinet-grotesk@500,700,800&display=swap',
  'https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700&display=swap',
  'https://api.fontshare.com/v2/css?f[]=gambetta@400,400i&display=swap',
  'https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&display=swap',
];
let css = '';
let index = 0;
for (const source of sources) {
  const response = await fetch(source, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' } });
  if (!response.ok) throw new Error('Font stylesheet unavailable: ' + response.status);
  const text = await response.text();
  for (let block of text.match(/@font-face\s*\{[^}]+\}/g) || []) {
    const url = [...block.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)\s*format\(['"]woff2['"]\)/g)][0]?.[1];
    if (!url) continue;
    // Google serves script subsets separately. The UI needs Latin + currency symbols.
    const range = block.match(/unicode-range:\s*([^;]+);/)?.[1];
    if (range && !range.includes('U+0000-00FF')) continue;
    const family = block.match(/font-family:\s*['"]?([^;'"}]+)/)?.[1].trim();
    const weight = block.match(/font-weight:\s*([^;]+)/)?.[1].trim();
    const style = block.match(/font-style:\s*([^;]+)/)?.[1].trim() || 'normal';
    const name = `${family.toLowerCase().replaceAll(' ', '-')}-${weight}-${style}-${index++}.woff2`;
    const file = await fetch(url.startsWith('//') ? 'https:' + url : url);
    if (!file.ok) throw new Error('Font file unavailable: ' + name);
    await writeFile(new URL(name, dir), Buffer.from(await file.arrayBuffer()));
    css += `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};font-display:swap;src:url('/fonts/${name}') format('woff2');}\n`;
    console.log(family, weight, style, name);
  }
}
await writeFile(new URL('fonts.css', dir), css);
await writeFile(new URL('SOURCES.txt', dir), 'Fontshare free commercial fonts: Cabinet Grotesk, Satoshi, Gambetta. Source: https://www.fontshare.com/\nGeist Mono: SIL Open Font License, https://github.com/vercel/geist-font\nDownloaded through the official CSS services. See their license terms.\n');
