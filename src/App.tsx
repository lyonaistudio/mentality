import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useProfile } from './lib/profile';
import { ProfilePicker } from './features/profile/ProfilePicker';
import { TabBar, type TabKey } from './components/TabBar';
import { TodayScreen } from './features/today/TodayScreen';
import { ProgramScreen } from './features/program/ProgramScreen';
import { BilanScreen } from './features/bilan/BilanScreen';
import { CoachScreen } from './features/coach/CoachScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { SessionScreen } from './features/session/SessionScreen';
import { SummaryView } from './features/session/SummaryView';
import { getActiveSession } from './db/session';
import { dayKeyOf } from './data/program';

export function App() {
  const { profile } = useProfile();
  const [tab, setTab] = useState<TabKey>('today');
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Séance mise en pause par l'utilisateur (sinon, une séance en cours se rouvre toute seule).
  const [pausedId, setPausedId] = useState<string | null>(null);
  const [summaryId, setSummaryId] = useState<string | null>(null);

  const active = useLiveQuery(() => (profile ? getActiveSession(profile.id) : undefined), [profile?.id]);

  if (profile === undefined) return <div className="boot" aria-busy="true" />;
  if (profile === null) return <ProfilePicker />;

  const openSettings = () => setSettingsOpen(true);
  const showSession = active && active.id !== pausedId;

  return (
    <div className="app" data-day={dayKeyOf(new Date())}>
      <main className="screen" key={`${tab}-${profile.id}`} aria-hidden={showSession ? true : undefined}>
        {tab === 'today' && <TodayScreen onOpenSettings={openSettings} onResume={() => setPausedId(null)} />}
        {tab === 'program' && <ProgramScreen onOpenSettings={openSettings} />}
        {tab === 'bilan' && <BilanScreen onOpenSettings={openSettings} />}
        {tab === 'coach' && <CoachScreen onOpenSettings={openSettings} />}
      </main>
      <TabBar current={tab} onChange={setTab} />
      {settingsOpen && <SettingsScreen onClose={() => setSettingsOpen(false)} />}
      {showSession && (
        <SessionScreen
          session={active}
          onPause={() => { setPausedId(active.id); setTab('today'); }}
          onFinished={(id) => { setSummaryId(id); setTab('today'); }}
        />
      )}
      {summaryId && <SummaryView sessionId={summaryId} onClose={() => setSummaryId(null)} />}
    </div>
  );
}
