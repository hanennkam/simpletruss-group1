import { type FormEvent, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.tsx';
import { ErrorBox } from '../components/Feedback.tsx';
import { Icon } from '../components/Icon.tsx';

// Self-registration creates a Staff account. Manager and IT Support accounts are set up by IT.
export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim()) return setError('Please enter your name and email.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    setSubmitting(true);
    try {
      await register({ name, email, password });
      navigate('/', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card card-pad auth-card" onSubmit={onSubmit} noValidate>
      <span className="auth-icon"><Icon name="sparkle" /></span>
      <h1>Create a staff account</h1>
      <p className="muted">For employees who need to report IT issues.</p>

      <div className="field">
        <label className="field-head" htmlFor="name">Name</label>
        <input id="name" autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label className="field-head" htmlFor="email">Work email</label>
        <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="field">
        <label className="field-head" htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <span className="field-hint">At least 8 characters.</span>
      </div>
      {error && <ErrorBox message={error} />}

      <button className="btn btn-lg auth-submit" type="submit" disabled={submitting}>
        {submitting ? 'Creating…' : 'Create account'}
      </button>
      <p className="auth-alt muted">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </form>
  );
}
