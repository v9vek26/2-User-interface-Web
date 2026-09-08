import { type FormEvent, useState } from 'react';
import { forgotPassword, resetPassword } from '../../lib/api';

type Mode = 'login' | 'register' | 'forgot' | 'reset';

export function LoginScreen({ isApiAvailable, onLogin, onRegister }: { isApiAvailable: boolean; onLogin: (email: string, password: string) => Promise<void>; onRegister: (name: string, email: string, password: string, inviteCode: string) => Promise<void> }) {
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function switchMode(next: Mode): void {
    setMode(next);
    setError(null);
    setMessage(null);
    setPassword('');
    setConfirm('');
  }

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setPending(true);
    try {
      if (mode === 'login') {
        await onLogin(email, password);
        setPassword('');
      } else if (mode === 'register') {
        if (password !== confirm) throw new Error('Passwords do not match.');
        await onRegister(name, email, password, inviteCode);
      } else if (mode === 'forgot') {
        const result = await forgotPassword(email);
        setMessage(result.message);
        if (result.resetToken) {
          setResetToken(result.resetToken);
          setMode('reset');
          setMessage('Reset token prepared for local development. Set your new password below.');
        }
      } else {
        if (password !== confirm) throw new Error('Passwords do not match.');
        await resetPassword(resetToken, password);
        setMode('login');
        setMessage('Password reset successfully. You can now log in.');
        setPassword('');
        setConfirm('');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setPending(false);
    }
  }

  const title = mode === 'login' ? 'Open our world' : mode === 'register' ? 'Create your place' : 'Reset your password';
  const buttonLabel = pending ? 'Working…' : mode === 'login' ? 'Enter our little world →' : mode === 'register' ? 'Create account →' : mode === 'forgot' ? 'Send reset request →' : 'Save new password →';

  return <main className="olv-login min-h-screen overflow-hidden">
    <section className="olv-login-showcase">
      <div className="olv-login-brand"><span>♥</span><div><strong>ANVIVV</strong><small>Our Little World</small></div></div>
      <div className="olv-login-copy">
        <p className="olv-login-kicker">Private · personal · just for two</p>
        <h1>Not another<br/>couple app.</h1>
        <p>A tiny digital universe shaped around your memories, your moods, your songs, your inside jokes and the future you keep planning together.</p>
      </div>

      <div className="olv-login-collage" aria-hidden="true">
        <article className="olv-login-card olv-login-card-anvi">
          <span className="olv-login-card-label">ANVI'S SIDE</span>
          <span className="olv-login-big-icon">🎀</span>
          <strong>strawberry<br/>editorial</strong>
          <small>soft pink · cafés · bows · scrapbook</small>
          <span className="olv-login-strawberry">🍓</span>
        </article>
        <article className="olv-login-card olv-login-card-viv">
          <span className="olv-login-card-label">VIV'S SIDE</span>
          <span className="olv-login-seven">07</span>
          <strong>black + gold<br/>match night</strong>
          <small>football · trophies · luxury editorial</small>
          <span className="olv-login-trophy">★</span>
        </article>
        <article className="olv-login-polaroid"><div>♡</div><strong>164 DAYS</strong><small>and counting</small></article>
        <span className="olv-login-note">coded to feel like us ♥</span>
      </div>

      <div className="olv-login-footer"><span>MEMORIES</span><span>JOURNAL</span><span>CHAT</span><span>SURPRISES</span><span>SONGS</span><span>PLACES</span></div>
    </section>

    <section className="olv-login-form-side">
      <div className="olv-login-form-wrap">
        <div className="mb-8 flex items-center justify-between gap-4 lg:hidden"><div className="flex items-center gap-2"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">♥</span><div><strong className="block text-xs font-black tracking-[.22em]">ANVIVV</strong><small className="text-[10px] text-[var(--muted)]">Our Little World</small></div></div><span className="text-xl">🎀</span></div>

        <form className="olv-login-form" onSubmit={submit}>
          <div className="flex items-start justify-between gap-4">
            <div><p className="olv-eyebrow">ANVIVV ♥</p><h2 className="olv-serif mt-2 text-4xl text-[var(--ink)]">{title}</h2><p className="mt-3 text-sm leading-6 text-[var(--muted)]">{mode === 'login' ? 'Your private world is exactly where you left it.' : mode === 'register' ? 'There are only two seats in this little universe.' : 'We will get you back inside safely.'}</p></div>
            <span className="olv-login-form-mark">♡</span>
          </div>

          {mode === 'register' && <div className="mt-7 grid gap-4 sm:grid-cols-2"><label className="olv-label">Name<input className="olv-input mt-2 normal-case tracking-normal" value={name} onChange={(event) => setName(event.target.value)} placeholder="VIV or ANVI" required/></label><label className="olv-label">Private invite code<input className="olv-input mt-2 normal-case tracking-normal" value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} required type="password"/></label></div>}

          {mode !== 'reset' && <label className="olv-label mt-5">Email<input className="olv-input mt-2 normal-case tracking-normal" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="your@email.com" required type="email"/></label>}

          {mode === 'reset' && <><label className="olv-label mt-7">Reset token<input className="olv-input mt-2 normal-case tracking-normal" value={resetToken} onChange={(event) => setResetToken(event.target.value)} required/></label><p className="mt-2 text-xs text-[var(--muted)]">This appears automatically in local development.</p></>}

          {mode !== 'forgot' && <><label className="olv-label mt-5">{mode === 'reset' ? 'New password' : 'Password'}<input className="olv-input mt-2 normal-case tracking-normal" value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} required type="password" placeholder="At least 12 characters"/></label>{(mode === 'register' || mode === 'reset') && <label className="olv-label mt-4">Confirm password<input className="olv-input mt-2 normal-case tracking-normal" value={confirm} onChange={(event) => setConfirm(event.target.value)} minLength={12} required type="password"/></label>}</>}

          {error && <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          {message && <p className="mt-4 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{message}</p>}
          {!isApiAvailable && <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Your private world is offline right now.</p>}

          <button className="olv-primary mt-6 w-full py-4 text-sm" disabled={pending || !isApiAvailable}>{buttonLabel}</button>

          <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm font-semibold text-[var(--accent)]">{mode === 'login' && <><button type="button" onClick={() => switchMode('forgot')}>Forgot password?</button><button type="button" onClick={() => switchMode('register')}>Create account</button></>}{mode !== 'login' && <button type="button" onClick={() => switchMode('login')}>← Back to login</button>}</div>
          <div className="mt-7 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[.16em] text-[var(--muted)]"><span className="h-px flex-1 bg-[var(--line)]"/><span>Private by design</span><span className="h-px flex-1 bg-[var(--line)]"/></div>
          <p className="mt-3 text-center text-xs leading-5 text-[var(--muted)]">Passwords are securely hashed. Couple data is scoped server-side. Your world is not public.</p>
        </form>
      </div>
    </section>
  </main>;
}
