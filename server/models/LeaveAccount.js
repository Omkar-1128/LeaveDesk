import mongoose from 'mongoose';
import { leaveRequestSchema } from './LeaveRequest.js';

export const DEFAULT_LEAVE_DAYS = 20;

const leaveAccountSchema = new mongoose.Schema({
  _id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  allowance: { type: Number, default: DEFAULT_LEAVE_DAYS, min: 0 },
  remainingDays: { type: Number, default: DEFAULT_LEAVE_DAYS, min: 0 },
  leaveRequests: { type: [leaveRequestSchema], default: [] },
}, { versionKey: false });

export default mongoose.model('LeaveAccount', leaveAccountSchema);
