import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { getConfiguredAdmin } from '../config/admin.js';
import User from '../models/User.js';

const COOKIE_NAME = 'leavedesk_session';
const SESSION_MS = 8 * 60 * 60 * 1000;
const cookieOptions = { httpOnly: true, sameSite: 'lax', path: '/' };

function sessionCookieOptions() {
  return { ...cookieOptions, secure: process.env.COOKIE_SECURE === 'true' };
}

function sessionProfile(user, expiresAt) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, expiresAt };
}

export function startSession(res, user) {
  const expiresAt = Math.floor((Date.now() + SESSION_MS) / 1000);
  const token = jwt.sign({ exp: expiresAt }, process.env.JWT_SECRET, {
    subject: user.id,
    algorithm: 'HS256',
  });
  res.cookie(COOKIE_NAME, token, { ...sessionCookieOptions(), maxAge: SESSION_MS });
  return sessionProfile(user, expiresAt * 1000);
}

export function endSession(res) {
  res.clearCookie(COOKIE_NAME, sessionCookieOptions());
}

export async function getSessionUser(cookies) {
  let session;
  try {
    const token = cookies?.[COOKIE_NAME];
    session = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return null;
  }

  const admin = getConfiguredAdmin();
  const expiresAt = session.exp * 1000;
  if (admin && session.sub === admin.id) return sessionProfile(admin, expiresAt);

  if (!mongoose.isObjectIdOrHexString(session.sub)) return null;
  const user = await User.findOne({ _id: session.sub, role: 'employee' }).select('name email role');
  return user ? sessionProfile(user, expiresAt) : null;
}

export async function requireSession(req, res, next) {
  const user = await getSessionUser(req.cookies);
  if (!user) return res.status(401).json({ message: 'Please sign in.' });
  req.user = user;
  next();
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      return res.status(403).json({ message: 'You do not have access to this page.' });
    }
    next();
  };
}
