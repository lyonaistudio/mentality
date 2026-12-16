// Enregistrer / ouvrir un fichier depuis l'iPhone.
// Sur iOS, la feuille de partage permet « Enregistrer dans Fichiers » ; ailleurs, téléchargement classique.

export async function saveTextFile(filename: string, text: string, mime = 'application/json'): Promise<'partagé' | 'téléchargé' | 'annulé'> {
  const file = new File([text], filename, { type: mime });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ files: [file], title: filename });
      return 'partagé';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'annulé';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'téléchargé';
}

export function pickTextFile(accept = 'application/json,.json'): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = accept;
    input.onchange = async () => {
      const f = input.files?.[0];
      resolve(f ? await f.text() : null);
    };
    input.click();
  });
}
