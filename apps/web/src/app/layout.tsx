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
  title: 'شفاء — إدارة العيادة ومتابعة المرضى',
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
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
