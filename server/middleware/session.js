import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';

const COOKIE_NAME = 'leavedesk_session';
const SESSION_MS = 8 * 60 * 60 * 1000;
const cookieOptions = { httpOnly: true, sameSite: 'lax', path: '/' };

function sessionCookieOptions() {
  return { ...cookieOptions, secure: process.env.COOKIE_SECURE === 'true' };
}

export function startSession(res, user) {
  const token = jwt.sign({}, process.env.JWT_SECRET, {
    subject: user.id,
    expiresIn: SESSION_MS / 1000,
    algorithm: 'HS256',
  });
  res.cookie(COOKIE_NAME, token, { ...sessionCookieOptions(), maxAge: SESSION_MS });
}

export function endSession(res) {
  res.clearCookie(COOKIE_NAME, sessionCookieOptions());
}

export async function requireSession(req, res, next) {
  let userId;
  try {
    const token = req.cookies[COOKIE_NAME];
    userId = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }).sub;
  } catch {
    return res.status(401).json({ message: 'Please sign in.' });
  }

  const user = mongoose.isObjectIdOrHexString(userId)
    ? await User.findById(userId).select('name email role')
    : null;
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
