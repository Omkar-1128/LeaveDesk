import { useState } from 'react';

// Native required accepts spaces, so check the trimmed text as well.
export default function ReasonField({ label, minLength = 1, ...props }) {
  const [error, setError] = useState('');

  function validate(event) {
    const field = event.currentTarget;
    const tooShort = field.required && field.value.trim().length < minLength;
    const message = minLength === 1 ? 'Enter a reason.' : 'Enter at least 3 characters.';
    field.setCustomValidity(tooShort ? message : '');
    setError(tooShort ? message : '');
  }

  return (
    <label>{label}
      <textarea {...props} maxLength="500" minLength={minLength}
        className={error ? 'form-control is-invalid' : 'form-control'}
        aria-invalid={Boolean(error)} onInput={validate} onInvalid={validate} />
      {error && <span className="invalid-feedback" role="alert">{error}</span>}
    </label>
  );
}
