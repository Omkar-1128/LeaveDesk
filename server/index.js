import { once } from 'node:events';
import mongoose from 'mongoose';
import { server } from './app.js';
import { connectDatabase } from './config/database.js';
import User from './models/User.js';

const port = Number(process.env.PORT || 4000);

try {
  if ((process.env.JWT_SECRET ?? '').length < 32) {
    throw new Error('Add a JWT_SECRET of at least 32 characters to .env.');
  }
  await connectDatabase();
  await User.init();
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  console.log(`LeaveDesk listening at http://127.0.0.1:${port}`);
} catch (error) {
  console.error(error.code === 'EADDRINUSE'
    ? `Port ${port} is in use. Stop the previous server or change PORT in .env.`
    : error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
}
