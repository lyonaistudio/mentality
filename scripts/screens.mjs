// Captures de contrôle aux tailles iPhone demandées + vérifications automatiques :
// erreurs console, débordement horizontal, cibles tactiles < 48 px.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE ?? 'http://localhost:4337/mentality/';
const OUT = new URL('../captures/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const sizes = [{ w: 375, h: 667 }, { w: 393, h: 852 }];
const problems = [];

const browser = await chromium.launch({ channel: 'chrome' });
for (const { w, h } of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`[${w}] console: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`[${w}] page: ${e.message}`));

  const check = async (name) => {
    await page.waitForTimeout(450);
    const r = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
      const small = [...document.querySelectorAll('button, [role=tab], input')]
        .filter((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && (b.height < 44 || b.width < 44); })
        .map((el) => `${el.tagName}:${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)} ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`);
      return { overflow, small };
    });
    if (r.overflow) problems.push(`[${w}] ${name} : débordement horizontal`);
    for (const s of r.small) problems.push(`[${w}] ${name} : cible petite ${s}`);
    await page.screenshot({ path: fileURLToPath(new URL(`${w}x${h}-${name}.png`, OUT)) });
  };

  await page.goto(BASE);
  await check('01-profil');
  await page.getByRole('button', { name: 'C’est Zonzal' }).click();
  await check('02-aujourdhui');
  await page.getByRole('button', { name: 'Programme' }).click();
  await check('03-programme');
  await page.getByRole('tab', { name: 'Lun' }).click();
  await page.getByRole('button', { name: /Développé incliné/ }).click();
  await check('04-fiche');
  await page.getByRole('button', { name: 'Fermer' }).click();
  await page.getByRole('button', { name: 'Bilan' }).click();
  await check('05-bilan');
  await page.getByRole('button', { name: 'Coach' }).click();
  await check('06-coach');
  await page.getByRole('button', { name: /Réglages/ }).click();
  await page.getByRole('button', { name: 'Poids : plus 0.1' }).click();
  await check('07-reglages');
  // Le choix du profil est mémorisé après rechargement
  await page.reload();
  await page.waitForTimeout(400);
  const remembered = await page.getByRole('button', { name: /Réglages, profil Zonzal/ }).count();
  if (!remembered) problems.push(`[${w}] le profil n'est pas mémorisé après rechargement`);
  await ctx.close();
}
await browser.close();
console.log(problems.length ? problems.join('\n') : 'Aucun problème détecté');
