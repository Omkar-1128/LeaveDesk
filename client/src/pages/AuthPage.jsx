import { useState } from 'react';
import { EMAIL_MAX, NAME_MAX, NAME_MIN, PASSWORD_MIN, validateAuth } from '../../../shared/auth.js';
import { api } from '../api.js';

function AuthField({ name, label, errors, ...inputProps }) {
  const error = errors?.[name];
  const state = errors ? (error ? 'is-invalid' : 'is-valid') : '';
  return (
    <div className="auth-field">
      <label htmlFor={name}>{label}</label>
      <input
        {...inputProps}
        id={name}
        className={`form-control ${state}`}
        name={name}
        required
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${name}-error` : undefined}
      />
      {error && <span id={`${name}-error`} className="invalid-feedback" role="alert">{error}</span>}
    </div>
  );
}

function readForm(form) {
  return Object.fromEntries(new FormData(form));
}

export default function AuthPage({ onLogin }) {
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState(null);
  const [emailConflict, setEmailConflict] = useState('');
  const [busy, setBusy] = useState(false);

  // Show feedback after the first submit, then update it as the user types.
  function handleChange(event) {
    setError('');
    if (event.target.name === 'email') setEmailConflict('');
    if (fieldErrors) setFieldErrors(validateAuth(readForm(event.currentTarget), signup));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    const form = event.currentTarget;
    const body = readForm(form);
    const errors = validateAuth(body, signup);
    if (emailConflict) errors.email = emailConflict;
    setFieldErrors(errors);
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      form.elements.namedItem(firstInvalid).focus();
      return;
    }

    setBusy(true);
    try {
      const { user } = await api(signup ? '/auth/signup' : '/auth/login', { method: 'POST', body });
      onLogin(user);
    } catch (requestError) {
      if (signup && requestError.status === 409) {
        const email = form.elements.namedItem('email');
        if (email.value === body.email) {
          setEmailConflict(requestError.message);
          email.focus();
        }
      } else {
        setFieldErrors(null);
        setError(requestError.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card auth-card">
      <h1>{signup ? 'Create employee account' : 'Sign in'}</h1>
      <p className="muted">{signup ? 'Your account starts with 20 leave days.' : 'Access your employee or admin dashboard.'}</p>
      <form key={signup ? 'signup' : 'login'} noValidate className="needs-validation"
        onSubmit={submit} onChange={handleChange}>
        {signup && (
          <AuthField name="name" label="Full name" autoComplete="name" minLength={NAME_MIN} maxLength={NAME_MAX}
            errors={fieldErrors} />
        )}
        <AuthField name="email" label="Email" type="email" autoComplete="email" maxLength={EMAIL_MAX}
          errors={emailConflict ? { email: emailConflict } : fieldErrors} />
        <AuthField name="password" label="Password" type="password" minLength={signup ? PASSWORD_MIN : undefined}
          autoComplete={signup ? 'new-password' : 'current-password'} errors={fieldErrors} />
        {error && <p className="message error" role="alert">{error}</p>}
        <button disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button>
      </form>
      <button className="text-button" type="button" disabled={busy} onClick={() => {
        setSignup(!signup);
        setEmailConflict('');
        setError('');
        setFieldErrors(null);
      }}>
        {signup ? 'Already have an account? Sign in' : 'New employee? Create an account'}
      </button>
    </section>
  );
}
