import { useEffect, useState } from 'react';

type LabTheme = 'night' | 'day';

export function DayNightSwitch() {
  const [theme, setTheme] = useState<LabTheme>(() => {
    const saved = localStorage.getItem('ansible-lab-theme');
    return saved === 'day' ? 'day' : 'night';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.labTheme = theme;
    root.dataset.theme = theme;
    localStorage.setItem('ansible-lab-theme', theme);
  }, [theme]);

  const isDay = theme === 'day';

  return (
    <button
      type="button"
      onClick={() => setTheme(isDay ? 'night' : 'day')}
      aria-label={isDay ? 'Switch to night mode' : 'Switch to day mode'}
      className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-current backdrop-blur-md transition hover:bg-white/20"
    >
      <span>{isDay ? 'Day' : 'Night'}</span>
      <span className="opacity-75">{isDay ? 'Sky' : 'Stars'}</span>
    </button>
  );
}
