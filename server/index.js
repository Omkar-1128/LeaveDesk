import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import mongoose from 'mongoose';
import User from './models/User.js';
import authRoutes from './routes/auth.js';
import employeeRoutes from './routes/employee.js';
import adminRoutes from './routes/admin.js';

const app = express();
const PORT = process.env.PORT || 4000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/leavedesk';

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (['POST', 'PATCH'].includes(req.method) && !req.is('application/json')) {
    return res.status(415).json({ message: 'Use application/json for this request.' });
  }
  next();
});

app.get('/api/health', (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({ database: connected ? 'connected' : 'unavailable' });
});
app.use('/api/auth', authRoutes);
app.use('/api/employee', employeeRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', (_req, res) => res.status(404).json({ message: 'API route not found.' }));
app.use(express.static(fileURLToPath(new URL('../client/dist', import.meta.url))));

app.use((error, _req, res, _next) => {
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request is too large.' });
  if (error.code === 11000) return res.status(409).json({ message: 'This email is already registered.' });
  console.error(error);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

try {
  if ((process.env.JWT_SECRET ?? '').length < 32) {
    throw new Error('Add a JWT_SECRET of at least 32 characters to .env.');
  }
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await User.init();
  app.listen(PORT, '127.0.0.1', () => console.log(`LeaveDesk API listening at http://127.0.0.1:${PORT}`));
} catch (error) {
  console.error(error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
}
