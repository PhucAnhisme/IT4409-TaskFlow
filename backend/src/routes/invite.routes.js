// BTL – Nhận lời mời qua link. Cần đăng nhập (để biết ai tham gia).
//
//   GET  /api/invites/:token          xem trước: dự án, vai trò, người mời, hạn
//   POST /api/invites/:token/accept   tham gia dự án
//
// Token sai / hết hạn / đã thu hồi đều trả 404 như nhau (không lộ lý do).
import { Router } from 'express';
import * as c from '../controllers/project.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { inviteTokenParamSchema } from '../validations/project.validation.js';

const router = Router();
router.use(requireAuth);

router.get('/:token', validate({ params: inviteTokenParamSchema }), c.previewInvite);
router.post('/:token/accept', validate({ params: inviteTokenParamSchema }), c.acceptInvite);

export default router;
