import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { endSession, requireSession, startSession } from '../middleware/session.js';

const router = Router();
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function userProfile(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function credentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  return { email, password };
}

router.post('/signup', async (req, res) => {
  const { email, password } = credentials(req.body);
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

  if (name.length < 2 || name.length > 80 || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ message: 'Enter a valid name and email address.' });
  }
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Use at least 8 characters and at most 72 bytes for your password.' });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash, role: 'employee' });
  startSession(res, user);
  res.status(201).json({ user: userProfile(user) });
});

router.post('/login', async (req, res) => {
  const { email, password } = credentials(req.body);
  if (!EMAIL_PATTERN.test(email) || email.length > 254 || !password || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Enter a valid email address and password.' });
  }

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  startSession(res, user);
  res.json({ user: userProfile(user) });
});

router.get('/me', requireSession, (req, res) => {
  res.json({ user: userProfile(req.user) });
});

router.post('/logout', (req, res) => {
  endSession(res);
  res.json({ message: 'Signed out.' });
});

export default router;
