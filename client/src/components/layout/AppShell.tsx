import { useState, type ReactNode } from 'react';
import { Avatar } from '../Avatar';
import type { AuthenticatedUser } from '../../lib/api';

type NavItem = { label: string; path: string; icon: string };
type NavGroup = { label: string; items: NavItem[] };

const navGroups: NavGroup[] = [
  { label: 'Now', items: [
    { label: 'Home', path: '/', icon: '⌂' },
    { label: 'Chat', path: '/chat', icon: '💬' },
  ]},
  { label: 'Keep', items: [
    { label: 'Memories', path: '/memories', icon: '✦' },
    { label: 'Journal', path: '/journal', icon: '♡' },
    { label: 'Songs', path: '/songs', icon: '♫' },
    { label: 'Places', path: '/places', icon: '⌖' },
  ]},
  { label: 'Dream', items: [
    { label: 'Surprises', path: '/surprises', icon: '🎁' },
    { label: 'Dates', path: '/important-dates', icon: '◷' },
    { label: 'Bucket List', path: '/bucket-list', icon: '↗' },
    { label: 'Pinterest', path: '/pinterest', icon: '📌' },
  ]},
  { label: 'Us', items: [
    { label: 'Secret Room', path: '/magic', icon: '♥' },
    { label: 'Story Universe', path: '/universe', icon: '∞' },
    { label: 'Our Story', path: '/story', icon: '↶' },
    { label: 'Achievements', path: '/achievements', icon: '🏆' },
  ]},
];

const accountItems: NavItem[] = [
  { label: 'Profile', path: '/profile', icon: '◎' },
  { label: 'Settings', path: '/settings', icon: '⚙' },
];

const navItems: NavItem[] = [
  ...navGroups.flatMap((group) => group.items),
  ...accountItems,
];

const mobileMain: NavItem[] = [
  { label: 'Home', path: '/', icon: '⌂' },
  { label: 'Memories', path: '/memories', icon: '✦' },
  { label: 'Journal', path: '/journal', icon: '♡' },
  { label: 'Chat', path: '/chat', icon: '💬' },
];
const mobileMore: NavItem[] = navItems.filter((item) => !mobileMain.some((main) => main.path === item.path));

