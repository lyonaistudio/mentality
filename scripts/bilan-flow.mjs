// Contrôle du Bilan et du Duel avec 6 semaines de données réalistes injectées.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE ?? 'http://localhost:4337/mentality/';
const OUT = new URL('../captures/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const problems = [];
const ok = (c, m) => { if (!c) problems.push(m); };

// Données : 6 semaines (lun, mer, jeu, ven), charges qui montent, pesées hebdo, MMA le mardi.
function seed(profileId, start, gain) {
  const sessions = [], sets = [], fb = [], body = [], mma = [];
  const day0 = Date.parse('2026-11-02T18:00:00+01:00');
  const plan = {
    lundi: [['incline-db-press', 4, 20], ['cable-fly-high', 3, 12.5], ['triceps-rope', 3, 20]],
    mercredi: [['pull-ups', 4, 0], ['barbell-row', 4, 50], ['ez-curl', 3, 25]],
    jeudi: [['squat', 4, start], ['leg-press', 3, 120], ['calf-raise', 4, 60]],
    vendredi: [['db-shoulder-press', 4, 16], ['lateral-raise', 4, 8]],
  };
  const offs = { lundi: 0, mercredi: 2, jeudi: 3, vendredi: 4 };
  for (let w = 0; w < 7; w++) {
    for (const [day, list] of Object.entries(plan)) {
      const t = day0 + (w * 7 + offs[day]) * 86400000;
      if (t > Date.parse('2026-12-16T20:00:00+01:00')) continue;
      if (w === 5 && day === 'vendredi') continue; // une semaine incomplète
      const date = new Date(t).toISOString().slice(0, 10);
      const id = `${profileId}-${date}`;
      sessions.push({ id, profileId, date, day, kind: 'normale', catchUp: false, startedAt: t, endedAt: t + 62 * 60000, status: 'terminée', plan: [], cursor: { exerciseIndex: 0, phase: 'exercise' } });
      list.forEach(([ex, n, kg0], k) => {
        const kg = kg0 + Math.floor(w / 2) * (ex === 'squat' ? gain : ex === 'pull-ups' ? 0 : 2.5);
        for (let i = 0; i < n; i++) sets.push({ id: `${id}-${ex}-${i}`, sessionId: id, profileId, exerciseId: ex, setIndex: i, kg, reps: 8 + (w % 2) + (i === n - 1 ? -1 : 0), validatedAt: t + (k * 10 + i) * 60000, warmup: false });
        fb.push({ sessionId: id, exerciseId: ex, profileId, rir: 1 });
      });
    }
    const wd = new Date(day0 + (w * 7 + 1) * 86400000).toISOString().slice(0, 10);
    if (Date.parse(wd) <= Date.parse('2026-12-16')) {
      body.push({ id: `${profileId}-w${w}`, profileId, date: wd, weightKg: Math.round(((profileId === 'zonzal' ? 75 : 72) + w * 0.27 + (w % 2 ? 0.15 : -0.1)) * 10) / 10, ...(w === 0 || w === 4 ? { waistCm: profileId === 'zonzal' ? 80 + w * 0.05 : 78 } : {}) });
      mma.push({ id: `${profileId}-m${w}`, profileId, date: wd, durationMin: 75, intensity: 6 + (w % 3), createdAt: Date.parse(wd) });
    }
  }
  return { sessions, sets, fb, body, mma };
}

async function inject(page, data) {
  await page.evaluate(async (d) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('mentality'); r.onsuccess = () => res(r.result); r.onerror = rej; });
    const tx = db.transaction(['sessions', 'sets', 'exerciseFeedback', 'bodyMetrics', 'mma'], 'readwrite');
    for (const s of d.sessions) tx.objectStore('sessions').put(s);
    for (const s of d.sets) tx.objectStore('sets').put(s);
    for (const s of d.fb) tx.objectStore('exerciseFeedback').put(s);
    for (const s of d.body) tx.objectStore('bodyMetrics').put(s);
    for (const s of d.mma) tx.objectStore('mma').put(s);
    await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej; });
    db.close();
  }, data);
}

