import { z } from 'zod';
import { PROJECT_ROLES } from '../models/Project.js';
import { TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import { createTaskSchema } from './task.validation.js';

const objectId = (msg = 'ID không hợp lệ') => z.string(msg).regex(/^[a-f\d]{24}$/i, msg);
const nonEmpty = (schema) =>
  schema.refine((data) => Object.keys(data).length > 0, 'Cần ít nhất một trường để cập nhật');

// ---- Params ----
export const projectParamSchema = z.object({ projectId: objectId('ID dự án không hợp lệ') });
export const taskParamSchema = projectParamSchema.extend({ taskId: objectId('ID công việc không hợp lệ') });
export const commentParamSchema = taskParamSchema.extend({ commentId: objectId('ID bình luận không hợp lệ') });
export const memberParamSchema = projectParamSchema.extend({ userId: objectId('ID người dùng không hợp lệ') });

// ---- Dự án ----
const projectFields = {
  name: z.string('Tên dự án phải là chuỗi').trim().min(1, 'Tên dự án không được trống').max(80, 'Tối đa 80 ký tự'),
  description: z.string().trim().max(500, 'Tối đa 500 ký tự'),
  color: z.string().regex(/^#[0-9a-f]{6}$/i, 'Màu phải có dạng #RRGGBB'),
};

export const createProjectSchema = z.object({
  name: projectFields.name,
  description: projectFields.description.optional(),
  color: projectFields.color.optional(),
});

export const updateProjectSchema = nonEmpty(createProjectSchema.partial());

// ---- Thành viên ----
// Không ai được gán vai trò "owner" qua API này (phải dùng /transfer).
const assignableRole = z.enum(
  PROJECT_ROLES.filter((r) => r !== 'owner'),
  'Vai trò phải là admin, member hoặc viewer',
);

export const addMemberSchema = z.object({
  email: z.string('Email phải là chuỗi').trim().toLowerCase().pipe(z.email('Email không hợp lệ')),
  role: assignableRole.default('member'),
});

export const changeRoleSchema = z.object({ role: assignableRole });
export const transferSchema = z.object({ userId: objectId('ID người nhận không hợp lệ') });

// ---- Task trong dự án ----
// Dùng lại schema task cá nhân + thêm assignee (null = bỏ giao).
const assignee = z.union([z.null(), objectId('ID người được giao không hợp lệ')]);

export const createProjectTaskSchema = createTaskSchema.extend({ assignee: assignee.optional() });
export const updateProjectTaskSchema = nonEmpty(createProjectTaskSchema.partial());

export const moveTaskSchema = z.object({
  status: z.enum(TASK_STATUSES, 'Trạng thái không hợp lệ'),
  index: z.number('Vị trí phải là số').int().min(0).max(10_000),
});

export const listProjectTasksQuerySchema = z.object({
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assignee: z.union([z.enum(['me', 'none']), objectId()]).optional(),
  q: z.string().trim().max(100).optional(),
});

export const assignedQuerySchema = z.object({
  includeDone: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

// ---- Checklist ----
export const checklistItemParamSchema = taskParamSchema.extend({ itemId: objectId('ID mục checklist không hợp lệ') });
const checklistText = z.string('Nội dung phải là chuỗi').trim().min(1, 'Nội dung không được trống').max(200, 'Tối đa 200 ký tự');
export const addChecklistSchema = z.object({ text: checklistText });
export const updateChecklistSchema = nonEmpty(z.object({ text: checklistText, done: z.boolean('done phải là true/false') }).partial());

// ---- Link mời ----
export const inviteParamSchema = projectParamSchema.extend({ inviteId: objectId('ID link mời không hợp lệ') });
export const createInviteSchema = z.object({
  role: assignableRole.default('member'),
  expiresInDays: z.number('Số ngày phải là số').int().min(1, 'Tối thiểu 1 ngày').max(30, 'Tối đa 30 ngày').default(7),
});
export const inviteTokenParamSchema = z.object({
  token: z.string().regex(/^[\w-]{20,200}$/, 'Link mời không hợp lệ'),
});

// ---- Bình luận ----
export const commentSchema = z.object({
  body: z.string('Nội dung phải là chuỗi').trim().min(1, 'Bình luận không được trống').max(2000, 'Tối đa 2000 ký tự'),
});

// ---- Lịch sử & thông báo ----
export const activityQuerySchema = z.object({
  before: z
    .string()
    .refine((s) => !Number.isNaN(Date.parse(s)), 'Thời điểm không hợp lệ')
    .transform((s) => new Date(s))
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const notificationQuerySchema = z.object({
  unread: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
