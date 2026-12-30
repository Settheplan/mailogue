import type { Metadata } from 'next';
import { APP_NAME, APP_TAGLINE, SITE_URL } from '@/lib/config';
import { themeInitScript } from '@/lib/theme-script';
import './globals.css';

const title = `${APP_NAME} — ${APP_TAGLINE}`;
const description = 'Turn .eml and .msg emails into a readable chat and save it as PDF. Files never leave your browser.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  openGraph: {
    type: 'website',
    url: '/',
    siteName: APP_NAME,
    title,
    description,
    images: [{ url: '/social-preview.png', width: 1280, height: 640, alt: title }],
  },
  twitter: { card: 'summary_large_image', title, description, images: ['/social-preview.png'] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="antialiased bg-gray-50 dark:bg-gray-900">
        {children}
      </body>
    </html>
  );
}
