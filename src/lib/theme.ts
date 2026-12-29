import { useEffect, useState } from 'react';
import { KEY, QUERY } from '@/lib/theme-script';

export type ThemeMode = 'light' | 'system' | 'dark';

function readMode(): ThemeMode {
  try {
    const m = localStorage.getItem(KEY);
    if (m === 'light' || m === 'dark') return m;
  } catch {
    // хранилище недоступно
  }
  return 'system';
}

export function useTheme(): [ThemeMode, (m: ThemeMode) => void] {
  const [mode, setMode] = useState<ThemeMode | null>(null);

  useEffect(() => setMode(readMode()), []);

  useEffect(() => {
    if (!mode) return;
    const media = window.matchMedia(QUERY);
    const root = document.documentElement;
    const apply = () => root.classList.toggle('dark', mode === 'dark' || (mode === 'system' && media.matches));
    // PDF всегда светлый: иначе светлый текст ночной темы пропадёт на белой бумаге
    const beforePrint = () => root.classList.remove('dark');

    apply();
    media.addEventListener('change', apply);
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', apply);
    return () => {
      media.removeEventListener('change', apply);
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', apply);
    };
  }, [mode]);

  const change = (m: ThemeMode) => {
    setMode(m);
    try {
      localStorage.setItem(KEY, m);
    } catch {
      // не сохранится до следующего визита
    }
  };
  return [mode || 'system', change];
}
