import { db } from './schema';
import type { Profile, ProfileId } from './types';
import { isoDay } from '../lib/dates';

const ACTIVE_KEY = 'activeProfileId';

export async function getActiveProfileId(): Promise<ProfileId | null> {
  const row = await db.meta.get(ACTIVE_KEY);
  return (row?.value as ProfileId | undefined) ?? null;
}

export async function setActiveProfileId(id: ProfileId | null): Promise<void> {
  if (id === null) await db.meta.delete(ACTIVE_KEY);
  else await db.meta.put({ key: ACTIVE_KEY, value: id });
}

export interface ProfilePatch {
  heightCm?: number;
  weightKg?: number;
  age?: number;
}

/** Met à jour le profil. Un nouveau poids est aussi enregistré comme pesée du jour. */
export async function updateProfile(id: ProfileId, patch: ProfilePatch): Promise<void> {
  await db.transaction('rw', db.profiles, db.bodyMetrics, async () => {
    const current = await db.profiles.get(id);
    if (!current) throw new Error('Profil introuvable');
    const next: Profile = { ...current, ...patch };
    await db.profiles.put(next);
    if (patch.weightKg !== undefined && patch.weightKg !== current.weightKg) {
      const date = isoDay();
      const existing = await db.bodyMetrics.where('[profileId+date]').equals([id, date]).first();
      if (existing) await db.bodyMetrics.update(existing.id, { weightKg: patch.weightKg });
      else await db.bodyMetrics.add({ id: crypto.randomUUID(), profileId: id, date, weightKg: patch.weightKg });
    }
  });
}
