import './globals.css';
import { Barlow, Barlow_Condensed, IBM_Plex_Mono } from 'next/font/google';

// Fonts are loaded here and exposed as CSS variables; lib/theme.js names them.
const display = Barlow_Condensed({
  weight: ['600', '700', '800'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-display',
});
const body = Barlow({
  weight: ['400', '500', '600'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-body',
});
const mono = IBM_Plex_Mono({
  weight: ['500', '600'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-mono',
});

export const metadata = {
  title: 'TRO',
  description: 'Intelligent arm development for throwers.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable} ${mono.variable}`}>{children}</body>
    </html>
  );
}
