# Serveur Mentality sur Cloudflare (gratuit)

Le serveur (un « Worker » Cloudflare) fait deux choses :

- il envoie le **rappel créatine de 17h** à chaque téléphone abonné ;
- il garde la **sauvegarde en ligne** (5 versions par profil).

Les deux téléphones utilisent le même serveur.

## Ce que permet l'offre gratuite

| Limite gratuite | Ce que Mentality consomme |
|---|---|
| 100 000 requêtes par jour | quelques dizaines par jour |
| 10 ms de calcul par requête | le chiffrement d'une notification prend environ 1 ms ; la sauvegarde est stockée telle quelle, sans être relue |
| 5 tâches planifiées (cron) par compte | 1 seule : `0 15,16 * * *` |
| KV : 100 000 lectures et 1 000 écritures par jour | 2 écritures par sauvegarde ; les envois rapprochés sont regroupés (au plus un toutes les 2 min, aucun pendant une séance) |
| KV : 1 Go de stockage | environ 1 Mo par profil et par an, compressé |

Sources : [limites des Workers](https://developers.cloudflare.com/workers/platform/limits/), [limites de KV](https://developers.cloudflare.com/kv/platform/limits/).

## Étape 1 : créer le compte (navigateur)

1. Va sur <https://dash.cloudflare.com/sign-up> et crée un compte avec ton e-mail. L'offre **Free** suffit : aucune carte bancaire n'est demandée.
2. Confirme ton e-mail.
3. Dans le menu de gauche, ouvre **Workers et Pages** une première fois et choisis ton sous-domaine `….workers.dev`. Il apparaîtra dans l'adresse du serveur.

## Étape 2 : relier ce PC au compte

Dans un terminal, depuis le dossier `worker` :

```
cd "D:\Autres projets\mentality\worker"
npx wrangler login
```

Une page Cloudflare s'ouvre : clique sur **Allow**.

## Étape 3 : créer le stockage KV

```
npx wrangler kv namespace create KV
```

La commande affiche un identifiant (`id = "…"`). Recopie-le dans `wrangler.toml`, à la place de `A_REMPLIR_AU_DEPLOIEMENT` dans le bloc `[[kv_namespaces]]`. Ce n'est pas un secret.

## Étape 4 : les secrets

**Code d'accès.** Choisis un code d'au moins 12 caractères, que tu donneras aussi à ton pote :

```
npx wrangler secret put ACCESS_CODE
```

Tape le code quand il est demandé ; il ne s'affiche pas.

**Clés des notifications.**

```
node scripts/vapid.mjs
```

Ce script crée les clés. La clé privée part directement chez Cloudflare : elle n'est ni affichée, ni écrite dans le dépôt. La clé publique est écrite dans `wrangler.toml`.

## Étape 5 : déployer

```
npx wrangler deploy
```

La commande affiche l'adresse du serveur, du type `https://mentality.<ton-sous-domaine>.workers.dev`.

## Étape 6 : régler chaque téléphone

Dans Mentality, ouvre **Réglages → Serveur Mentality**, puis :

1. renseigne l'adresse du serveur et le code d'accès ;
2. touche **Vérifier et enregistrer** ;
3. ouvre **Coach → Rappel créatine de 17h** et touche **Activer le rappel de 17h** ;
4. touche **Envoyer une notification test** et vérifie qu'elle arrive ;
5. dans **Réglages → Sauvegarde**, touche **Afficher** et recopie ton code de récupération dans tes notes.

## Sécurité

- **Origines autorisées.** Le serveur refuse toute requête qui ne vient pas de `https://lyonaistudio.github.io` ou des adresses de test locales. La liste se règle dans `ALLOWED_ORIGINS`, dans `wrangler.toml`.
- **Secrets hors du dépôt.** `ACCESS_CODE` et `VAPID_PRIVATE_KEY` existent seulement chez Cloudflare. Le fichier `worker/.dev.vars` (clés de test locales) est ignoré par git.
- **Sauvegardes séparées.** Chaque sauvegarde est rangée sous l'empreinte SHA-256 du code de récupération. Sans le code, on ne peut ni la lire ni la trouver.
- **Base vide.** Une base vide n'écrase jamais une sauvegarde ; le serveur le refuse aussi.

## Tester en local (sans compte)

```
cd worker
npx wrangler dev --port 8787 --test-scheduled
```

Cette commande a besoin d'un fichier `worker/.dev.vars` contenant `ACCESS_CODE`, `VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_KEY`.
