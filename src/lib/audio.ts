// Sons synthétisés (Web Audio) : aucun fichier, fonctionne hors ligne.
// iOS n'autorise le son qu'après un toucher : unlockAudio() est appelé à chaque toucher.
// navigator.vibrate n'existe pas sur iOS : on n'en dépend pas (flash visuel à la place).

let ctx: AudioContext | null = null;

export function unlockAudio(): void {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      // Tampon silencieux : débloque réellement la sortie sur iOS.
      const b = ctx.createBuffer(1, 1, 22050);
      const s = ctx.createBufferSource();
      s.buffer = b; s.connect(ctx.destination); s.start(0);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* pas de son, pas grave */ }
}

function tone(freq: number, at: number, dur: number, gain = 0.25, type: OscillatorType = 'sine') {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(ctx.destination);
  o.start(at); o.stop(at + dur + 0.02);
}

/** Petit bip des 3 dernières secondes. */
export function playTick(): void {
  if (!ctx || ctx.state !== 'running') return;
  tone(660, ctx.currentTime, 0.08, 0.12);
}

/** Fin du repos : le « clac » d'un disque posé sur la barre, puis deux bips clairs. */
export function playClack(): void {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  // Impact métallique : bruit filtré très court
  const len = Math.floor(ctx.sampleRate * 0.09);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 1.4;
  const g = ctx.createGain(); g.gain.value = 0.9;
  src.connect(bp).connect(g).connect(ctx.destination);
  src.start(t);
  // Corps de la fonte
  tone(110, t, 0.18, 0.35, 'triangle');
  tone(880, t + 0.16, 0.14, 0.22);
  tone(1175, t + 0.34, 0.22, 0.22);
}
