import { z } from 'zod';
import { TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';

// Path parameter = định danh tài nguyên (Lec 7). ObjectId của MongoDB: 24 ký tự hex.
export const idParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'ID không hợp lệ'),
});

const dueDate = z.union([
  z.null(),
  z
    .string()
    .refine((s) => !Number.isNaN(Date.parse(s)), 'Ngày không hợp lệ')
    .transform((s) => new Date(s)),
]);

// Không đặt default ở đây – default nằm ở Mongoose schema. Nhờ vậy PATCH chỉ cập nhật
// đúng các field được gửi lên.
const taskFields = {
  title: z.string('Tiêu đề phải là chuỗi').trim().min(1, 'Tiêu đề không được trống').max(120),
  description: z.string().trim().max(2000),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  dueDate,
  tags: z.array(z.string().trim().min(1).max(20)).max(10, 'Tối đa 10 tag'),
};

export const createTaskSchema = z.object({
  ...taskFields,
  description: taskFields.description.optional(),
  status: taskFields.status.optional(),
  priority: taskFields.priority.optional(),
  dueDate: taskFields.dueDate.optional(),
  tags: taskFields.tags.optional(),
});

export const updateTaskSchema = createTaskSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Cần ít nhất một trường để cập nhật');

// Query parameter = lọc / sắp xếp / phân trang (Lec 7).
export const listTasksQuerySchema = z.object({
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'oldest', 'dueDate', 'title']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
