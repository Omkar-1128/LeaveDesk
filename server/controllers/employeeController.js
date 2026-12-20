import mongoose from 'mongoose';
import LeaveAccount from '../models/LeaveAccount.js';
import { notifyAdmins } from '../realtime/leaveUpdates.js';
import {
  getLeaveBalance, requestCancellation, submitLeaveRequest, updatePendingLeaveRequest,
} from '../services/leave.js';
import { balanceMessage, countLeaveDays, LEAVE_TYPES, todayInIndia } from '../../shared/leave.js';

export async function getEmployeeDashboard(req, res) {
  const account = await LeaveAccount.findById(req.user.id).lean();
  res.json({
    ...getLeaveBalance(account),
    requests: account ? account.leaveRequests.reverse() : [],
  });
}

export async function applyForLeave(req, res) {
  const { type, startDate, endDate } = req.body ?? {};
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  const days = countLeaveDays(startDate, endDate);

  if (!LEAVE_TYPES.includes(type) || !days || reason.length < 3 || reason.length > 500) {
    return res.status(400).json({ message: 'Choose a leave type, enter valid dates and give a reason (3–500 characters).' });
  }

  if (startDate < todayInIndia()) {
    return res.status(400).json({ message: 'Leave must start today or later.' });
  }

  const result = await submitLeaveRequest(req.user.id, { type, startDate, endDate, days, reason });
  if (result.overlap) return res.status(409).json({ message: 'These dates overlap an existing leave request.' });
  if (!result.request) return res.status(409).json({ message: balanceMessage(result.remainingDays) });

  notifyAdmins(req.app.locals.leaveUpdates);
  res.status(201).json({ request: result.request });
}

export async function withdrawLeaveRequest(req, res) {
  const { requestId } = req.params;
  if (!mongoose.isObjectIdOrHexString(requestId)) {
    return res.status(400).json({ message: 'Invalid leave request ID.' });
  }

  const result = await updatePendingLeaveRequest({
    employeeId: req.user.id,
    requestId,
    status: 'Withdrawn',
  });
  if (result === 'not-found') return res.status(404).json({ message: 'Leave request not found.' });
  if (result === 'conflict') return res.status(409).json({ message: 'Only pending requests can be withdrawn.' });

  notifyAdmins(req.app.locals.leaveUpdates);
  res.json({ message: 'Leave request withdrawn. You can apply again for the same dates.' });
}

export async function requestLeaveCancellation(req, res) {
  const { requestId } = req.params;
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (!mongoose.isObjectIdOrHexString(requestId)) {
    return res.status(400).json({ message: 'Invalid leave request ID.' });
  }
  if (!reason || reason.length > 500) {
    return res.status(400).json({ message: 'Enter a cancellation reason of up to 500 characters.' });
  }

  const submitted = await requestCancellation(req.user.id, requestId, reason);
  if (!submitted) {
    return res.status(409).json({ message: 'You can request cancellation once, before approved leave starts.' });
  }

  notifyAdmins(req.app.locals.leaveUpdates);
  res.json({ message: 'Cancellation request submitted.' });
}
