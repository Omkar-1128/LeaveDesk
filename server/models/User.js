import mongoose from 'mongoose';
import { LEAVE_STATUSES, LEAVE_TYPES } from '../../shared/leave.js';

const leaveRequestSchema = new mongoose.Schema({
  type: { type: String, enum: LEAVE_TYPES, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  days: { type: Number, required: true },
  reason: { type: String, required: true },
  status: { type: String, enum: LEAVE_STATUSES, default: 'Pending' },
  submittedAt: { type: Date, default: Date.now },
  decisionNote: { type: String, default: '' },
  decidedAt: Date,
}, { versionKey: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, unique: true, required: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['employee', 'admin'], default: 'employee' },
  allowance: { type: Number, default: 20 },
  remainingDays: { type: Number, default: 20 },
  leaveRequests: { type: [leaveRequestSchema], default: [] },
}, { timestamps: true });

export default mongoose.model('User', userSchema);