export function AppShell({ user, token, pathname, onNavigate, onLogout, children }: { user: AuthenticatedUser; token: string; pathname: string; onNavigate: (path: string) => void; onLogout: () => Promise<void>; children: ReactNode }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const nickname = user.nickname || user.name;
  const moreActive = mobileMore.some((item) => item.path === pathname);

  function go(path: string): void {
    setMoreOpen(false);
    onNavigate(path);
  }

  return <div className="olv-app min-h-screen">
    <div className="olv-motion-atmosphere" aria-hidden="true"><i/><i/><i/><i/><i/><i/><span className="olv-motion-beam olv-motion-beam-a"/><span className="olv-motion-beam olv-motion-beam-b"/></div>
    <aside className="olv-sidebar fixed inset-y-0 left-0 z-40 hidden w-[276px] flex-col border-r px-4 py-4 lg:flex">
      <button className="olv-sidebar-brand mb-3 flex items-center gap-3 rounded-2xl px-2 py-2 text-left" onClick={() => go('/')} type="button">
        <span className="olv-brand-heart grid h-11 w-11 place-items-center rounded-[16px] text-lg shadow-sm">♥</span>
        <span><strong className="block text-sm font-black tracking-[.24em] text-[var(--ink)]">ANVIVV</strong><small className="block text-[11px] text-[var(--muted)]">Our Little World</small></span>
        <span className="ml-auto text-[10px] font-black uppercase tracking-[.15em] text-[var(--accent)]">2/2</span>
      </button>

      <div className="olv-sidebar-scene mb-4 overflow-hidden rounded-[24px] border border-[var(--line)] p-4">
        <span className="olv-sidebar-scene-mark" aria-hidden="true" />
        <p className="relative z-10 text-[9px] font-black uppercase tracking-[.22em] text-[var(--accent)]">Your private universe</p>
        <p className="relative z-10 mt-2 max-w-[170px] text-xs leading-5 text-[var(--muted)]">Memories, plans, words and tiny details. No audience.</p>
      </div>

      <nav className="olv-sidebar-nav flex-1 space-y-3 overflow-y-auto pr-1" aria-label="Main navigation">
        {navGroups.map((group) => <div key={group.label}><p className="olv-nav-label">{group.label}</p><div className="mt-1 space-y-0.5">{group.items.map((item) => <button key={item.path} className={`olv-nav-item ${pathname === item.path ? 'is-active' : ''}`} onClick={() => go(item.path)} type="button"><span>{item.icon}</span><span>{item.label}</span><span className="olv-nav-arrow">›</span></button>)}</div></div>)}
        <div><p className="olv-nav-label">Account</p><div className="mt-1 space-y-0.5">{accountItems.map((item) => <button key={item.path} className={`olv-nav-item ${pathname === item.path ? 'is-active' : ''}`} onClick={() => go(item.path)} type="button"><span>{item.icon}</span><span>{item.label}</span><span className="olv-nav-arrow">›</span></button>)}</div></div>
      </nav>

      <div className="olv-sidebar-user mt-3 flex items-center gap-3 rounded-2xl border border-[var(--line)] p-3">
        <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => go('/profile')} type="button" aria-label="Open profile"><Avatar name={user.name} photoUrl={user.profilePhoto} token={token} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-black text-[var(--ink)]">{nickname}</span><span className="block text-[10px] font-semibold uppercase tracking-[.13em] text-[var(--muted)]">{user.role === 'owner' ? 'Owner' : 'Partner'} · online</span></span></button>
        <button className="olv-logout-button" onClick={() => void onLogout()} type="button" aria-label="Log out">↪</button>
      </div>
    </aside>

    <header className="olv-mobile-header sticky top-0 z-30 border-b px-4 py-3 backdrop-blur-xl lg:hidden"><div className="flex items-center justify-between gap-3"><button className="flex items-center gap-2" onClick={() => go('/')} type="button"><span className="olv-brand-heart grid h-9 w-9 place-items-center rounded-xl">♥</span><span><strong className="block text-xs font-black tracking-[.2em] text-[var(--ink)]">ANVIVV</strong><small className="block text-[9px] text-[var(--muted)]">Our Little World</small></span></button><div className="flex items-center gap-2"><Avatar name={user.name} photoUrl={user.profilePhoto} token={token} /><button className="rounded-xl px-2 py-2 text-xs font-semibold text-[var(--muted)]" onClick={() => void onLogout()} type="button">Log out</button></div></div></header>

    <div className="lg:pl-[276px]">{children}</div>

    {moreOpen && <div className="fixed inset-0 z-50 bg-black/35 px-4 pb-24 pt-20 backdrop-blur-sm lg:hidden" onClick={() => setMoreOpen(false)} role="presentation"><section className="olv-card mx-auto max-w-md p-4" onClick={(event) => event.stopPropagation()}><div className="flex items-center justify-between px-2 pb-3"><div><p className="olv-eyebrow">Explore</p><h2 className="olv-serif text-2xl">More of our world</h2></div><button className="olv-ghost" onClick={() => setMoreOpen(false)} type="button">Close</button></div><div className="grid grid-cols-2 gap-2">{mobileMore.map((item) => <button key={item.path} className={`olv-mobile-more-card ${pathname === item.path ? 'is-active' : ''}`} onClick={() => go(item.path)} type="button"><span className="text-xl">{item.icon}</span><span className="mt-2 block text-sm font-bold text-[var(--ink)]">{item.label}</span></button>)}</div></section></div>}

    <nav className="olv-bottom-nav fixed inset-x-3 bottom-3 z-40 flex rounded-[22px] border p-2 shadow-2xl lg:hidden" aria-label="Mobile navigation">
      {mobileMain.map((item) => <button key={item.path} className={`olv-mobile-nav-item ${pathname === item.path ? 'is-active' : ''}`} onClick={() => go(item.path)} type="button"><span>{item.icon}</span><small>{item.label}</small></button>)}
      <button className={`olv-mobile-nav-item ${moreActive || moreOpen ? 'is-active' : ''}`} onClick={() => setMoreOpen((value) => !value)} type="button" aria-expanded={moreOpen}><span>•••</span><small>More</small></button>
    </nav>
  </div>;
}
