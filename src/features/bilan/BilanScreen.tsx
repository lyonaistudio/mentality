import { useActiveProfile } from '../../lib/profile';
import { ScreenHeader } from '../../components/ScreenHeader';
import { RegularitySection } from './RegularitySection';
import { ExerciseSection } from './ExerciseSection';
import { RecordsSection } from './RecordsSection';
import { MuscleSection } from './MuscleSection';
import { BodySection } from './BodySection';
import { DuelSection } from './DuelSection';
import './BilanScreen.css';

export function BilanScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const profile = useActiveProfile();
  return (
    <div className="bilan">
      <ScreenHeader eyebrow="Bilan" onOpenSettings={onOpenSettings} />
      <h1 className="display bilan-title">{profile.name}</h1>
      <RegularitySection profileId={profile.id} />
      <ExerciseSection profileId={profile.id} />
      <MuscleSection profileId={profile.id} />
      <RecordsSection profileId={profile.id} />
      <BodySection profile={profile} />
      <DuelSection profile={profile} />
    </div>
  );
}
