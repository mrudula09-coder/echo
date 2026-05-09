import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiPostJson, setToken } from '../api';

function validate({ username, email, phone, password, confirmPassword }) {
  const errors = {};
  const uname = String(username || '').trim().toLowerCase();
  const mail = String(email || '').trim().toLowerCase();
  const ph = String(phone || '').trim();

  if (!uname) errors.username = 'Username is required.';
  else if (!/^[a-z0-9._]{3,20}$/.test(uname)) {
    errors.username = 'Use 3–20 chars: letters, numbers, dot, underscore.';
  }

  if (!mail) errors.email = 'Email is required.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) errors.email = 'Enter a valid email.';

  if (!ph) errors.phone = 'Phone is required.';
  else if (ph.replace(/\D/g, '').length < 8) errors.phone = 'Enter a valid phone number.';

  if (!password) errors.password = 'Password is required.';
  else if (password.length < 6) errors.password = 'Password must be at least 6 characters.';

  if (!confirmPassword) errors.confirmPassword = 'Confirm your password.';
  else if (password && password !== confirmPassword) errors.confirmPassword = 'Passwords do not match.';

  return errors;
}

export default function Register() {
  const nav = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [touched, setTouched] = useState({
    username: false,
    email: false,
    phone: false,
    password: false,
    confirmPassword: false,
  });
  const [status, setStatus] = useState({ error: '', message: '' });
  const [loading, setLoading] = useState(false);

  const errors = useMemo(
    () => validate({ username, email, phone, password, confirmPassword }),
    [username, email, phone, password, confirmPassword]
  );
  const canSubmit = !loading && Object.keys(errors).length === 0;

  async function submit(e) {
    e.preventDefault();
    setStatus({ error: '', message: '' });

    setTouched({ username: true, email: true, phone: true, password: true, confirmPassword: true });
    const nextErrors = validate({ username, email, phone, password, confirmPassword });
    if (Object.keys(nextErrors).length) {
      setStatus({ error: 'Please fix the highlighted fields.', message: '' });
      return;
    }

    setLoading(true);
    try {
      const data = await apiPostJson('/api/auth/register', {
        name,
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
        confirmPassword,
      });
      setToken(data.token);
      const from = location.state?.from?.pathname;
      nav(from || '/', { replace: true });
    } catch (err) {
      setStatus({ error: err.message || 'Register failed', message: '' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="authLayout">
      <div className="authCard panel stack">
        <div className="authHeader stack">
          <h1 className="authTitle">Create account</h1>
          <p className="muted">Join diglib in under a minute.</p>
        </div>

        <form className="stack" onSubmit={submit}>
        <label className="field">
          <span>Name (optional)</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </label>
        <label className="field">
          <span>Username</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, username: true }))}
            autoComplete="username"
            className={touched.username && errors.username ? 'danger' : ''}
          />
          {touched.username && errors.username ? <p className="error small">{errors.username}</p> : null}
        </label>
        <label className="field">
          <span>Email</span>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, email: true }))}
            type="email"
            autoComplete="email"
            inputMode="email"
            className={touched.email && errors.email ? 'danger' : ''}
          />
          {touched.email && errors.email ? <p className="error small">{errors.email}</p> : null}
        </label>
        <label className="field">
          <span>Phone</span>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
            autoComplete="tel"
            inputMode="tel"
            className={touched.phone && errors.phone ? 'danger' : ''}
          />
          {touched.phone && errors.phone ? <p className="error small">{errors.phone}</p> : null}
        </label>
        <label className="field">
          <span>Password</span>
          <div className="inputRow">
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, password: true }))}
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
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
        <label className="field">
          <span>Confirm password</span>
          <div className="inputRow">
            <input
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, confirmPassword: true }))}
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              className={touched.confirmPassword && errors.confirmPassword ? 'danger' : ''}
            />
            <button
              type="button"
              className="inputAffix"
              onClick={() => setShowConfirmPassword((v) => !v)}
              aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
            >
              {showConfirmPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          {touched.confirmPassword && errors.confirmPassword ? (
            <p className="error small">{errors.confirmPassword}</p>
          ) : null}
        </label>

        <button disabled={!canSubmit} type="submit">
          {loading ? 'Creating…' : 'Register'}
        </button>

        {status.error ? <p className="error">{status.error}</p> : null}
        {status.message ? <p className="ok">{status.message}</p> : null}

        <p className="muted small">
          Already have an account? <Link to="/login">Login</Link>
        </p>
        </form>
      </div>
    </div>
  );
}
