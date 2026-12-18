import { useState } from 'react';
import { api } from '../api.js';

export default function AuthPage({ onLogin }) {
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const body = Object.fromEntries(new FormData(event.currentTarget));
      const { user } = await api(signup ? '/auth/signup' : '/auth/login', { method: 'POST', body });
      onLogin(user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card auth-card">
      <h1>{signup ? 'Create employee account' : 'Sign in'}</h1>
      <p className="muted">{signup ? 'Your account starts with 20 leave days.' : 'Access your employee or admin dashboard.'}</p>
      <form onSubmit={submit} key={signup ? 'signup' : 'login'}>
        {signup && (
          <label>Full name
            <input name="name" autoComplete="name" minLength="2" maxLength="80" required />
          </label>
        )}
        <label>Email
          <input name="email" type="email" autoComplete="email" maxLength="254" required />
        </label>
        <label>Password
          <input name="password" type="password" minLength={signup ? 8 : undefined} maxLength="72"
            autoComplete={signup ? 'new-password' : 'current-password'} required />
        </label>
        {error && <p className="message error" role="alert">{error}</p>}
        <button disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button>
      </form>
      <button className="text-button" type="button" disabled={busy} onClick={() => {
        setSignup(!signup);
        setError('');
      }}>
        {signup ? 'Already have an account? Sign in' : 'New employee? Create an account'}
      </button>
    </section>
  );
}
