import mongoose from 'mongoose';
import { LEAVE_STATUSES, LEAVE_TYPES } from '../../shared/leave.js';

export const leaveRequestSchema = new mongoose.Schema({
  type: { type: String, enum: LEAVE_TYPES, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  days: { type: Number, required: true, min: 1 },
  reason: { type: String, required: true },
  status: { type: String, enum: LEAVE_STATUSES, default: 'Pending' },
  submittedAt: { type: Date, default: Date.now },
  decisionNote: { type: String, default: '' },
  decidedAt: Date,
  // Keep the original approval and its note when a cancellation is reviewed.
  cancellation: {
    reason: String,
    requestedAt: Date,
    decisionNote: String,
    decidedAt: Date,
  },
}, { versionKey: false });
