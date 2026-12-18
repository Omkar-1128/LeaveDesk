import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { requireRole, requireSession } from '../middleware/session.js';

const router = Router();
router.use(requireSession, requireRole('admin'));

router.get('/dashboard', async (_req, res) => {
  const users = await User.find({ role: 'employee' })
    .select('name email allowance remainingDays leaveRequests')
    .sort({ name: 1 })
    .lean();

  const employees = users.map(({ leaveRequests, ...employee }) => employee);
  const requests = users.flatMap((employee) => employee.leaveRequests.map((request) => ({
    ...request,
    employeeId: employee._id,
    employeeName: employee.name,
    employeeEmail: employee.email,
  }))).sort((first, second) => second.submittedAt - first.submittedAt);

  const stats = { employees: employees.length, Pending: 0, Approved: 0, Rejected: 0 };
  for (const request of requests) stats[request.status] += 1;
  res.json({ employees, requests, stats });
});

router.patch('/employees/:employeeId/requests/:requestId', async (req, res) => {
  const { employeeId, requestId } = req.params;
  const { status } = req.body ?? {};
  const decisionNote = typeof req.body?.decisionNote === 'string' ? req.body.decisionNote.trim() : '';
  if (!mongoose.isObjectIdOrHexString(employeeId) || !mongoose.isObjectIdOrHexString(requestId)) {
    return res.status(400).json({ message: 'Invalid employee or request ID.' });
  }
  if (!['Approved', 'Rejected'].includes(status) || decisionNote.length > 500) {
    return res.status(400).json({ message: 'Choose approval or rejection and keep the note within 500 characters.' });
  }

  const leaveId = new mongoose.Types.ObjectId(requestId);
  const employee = await User.findOne({ _id: employeeId, role: 'employee' })
    .select({ leaveRequests: { $elemMatch: { _id: leaveId } } });
  const request = employee?.leaveRequests?.[0];
  if (!request) return res.status(404).json({ message: 'Leave request not found.' });

  const filter = {
    _id: employeeId,
    role: 'employee',
    leaveRequests: { $elemMatch: { _id: leaveId, status: 'Pending' } },
  };
  const update = {
    $set: {
      'leaveRequests.$.status': status,
      'leaveRequests.$.decidedAt': new Date(),
      'leaveRequests.$.decisionNote': decisionNote,
    },
  };

  // Status and balance live on the same employee document and change together.
  if (status === 'Approved') {
    filter.remainingDays = { $gte: request.days };
    update.$inc = { remainingDays: -request.days };
  }

  const result = await User.updateOne(filter, update);
  if (!result.modifiedCount) {
    return res.status(409).json({
      message: 'The request was already reviewed or the employee has insufficient leave balance.',
    });
  }
  res.json({ message: `Request ${status.toLowerCase()}.` });
});

export default router;
