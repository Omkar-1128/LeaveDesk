// Keep field messages and rules the same in React and Express.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

export function validateAuth({ name = '', email, password }, signup) {
  const errors = {};
  const nameLength = name.trim().length;
  const address = email.trim();

  if (signup && (nameLength < 2 || nameLength > 80)) {
    errors.name = 'Enter a name with 2 to 80 characters.';
  }
  if (!address) {
    errors.email = 'Enter your email address.';
  } else if (address.length > 254 || !EMAIL_PATTERN.test(address)) {
    errors.email = 'Enter a valid email, like name@example.com.';
  }
  if (!password.trim()) {
    errors.password = 'Enter your password.';
  } else if (signup && password.length < 8) {
    errors.password = 'Use at least 8 characters.';
  } else if (signup && new TextEncoder().encode(password).length > 72) {
    errors.password = 'Use a shorter password (72 bytes maximum).';
  }

  return errors;
}
