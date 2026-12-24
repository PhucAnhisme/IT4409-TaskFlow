// Lec 7 – Thiết kế REST: danh từ số nhiều, method thể hiện hành động.
//   GET    /api/tasks          danh sách (lọc/sắp xếp/phân trang bằng query)
//   GET    /api/tasks/stats    thống kê
//   POST   /api/tasks          tạo mới            -> 201 Created
//   GET    /api/tasks/:id      xem 1 task
//   PATCH  /api/tasks/:id      cập nhật một phần
//   DELETE /api/tasks/:id      xoá                -> 204 No Content
import { Router } from 'express';
import * as tasks from '../controllers/task.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  createTaskSchema,
  idParamSchema,
  listTasksQuerySchema,
  updateTaskSchema,
} from '../validations/task.validation.js';

const router = Router();

router.use(requireAuth); // mọi route bên dưới đều cần đăng nhập

router.get('/', validate({ query: listTasksQuerySchema }), tasks.list);
router.get('/stats', tasks.stats); // đặt TRƯỚC '/:id', nếu không "stats" sẽ bị hiểu là một id
router.post('/', validate({ body: createTaskSchema }), tasks.create);
router.get('/:id', validate({ params: idParamSchema }), tasks.getOne);
router.patch('/:id', validate({ params: idParamSchema, body: updateTaskSchema }), tasks.update);
router.delete('/:id', validate({ params: idParamSchema }), tasks.remove);

export default router;
