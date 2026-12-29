import type { Metadata } from 'next';
import { APP_NAME, APP_TAGLINE } from '@/lib/config';
import { themeInitScript } from '@/lib/theme-script';
import './globals.css';

export const metadata: Metadata = {
  title: `${APP_NAME} — ${APP_TAGLINE}`,
  description: 'Turn .eml and .msg emails into a readable chat and save it as PDF. Files never leave your browser.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="antialiased bg-gray-50 dark:bg-gray-900">{children}</body>
    </html>
  );
}
