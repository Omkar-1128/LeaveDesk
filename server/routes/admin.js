import { Router } from 'express';
import { getAdminDashboard, reviewLeaveRequest } from '../controllers/adminController.js';
import { requireRole, requireSession } from '../middleware/session.js';

const router = Router();

router.use(requireSession, requireRole('admin'));
router.get('/dashboard', getAdminDashboard);
router.patch('/employees/:employeeId/requests/:requestId', reviewLeaveRequest);

export default router;
