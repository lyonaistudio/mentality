// Phase 4 de bout en bout : Worker local (wrangler dev), sauvegarde, restauration sur un « nouveau téléphone »,
// coach, check-list, bandeau de 17h, lien de la notification, rappel push.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = 'http://localhost:4337/mentality/';
const WORKER = 'http://127.0.0.1:8787';
const CODE = 'code-local-de-test';
const OUT = new URL('../captures/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const problems = [];
const notes = [];
const ok = (c, m) => { if (!c) problems.push(m); };

function seed() {
  const P = 'zonzal';
  const sessions = [], sets = [], body = [];
  const sq = [['2026-11-26', 8], ['2026-12-03', 7], ['2026-12-10', 6]];
  for (const [date, reps] of sq) {
    const t = Date.parse(`${date}T18:00:00+01:00`);
    const id = `s-${date}`;
    sessions.push({ id, profileId: P, date, day: 'jeudi', kind: 'normale', catchUp: false, startedAt: t, endedAt: t + 3600_000, status: 'terminée', plan: [], cursor: { exerciseIndex: 0, phase: 'exercise' } });
    for (let i = 0; i < 4; i++) sets.push({ id: `${id}-${i}`, sessionId: id, profileId: P, exerciseId: 'squat', setIndex: i, kg: 80, reps, validatedAt: t + i * 180_000, warmup: false });
  }
  for (const [date, kg] of [['2026-11-25', 75], ['2026-12-02', 75.1], ['2026-12-09', 74.9], ['2026-12-16', 75]]) body.push({ id: `w-${date}`, profileId: P, date, weightKg: kg });
  return { sessions, sets, body };
}
async function inject(page, d) {
  await page.evaluate(async (d) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('mentality'); r.onsuccess = () => res(r.result); r.onerror = rej; });
    const tx = db.transaction(['sessions', 'sets', 'bodyMetrics'], 'readwrite');
    d.sessions.forEach((s) => tx.objectStore('sessions').put(s));
    d.sets.forEach((s) => tx.objectStore('sets').put(s));
    d.body.forEach((s) => tx.objectStore('bodyMetrics').put(s));
    await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej; });
    db.close();
  }, d);
}
const counts = (page) => page.evaluate(async () => {
  const db = await new Promise((res) => { const r = indexedDB.open('mentality'); r.onsuccess = () => res(r.result); });
  const n = (s) => new Promise((res) => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => res(q.result); });
  const out = { sessions: await n('sessions'), sets: await n('sets'), bodyMetrics: await n('bodyMetrics') };
  db.close();
  return out;
});

const browser = await chromium.launch({ channel: 'chrome' });
const mk = async (w, h, extra = {}) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', ...extra });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`[${w}] page: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`[${w}] console: ${m.text()}`); });
  const shot = async (name) => {
    await page.waitForTimeout(350);
    ok(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `[${w}] ${name} : débordement horizontal`);
    await page.screenshot({ path: fileURLToPath(new URL(`${w}x${h}-p4-${name}.png`, OUT)) });
  };
  return { ctx, page, shot };
};

