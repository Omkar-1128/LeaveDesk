// Keep field messages and rules the same in React and Express.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

export const NAME_MIN = 2;
export const NAME_MAX = 80;
export const EMAIL_MAX = 254;
export const PASSWORD_MIN = 8;
const PASSWORD_BYTES = 72;
const encoder = new TextEncoder();

export function normalizeAuth(body) {
  return {
    name: typeof body?.name === 'string' ? body.name.trim() : '',
    email: typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '',
    password: typeof body?.password === 'string' ? body.password : '',
  };
}

export function passwordSizeError(password) {
  return encoder.encode(password).length > PASSWORD_BYTES
    ? `Use a shorter password (${PASSWORD_BYTES} bytes maximum).`
    : '';
}

export function checkAuth(body, signup) {
  const fields = normalizeAuth(body);
  const { name, email, password } = fields;
  const errors = {};

  if (signup && (name.length < NAME_MIN || name.length > NAME_MAX)) {
    errors.name = `Enter a name with ${NAME_MIN} to ${NAME_MAX} characters.`;
  }
  if (!email) {
    errors.email = 'Enter your email address.';
  } else if (email.length > EMAIL_MAX || !EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email, like name@example.com.';
  }
  if (!password.trim()) {
    errors.password = 'Enter your password.';
  } else if (signup && password.length < PASSWORD_MIN) {
    errors.password = `Use at least ${PASSWORD_MIN} characters.`;
  } else if (signup) {
    const sizeError = passwordSizeError(password);
    if (sizeError) errors.password = sizeError;
  }

  return { fields, errors };
}

export function validateAuth(body, signup) {
  return checkAuth(body, signup).errors;
}
