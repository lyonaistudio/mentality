import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/big-shoulders-display/latin-700';
import '@fontsource/big-shoulders-display/latin-800';
import '@fontsource/big-shoulders-display/latin-900';
import '@fontsource/instrument-sans/latin-400';
import '@fontsource/instrument-sans/latin-500';
import '@fontsource/instrument-sans/latin-600';
import '@fontsource/instrument-sans/latin-700';
import './styles/tokens.css';
import './styles/base.css';
import './styles/app.css';
import { App } from './App';
import { requestPersistentStorage } from './db/schema';
import { ProfileProvider } from './lib/profile';
import { unlockAudio } from './lib/audio';
import { startBackupWatcher } from './sync/backup';
import { registerSW } from 'virtual:pwa-register';
import { setUpdateReady } from './lib/update';

void requestPersistentStorage();
startBackupWatcher();
// Service worker : hors ligne, notifications et « Nouvelle version disponible ».
if (import.meta.env.PROD) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() { setUpdateReady(() => updateSW(true)); },
    onRegisteredSW(_url, reg) {
      // Vérifie les mises à jour à chaque retour dans l'appli (et toutes les heures).
      if (!reg) return;
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void reg.update(); });
      setInterval(() => void reg.update(), 3600_000);
    },
  });
}
// iOS : le son n'est permis qu'après un toucher ; on (re)débloque à chaque toucher.
document.addEventListener('pointerdown', unlockAudio, { passive: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProfileProvider>
      <App />
    </ProfileProvider>
  </StrictMode>,
);
