// Phase 5 : hors ligne, « Nouvelle version disponible », rappel d'export mensuel, export puis import.
import { chromium } from '@playwright/test';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE ?? 'http://localhost:4337/mentality/';
const OUT = new URL('../captures/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const problems = [];
const ok = (c, m) => { if (!c) problems.push(m); };
const browser = await chromium.launch({ channel: 'chrome' });

for (const [w, h] of [[375, 667], [393, 852]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', acceptDownloads: true });
  await ctx.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }); });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`[${w}] page: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(m.text())) problems.push(`[${w}] console: ${m.text()}`); });
  const shot = (n) => page.screenshot({ path: fileURLToPath(new URL(`${w}x${h}-p5-${n}.png`, OUT)) });

  await page.goto(BASE);
  await page.getByRole('button', { name: 'C’est Zonzal' }).click();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  ok(await page.evaluate(() => !!navigator.serviceWorker.controller), `[${w}] service worker ne contrôle pas la page`);

  // Hors ligne : l'appli s'ouvre quand même
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForTimeout(800);
  ok(await page.getByRole('button', { name: 'Commencer la séance' }).count() + await page.getByRole('button', { name: 'MMA fait' }).count() + await page.getByRole('button', { name: 'Rattraper une séance' }).count() > 0, `[${w}] hors ligne : page vide`);
  await page.getByRole('button', { name: 'Bilan', exact: true }).click();
  await page.waitForTimeout(400);
  ok(await page.getByText('Régularité').count() === 1, `[${w}] hors ligne : Bilan absent`);
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.display')).fontFamily.includes('Big Shoulders')), `[${w}] hors ligne : police des titres non chargée`);
  await shot('01-hors-ligne');
  await ctx.setOffline(false);

  // Nouvelle version : on recompile pendant que l'appli est ouverte
  const v1 = await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.scriptURL);
  execSync('npm run build', { stdio: 'ignore', cwd: fileURLToPath(new URL('..', import.meta.url)) });
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
  await page.getByText('Nouvelle version disponible.').waitFor({ timeout: 20000 }).catch(() => {});
  ok(await page.getByText('Nouvelle version disponible.').count() === 1, `[${w}] bandeau « Nouvelle version disponible » absent`);
  await shot('02-nouvelle-version');
  const before = await page.evaluate(() => performance.timeOrigin);
  await page.getByRole('button', { name: 'Mettre à jour' }).click();
  await page.waitForFunction((t) => performance.timeOrigin !== t, before, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  ok(await page.evaluate((t) => performance.timeOrigin !== t, before), `[${w}] la page ne s'est pas rechargée après « Mettre à jour »`);
  ok(await page.getByText('Nouvelle version disponible.').count() === 0, `[${w}] bandeau encore là après mise à jour`);
  void v1;

  // Rappel d'export mensuel (une séance il y a plus d'un mois)
  await page.evaluate(async () => {
    const db = await new Promise((res) => { const r = indexedDB.open('mentality'); r.onsuccess = () => res(r.result); });
    const tx = db.transaction(['sessions', 'sets'], 'readwrite');
    const t = Date.now() - 40 * 86400000;
    const date = new Date(t).toISOString().slice(0, 10);
    tx.objectStore('sessions').put({ id: 'old', profileId: 'zonzal', date, day: 'lundi', kind: 'normale', catchUp: false, startedAt: t, endedAt: t + 3600000, status: 'terminée', plan: [], cursor: { exerciseIndex: 0, phase: 'exercise' } });
    tx.objectStore('sets').put({ id: 'old-1', sessionId: 'old', profileId: 'zonzal', exerciseId: 'incline-db-press', setIndex: 0, kg: 22, reps: 10, validatedAt: t, warmup: false });
    await new Promise((r) => { tx.oncomplete = r; });
    db.close();
  });
  await page.getByRole('button', { name: 'Aujourd’hui' }).click();
  await page.reload();
  await page.waitForTimeout(800);
  ok(await page.getByText('Sauvegarde du mois.').count() === 1, `[${w}] rappel d'export mensuel absent`);
  await shot('03-rappel-export');
  const dl = page.waitForEvent('download');
  await page.locator('.today-banner', { hasText: 'Sauvegarde du mois.' }).getByRole('button', { name: 'Exporter' }).click();
  const d = await dl;
  ok(/^mentality-sauvegarde-zonzal-\d{4}-\d{2}-\d{2}\.json$/.test(d.suggestedFilename()), `[${w}] nom de fichier : ${d.suggestedFilename()}`);
  const file = await d.path();
  const snap = JSON.parse(readFileSync(file, 'utf8'));
  ok(snap.type === 'mentality-sauvegarde' && snap.sets.length === 1, `[${w}] fichier exporté incorrect`);
  await page.waitForTimeout(500);
  ok(await page.getByText('Sauvegarde du mois.').count() === 0, `[${w}] rappel encore là après l'export`);

  // Import sur une base effacée
  await page.evaluate(async () => {
    const db = await new Promise((res) => { const r = indexedDB.open('mentality'); r.onsuccess = () => res(r.result); });
    const tx = db.transaction(['sessions', 'sets'], 'readwrite');
    tx.objectStore('sessions').clear(); tx.objectStore('sets').clear();
    await new Promise((r) => { tx.oncomplete = r; });
    db.close();
  });
  await page.getByRole('button', { name: /Réglages/ }).click();
  await page.locator('.settings-code', { hasText: 'Fichier de sauvegarde' }).scrollIntoViewIfNeeded();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Importer', exact: true }).click();
  await (await chooser).setFiles(file);
  await page.locator('.sheet').getByRole('button', { name: 'Importer', exact: true }).click();
  await page.waitForTimeout(600);
  ok(await page.getByText('Sauvegarde importée.').count() === 1, `[${w}] import non confirmé`);
  const n = await page.evaluate(async () => {
    const db = await new Promise((res) => { const r = indexedDB.open('mentality'); r.onsuccess = () => res(r.result); });
    const c = await new Promise((res) => { const q = db.transaction('sets').objectStore('sets').count(); q.onsuccess = () => res(q.result); });
    db.close(); return c;
  });
  ok(n === 1, `[${w}] import : ${n} série(s) au lieu de 1`);
  await page.evaluate(() => document.querySelector('.settings-version-info').scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(300);
  await shot('04-reglages-fichier');
  ok(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `[${w}] débordement horizontal`);
  await ctx.close();
}
await browser.close();
console.log(problems.length ? problems.join('\n') : 'PWA : aucun problème détecté');
