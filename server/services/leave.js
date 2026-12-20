import mongoose from 'mongoose';
import LeaveAccount, { DEFAULT_LEAVE_DAYS } from '../models/LeaveAccount.js';
import { todayInIndia } from '../../shared/leave.js';

export function getLeaveBalance(account) {
  return {
    allowance: account?.allowance ?? DEFAULT_LEAVE_DAYS,
    remainingDays: account?.remainingDays ?? DEFAULT_LEAVE_DAYS,
  };
}

export async function submitLeaveRequest(employeeId, leave) {
  // A new account cannot cover more than its starting allowance.
  if (leave.days <= DEFAULT_LEAVE_DAYS) {
    await LeaveAccount.updateOne(
      { _id: employeeId },
      { $setOnInsert: getLeaveBalance(null) },
      { upsert: true },
    );
  }

  const request = {
    ...leave,
    _id: new mongoose.Types.ObjectId(),
    status: 'Pending',
    submittedAt: new Date(),
  };
  const result = await LeaveAccount.updateOne({
    _id: employeeId,
    remainingDays: { $gte: leave.days },
    leaveRequests: {
      $not: {
        $elemMatch: {
          startDate: { $lte: leave.endDate },
          endDate: { $gte: leave.startDate },
          status: { $in: ['Pending', 'Approved', 'Cancellation Requested'] },
        },
      },
    },
  }, { $push: { leaveRequests: request } });

  if (result.modifiedCount) return { request };

  const account = await LeaveAccount.findById(employeeId).select('remainingDays').lean();
  const { remainingDays } = getLeaveBalance(account);
  return leave.days > remainingDays ? { remainingDays } : { overlap: true };
}

async function findRequest(employeeId, leaveId) {
  const account = await LeaveAccount.findById(employeeId)
    .select({ leaveRequests: { $elemMatch: { _id: leaveId } } })
    .lean();
  return account?.leaveRequests?.[0];
}

export async function updatePendingLeaveRequest({ employeeId, requestId, status, decisionNote = '' }) {
  const leaveId = new mongoose.Types.ObjectId(requestId);
  const request = await findRequest(employeeId, leaveId);
  if (!request) return 'not-found';
  if (status === 'Approved' && request.startDate < todayInIndia()) return 'past-date';

  const filter = {
    _id: employeeId,
    leaveRequests: { $elemMatch: { _id: leaveId, status: 'Pending' } },
  };
  const update = {
    $set: {
      'leaveRequests.$.status': status,
      'leaveRequests.$.decisionNote': decisionNote,
      'leaveRequests.$.decidedAt': new Date(),
    },
  };

  // Both changes belong to one document, so standalone MongoDB can apply them atomically.
  if (status === 'Approved') {
    filter.remainingDays = { $gte: request.days };
    update.$inc = { remainingDays: -request.days };
  }

  const result = await LeaveAccount.updateOne(filter, update);
  return result.modifiedCount ? 'updated' : 'conflict';
}

export async function requestCancellation(employeeId, requestId, reason) {
  const result = await LeaveAccount.updateOne({
    _id: employeeId,
    leaveRequests: {
      $elemMatch: {
        _id: requestId,
        status: 'Approved',
        startDate: { $gt: todayInIndia() },
        'cancellation.requestedAt': { $exists: false },
      },
    },
  }, {
    $set: {
      'leaveRequests.$.status': 'Cancellation Requested',
      'leaveRequests.$.cancellation.reason': reason,
      'leaveRequests.$.cancellation.requestedAt': new Date(),
    },
  });
  return result.modifiedCount === 1;
}

export async function reviewCancellation({ employeeId, requestId, status, decisionNote }) {
  const leaveId = new mongoose.Types.ObjectId(requestId);
  const request = await findRequest(employeeId, leaveId);
  if (!request) return 'not-found';

  const approved = status === 'Approved';
  const match = { _id: leaveId, status: 'Cancellation Requested' };
  const update = {
    $set: {
      'leaveRequests.$.status': approved ? 'Cancelled' : 'Approved',
      'leaveRequests.$.cancellation.decisionNote': decisionNote,
      'leaveRequests.$.cancellation.decidedAt': new Date(),
    },
  };

  // Refund once, in the same write that changes the status to Cancelled.
  if (approved) {
    match.startDate = { $gt: todayInIndia() };
    update.$inc = { remainingDays: request.days };
  }

  const result = await LeaveAccount.updateOne({
    _id: employeeId,
    leaveRequests: { $elemMatch: match },
  }, update);
  return result.modifiedCount ? 'updated' : 'conflict';
}
