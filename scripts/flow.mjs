// Parcours réel de séance dans Chrome, aux deux tailles d'iPhone.
// Vérifie : séance, repos, reprise après fermeture, ressenti, fin, record, verdict « Monte ».
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE ?? 'http://localhost:4337/mentality/';
const OUT = new URL('../captures/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const problems = [];
const ok = (cond, msg) => { if (!cond) problems.push(msg); };

const browser = await chromium.launch({ channel: 'chrome' });
for (const { w, h } of [{ w: 375, h: 667 }, { w: 393, h: 852 }]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`[${w}] page: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`[${w}] console: ${m.text()}`); });
  const shot = async (name) => {
    await page.waitForTimeout(350);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    ok(!overflow, `[${w}] ${name} : débordement horizontal`);
    await page.screenshot({ path: fileURLToPath(new URL(`${w}x${h}-p2-${name}.png`, OUT)) });
  };
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click();

  await page.goto(BASE);
  await page.getByRole('button', { name: 'C’est Zonzal' }).click();
  await shot('01-aujourdhui');

  await click('Commencer la séance');
  await shot('02-echauffement');
  await click('Échauffement fait');
  await shot('03-exercice-premiere');
  ok(await page.getByText('Trouve ta charge').count() === 1, `[${w}] verdict « Trouve ta charge » absent`);

  // Tractions au poids du corps : charge pré-remplie à 0, 10 reps
  for (let i = 0; i < 4; i++) {
    const reps = page.getByRole('textbox', { name: 'Répétitions' });
    await reps.fill('10'); await reps.blur();
    await click('Valider la série');
    if (i === 0) {
      await shot('04-repos');
      ok(await page.getByRole('dialog', { name: 'Repos' }).count() === 1, `[${w}] écran de repos absent`);
      await click('Plus 15 secondes');
      // Reprise : on « ferme » l'app au milieu du repos
      await page.reload();
      await page.waitForTimeout(600);
      ok(await page.getByRole('dialog', { name: 'Repos' }).count() === 1, `[${w}] le repos n'a pas repris après fermeture`);
    }
    if (i === 3) {
      await shot('05-ressenti');
      await page.getByRole('button', { name: '2 en réserve' }).click();
    }
    await click('Passer');
    await page.waitForTimeout(500);
  }
  ok(await page.getByText('La dernière fois').count() === 0, `[${w}] « dernière fois » affiché à tort`);
  await click('Exercice suivant');
  await shot('06-exercice-2');
  await click('Options');
  await shot('07-menu');
  await click('Terminer la séance maintenant');
  await shot('08-fin');
  await click('Terminer');

  // Deuxième séance (rattrapage du mercredi) : verdict « Monte » puis record
  await click('Faire la séance d’un autre jour');
  await shot('09-rattrapage');
  await page.getByRole('button', { name: /Mercredi · Dos et biceps/ }).click();
  await click('Échauffement fait');
  const monte = await page.locator('.verdict-title').textContent();
  ok(monte?.startsWith('Monte à 2,5 kg'), `[${w}] verdict attendu « Monte à 2,5 kg », obtenu « ${monte} »`);
  ok((await page.getByText('0 kg × 10, 10, 10, 10').count()) === 1, `[${w}] « La dernière fois » incorrect`);
  await shot('10-verdict-monte');
  await click('Valider la série');
  await click('Passer');
  await page.waitForTimeout(500);
  await click('Options');
  await click('Terminer la séance maintenant');
  await page.waitForTimeout(1200);
  ok(await page.getByText('Record battu').count() === 1, `[${w}] record non détecté`);
  await shot('11-record');
  await click('Terminer');

  // Programme : mode modification
  await page.getByRole('button', { name: 'Programme' }).click();
  await click('Modifier');
  await page.getByRole('button', { name: /^Descendre Tractions/ }).click();
  await page.waitForTimeout(300);
  const first = await page.locator('.program-name').first().textContent();
  ok(first === 'Rowing barre', `[${w}] réordonner a échoué (${first})`);
  await shot('12-programme-edition');
  await page.getByRole('button', { name: /Rowing barre/ }).first().click();
  await shot('13-modifier-exercice');
  await page.getByRole('button', { name: 'Fermer' }).click();
  await click('Recharger le programme d’origine');
  await click('Recharger');
  await page.waitForTimeout(300);
  ok((await page.locator('.program-name').first().textContent()) === 'Tractions', `[${w}] rechargement du programme d'origine a échoué`);

  // Fiche : pas de charge et semaine par semaine
  await click('Terminé');
  await page.getByRole('button', { name: /Tractions/ }).first().click();
  await page.locator('.sheet').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await shot('14-fiche-semaines');
  await page.getByRole('button', { name: 'Fermer' }).click();
  await ctx.close();

  // Mardi : MMA fait ; jeudi : séance courte
  const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => problems.push(`[${w}] page (mardi): ${e.message}`));
  await p2.clock.install({ time: new Date('2026-12-15T18:00:00+01:00') });
  await p2.goto(BASE);
  await p2.getByRole('button', { name: 'C’est Toto' }).click();
  await p2.getByRole('button', { name: 'MMA fait', exact: true }).click();
  await p2.getByRole('radio', { name: '8' }).click();
  await p2.waitForTimeout(300);
  await p2.screenshot({ path: fileURLToPath(new URL(`${w}x${h}-p2-15-mma.png`, OUT)) });
  await p2.getByRole('button', { name: 'Enregistrer' }).click();
  await p2.waitForTimeout(300);
  ok(await p2.getByText('MMA fait : 60 min, intensité 8/10.').count() === 1, `[${w}] MMA non enregistré`);
  // Le lendemain (jeudi n'est pas le lendemain : on passe au mercredi 16)
  await p2.clock.setSystemTime(new Date('2026-12-16T18:00:00+01:00'));
  await p2.reload();
  await p2.getByRole('button', { name: 'Pas en forme ? Séance courte' }).click();
  await p2.waitForTimeout(300);
  await p2.screenshot({ path: fileURLToPath(new URL(`${w}x${h}-p2-16-courte.png`, OUT)) });
  await p2.getByRole('button', { name: 'Lancer la séance courte' }).click();
  await p2.getByRole('button', { name: 'Échauffement fait' }).click();
  ok(((await p2.locator('.ex-count').textContent()) ?? '').replace(/\s/g, '') === '1/4', `[${w}] la séance courte n'a pas 4 exercices`);
  await p2.waitForTimeout(400);
  await p2.screenshot({ path: fileURLToPath(new URL(`${w}x${h}-p2-17-courte-exercice.png`, OUT)) });
  await ctx2.close();
}
await browser.close();
console.log(problems.length ? problems.join('\n') : 'Parcours complet : aucun problème détecté');
