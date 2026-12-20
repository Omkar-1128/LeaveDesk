import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export function getConfiguredAdmin() {
  const email = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return null;

  // Bind the admin session to these credentials without storing the password in the token.
  const sessionId = createHmac('sha256', process.env.JWT_SECRET)
    .update(JSON.stringify([email, password]))
    .digest('hex');

  return {
    id: `env-admin:${sessionId}`,
    name: process.env.ADMIN_NAME?.trim() || 'Leave Administrator',
    email,
    role: 'admin',
  };
}

export function matchesAdminPassword(password) {
  const expected = createHash('sha256').update(process.env.ADMIN_PASSWORD ?? '').digest();
  const supplied = createHash('sha256').update(password).digest();
  return timingSafeEqual(expected, supplied);
}
