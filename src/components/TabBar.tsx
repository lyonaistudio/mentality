import { IconBilan, IconCoach, IconProgram, IconToday } from './Icons';
import './TabBar.css';

export type TabKey = 'today' | 'program' | 'bilan' | 'coach';

const TABS: { key: TabKey; label: string; Icon: typeof IconToday }[] = [
  { key: 'today', label: 'Aujourd’hui', Icon: IconToday },
  { key: 'program', label: 'Programme', Icon: IconProgram },
  { key: 'bilan', label: 'Bilan', Icon: IconBilan },
  { key: 'coach', label: 'Coach', Icon: IconCoach },
];

export function TabBar({ current, onChange }: { current: TabKey; onChange: (t: TabKey) => void }) {
  return (
    <nav className="tabbar" aria-label="Navigation principale">
      {TABS.map(({ key, label, Icon }) => (
        <button
          key={key}
          className="tabbar-item"
          aria-current={current === key ? 'page' : undefined}
          onClick={() => onChange(key)}
        >
          <Icon />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
