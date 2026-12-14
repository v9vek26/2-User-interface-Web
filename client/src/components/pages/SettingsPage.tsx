import { useEffect, useRef, useState } from 'react';
import type { AuthenticatedUser } from '../../lib/api';
import { changePassword, createRecoveryCode, deleteEntireWorld, deleteMedia, deleteMyAccount, disableChatLock, exportMyData, getSessions, getSettings, logoutAll, mediaReference, revokeSession, setChatLock, updateSettings, uploadProfileMedia, type AppSettings, type AuthSession } from '../../lib/api';
import { clearAuthToken } from '../../lib/auth-storage';
import { applyExperiencePreferences, applyTheme, isThemeName, normalizeExperiencePreferences, readStoredExperiencePreferences, readStoredTheme, themePresets, type CardStyle, type ChatWallpaper, type DecorationLevel, type ExperiencePreferences, type MotionLevel, type ThemeName } from '../../lib/theme';
import { Avatar } from '../Avatar';

function deviceLabel(userAgent: string | null): string {
  if (!userAgent) return 'Unknown device';
  const browser = /Edg\//.test(userAgent) ? 'Edge' : /Chrome\//.test(userAgent) ? 'Chrome' : /Firefox\//.test(userAgent) ? 'Firefox' : /Safari\//.test(userAgent) ? 'Safari' : 'Browser';
  const device = /iPhone|iPad/.test(userAgent) ? 'iPhone/iPad' : /Android/.test(userAgent) ? 'Android' : /Windows/.test(userAgent) ? 'Windows PC' : /Mac OS/.test(userAgent) ? 'Mac' : 'Device';
  return `${browser} · ${device}`;
}

function seenLabel(value: string): string {
  const date = new Date(value);
  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return 'active now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return date.toLocaleDateString();
}

