# Mentality

L'appli de musculation de Zonzal et Toto : la séance du jour, le chrono de repos, la progression, le bilan, le duel et le coach.

Elle s'utilise sur iPhone comme une vraie appli, une fois ajoutée à l'écran d'accueil. Elle marche hors ligne et garde les données de chacun séparées.

**Adresse de l'appli :** <https://lyonaistudio.github.io/mentality/>

---

## 1. Ouvrir l'appli sur iPhone

1. Ouvre **Safari** (pas Chrome) et va sur <https://lyonaistudio.github.io/mentality/>.
2. Touche le bouton **Partager**, le carré avec une flèche vers le haut, en bas de l'écran.
3. Fais défiler et choisis **« Sur l'écran d'accueil »**, puis **Ajouter**.
4. Ouvre **Mentality** depuis sa nouvelle icône (la fonte olympique avec un M). Elle s'ouvre en plein écran, sans la barre de Safari.
5. Choisis ton profil : **Zonzal** ou **Toto**.

> L'appli marche ensuite sans réseau, même à la salle sans 4G. Quand une nouvelle version sort, un bandeau « Nouvelle version disponible » propose de la mettre à jour.

## 2. Activer le rappel créatine de 17h

Le rappel a besoin du serveur Mentality, à créer une seule fois (étape 5).

1. Dans l'appli, ouvre **Réglages** (la roue dentée en haut à droite), puis **Serveur Mentality**.
2. Colle l'**adresse du serveur** et tape le **code d'accès**, puis touche **Vérifier et enregistrer**.
3. Va dans l'onglet **Coach**, section **Rappel créatine de 17h**, et touche **Activer le rappel de 17h**. Accepte les notifications.
4. Touche **Envoyer une notification test** : elle arrive en quelques secondes.

> Il faut iOS 16.4 ou plus récent, et l'appli doit être ouverte depuis l'écran d'accueil, pas depuis Safari. Si tu as refusé les notifications : **Réglages de l'iPhone → Notifications → Mentality**.

## 3. Sauvegarder ses données

Chaque série est enregistrée sur le téléphone dès que tu la valides. Il existe en plus deux copies de secours.

- **En ligne, automatique.** Une fois le serveur renseigné, une copie part après chaque séance et chaque changement important. L'appli affiche « Dernière sauvegarde : … » dans les réglages, et prévient si l'envoi échoue.
  - Dans **Réglages → Sauvegarde**, touche **Afficher** et **recopie ton code de récupération dans tes notes**. Sans lui, impossible de retrouver la sauvegarde sur un nouveau téléphone.
  - Sur un nouveau téléphone : choisis ton profil, renseigne le serveur, puis touche **Restaurer une sauvegarde en ligne** et entre ton code.
- **Dans un fichier.** **Réglages → Sauvegarde → Fichier de sauvegarde → Exporter**, puis choisis **Enregistrer dans Fichiers**. L'appli te le rappelle chaque mois. Le bouton **Importer** recharge un fichier.

## 4. Le Duel

Dans **Bilan → Duel**, touche **Exporter mon bilan** et envoie le fichier à ton pote (AirDrop, Messages). Lui touche **Importer le bilan de mon pote**, et vos progressions sont comparées en pourcentage. Les téléphones ne sont pas synchronisés entre eux.

---

## 5. Pour la personne qui gère le projet

### Ce qu'il faut

- Un compte GitHub (ici `lyonaistudio`).
- [Node.js](https://nodejs.org) 22 ou plus récent.
- [Git](https://git-scm.com).

### Créer le dépôt et envoyer le code (déjà fait pour Mentality)

```
cd "D:\Autres projets\mentality"
gh repo create lyonaistudio/mentality --public --source . --remote origin --push
```

Ensuite, à chaque modification :

```
git add -A
git commit -m "Ce qui a changé"
git push
```

### Activer GitHub Pages (une seule fois)

1. Sur GitHub, ouvre le dépôt, puis **Settings → Pages**.
2. Dans **Build and deployment → Source**, choisis **GitHub Actions**.
3. Chaque `git push` sur `main` lance alors le fichier `.github/workflows/deploy.yml` : tests, compilation, puis mise en ligne sur <https://lyonaistudio.github.io/mentality/>. Le suivi se trouve dans l'onglet **Actions** du dépôt ; compte 1 à 2 minutes.

> Pour envoyer le fichier `.github/workflows/deploy.yml`, l'outil `gh` doit avoir l'autorisation « workflow ». Donne-la une fois avec `gh auth refresh -h github.com -s workflow`.

### Déployer le serveur (Cloudflare, gratuit)

Suis le guide pas à pas [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md) :

1. créer le compte ;
2. lancer `npx wrangler login` ;
3. créer le stockage KV ;
4. ajouter les deux secrets : le code d'accès et la clé des notifications ;
5. lancer `npx wrangler deploy` ;
6. tester la notification depuis l'appli.

Le serveur sert à deux choses : la notification de 17h (tâche planifiée `0 15,16 * * *`, qui n'envoie que s'il est 17h à Paris) et la sauvegarde en ligne. Les secrets ne sont jamais dans le dépôt.

### Travailler sur l'appli

```
npm install          # une fois
npm run dev          # appli de développement : http://localhost:4336/mentality/
npm test             # tests (chrono, progression, records, migrations, coach, sauvegarde, serveur)
npm run build        # version de production dans dist/
npm run preview      # tester la version de production : http://localhost:4337/mentality/
```

Le programme d'entraînement par défaut est dans `src/data/program.ts`. Chacun peut aussi le modifier dans l'appli, onglet **Programme**.

### Organisation du code

```
src/
  data/        programme et fiches des exercices
  db/          base de données du téléphone (Dexie, schéma versionné)
  domain/      règles : chrono, progression, records, cycle, coach, nutrition, stats
  features/    écrans : aujourd'hui, séance, programme, bilan, coach, réglages
  sync/        sauvegarde en ligne, fichier de sauvegarde, notifications
  sw.ts        service worker (hors ligne et notifications)
worker/        serveur Cloudflare (rappel de 17h et sauvegarde)
tests/         tests Vitest
scripts/       contrôles visuels automatisés (Playwright)
```

### Données et migrations

Les données sont dans IndexedDB, sur le téléphone. Le schéma est versionné dans `src/db/schema.ts`. On ne modifie jamais une version publiée : on en ajoute une nouvelle, dont la migration n'efface rien. Le test `tests/migrations.test.ts` le vérifie.