const browser = await chromium.launch({ channel: 'chrome' });
for (const { w, h } of [{ w: 375, h: 667 }, { w: 393, h: 852 }]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', acceptDownloads: true });
  // Pas de feuille de partage système pendant le test : téléchargement classique.
  await ctx.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }); });
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date('2026-12-16T19:00:00+01:00') });
  page.on('pageerror', (e) => problems.push(`[${w}] page: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`[${w}] console: ${m.text()}`); });
  const shot = async (name) => {
    await page.waitForTimeout(400);
    ok(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `[${w}] ${name} : débordement horizontal`);
    await page.screenshot({ path: fileURLToPath(new URL(`${w}x${h}-p3-${name}.png`, OUT)) });
  };
  const section = async (id, name) => { await page.locator(`#${id}`).scrollIntoViewIfNeeded(); await page.evaluate((i) => document.getElementById(i).scrollIntoView({ block: 'start' }), id); await shot(name); };

  await page.goto(BASE);
  await page.getByRole('button', { name: 'C’est Toto' }).click();
  await inject(page, seed('zonzal', 70, 5));
  await inject(page, seed('toto', 60, 2.5));
  await page.reload();

  // Toto exporte son bilan
  await page.getByRole('button', { name: 'Bilan', exact: true }).click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter mon bilan' }).click();
  const file = await (await dl).path();
  const totoFile = JSON.parse(readFileSync(file, 'utf8'));
  ok(totoFile.type === 'mentality-bilan' && totoFile.name === 'Toto', `[${w}] export du bilan incorrect`);
  ok(Object.keys(totoFile.exercises).length === 11, `[${w}] export : ${Object.keys(totoFile.exercises).length} exercices au lieu de 11`);

  // Zonzal
  await page.getByRole('button', { name: /Réglages/ }).click();
  await page.getByRole('button', { name: 'Zonzal' }).click();
  await page.getByRole('button', { name: 'Retour' }).click();
  await page.waitForTimeout(400);
  await shot('01-regularite');
  ok((await page.locator('.bl-hero').first().textContent())?.replace(/\s/g, '') === '2/4', `[${w}] régularité de la semaine incorrecte : ${await page.locator('.bl-hero').first().textContent()}`);
  ok((await page.locator('.bl-hero').nth(1).textContent()) === '0', `[${w}] série de semaines attendue 0 (semaine en cours incomplète) : ${await page.locator('.bl-hero').nth(1).textContent()}`);
  await page.getByRole('gridcell', { name: /^10, séance/ }).click();
  ok(await page.getByText(/Jambes · 11 séries · 62 min/).count() === 1, `[${w}] détail du jour absent`);
  await page.getByRole('button', { name: 'Mois précédent' }).click();
  await section('bl-reg', '02-calendrier-novembre');

  await page.locator('.bl-select select').selectOption('squat');
  await page.waitForTimeout(300);
  const svg = page.locator('#bl-ex ~ .lc svg, .bl-section:has(#bl-ex) .lc-svg').first();
  const box = await svg.boundingBox();
  await page.evaluate(() => document.getElementById('bl-ex').scrollIntoView({ block: 'start' }));
  const b2 = await svg.boundingBox();
  await page.mouse.move(b2.x + b2.width * 0.6, b2.y + b2.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(200);
  ok(await page.locator('.lc-tip').count() === 1, `[${w}] infobulle absente au toucher`);
  await shot('03-courbe-squat');
  await page.mouse.up();
  void box;
  await page.getByRole('tab', { name: '1RM estimé' }).click();
  await page.locator('.bl-section:has(#bl-ex) .lc-toggle').click();
  ok(await page.locator('.bl-section:has(#bl-ex) .lc-table tbody tr').count() === 6, `[${w}] tableau du squat : ${await page.locator('.bl-section:has(#bl-ex) .lc-table tbody tr').count()} lignes au lieu de 6`);
  await section('bl-ex', '04-1rm-tableau');

  await section('bl-mus', '05-muscles');
  await page.getByRole('tab', { name: 'Semaine dernière' }).click();
  await section('bl-mus', '06-muscles-semaine-derniere');
  await section('bl-rec', '07-records');
  await section('bl-body', '08-poids');
  ok(await page.getByRole('button', { name: 'Ajouter mon tour de taille (facultatif)' }).count() === 0, `[${w}] (zonzal a déjà des mesures : la saisie doit être visible)`);

  // Duel : Zonzal importe le fichier de Toto
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Importer le bilan de mon pote' }).click();
  await (await chooser).setFiles(file);
  await page.waitForTimeout(600);
  ok(await page.getByText('Bilan de Toto importé.').count() === 1, `[${w}] import du duel échoué`);
  const squatRow = page.locator('.bl-duel tr', { hasText: 'Squat' });
  ok((await squatRow.count()) === 1, `[${w}] ligne Squat absente du duel`);
  await section('bl-duel', '09-duel');
  await ctx.close();

  // Profil sans tour de taille : la saisie est repliée et rien n'est réclamé
  const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => problems.push(`[${w}] page vide: ${e.message}`));
  await p2.goto(BASE);
  await p2.getByRole('button', { name: 'C’est Toto' }).click();
  await p2.getByRole('button', { name: 'Bilan', exact: true }).click();
  await p2.waitForTimeout(400);
  await p2.screenshot({ path: fileURLToPath(new URL(`${w}x${h}-p3-10-vide.png`, OUT)) });
  ok(await p2.getByRole('button', { name: 'Ajouter mon tour de taille (facultatif)' }).count() === 1, `[${w}] bouton tour de taille facultatif absent`);
  await p2.getByRole('button', { name: 'Enregistrer la pesée' }).click();
  await p2.waitForTimeout(300);
  ok(await p2.getByText('Pesée enregistrée.').count() === 1, `[${w}] pesée non enregistrée`);
  await p2.evaluate(() => document.getElementById('bl-body').scrollIntoView({ block: 'start' }));
  await p2.waitForTimeout(300);
  await p2.screenshot({ path: fileURLToPath(new URL(`${w}x${h}-p3-11-pesee.png`, OUT)) });
  await ctx2.close();
}
await browser.close();
console.log(problems.length ? problems.join('\n') : 'Bilan et Duel : aucun problème détecté');
