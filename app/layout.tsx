import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Aurelia — Personal 3D AI Companion Studio',
  description:
    'Personal 3D AI companion studio with expressive real-time avatar, voice lip-sync, long-term memory, and conversation dataset training.',
  openGraph: {
    title: 'Aurelia — Personal 3D AI Companion Studio',
    description:
      'Personal 3D AI companion studio with expressive real-time avatar, voice lip-sync, long-term memory, and conversation dataset training.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Aurelia — Personal 3D AI Companion Studio',
    description:
      'Personal 3D AI companion studio with expressive real-time avatar, voice lip-sync, long-term memory, and conversation dataset training.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="bg-[#0B0B0F] text-[#F2EEE9] font-sans antialiased selection:bg-[#D99372]/30 selection:text-[#F8EFE8]"
      >
        {children}
      </body>
    </html>
  );
}
