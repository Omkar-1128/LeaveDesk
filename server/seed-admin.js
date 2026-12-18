import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from './models/User.js';

const email = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? '';
const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/leavedesk';

try {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error('Set a valid ADMIN_EMAIL and an ADMIN_PASSWORD of 8 characters or more (72 bytes maximum).');
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  await User.init();
  const existing = await User.findOne({ email });
  if (existing && existing.role !== 'admin') throw new Error('This email belongs to an employee.');

  const passwordHash = await bcrypt.hash(password, 12);
  if (existing) {
    existing.passwordHash = passwordHash;
    await existing.save();
  } else {
    await User.create({ name: 'Leave Administrator', email, passwordHash, role: 'admin' });
  }
  console.log('Admin account is ready.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
