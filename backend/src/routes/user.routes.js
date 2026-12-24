// Bài tập Lec 8 – 4 API CRUD quản lý thông tin người dùng (chỉ dành cho admin).
//   POST   /api/users          Create  -> 201 Created
//   GET    /api/users          Read    (danh sách: ?q=&role=&page=&limit=)
//   GET    /api/users/:id      Read    (một người dùng)
//   PATCH  /api/users/:id      Update  (một phần)
//   DELETE /api/users/:id      Delete  -> 204 No Content
import { Router } from 'express';
import * as users from '../controllers/user.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validations/task.validation.js';
import { createUserSchema, listUsersQuerySchema, updateUserSchema } from '../validations/user.validation.js';

const router = Router();

// Lec 9 – Authentication (401 nếu chưa đăng nhập) rồi Authorization/RBAC (403 nếu không phải admin)
router.use(requireAuth, requireRole('admin'));

router.post('/', validate({ body: createUserSchema }), users.create);
router.get('/', validate({ query: listUsersQuerySchema }), users.list);
router.get('/:id', validate({ params: idParamSchema }), users.getOne);
router.patch('/:id', validate({ params: idParamSchema, body: updateUserSchema }), users.update);
router.delete('/:id', validate({ params: idParamSchema }), users.remove);

export default router;
