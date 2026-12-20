import { Router } from 'express';
import { getCurrentUser, login, logout, signup } from '../controllers/authController.js';
import { requireSession } from '../middleware/session.js';

const router = Router();

router.post('/signup', signup);
router.post('/login', login);
router.get('/me', requireSession, getCurrentUser);
router.post('/logout', logout);

export default router;
