// BTL – Thông báo của người dùng hiện tại.
//   GET  /api/notifications               ?unread=true&limit=20  -> { data, unreadCount }
//   POST /api/notifications/read-all      đánh dấu tất cả đã đọc
//   POST /api/notifications/:id/read      đánh dấu 1 thông báo đã đọc
import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import * as notifications from '../services/activity.service.js';
import { ApiError } from '../utils/ApiError.js';
import { notificationQuerySchema } from '../validations/project.validation.js';
import { idParamSchema } from '../validations/task.validation.js';

const router = Router();
router.use(requireAuth);

router.get('/', validate({ query: notificationQuerySchema }), async (req, res) => {
  const { items, unreadCount } = await notifications.listNotifications(req.user.id, req.valid.query);
  res.json({ data: items, unreadCount });
});

router.post('/read-all', async (req, res) => {
  res.json({ data: { updated: await notifications.markAllRead(req.user.id) } });
});

router.post('/:id/read', validate({ params: idParamSchema }), async (req, res) => {
  const found = await notifications.markRead(req.user.id, req.valid.params.id);
  if (!found) throw ApiError.notFound('Không tìm thấy thông báo');
  res.status(204).end();
});

export default router;
