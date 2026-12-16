// Génère les icônes PNG de l'app à partir de scripts/icon.svg (Playwright / Chromium).
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const src = readFileSync(new URL('./icon.svg', import.meta.url), 'utf8');
const variants = [
  { file: 'icon-180.png', size: 180, scale: 1 },
  { file: 'icon-192.png', size: 192, scale: 1 },
  { file: 'icon-512.png', size: 512, scale: 1 },
  // Maskable : le disque tient dans la zone sûre (cercle de 80 %).
  { file: 'icon-maskable-512.png', size: 512, scale: 0.78 },
];

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
for (const v of variants) {
  const svg = src.replace('SCALE', String(v.scale));
  await page.setViewportSize({ width: v.size, height: v.size });
  await page.setContent(`<html><body style="margin:0">${svg.replace('<svg ', `<svg width="${v.size}" height="${v.size}" `)}</body></html>`);
  writeFileSync(new URL(`../public/icons/${v.file}`, import.meta.url), await page.screenshot({ omitBackground: false }));
  console.log('ok', v.file);
}
// Favicon SVG sans fond carré
writeFileSync(new URL('../public/favicon.svg', import.meta.url),
  src.replace('SCALE', '1').replace('<rect width="512" height="512" fill="#161A23"/>', ''));
await browser.close();
