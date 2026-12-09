import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail, Moon, Sun } from 'lucide-react';
import { demoSignIn, homeForRole } from '../../api/demoLogin';
import { fetchSession } from '../../api/sso';
import { StaffLogo } from '../../components/StaffLogo';
import './DemoLogin.css';

/**
 * Demo sign-in. Enter a demo account's email and password to go to that
 * account's home page. The account's role decides what it can see.
 */
export default function DemoLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [dark, setDark] = useState(() => {
    try {
      return window.localStorage.getItem('ismp.login-dark') === '1';
    } catch {
      return false;
    }
  });

  const toggleDark = () => {
    setDark((current) => {
      const next = !current;
      try {
        window.localStorage.setItem('ismp.login-dark', next ? '1' : '0');
      } catch {
        // The choice just is not remembered.
      }
      return next;
    });
  };

  useEffect(() => {
    const controller = new AbortController();
    // Already signed in: go straight to the role's home page.
    void fetchSession(controller.signal).then((session) => {
      if (session.state === 'signed-in') {
        navigate(homeForRole(session.user.role), { replace: true });
      }
    });
    return () => controller.abort();
  }, [navigate]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const user = await demoSignIn(email.trim().toLowerCase(), password);
      // A full load, so the whole app starts fresh as the new person. Replaced,
      // not pushed: Back must not return to the sign-in form.
      window.location.replace(homeForRole(user.role));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Sign-in failed. Please try again.'
      );
      setBusy(false);
    }
  };

  return (
    <main className={`demo-login gh-brand${dark ? ' is-dark' : ''}`}>
      <form
        className="demo-login__card"
        onSubmit={submit}
        aria-labelledby="demo-login-title"
        noValidate
      >
        <span className="demo-login__shape demo-login__shape--tl" aria-hidden="true" />
        <span className="demo-login__shape demo-login__shape--side" aria-hidden="true" />
        <span className="demo-login__shape demo-login__shape--br" aria-hidden="true" />
        <span className="demo-login__shape demo-login__shape--bl" aria-hidden="true" />

        <button
          type="button"
          className="demo-login__theme"
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={dark}
          onClick={toggleDark}
        >
          {dark ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="demo-login__logo">
          <StaffLogo alt="GreenHill ISMP" />
        </div>
        <h1 id="demo-login-title" className="demo-login__title">
          Welcome Back
        </h1>
        <p className="demo-login__sub">Sign in to continue</p>

        <div className="demo-login__field field-box">
          <Mail size={18} aria-hidden="true" />
          <input
            type="email"
            aria-label="Email"
            placeholder="Email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
            disabled={busy}
          />
        </div>

        <div className="demo-login__field field-box">
          <Lock size={18} aria-hidden="true" />
          <input
            type={showPassword ? 'text' : 'password'}
            aria-label="Password"
            placeholder="Password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
            disabled={busy}
          />
          <button
            type="button"
            className="demo-login__eye"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            onClick={() => setShowPassword((shown) => !shown)}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        {error && (
          <p className="demo-login__error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="demo-login__submit" disabled={busy}>
          <span>{busy ? 'Signing in…' : 'Login'}</span>
          <span className="demo-login__arrow" aria-hidden="true">
            <ArrowRight size={16} />
          </span>
        </button>

        <p className="demo-login__foot">Report &bull; Track &bull; Resolve</p>
        <p className="demo-login__demo">Demo access</p>
      </form>
    </main>
  );
}
