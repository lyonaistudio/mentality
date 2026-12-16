import { useState } from 'react';
import { useProfile } from './lib/profile';
import { ProfilePicker } from './features/profile/ProfilePicker';
import { TabBar, type TabKey } from './components/TabBar';
import { TodayScreen } from './features/today/TodayScreen';
import { ProgramScreen } from './features/program/ProgramScreen';
import { BilanScreen } from './features/bilan/BilanScreen';
import { CoachScreen } from './features/coach/CoachScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { dayKeyOf } from './data/program';

export function App() {
  const { profile } = useProfile();
  const [tab, setTab] = useState<TabKey>('today');
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (profile === undefined) return <div className="boot" aria-busy="true" />;
  if (profile === null) return <ProfilePicker />;

  const openSettings = () => setSettingsOpen(true);

  return (
    <div className="app" data-day={dayKeyOf(new Date())}>
      <main className="screen" key={tab}>
        {tab === 'today' && <TodayScreen onOpenSettings={openSettings} />}
        {tab === 'program' && <ProgramScreen onOpenSettings={openSettings} />}
        {tab === 'bilan' && <BilanScreen onOpenSettings={openSettings} />}
        {tab === 'coach' && <CoachScreen onOpenSettings={openSettings} />}
      </main>
      <TabBar current={tab} onChange={setTab} />
      {settingsOpen && <SettingsScreen onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
