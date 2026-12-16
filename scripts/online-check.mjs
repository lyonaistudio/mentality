// Vérifie le site en ligne : pas de page blanche, pas d'erreur, hors ligne, lien inconnu.
import { chromium } from '@playwright/test';
const BASE = process.env.BASE ?? 'https://lyonaistudio.github.io/mentality/';
const problems = [];
const ok = (c, m) => { if (!c) problems.push(m); };
const browser = await chromium.launch({ channel: 'chrome' });
for (const [w, h] of [[375, 667], [393, 852]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  const page = await ctx.newPage();
  const bad = [];
  page.on('pageerror', (e) => problems.push(`[${w}] page: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text())) problems.push(`[${w}] console: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(BASE)) bad.push(`${r.status()} ${r.url()}`); });
  await page.goto(BASE);
  await page.getByText(/Qui s’entraîne/).waitFor({ timeout: 10000 }).catch(() => {});
  ok(await page.getByText(/Qui s’entraîne/).count() === 1, `[${w}] écran de choix du profil absent (page blanche ?)`);
  await page.getByRole('button', { name: 'C’est Toto' }).click();
  for (const t of ['Programme', 'Bilan', 'Coach', 'Aujourd’hui']) {
    await page.getByRole('button', { name: t, exact: true }).click();
    await page.waitForTimeout(300);
    ok((await page.locator('main').innerText()).trim().length > 50, `[${w}] onglet ${t} vide`);
  }
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.display')).fontFamily.includes('Big Shoulders')), `[${w}] police des titres absente`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  ok(await page.evaluate(() => !!navigator.serviceWorker.controller), `[${w}] service worker inactif`);
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForTimeout(800);
  ok((await page.locator('main').innerText()).trim().length > 50, `[${w}] hors ligne : page vide`);
  await ctx.setOffline(false);
  ok(bad.length === 0, `[${w}] réponses en erreur : ${bad.join(', ')}`);
  await ctx.close();
}
// Lien inconnu (404 de GitHub Pages) : l'appli s'ouvre quand même
const ctx = await browser.newContext();
const p = await ctx.newPage();
await p.goto(BASE + 'lien/inconnu');
await p.getByText(/Qui s’entraîne/).waitFor({ timeout: 10000 }).catch(() => {});
ok(await p.getByText(/Qui s’entraîne/).count() === 1, 'lien inconnu : l’appli ne s’ouvre pas');
await browser.close();
console.log(problems.length ? problems.join('\n') : 'Site en ligne : aucun problème détecté');
