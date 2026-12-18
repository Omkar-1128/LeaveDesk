import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { requireRole, requireSession } from '../middleware/session.js';
import { countLeaveDays, LEAVE_TYPES } from '../../shared/leave.js';

const router = Router();
router.use(requireSession, requireRole('employee'));

router.get('/dashboard', async (req, res) => {
  const user = await User.findById(req.user.id).select('allowance remainingDays leaveRequests').lean();
  res.json({
    allowance: user.allowance,
    remainingDays: user.remainingDays,
    requests: user.leaveRequests.reverse(),
  });
});

router.post('/requests', async (req, res) => {
  const { type, startDate, endDate } = req.body ?? {};
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  const days = countLeaveDays(startDate, endDate);

  if (!LEAVE_TYPES.includes(type) || !days || reason.length < 3 || reason.length > 500) {
    return res.status(400).json({ message: 'Choose a leave type, enter valid dates and give a reason (3–500 characters).' });
  }

  const request = {
    _id: new mongoose.Types.ObjectId(),
    type, startDate, endDate, days, reason,
    status: 'Pending',
    submittedAt: new Date(),
  };

  // The overlap check and insertion happen in one write, even for concurrent submissions.
  const result = await User.updateOne({
    _id: req.user.id,
    leaveRequests: {
      $not: {
        $elemMatch: {
          startDate: { $lte: endDate },
          endDate: { $gte: startDate },
          status: { $in: ['Pending', 'Approved'] },
        },
      },
    },
  }, { $push: { leaveRequests: request } });

  if (!result.modifiedCount) return res.status(409).json({ message: 'These dates overlap an existing leave request.' });
  res.status(201).json({ request });
});

export default router;
