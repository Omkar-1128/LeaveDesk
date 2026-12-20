import mongoose from 'mongoose';

const LOCAL_URI = 'mongodb://127.0.0.1:27017/?directConnection=true&serverSelectionTimeoutMS=2000&appName=mongosh+2.5.0';

export function connectDatabase() {
  return mongoose.connect(process.env.MONGODB_URI || LOCAL_URI, { dbName: 'leavedesk' });
}
