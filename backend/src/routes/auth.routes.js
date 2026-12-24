import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { authLimiter, checkOrigin } from '../middlewares/security.js';
import { validate } from '../middlewares/validate.js';
import { loginSchema, registerSchema } from '../validations/auth.validation.js';

const router = Router();

// Middleware chạy theo thứ tự từ trái sang phải: limiter -> validate -> controller.
router.post('/register', authLimiter, validate({ body: registerSchema }), auth.register);
router.post('/login', authLimiter, validate({ body: loginSchema }), auth.login);
router.post('/refresh', checkOrigin, auth.refresh);
router.post('/logout', checkOrigin, auth.logout);
router.get('/me', requireAuth, auth.me);

export default router;