export function SettingsPage({ user, token, onNavigate }: { user: AuthenticatedUser; token: string; onNavigate: (p: string) => void }) {
  const initialTheme = readStoredTheme();
  const [mode, setMode] = useState<ThemeName>(initialTheme.mode);
  const [dark, setDark] = useState(initialTheme.dark);
  const [experience, setExperience] = useState<ExperiencePreferences>(() => readStoredExperiencePreferences());
  const [pin, setPin] = useState('');
  const [lockPassword, setLockPassword] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sessions, setSessions] = useState<AuthSession[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [dangerPassword, setDangerPassword] = useState('');
  const [accountConfirmation, setAccountConfirmation] = useState('');
  const [worldConfirmation, setWorldConfirmation] = useState('');
  const profilePhotoInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void getSettings(token)
      .then((loaded) => {
        setSettings(loaded);
        if (!localStorage.getItem('anvivv_theme')) {
          const savedTheme = typeof loaded.preferences.theme === 'string' && isThemeName(loaded.preferences.theme)
            ? loaded.preferences.theme
            : 'ANVI';
          const savedDark = loaded.preferences.dark === true;
          setMode(savedTheme);
          setDark(savedDark);
        }
        setExperience(normalizeExperiencePreferences(loaded.preferences));
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to load settings.'));
  }, [token]);

  useEffect(() => {
    void getSessions(token).then((result) => setSessions(result.sessions)).catch(() => undefined);
  }, [token]);

  useEffect(() => { applyTheme(mode, dark); }, [mode, dark]);
  useEffect(() => { applyExperiencePreferences(experience); }, [experience]);

  async function saveProfile(): Promise<void> {
    if (!settings) return;
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await updateSettings(token, {
        name: settings.profile.name,
        nickname: settings.profile.nickname,
        bio: settings.profile.bio,
        profilePhoto: settings.profile.profilePhoto,
        relationshipStartDate: settings.relationship.relationshipStartDate,
        homeMessage: settings.relationship.homeMessage,
        preferences: { ...settings.preferences, theme: mode, dark, ...experience },
      });
      setSettings({ ...settings, preferences: { ...settings.preferences, theme: mode, dark, ...experience } });
      setMessage('Saved to your private world ♥');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  }

  async function savePin(): Promise<void> {
    if (!/^\d{4,8}$/.test(pin)) {
      setError('Use a PIN between 4 and 8 digits.');
      return;
    }
    if (!lockPassword) {
      setError('Enter your account password to change Chat Lock.');
      return;
    }
    setMessage('');
    setError('');
    try {
      await setChatLock(token, pin, lockPassword);
      setPin('');
      setLockPassword('');
      if (settings) setSettings({ ...settings, security: { ...settings.security, chatLockEnabled: true } });
      setMessage('Chat Lock enabled. Your PIN is stored as a one-way hash.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to enable Chat Lock.');
    }
  }

  async function turnOffChatLock(): Promise<void> {
    if (!lockPassword) {
      setError('Enter your account password to change Chat Lock.');
      return;
    }
    setMessage('');
    setError('');
    try {
      await disableChatLock(token, lockPassword);
      setLockPassword('');
      if (settings) setSettings({ ...settings, security: { ...settings.security, chatLockEnabled: false } });
      setMessage('Chat Lock disabled for your account.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to disable Chat Lock.');
    }
  }

  async function makeRecoveryCode(): Promise<void> {
    setMessage('');
    setError('');
    try {
      const result = await createRecoveryCode(token, currentPassword);
      setRecoveryCode(result.recoveryCode);
      setCurrentPassword('');
      if (settings) setSettings({ ...settings, security: { ...settings.security, hasRecoveryCode: true } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create a recovery code.');
    }
  }

  async function downloadDataExport(): Promise<void> {
    setMessage('');
    setError('');
    try {
      const blob = await exportMyData(token);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `anvivv-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setMessage('Your private data export is ready.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to export your data.');
    }
  }

  async function savePassword(): Promise<void> {
    setMessage('');
    setError('');
    if (newPassword.length < 12) {
      setError('Your new password must be at least 12 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const result = await changePassword(token, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setRecoveryCode('');
      if (settings) setSettings({ ...settings, security: { ...settings.security, hasRecoveryCode: false } });
      setMessage(result.message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to change password.');
    } finally {
      setSaving(false);
    }
  }


  async function chooseProfilePhoto(file: File | undefined): Promise<void> {
    if (!file || !settings) return;
    if (!file.type.startsWith('image/')) { setError('Choose an image for your profile photo.'); return; }
    if (file.size > 15 * 1024 * 1024) { setError('Profile photos must be 15 MB or smaller.'); return; }
    setUploadingPhoto(true); setError(''); setMessage('');
    let uploadedId: string | null = null;
    try {
      const uploaded = await uploadProfileMedia(token, file);
      uploadedId = uploaded.id;
      const nextPhoto = mediaReference(uploaded.id);
      await updateSettings(token, { profilePhoto: nextPhoto });
      setSettings({ ...settings, profile: { ...settings.profile, profilePhoto: nextPhoto } });
      setMessage('Profile photo updated from your gallery ♥');
    } catch (cause) {
      if (uploadedId) await deleteMedia(token, uploadedId).catch(() => undefined);
      setError(cause instanceof Error ? cause.message : 'Unable to update profile photo.');
    } finally { setUploadingPhoto(false); }
  }

  async function removeSession(session: AuthSession): Promise<void> {
    if (session.current) { setError('Use Log out to end this current device session.'); return; }
    try {
      await revokeSession(token, session.id);
      setSessions((current) => current.filter((item) => item.id !== session.id));
      setMessage('That device was signed out.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to sign out that device.'); }
  }

  async function deleteAccount(): Promise<void> {
    setError(''); setMessage('');
    if (accountConfirmation !== 'DELETE MY ACCOUNT') { setError('Type DELETE MY ACCOUNT exactly to continue.'); return; }
    if (!dangerPassword) { setError('Enter your current password.'); return; }
    if (!window.confirm('Permanently delete your account and the content you created? This cannot be undone.')) return;
    try {
      await deleteMyAccount(token, dangerPassword, 'DELETE MY ACCOUNT');
      clearAuthToken(); sessionStorage.clear(); window.location.assign('/');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete your account.'); }
  }

  async function deleteWorld(): Promise<void> {
    setError(''); setMessage('');
    if (worldConfirmation !== 'DELETE OUR WORLD') { setError('Type DELETE OUR WORLD exactly to continue.'); return; }
    if (!dangerPassword) { setError('Enter your current password.'); return; }
    if (!window.confirm('Permanently delete BOTH accounts, all memories, chat, journal, media and relationship data? This cannot be undone.')) return;
    try {
      await deleteEntireWorld(token, dangerPassword, 'DELETE OUR WORLD');
      clearAuthToken(); sessionStorage.clear(); window.location.assign('/');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete the relationship space.'); }
  }

  async function signOutEverywhere(): Promise<void> {
    if (!window.confirm('Log out this account on every device? You will need to sign in again everywhere.')) return;
    setMessage('');
    setError('');
    try {
      await logoutAll(token);
      clearAuthToken();
      sessionStorage.clear();
      window.location.assign('/');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to log out all devices.');
    }
  }

  if (!settings) {
    return <main className="min-h-screen px-5 py-8"><div className="mx-auto max-w-5xl">{error ? <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p> : <p className="text-sm text-[var(--muted)]">Opening your settings…</p>}</div></main>;
  }

  return <main className="min-h-screen px-4 pb-28 pt-6 sm:px-8 sm:pb-12 sm:py-10"><div className="mx-auto max-w-6xl">
    <div className="flex items-end justify-between gap-4"><div><p className="text-[11px] font-black uppercase tracking-[.25em] text-[var(--accent)]">Make it yours</p><h1 className="olv-serif mt-2 text-5xl text-[var(--ink)]">Settings</h1><p className="mt-3 text-sm text-[var(--muted)]">{user.name}, shape your side of the little universe.</p></div><span className="hidden rounded-full bg-[var(--accent-soft)] px-4 py-2 text-xs font-bold text-[var(--accent)] sm:block">ANVIVV ♥</span></div>
    {error && <p className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}{message && <p className="mt-5 rounded-2xl border border-[var(--line)] bg-[var(--accent-soft)] p-4 text-sm font-semibold text-[var(--accent)]">{message}</p>}

    <div className="mt-8 grid gap-5 lg:grid-cols-2">
      <section className="olv-card p-6 sm:p-7"><div className="flex items-center gap-4"><Avatar name={settings.profile.name} photoUrl={settings.profile.profilePhoto} token={token}/><div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[var(--accent)]">You</p><h2 className="olv-serif text-2xl">Your profile</h2></div></div><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="olv-label">Name<input className="olv-input mt-2 normal-case tracking-normal" maxLength={80} value={settings.profile.name} onChange={(e) => setSettings({ ...settings, profile: { ...settings.profile, name: e.target.value } })}/></label><label className="olv-label">Nickname<input className="olv-input mt-2 normal-case tracking-normal" maxLength={50} value={settings.profile.nickname ?? ''} onChange={(e) => setSettings({ ...settings, profile: { ...settings.profile, nickname: e.target.value || null } })}/></label></div><label className="olv-label mt-4">Bio<textarea className="olv-input mt-2 min-h-24 normal-case tracking-normal" maxLength={280} value={settings.profile.bio ?? ''} onChange={(e) => setSettings({ ...settings, profile: { ...settings.profile, bio: e.target.value || null } })}/></label><div className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--accent-soft)]/40 p-4"><input ref={profilePhotoInput} className="hidden" type="file" accept="image/*" onChange={(event) => { void chooseProfilePhoto(event.target.files?.[0]); event.target.value = ''; }}/><div className="flex items-center justify-between gap-3"><div><p className="olv-label">Profile photo</p><p className="mt-1 text-xs text-[var(--muted)]">Choose directly from your phone or computer gallery.</p></div><button type="button" className="olv-ghost" disabled={uploadingPhoto} onClick={() => profilePhotoInput.current?.click()}>{uploadingPhoto ? 'Uploading…' : 'Choose photo'}</button></div><label className="mt-3 block text-[10px] font-bold uppercase tracking-[.12em] text-[var(--muted)]">Or use a web URL<input className="olv-input mt-2 normal-case tracking-normal" value={settings.profile.profilePhoto && !settings.profile.profilePhoto.startsWith('media:') ? settings.profile.profilePhoto : ''} onChange={(e) => setSettings({ ...settings, profile: { ...settings.profile, profilePhoto: e.target.value || null } })} placeholder="https://…"/></label></div></section>

      <section className="olv-card p-6 sm:p-7"><p className="text-[10px] font-black uppercase tracking-[.18em] text-[var(--accent)]">The two of you</p><h2 className="olv-serif mt-1 text-2xl">Our relationship</h2>{settings.partner ? <button type="button" onClick={() => onNavigate('/chat')} className="mt-5 flex w-full items-center gap-4 rounded-2xl border border-[var(--line)] bg-[var(--accent-soft)] p-4 text-left"><Avatar name={settings.partner.name} photoUrl={settings.partner.profilePhoto} token={token}/><div className="min-w-0"><p className="font-bold text-[var(--ink)]">{settings.partner.nickname || settings.partner.name}</p><p className="truncate text-xs text-[var(--muted)]">{settings.partner.bio || 'Your other half of ANVIVV.'}</p></div><span className="ml-auto text-[var(--accent)]">💬</span></button> : <div className="mt-5 rounded-2xl border border-dashed border-[var(--line)] p-4 text-sm text-[var(--muted)]">The second account has not joined this private space yet.</div>}<label className="olv-label mt-5">Relationship start<input className="olv-input mt-2 normal-case tracking-normal" type="date" value={settings.relationship.relationshipStartDate ? settings.relationship.relationshipStartDate.slice(0, 10) : ''} onChange={(e) => setSettings({ ...settings, relationship: { ...settings.relationship, relationshipStartDate: e.target.value ? new Date(`${e.target.value}T00:00:00.000Z`).toISOString() : null } })}/></label><label className="olv-label mt-4">Home message<textarea className="olv-input mt-2 min-h-24 normal-case tracking-normal" maxLength={500} value={settings.relationship.homeMessage ?? ''} onChange={(e) => setSettings({ ...settings, relationship: { ...settings.relationship, homeMessage: e.target.value || null } })} placeholder="A message only your two-person world gets to see."/></label><button className="olv-primary mt-4" disabled={saving} onClick={() => void saveProfile()}>{saving ? 'Saving…' : 'Save profile & relationship'}</button></section>

      <section className="olv-card p-6 sm:p-7 lg:col-span-2"><h2 className="olv-serif text-2xl">Theme studio</h2><p className="mt-2 text-sm text-[var(--muted)]">Each account can keep its own look. Pick a preset and light/dark mode; it follows you on this browser and is saved to your profile.</p><div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{(Object.keys(themePresets) as ThemeName[]).map((name) => <button key={name} onClick={() => setMode(name)} className={`theme-swatch theme-swatch-${name.toLowerCase()} rounded-2xl p-4 text-left ring-1 transition hover:-translate-y-0.5 ${mode === name ? 'bg-[var(--accent-soft)] ring-[var(--accent)]' : 'bg-[var(--panel)] ring-[var(--line)]'}`}><div className="font-bold text-[var(--ink)]">{themePresets[name].label}</div><div className="mt-1 text-xs leading-5 text-[var(--muted)]">{themePresets[name].description}</div></button>)}</div><div className="mt-4 flex flex-col gap-3 sm:flex-row"><button onClick={() => setDark((value) => !value)} className="flex-1 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 text-left font-semibold text-[var(--ink)]">{dark ? '☀️ Switch to light mode' : '🌙 Switch to dark mode'}</button><button className="olv-primary" disabled={saving} onClick={() => void saveProfile()}>Save theme preference</button></div></section>

      <section className="olv-card p-6 sm:p-7 lg:col-span-2"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[var(--accent)]">Visual personality</p><h2 className="olv-serif mt-1 text-2xl">Make the interface behave like you</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--muted)]">These choices are personal to this account. ANVI can keep a fuller scrapbook mood while VIV keeps a cleaner sports-editorial layout.</p></div><span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent)]">Live preview</span></div><div className="mt-6 grid gap-5 md:grid-cols-2"><div><p className="olv-label">Decorations</p><div className="mt-2 grid grid-cols-3 gap-2">{(['minimal','balanced','extra'] as DecorationLevel[]).map((value) => <button type="button" key={value} className={`olv-setting-choice ${experience.decorations === value ? 'is-active' : ''}`} onClick={() => setExperience({ ...experience, decorations: value })}>{value}</button>)}</div></div><div><p className="olv-label">Card style</p><div className="mt-2 grid grid-cols-3 gap-2">{(['editorial','soft','polaroid'] as CardStyle[]).map((value) => <button type="button" key={value} className={`olv-setting-choice ${experience.cardStyle === value ? 'is-active' : ''}`} onClick={() => setExperience({ ...experience, cardStyle: value })}>{value}</button>)}</div></div><div><p className="olv-label">Motion</p><div className="mt-2 grid grid-cols-3 gap-2">{(['calm','alive','cinematic'] as MotionLevel[]).map((value) => <button type="button" key={value} className={`olv-setting-choice ${experience.motion === value ? 'is-active' : ''}`} onClick={() => setExperience({ ...experience, motion: value })}>{value}</button>)}</div></div><div><p className="olv-label">Chat wallpaper</p><div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">{(['neutral','hearts','strawberry','stadium'] as ChatWallpaper[]).map((value) => <button type="button" key={value} className={`olv-setting-choice ${experience.chatWallpaper === value ? 'is-active' : ''}`} onClick={() => setExperience({ ...experience, chatWallpaper: value })}>{value}</button>)}</div></div></div><button className="olv-primary mt-5" disabled={saving} onClick={() => void saveProfile()}>Save visual personality</button></section>

      <section className="olv-card p-6 sm:p-7"><p className="text-[10px] font-black uppercase tracking-[.18em] text-[var(--accent)]">Privacy</p><h2 className="olv-serif mt-1 text-2xl">Take your memories with you</h2><p className="mt-2 text-sm leading-6 text-[var(--muted)]">Download a JSON copy of the data visible to this account. Secrets, password hashes, Chat Lock hashes and raw media storage keys are excluded.</p><button className="olv-ghost mt-5" onClick={() => void downloadDataExport()} type="button">Download my data ↓</button></section>

      <section className="olv-card p-6 sm:p-7"><div className="flex items-start justify-between gap-3"><div><h2 className="olv-serif text-2xl">Chat Lock</h2><p className="mt-2 text-sm leading-6 text-[var(--muted)]">Protect chat with a separate 4–8 digit PIN. The server stores only a bcrypt hash.</p></div><span className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[.12em] ${settings.security.chatLockEnabled ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'bg-black/5 text-[var(--muted)]'}`}>{settings.security.chatLockEnabled ? 'Enabled' : 'Off'}</span></div><input className="olv-input mt-5 text-center tracking-[.4em]" maxLength={8} inputMode="numeric" type="password" placeholder="New PIN" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}/><input className="olv-input mt-3" type="password" autoComplete="current-password" placeholder="Account password (needed to change Chat Lock)" value={lockPassword} onChange={(e) => setLockPassword(e.target.value)}/><button className="olv-primary mt-3" onClick={() => void savePin()}>{settings.security.chatLockEnabled ? 'Replace PIN' : 'Enable Chat Lock'}</button>{settings.security.chatLockEnabled && <button className="mt-5 block text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]" onClick={() => void turnOffChatLock()}>Disable Chat Lock</button>}</section>

      <section className="olv-card p-6 sm:p-7"><p className="text-[10px] font-black uppercase tracking-[.18em] text-[var(--accent)]">Account security</p><h2 className="olv-serif mt-1 text-2xl">Password & sessions</h2><p className="mt-2 text-sm leading-6 text-[var(--muted)]">Use at least 12 characters. Your password is never returned by the API.</p><div className="mt-5 grid gap-3"><input className="olv-input" type="password" autoComplete="current-password" placeholder="Current password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)}/><input className="olv-input" type="password" autoComplete="new-password" minLength={12} placeholder="New password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}/><input className="olv-input" type="password" autoComplete="new-password" minLength={12} placeholder="Confirm new password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}/></div><button className="olv-primary mt-4" disabled={saving || !currentPassword || !newPassword || !confirmPassword} onClick={() => void savePassword()}>Change password</button><div className="mt-6 border-t border-[var(--line)] pt-5"><p className="text-sm font-bold text-[var(--ink)]">Recovery code {settings.security.hasRecoveryCode ? '· set' : '· not set'}</p><p className="mt-1 text-xs leading-5 text-[var(--muted)]">The only way back in if you forget your password. Type your current password above, create a code and save it somewhere private. A new code replaces the old one.</p><button className="mt-3 rounded-xl border border-[var(--line)] px-3 py-2 text-xs font-bold text-[var(--accent)] disabled:opacity-40" disabled={!currentPassword} onClick={() => void makeRecoveryCode()}>Create recovery code</button>{recoveryCode && <p className="mt-3 select-all break-all rounded-2xl bg-[var(--accent-soft)] p-3 font-mono text-sm text-[var(--ink)]">{recoveryCode}</p>}{recoveryCode && <p className="mt-2 text-xs text-[var(--muted)]">Copy it now. It will not be shown again.</p>}</div><div className="mt-6 border-t border-[var(--line)] pt-5"><div className="flex items-center justify-between gap-3"><div><p className="text-sm font-bold text-[var(--ink)]">Active devices</p><p className="mt-1 text-xs leading-5 text-[var(--muted)]">Review where this account is signed in.</p></div><button className="rounded-xl border border-red-200 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50" onClick={() => void signOutEverywhere()}>Log out all</button></div><div className="mt-4 space-y-2">{sessions.length ? sessions.map((session) => <div key={session.id} className="flex items-center gap-3 rounded-2xl border border-[var(--line)] p-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent-soft)]">{session.current ? '●' : '◉'}</span><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-[var(--ink)]">{deviceLabel(session.userAgent)} {session.current ? '· This device' : ''}</p><p className="mt-0.5 text-[10px] text-[var(--muted)]">{seenLabel(session.lastSeenAt)}{session.ip ? ` · ${session.ip}` : ''}</p></div>{!session.current && <button className="text-xs font-bold text-red-500" onClick={() => void removeSession(session)}>Sign out</button>}</div>) : <p className="text-xs text-[var(--muted)]">No active sessions found.</p>}</div></div></section>

      <section className="olv-card border-red-200 p-6 sm:p-7 lg:col-span-2"><p className="text-[10px] font-black uppercase tracking-[.18em] text-red-500">Danger zone</p><h2 className="olv-serif mt-1 text-2xl">Permanent deletion</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--muted)]">These actions permanently remove data. Enter your current password, then type the exact confirmation phrase for the action you want.</p><label className="olv-label mt-5 block">Current password<input className="olv-input mt-2 max-w-xl" type="password" autoComplete="current-password" value={dangerPassword} onChange={(e) => setDangerPassword(e.target.value)} placeholder="Current password"/></label><div className="mt-5 grid gap-4 md:grid-cols-2"><div className="rounded-2xl border border-red-200 bg-red-50/50 p-4"><p className="font-bold text-red-700">Delete my account</p><p className="mt-1 text-xs leading-5 text-red-700/75">Deletes this account and content created by it. If your partner remains, they become the owner.</p><input className="olv-input mt-3 normal-case tracking-normal" value={accountConfirmation} onChange={(e) => setAccountConfirmation(e.target.value)} placeholder="Type DELETE MY ACCOUNT"/><button className="mt-3 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-40" disabled={accountConfirmation !== 'DELETE MY ACCOUNT' || !dangerPassword} onClick={() => void deleteAccount()}>Delete my account</button></div>{user.role === 'owner' && <div className="rounded-2xl border border-red-300 bg-red-100/50 p-4"><p className="font-bold text-red-800">Delete Our Entire World</p><p className="mt-1 text-xs leading-5 text-red-800/75">Deletes both accounts and every memory, journal entry, chat message, upload, date, song, place and setting in this couple space.</p><input className="olv-input mt-3 normal-case tracking-normal" value={worldConfirmation} onChange={(e) => setWorldConfirmation(e.target.value)} placeholder="Type DELETE OUR WORLD"/><button className="mt-3 rounded-xl bg-red-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-40" disabled={worldConfirmation !== 'DELETE OUR WORLD' || !dangerPassword} onClick={() => void deleteWorld()}>Delete Our World</button></div>}</div></section>
    </div>
  </div></main>;
}
