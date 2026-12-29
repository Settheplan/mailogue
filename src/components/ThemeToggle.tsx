'use client';

import { ThemeMode, useTheme } from '@/lib/theme';
import { useT } from '@/lib/i18n';
import Icon, { IconName } from '@/components/Icon';

export default function ThemeToggle() {
  const t = useT();
  const [mode, setMode] = useTheme();
  const options: { value: ThemeMode; icon: IconName; label: string }[] = [
    { value: 'light', icon: 'sun', label: t.themeLight },
    { value: 'system', icon: 'monitor', label: t.themeSystem },
    { value: 'dark', icon: 'moon', label: t.themeDark },
  ];

  return (
    <div
      role="group"
      aria-label={t.theme}
      className="flex p-0.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-100 dark:bg-gray-900"
    >
      {options.map(o => (
        <button
          key={o.value}
          onClick={() => setMode(o.value)}
          aria-pressed={mode === o.value}
          aria-label={o.label}
          title={o.label}
          className={`w-9 h-8 rounded-md flex items-center justify-center text-gray-700 dark:text-gray-100 transition ${
            mode === o.value ? 'bg-white dark:bg-gray-600 shadow' : 'opacity-50 hover:opacity-100'
          }`}
        >
          <Icon name={o.icon} />
        </button>
      ))}
    </div>
  );
}
