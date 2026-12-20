import bcrypt from 'bcryptjs';
import { validateAuth } from '../../shared/auth.js';
import { getConfiguredAdmin, matchesAdminPassword } from '../config/admin.js';
import User from '../models/User.js';
import { endSession, startSession } from '../middleware/session.js';
import { notifyAdmins } from '../realtime/leaveUpdates.js';

function credentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  return { email, password };
}

export async function signup(req, res) {
  const { email, password } = credentials(req.body);
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

  const errors = validateAuth({ name, email, password }, true);
  const message = errors.name || errors.email || errors.password;
  if (message) return res.status(400).json({ message });
  if (getConfiguredAdmin()?.email === email) {
    return res.status(409).json({ message: 'This email is reserved for the administrator.' });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash, role: 'employee' });
  const profile = startSession(res, user);
  notifyAdmins(req.app.locals.leaveUpdates);
  res.status(201).json({ user: profile });
}

export async function login(req, res) {
  const { email, password } = credentials(req.body);
  const errors = validateAuth({ email, password }, false);
  if (errors.email || errors.password) return res.status(400).json({ message: errors.email || errors.password });

  const admin = getConfiguredAdmin();
  if (admin?.email === email) {
    if (!matchesAdminPassword(password)) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    return res.json({ user: startSession(res, admin) });
  }

  if (Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Enter a valid email address and password.' });
  }
  const user = await User.findOne({ email, role: 'employee' }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  res.json({ user: startSession(res, user) });
}

export function getCurrentUser(req, res) {
  res.json({ user: req.user });
}

export function logout(_req, res) {
  endSession(res);
  res.json({ message: 'Signed out.' });
}
