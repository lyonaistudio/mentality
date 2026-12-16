// Crée les clés VAPID du rappel de 17h.
// La clé PRIVÉE part directement chez Cloudflare (secret du Worker) : elle n'est ni affichée,
// ni écrite sur le disque, ni dans le dépôt. La clé publique est écrite dans wrangler.toml.
import { createECDH } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const ecdh = createECDH('prime256v1');
ecdh.generateKeys();
const pub = ecdh.getPublicKey().toString('base64url');
const priv = ecdh.getPrivateKey().toString('base64url');

const r = spawnSync('npx', ['wrangler', 'secret', 'put', 'VAPID_PRIVATE_KEY'], { input: priv, stdio: ['pipe', 'inherit', 'inherit'], shell: true });
if (r.status !== 0) {
  console.error('\nÉchec de l’envoi de la clé privée à Cloudflare : rien n’a été modifié.');
  process.exit(1);
}
const toml = readFileSync('wrangler.toml', 'utf8').replace(/VAPID_PUBLIC_KEY = ".*"/, `VAPID_PUBLIC_KEY = "${pub}"`);
writeFileSync('wrangler.toml', toml);
console.log('\nClé privée envoyée à Cloudflare ; clé publique écrite dans wrangler.toml.');
console.log('Pense à redéployer : npx wrangler deploy');
