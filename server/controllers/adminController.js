import mongoose from 'mongoose';
import LeaveAccount from '../models/LeaveAccount.js';
import User from '../models/User.js';
import { notifyEmployee } from '../realtime/leaveUpdates.js';
import { getLeaveBalance, reviewCancellation, updatePendingLeaveRequest } from '../services/leave.js';
import { LEAVE_STATUSES } from '../../shared/leave.js';

export async function getAdminDashboard(_req, res) {
  const users = await User.find({ role: 'employee' }).select('name email').sort({ name: 1 }).lean();
  const employeeIds = users.map((user) => user._id);
  const accounts = await LeaveAccount.find({ _id: { $in: employeeIds } }).lean();
  const accountsById = new Map(accounts.map((account) => [String(account._id), account]));

  const employees = users.map((user) => ({ ...user, ...getLeaveBalance(accountsById.get(String(user._id))) }));
  const requests = users.flatMap((user) => {
    const account = accountsById.get(String(user._id));
    return (account?.leaveRequests ?? []).map((request) => ({
      ...request,
      employeeId: user._id,
      employeeName: user.name,
      employeeEmail: user.email,
    }));
  }).sort((first, second) =>
    (second.cancellation?.requestedAt ?? second.submittedAt)
    - (first.cancellation?.requestedAt ?? first.submittedAt));

  const stats = {
    employees: employees.length,
    ...Object.fromEntries(LEAVE_STATUSES.map((status) => [status, 0])),
  };
  for (const request of requests) stats[request.status] += 1;
  res.json({ employees, requests, stats });
}

export async function reviewLeaveRequest(req, res) {
  const { employeeId, requestId } = req.params;
  const { status, isCancellation = false, decisionNote: note = '' } = req.body ?? {};
  if (!mongoose.isObjectIdOrHexString(employeeId) || !mongoose.isObjectIdOrHexString(requestId)) {
    return res.status(400).json({ message: 'Invalid employee or request ID.' });
  }
  if (typeof isCancellation !== 'boolean' || !['Approved', 'Rejected'].includes(status)) {
    return res.status(400).json({ message: 'Choose approval or rejection.' });
  }
  if (typeof note !== 'string' || note.length > 500) {
    return res.status(400).json({ message: 'The decision note must be text of up to 500 characters.' });
  }
  const decisionNote = note.trim();
  if (status === 'Rejected' && !decisionNote) {
    return res.status(400).json({ message: 'Enter a reason for rejecting this request.' });
  }

  const review = isCancellation ? reviewCancellation : updatePendingLeaveRequest;
  const result = await review({ employeeId, requestId, status, decisionNote });
  if (result === 'not-found') return res.status(404).json({ message: 'Leave request not found.' });
  if (result === 'past-date') return res.status(409).json({ message: 'The leave start date has passed.' });
  if (result === 'conflict') {
    return res.status(409).json({
      message: isCancellation
        ? 'The cancellation was already reviewed or the leave has started.'
        : 'The request is no longer pending or the employee has insufficient leave balance.',
    });
  }
  notifyEmployee(req.app.locals.leaveUpdates, employeeId);
  res.json({ message: `${isCancellation ? 'Cancellation' : 'Request'} ${status.toLowerCase()}.` });
}
