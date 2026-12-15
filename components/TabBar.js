'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { colors, fonts } from '@/lib/theme';

const TABS = [
  { href: '/dashboard', label: 'Home' },
  { href: '/history', label: 'History' },
  { href: '/profile', label: 'Profile' },
];

// Bottom navigation shared by the three main screens.
export default function TabBar() {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      style={{ position: 'sticky', bottom: 0, backgroundColor: colors.black, borderTop: `1px solid ${colors.line}` }}
    >
      <div style={{ maxWidth: '430px', margin: '0 auto', display: 'flex' }}>
        {TABS.map((t) => {
          const on = path === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? 'page' : undefined}
              style={{
                flex: 1,
                textAlign: 'center',
                textDecoration: 'none',
                padding: '16px 0',
                minHeight: '48px',
                boxSizing: 'border-box',
                fontFamily: fonts.display,
                fontWeight: 800,
                fontSize: '18px',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: on ? colors.white : colors.quiet,
                borderTop: `3px solid ${on ? colors.amber : 'transparent'}`,
              }}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
