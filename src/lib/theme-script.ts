// Без React: файл импортирует серверный layout.tsx
export const KEY = 'theme';
export const QUERY = '(prefers-color-scheme: dark)';

/** Выполняется до первой отрисовки (layout.tsx), чтобы страница не мигала не той темой */
export const themeInitScript = `(function(){var m=null;try{m=localStorage.getItem('${KEY}')}catch(e){}
if(m==='dark'||(m!=='light'&&matchMedia('${QUERY}').matches))document.documentElement.classList.add('dark')})()`;
