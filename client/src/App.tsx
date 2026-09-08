import { useEffect, useState } from 'react';
import { LoginScreen } from './components/auth/LoginScreen';
import { MotionEffects } from './components/MotionEffects';
import { FirstLoginGift } from './components/magic/FirstLoginGift';
import { MagicLayer } from './components/magic/MagicLayer';
import { Dashboard } from './components/dashboard/Dashboard';
import { Journal } from './components/journal/Journal';
import { AppShell } from './components/layout/AppShell';
import { Memories } from './components/memories/Memories';
import { ChatPage } from './components/pages/ChatPage';
import { FeaturePage } from './components/pages/FeaturePage';
import { SettingsPage } from './components/pages/SettingsPage';
import { ProfilePage } from './components/pages/ProfilePage';
import { PinterestPage } from './components/pages/PinterestPage';
import { UniversePage } from './components/pages/UniversePage';
import { MagicPage } from './components/pages/MagicPage';
import { getCurrentUser, getHealth, login, logout, registerAccount, type AuthenticatedUser } from './lib/api';
import { usePathname } from './lib/router';
import { applyExperiencePreferences, applyTheme, isThemeName, readStoredExperiencePreferences, readStoredTheme } from './lib/theme';

const featureRoutes = ['surprises', 'important-dates', 'bucket-list', 'songs', 'places'] as const;

export default function App() {
  const [apiAvailable, setApiAvailable] = useState(false);
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('anvivv_token'));
  const [pathname, navigate] = usePathname();

  useEffect(() => {
    const stored = readStoredTheme();
    applyTheme(stored.mode, stored.dark, false);
    applyExperiencePreferences(readStoredExperiencePreferences(), false);
  }, []);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        await getHealth();
        if (active) setApiAvailable(true);
      } catch {
        if (active) setApiAvailable(false);
      }
    };
    void check();
    const timer = window.setInterval(() => void check(), 4_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    void getCurrentUser(token)
      .then((currentUser) => {
        if (!active) return;
        setUser(currentUser);

        const preferredTheme = typeof currentUser.preferences.theme === 'string' && isThemeName(currentUser.preferences.theme)
          ? currentUser.preferences.theme
          : 'ANVI';
        const preferredDark = currentUser.preferences.dark === true;
        applyTheme(preferredTheme, preferredDark);
        applyExperiencePreferences(currentUser.preferences);
      })
      .catch(() => {
        localStorage.removeItem('anvivv_token');
        if (active) {
          setToken(null);
          setUser(null);
        }
      });
    return () => { active = false; };
  }, [token]);

  async function handleLogin(email: string, password: string): Promise<void> {
    const result = await login(email, password);
    const verified = await getCurrentUser(result.token);
    localStorage.setItem('anvivv_token', result.token);
    setToken(result.token);
    setUser(verified);
    navigate('/');
  }

  async function handleRegister(name: string, email: string, password: string, inviteCode: string): Promise<void> {
    const result = await registerAccount(name, email, password, inviteCode);
    localStorage.setItem('anvivv_token', result.token);
    setToken(result.token);
    setUser(result.user);
    navigate('/');
  }

  async function handleLogout(): Promise<void> {
    if (token) await logout(token).catch(() => undefined);
    localStorage.removeItem('anvivv_token');
    sessionStorage.clear();
    setToken(null);
    setUser(null);
    navigate('/');
  }

  if (!user || !token) {
    return <LoginScreen isApiAvailable={apiAvailable} onLogin={handleLogin} onRegister={handleRegister}/>;
  }

  const featureKind = pathname.slice(1);
  const content = pathname === '/'
    ? <Dashboard onNavigate={navigate} token={token} user={user}/>
    : pathname === '/memories'
      ? <Memories token={token} user={user}/>
      : pathname === '/journal'
        ? <Journal token={token} user={user}/>
        : pathname === '/chat'
          ? <ChatPage user={user} token={token} onNavigate={navigate}/>
          : pathname === '/magic'
            ? <MagicPage user={user} token={token} onNavigate={navigate}/>
          : pathname === '/pinterest'
            ? <PinterestPage user={user} token={token} onNavigate={navigate}/>
          : pathname === '/universe'
            ? <UniversePage user={user} token={token} onNavigate={navigate}/>
            : pathname === '/profile'
            ? <ProfilePage user={user} token={token} onNavigate={navigate}/>
            : pathname === '/settings'
              ? <SettingsPage user={user} token={token} onNavigate={navigate}/>
            : featureRoutes.includes(featureKind as (typeof featureRoutes)[number])
              ? <FeaturePage kind={featureKind as (typeof featureRoutes)[number]} user={user} token={token} onNavigate={navigate}/>
              : pathname === '/story'
                ? <FeaturePage kind="story" user={user} token={token} onNavigate={navigate}/>
                : pathname === '/achievements'
                  ? <FeaturePage kind="achievements" user={user} token={token} onNavigate={navigate}/>
                  : <Dashboard onNavigate={navigate} token={token} user={user}/>;

  return <AppShell user={user} token={token} pathname={pathname} onNavigate={navigate} onLogout={handleLogout}><MotionEffects pathname={pathname}/><MagicLayer token={token} user={user} pathname={pathname} onNavigate={navigate}/><FirstLoginGift token={token} user={user} onSeen={(preferences) => setUser((current) => current ? { ...current, preferences } : current)}/>{!apiAvailable && <div className="fixed left-1/2 top-3 z-[80] -translate-x-1/2 rounded-full border border-amber-200 bg-amber-50/95 px-4 py-2 text-xs font-bold text-amber-800 shadow-lg backdrop-blur">Offline for a moment — saved pages are safe; new changes will work when the server reconnects.</div>}<div className="olv-route-stage" key={pathname}>{content}</div></AppShell>;
}
