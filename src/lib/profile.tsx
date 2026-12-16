import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { getActiveProfileId, setActiveProfileId } from '../db/repo';
import type { Profile, ProfileId } from '../db/types';

interface ProfileCtx {
  /** undefined = chargement, null = aucun profil choisi. */
  profile: Profile | null | undefined;
  choose: (id: ProfileId | null) => Promise<void>;
}

const Ctx = createContext<ProfileCtx | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [activeId, setActiveId] = useState<ProfileId | null | undefined>(undefined);

  useEffect(() => {
    getActiveProfileId().then(setActiveId).catch(() => setActiveId(null));
  }, []);

  const profile = useLiveQuery(
    async () => (activeId ? ((await db.profiles.get(activeId)) ?? null) : activeId),
    [activeId],
  );

  const choose = async (id: ProfileId | null) => {
    await setActiveProfileId(id);
    setActiveId(id);
  };

  return <Ctx.Provider value={{ profile: activeId === undefined ? undefined : profile, choose }}>{children}</Ctx.Provider>;
}

export function useProfile(): ProfileCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useProfile hors de ProfileProvider');
  return v;
}

/** Profil actif, garanti non nul (à utiliser sous l'écran de choix). */
export function useActiveProfile(): Profile {
  const { profile } = useProfile();
  if (!profile) throw new Error('Aucun profil actif');
  return profile;
}
