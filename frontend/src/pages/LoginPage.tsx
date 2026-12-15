import { type FormEvent, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.tsx';
import { ErrorBox } from '../components/Feedback.tsx';
import { Icon } from '../components/Icon.tsx';

// Demo accounts (password is in README). Buttons only fill the email.
const DEMO_ACCOUNTS = [
  { label: 'Liam · Staff', email: 'liam@smartdesk.test' },
  { label: 'Maya · Manager', email: 'maya@smartdesk.test' },
  { label: 'Aisyah · IT Support', email: 'aisyah@smartdesk.test' },
];

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) return <Navigate to={from} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      await login({ email, password });
      navigate(from, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card card-pad auth-card" onSubmit={onSubmit} noValidate>
      <span className="auth-icon"><Icon name="sparkle" /></span>
      <h1>Log in to SmartDesk</h1>
      <p className="muted">Report IT issues and track them until they are solved.</p>

      <div className="field">
        <label className="field-head" htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="field">
        <label className="field-head" htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      {error && <ErrorBox message={error} />}

      <button className="btn btn-lg auth-submit" type="submit" disabled={submitting}>
        {submitting ? 'Logging in…' : 'Log in'}
      </button>
      <p className="auth-alt muted">
        New here? <Link to="/register">Create a staff account</Link>
      </p>

      <div className="demo">
        <span className="field-hint">Demo accounts (password in README)</span>
        <div className="chips">
          {DEMO_ACCOUNTS.map((a) => (
            <button key={a.email} type="button" className="chip" onClick={() => setEmail(a.email)}>{a.label}</button>
          ))}
        </div>
      </div>
    </form>
  );
}
