import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiPostJson, setToken } from '../api';

function validate({ identifier, password }) {
  const errors = {};
  const ident = String(identifier || '').trim();
  if (!ident) errors.identifier = 'Email or username is required.';
  if (!password) errors.password = 'Password is required.';
  return errors;
}

export default function Login() {
  const nav = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ identifier: false, password: false });
  const [status, setStatus] = useState({ error: '', message: '' });
  const [loading, setLoading] = useState(false);

  const errors = useMemo(() => validate({ identifier, password }), [identifier, password]);
  const canSubmit = !loading && Object.keys(errors).length === 0;

  async function submit(e) {
    e.preventDefault();
    setStatus({ error: '', message: '' });

    setTouched({ identifier: true, password: true });

    const nextErrors = validate({ identifier, password });
    if (Object.keys(nextErrors).length) {
      setStatus({ error: 'Please fix the highlighted fields.', message: '' });
      return;
    }

    setLoading(true);
    try {
      const data = await apiPostJson('/api/auth/login', { identifier, password });
      setToken(data.token);
      const from = location.state?.from?.pathname;
      nav(from || '/', { replace: true });
    } catch (err) {
      setStatus({ error: err.message || 'Login failed', message: '' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="authLayout">
      <div className="authCard panel stack">
        <div className="authHeader stack">
          <h1 className="authTitle">Welcome back</h1>
          <p className="muted">Sign in to continue.</p>
        </div>

        <form className="stack" onSubmit={submit}>
        <label className="field">
          <span>Email or Username</span>
          <input
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, identifier: true }))}
            autoComplete="username"
            inputMode="email"
            className={touched.identifier && errors.identifier ? 'danger' : ''}
          />
          {touched.identifier && errors.identifier ? <p className="error small">{errors.identifier}</p> : null}
        </label>
        <label className="field">
          <span>Password</span>
          <div className="inputRow">
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, password: true }))}
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className={touched.password && errors.password ? 'danger' : ''}
            />
            <button
              type="button"
              className="inputAffix"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          {touched.password && errors.password ? <p className="error small">{errors.password}</p> : null}
        </label>

        <button disabled={!canSubmit} type="submit">
          {loading ? 'Signing in…' : 'Login'}
        </button>

        {status.error ? <p className="error">{status.error}</p> : null}
        {status.message ? <p className="ok">{status.message}</p> : null}

        <p className="muted small">
          No account? <Link to="/register">Create one</Link>
        </p>
        </form>
      </div>
    </div>
  );
}
