// Bài tập Lec 8 – Validate input cho API quản lý người dùng (admin).
import { z } from 'zod';
import { USER_ROLES } from '../models/User.js';
import { registerSchema } from './auth.validation.js';

// Tạo user = các trường như đăng ký + admin được chọn role.
export const createUserSchema = registerSchema.extend({
  role: z.enum(USER_ROLES, 'Role phải là "user" hoặc "admin"').optional(),
});

// Cập nhật một phần (PATCH): trường nào gửi lên thì đổi trường đó.
// Gửi "password" => đặt lại mật khẩu cho user.
export const updateUserSchema = createUserSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Cần ít nhất một trường để cập nhật');

export const listUsersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(), // tìm theo tên hoặc email
  role: z.enum(USER_ROLES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
