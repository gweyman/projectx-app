'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts } from '@/lib/theme';

const LINKS = [
  { href: '/dashboard', label: 'Home' },
  { href: '/history', label: 'History' },
  { href: '/calendar', label: 'Calendar' },
  { href: '/profile', label: 'Profile' },
  { href: '/help', label: 'Help' },
];

// Page shell for the signed-in screens: TRO header with a menu button (board: Menu).
// The menu slides in from the right and has Home, History, Calendar, Profile, Help and Log out.
export default function AppFrame({ children }) {
  const [open, setOpen] = useState(false);
  const [me, setMe] = useState({ name: '', email: '' });
  const path = usePathname();
  const router = useRouter();

  useEffect(() => {
    let active = true;
    (async () => {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data?.user || !active) return;
      const { data: p } = await supabase.from('profiles').select('first_name, last_name').eq('id', data.user.id).maybeSingle();
      if (active) setMe({ name: [p?.first_name, p?.last_name].filter(Boolean).join(' '), email: data.user.email ?? '' });
    })();
    return () => {
      active = false;
    };
  }, []);

  async function logOut() {
    await createClient().auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const bar = { width: '21px', height: '3px', backgroundColor: colors.white };
  return (
    <div style={{ minHeight: '100vh', backgroundColor: colors.black, color: colors.white }}>
      <div style={{ padding: '0 20px 32px' }}>
        <div style={{ maxWidth: '430px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ height: '55px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '34px', letterSpacing: '0.08em' }}>TRO</div>
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setOpen(true)}
              style={{ width: '44px', height: '44px', boxSizing: 'border-box', border: '1px solid rgba(255,255,255,0.55)', borderRadius: '3px', backgroundColor: 'transparent', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '5px', cursor: 'pointer' }}
            >
              <span style={bar} /><span style={bar} /><span style={bar} />
            </button>
          </div>
          {children}
        </div>
      </div>

      {open && (
        <div role="dialog" aria-modal="true" aria-label="Menu" style={{ position: 'fixed', inset: 0, zIndex: 60 }}>
          <div onClick={() => setOpen(false)} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.55)' }} />
          <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: '290px', maxWidth: '85vw', backgroundColor: colors.black, borderLeft: `1px solid ${colors.edge}`, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '34px 21px 21px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '34px', letterSpacing: '0.08em' }}>TRO</div>
              <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} style={{ width: '44px', height: '44px', boxSizing: 'border-box', border: `1px solid ${colors.edge}`, borderRadius: '3px', backgroundColor: 'transparent', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: '26px', cursor: 'pointer' }}>✕</button>
            </div>
            {LINKS.map((l) => {
              const on = path === l.href || (l.href !== '/dashboard' && path?.startsWith(l.href));
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  style={{ textDecoration: 'none', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: '34px', letterSpacing: '0.08em', textTransform: 'uppercase', padding: '13px 21px', borderRight: `4px solid ${on ? colors.tan : 'transparent'}`, opacity: on ? 1 : 0.75 }}
                >
                  {l.label}
                </Link>
              );
            })}
            <div style={{ marginTop: 'auto', padding: '21px 21px 34px', borderTop: `1px solid ${colors.edge}` }}>
              <div style={{ fontSize: '16px' }}>{me.name}</div>
              <div style={{ fontSize: '13px', opacity: 0.75, marginTop: '3px', wordBreak: 'break-all' }}>{me.email}</div>
              <button type="button" onClick={logOut} style={{ marginTop: '21px', width: '100%', height: '55px', boxSizing: 'border-box', border: `1px solid ${colors.white}`, borderRadius: '3px', backgroundColor: 'transparent', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: '21px', letterSpacing: '0.08em', cursor: 'pointer' }}>LOG OUT</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
