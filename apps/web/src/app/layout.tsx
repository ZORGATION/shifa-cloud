import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Arabic, Markazi_Text } from 'next/font/google';
import './globals.css';
import { AppProviders } from '@/components/providers';

const plex = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex',
  display: 'swap',
});

const markazi = Markazi_Text({
  subsets: ['arabic', 'latin'],
  weight: 'variable',
  variable: '--font-markazi',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'شفاء: إدارة العيادة ومتابعة المرضى',
  description:
    'نظام لإدارة العيادات والمراكز الطبية: الكشف، ومتابعة الحالات المزمنة، والروشتة، وبوابة خاصة لمرضاك.',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  themeColor: '#1f4d3a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning className={`${plex.variable} ${markazi.variable}`}>
      <body>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-md focus:bg-brand focus:text-on-brand focus:font-semibold"
        >
          تخطي إلى المحتوى الرئيسي
        </a>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
