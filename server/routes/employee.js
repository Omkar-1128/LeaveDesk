import { Router } from 'express';
import {
  applyForLeave, getEmployeeDashboard, requestLeaveCancellation, withdrawLeaveRequest,
} from '../controllers/employeeController.js';
import { requireRole, requireSession } from '../middleware/session.js';

const router = Router();

router.use(requireSession, requireRole('employee'));
router.get('/dashboard', getEmployeeDashboard);
router.post('/requests', applyForLeave);
router.patch('/requests/:requestId/withdraw', withdrawLeaveRequest);
router.patch('/requests/:requestId/cancellation', requestLeaveCancellation);

export default router;
