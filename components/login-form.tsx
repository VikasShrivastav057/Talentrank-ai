'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(
    event: React.SyntheticEvent<HTMLFormElement, SubmitEvent>,
  ) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const payload = { ...Object.fromEntries(form), remember: form.get('remember') === 'true' };
    try {
      const response = await fetch(
        `/api/auth/${mode === 'login' ? 'login' : 'register'}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Unable to continue');
      router.replace('/');
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to continue');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-brand">
        <div className="login-brand-inner">
          <div className="login-logo">
            <span>
              <Sparkles size={22} />
            </span>
            TalentRank <b>AI</b>
          </div>
          <div className="login-copy">
            <p className="eyebrow">Recruiting intelligence</p>
            <h1>
              Hire with evidence,
              <br />
              not assumptions.
            </h1>
            <p>
              Review original resumes beside transparent, job-specific analysis.
              Keep every qualified candidate discoverable for the next role.
            </p>
          </div>
          <div className="login-points">
            <span>
              <Check size={15} /> One permanent candidate profile
            </span>
            <span>
              <Check size={15} /> Evidence-backed scoring for every JD
            </span>
            <span>
              <Check size={15} /> Private resume storage and recruiter notes
            </span>
          </div>
          <p className="login-safety">
            <ShieldCheck size={16} /> AI assists recruiter review and never
            makes automatic rejection decisions.
          </p>
        </div>
      </section>
      <section className="login-panel">
        <form className="login-form" onSubmit={submit}>
          <div className="mobile-login-logo">
            <span>
              <Sparkles size={19} />
            </span>
            TalentRank <b>AI</b>
          </div>
          <p className="eyebrow">Secure recruiter access</p>
          <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
          <p>
            {mode === 'login'
              ? 'Sign in with your verified, invited account.'
              : 'Initial setup is restricted to the sole administrator.'}
          </p>
          <div className="auth-tabs">
            <button
              type="button"
              className={mode === 'login' ? 'active' : ''}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign in
            </button>
            <button
              type="button"
              className={mode === 'register' ? 'active' : ''}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Administrator setup
            </button>
          </div>
          {mode === 'register' && (
            <label>
              Full name
              <div>
                <UserRound size={16} />
                <input
                  name="fullName"
                  required
                  autoComplete="name"
                  placeholder="Your full name"
                />
              </div>
            </label>
          )}
          <label>
            Email address
            <div>
              <Mail size={16} />
              <input
                type="email"
                name="email"
                required
                autoComplete="email"
                placeholder="you@company.com"
              />
            </div>
          </label>
          {mode === 'register' && (
            <label>
              Confirm password
              <div><ShieldCheck size={16} /><input type={visible ? 'text' : 'password'} name="passwordConfirm" required minLength={10} autoComplete="new-password" placeholder="Enter the same password again" /></div>
            </label>
          )}
          {mode === 'login' && (
            <div className="login-options">
              <label><input type="checkbox" name="remember" value="true" /> Remember me</label>
              <button type="button" onClick={() => setError('Password recovery requires the secure email provider to be configured. Contact your administrator.')}>Forgot password?</button>
            </div>
          )}
          <label>
            Password
            <div>
              <LockKeyhole size={16} />
              <input
                type={visible ? 'text' : 'password'}
                name="password"
                required
                minLength={mode === 'register' ? 10 : 1}
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                placeholder={
                  mode === 'register'
                    ? '10+ characters, uppercase and number'
                    : 'Enter your password'
                }
              />
              <button
                type="button"
                aria-label={visible ? 'Hide password' : 'Show password'}
                onClick={() => setVisible((current) => !current)}
              >
                {visible ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>
          {error && <p className="login-error">{error}</p>}
          <button className="login-submit" disabled={busy}>
            {busy
              ? 'Please wait…'
              : mode === 'login'
                ? 'Sign in to TalentRank AI'
                : 'Set up administrator account'}
          </button>
          <p className="login-privacy">
            <ShieldCheck size={14} /> Login activity is recorded for account security. Passwords are never stored as readable text.
          </p>
        </form>
      </section>
    </main>
  );
}