for (const [w, h] of [[393, 852], [375, 667]]) {
  // ——— Téléphone 1 ———
  const A = await mk(w, h, { permissions: ['notifications'] });
  const { page, shot } = A;
  await page.clock.install({ time: new Date('2026-12-16T17:30:00+01:00') });
  await page.goto(BASE);
  await page.getByRole('button', { name: 'C’est Zonzal' }).click();
  await inject(page, seed());
  await page.reload();
  await page.waitForTimeout(500);
  ok(await page.getByText('Créatine prise ?').count() === 1, `[${w}] bandeau créatine absent à 17h30`);
  ok(await page.getByText('Sauvegarde en ligne pas encore activée.').count() === 1, `[${w}] bandeau « sauvegarde pas activée » absent`);
  await shot('01-aujourdhui-bandeaux');

  // Serveur : mauvais code puis bon code
  await page.getByRole('button', { name: 'Régler' }).click();
  await page.getByLabel('Adresse du serveur').fill(WORKER);
  await page.getByLabel('Code d’accès').fill('faux');
  await page.getByRole('button', { name: 'Vérifier et enregistrer' }).click();
  await page.waitForTimeout(800);
  ok(await page.getByText('Code d’accès refusé par le serveur.').count() === 1, `[${w}] mauvais code non signalé`);
  await page.getByLabel('Code d’accès').fill(CODE);
  await page.getByRole('button', { name: 'Vérifier et enregistrer' }).click();
  await page.waitForTimeout(800);
  ok(await page.getByText('Serveur joint, réglages enregistrés.').count() === 1, `[${w}] serveur non enregistré`);
  await page.getByRole('button', { name: 'Sauvegarder maintenant' }).click();
  await page.waitForTimeout(1500);
  ok(await page.getByText('Sauvegarde envoyée.').count() === 1, `[${w}] sauvegarde non envoyée`);
  ok(await page.getByText(/Dernière sauvegarde : aujourd’hui à 17:3\d/).count() === 1, `[${w}] « Dernière sauvegarde » absente`);
  await page.getByRole('button', { name: 'Afficher', exact: true }).click();
  const recovery = (await page.getByLabel('Code de récupération').first().textContent()).trim();
  ok(/^([A-Z2-9]{4}-){5}[A-Z2-9]{4}$/.test(recovery), `[${w}] code de récupération mal formé`);
  await page.locator('#st-bk').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById('st-bk').scrollIntoView({ block: 'start' }));
  await shot('02-reglages-sauvegarde');
  await page.getByRole('button', { name: 'Retour' }).click();

  // Coach
  await page.getByRole('button', { name: 'Coach', exact: true }).click();
  await page.waitForTimeout(600);
  ok(await page.getByText('Tes performances baissent').count() === 1, `[${w}] conseil « perfs en baisse » absent`);
  ok(await page.getByText('Poids stable depuis 3 semaines').count() === 1, `[${w}] conseil « poids stable » absent`);
  await shot('03-coach-haut');
  await page.evaluate(() => document.getElementById('co-adv').scrollIntoView({ block: 'start' }));
  await shot('04-coach-conseils');
  await page.getByRole('button', { name: 'Ajouter 150 kcal' }).click();
  await page.getByRole('button', { name: 'Confirmer' }).click();
  await page.waitForTimeout(500);
  ok(await page.getByText('Ajustement en cours').count() === 1, `[${w}] ajustement kcal non pris en compte`);
  ok(await page.getByText(/plus 150 ajustées par le coach/).count() === 1, `[${w}] objectif kcal non recalculé`);
  await page.getByRole('button', { name: 'Passer en semaine allégée' }).click();
  await page.getByRole('button', { name: 'Confirmer' }).click();
  await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('co-nut').scrollIntoView({ block: 'start' }));
  await shot('05-coach-nutrition');
  await page.evaluate(() => document.getElementById('co-rem').scrollIntoView({ block: 'start' }));
  await shot('06-coach-rappel');

  // Aujourd'hui : semaine allégée prise en compte
  await page.getByRole('button', { name: 'Aujourd’hui' }).click();
  await page.waitForTimeout(400);
  ok(await page.getByText(/semaine allégée, moitié des séries/).count() === 1, `[${w}] semaine allégée non appliquée`);

  // Toucher la notification = ouvrir sur la case créatine
  await page.goto(`${BASE}?ouvrir=creatine`);
  await page.waitForTimeout(800);
  ok(await page.evaluate(() => document.activeElement?.id) === 'check-creatine', `[${w}] lien de notification : case créatine non ciblée`);
  ok(!(await page.evaluate(() => location.search.includes('ouvrir'))), `[${w}] paramètre ouvrir non nettoyé`);
  await shot('08-lien-creatine');
  await page.locator('#check-creatine').click();
  await page.getByRole('button', { name: 'Aujourd’hui' }).click();
  await page.waitForTimeout(400);
  ok(await page.getByText('Créatine prise ?').count() === 0, `[${w}] bandeau créatine encore là après la case cochée`);

  // Panne serveur : alerte visible
  await page.evaluate(async () => {
    const db = await new Promise((res) => { const r = indexedDB.open('mentality'); r.onsuccess = () => res(r.result); });
    const tx = db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put({ key: 'server', value: { url: 'http://127.0.0.1:8799', code: 'code-local-de-test' } });
    await new Promise((r) => { tx.oncomplete = r; });
    db.close();
  });
  await page.getByRole('button', { name: /Réglages/ }).click();
  await page.getByRole('button', { name: 'Sauvegarder maintenant' }).click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Retour' }).click();
  await page.waitForTimeout(400);
  ok(await page.getByText('La sauvegarde en ligne a échoué.').count() === 1, `[${w}] alerte d'échec de sauvegarde absente`);
  await shot('09-alerte-sauvegarde');
  const before = await counts(page);
  await A.ctx.close();

  // ——— Téléphone 2 : restauration ———
  const B = await mk(w, h);
  await B.page.goto(BASE);
  await B.page.getByRole('button', { name: 'C’est Zonzal' }).click();
  await B.page.getByRole('button', { name: /Réglages/ }).click();
  await B.page.getByLabel('Adresse du serveur').fill(WORKER);
  await B.page.getByLabel('Code d’accès').fill(CODE);
  await B.page.getByRole('button', { name: 'Vérifier et enregistrer' }).click();
  await B.page.waitForTimeout(800);
  await B.page.getByRole('button', { name: 'Restaurer une sauvegarde en ligne' }).click();
  await B.page.getByLabel(/Code de récupération de Zonzal/).fill(recovery.toLowerCase());
  await B.page.getByRole('button', { name: 'Voir les sauvegardes' }).click();
  await B.page.waitForTimeout(1000);
  await B.shot('10-restauration-liste');
  await B.page.locator('.settings-version').first().click();
  await B.page.getByRole('button', { name: 'Restaurer', exact: true }).click();
  await B.page.waitForTimeout(1200);
  ok(await B.page.getByText(/restaurée\.$/).count() === 1, `[${w}] restauration non confirmée`);
  const after = await counts(B.page);
  ok(after.sessions === before.sessions && after.sets === before.sets && after.bodyMetrics === before.bodyMetrics,
    `[${w}] restauration incomplète : ${JSON.stringify(after)} au lieu de ${JSON.stringify(before)}`);
  await B.page.getByRole('button', { name: 'Retour' }).click();
  await B.page.getByRole('button', { name: 'Bilan', exact: true }).click();
  await B.page.waitForTimeout(500);
  ok(await B.page.locator('.bl-select select').count() === 1, `[${w}] Bilan vide après restauration`);
  await B.ctx.close();

  // ——— iPhone dans Safari (pas encore sur l'écran d'accueil) ———
  const C = await mk(w, h, { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1' });
  await C.page.goto(BASE);
  await C.page.getByRole('button', { name: 'C’est Toto' }).click();
  await C.page.getByRole('button', { name: 'Coach', exact: true }).click();
  await C.page.evaluate(() => document.getElementById('co-rem').scrollIntoView({ block: 'start' }));
  ok(await C.page.getByText(/« Sur l’écran d’accueil »/).count() === 1, `[${w}] explication écran d'accueil absente dans Safari`);
  ok(await C.page.getByRole('button', { name: 'Activer le rappel de 17h' }).count() === 0, `[${w}] bouton d'activation visible dans Safari`);
  await C.shot('11-safari-installer');
  await C.ctx.close();
}
await browser.close();

// ——— Rappel push : vrai Chrome (profil dédié, le push est refusé en navigation privée) ———
{
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(process.env.PROFILE_DIR ?? tmpdir(), 'mentality-push-'));
  const ctx = await chromium.launchPersistentContext(dir, { channel: 'chrome', viewport: { width: 393, height: 852 }, locale: 'fr-FR', timezoneId: 'Europe/Paris', permissions: ['notifications'] });
  const page = ctx.pages()[0] ?? await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`[push] page: ${e.message}`));
  await page.goto(BASE);
  await page.getByRole('button', { name: 'C’est Toto' }).click();
  await page.getByRole('button', { name: /Réglages/ }).click();
  await page.getByLabel('Adresse du serveur').fill(WORKER);
  await page.getByLabel('Code d’accès').fill(CODE);
  await page.getByRole('button', { name: 'Vérifier et enregistrer' }).click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Retour' }).click();
  await page.getByRole('button', { name: 'Coach', exact: true }).click();
  await page.evaluate(() => document.getElementById('co-rem').scrollIntoView({ block: 'start' }));
  await page.getByRole('button', { name: 'Activer le rappel de 17h' }).click();
  await page.waitForTimeout(8000);
  const status = (await page.locator('.co-status').textContent()).trim();
  notes.push(`Abonnement push (Chrome) : « ${status} »`);
  if (/^Activé/.test(status)) {
    const endpoint = await page.evaluate(async () => (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.endpoint ?? '');
    notes.push(`Service de push : ${new URL(endpoint).hostname}`);
    await page.getByRole('button', { name: 'Envoyer une notification test' }).click();
    await page.waitForTimeout(6000);
    notes.push(`Notification test : « ${(await page.locator('.co-section:has(#co-rem) .co-note').allTextContents()).join(' / ')} »`);
    // Le service worker l'a-t-il vraiment reçue, déchiffrée et affichée ?
    const shown = await page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => `${n.title} — ${n.body}`));
    notes.push(`Notification affichée par le téléphone : ${shown.length ? shown.join(' | ') : 'aucune'}`);
    ok(shown.some((t) => t.includes('Créatine : 3 à 5 g avant la salle, Toto.')), '[push] notification non affichée par le service worker');
  } else {
    notes.push(`Détail : ${(await page.locator('.co-section:has(#co-rem) .co-error').allTextContents()).join(' ')}`);
  }
  await page.screenshot({ path: fileURLToPath(new URL('393x852-p4-07-rappel.png', OUT)) });
  await ctx.close();
  rmSync(dir, { recursive: true, force: true });
}
console.log(notes.join('\n'));
console.log(problems.length ? problems.join('\n') : 'Phase 4 : aucun problème détecté');
