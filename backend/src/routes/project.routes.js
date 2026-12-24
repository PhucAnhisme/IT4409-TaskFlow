// BTL – API dự án (quản lý công việc nhóm). Mọi route cần đăng nhập.
//
//   GET    /api/projects                                   dự án tôi tham gia
//   POST   /api/projects                                   tạo dự án (người tạo = owner)
//   GET    /api/projects/assigned                          việc được giao cho tôi (mọi dự án)
//   GET    /api/projects/:projectId                        chi tiết + thành viên + quyền của tôi   [viewer+]
//   PATCH  /api/projects/:projectId                        sửa tên/mô tả/màu                       [admin+]
//   DELETE /api/projects/:projectId                        xoá dự án                               [owner]
//   GET    /api/projects/:projectId/stats                  thống kê                                [viewer+]
//   GET    /api/projects/:projectId/activity               lịch sử hoạt động                       [viewer+]
//
//   POST   /api/projects/:projectId/members                thêm thành viên theo email              [admin+]
//   PATCH  /api/projects/:projectId/members/:userId        đổi vai trò                             [admin+]
//   DELETE /api/projects/:projectId/members/:userId        xoá thành viên / tự rời dự án           [admin+ | chính mình]
//   POST   /api/projects/:projectId/transfer               chuyển quyền sở hữu                     [owner]
//
//   GET    /api/projects/:projectId/tasks                  bảng Kanban (lọc ?status&priority&assignee&q)  [viewer+]
//   POST   /api/projects/:projectId/tasks                  tạo task                                [member+]
//   GET    /api/projects/:projectId/tasks/:taskId          chi tiết                                [viewer+]
//   PATCH  /api/projects/:projectId/tasks/:taskId          sửa / giao việc                         [member+]
//   PATCH  /api/projects/:projectId/tasks/:taskId/move     kéo thả {status, index}                 [member+]
//   DELETE /api/projects/:projectId/tasks/:taskId          xoá                                     [người tạo | admin+]
//
//   GET    /api/projects/:projectId/tasks/:taskId/comments                 [viewer+]
//   POST   /api/projects/:projectId/tasks/:taskId/comments                 [member+]
//   PATCH  /api/projects/:projectId/tasks/:taskId/comments/:commentId      [tác giả]
//   DELETE /api/projects/:projectId/tasks/:taskId/comments/:commentId      [tác giả | admin+]
//
//   POST   /api/projects/:projectId/tasks/:taskId/checklist                thêm mục            [member+]
//   PATCH  /api/projects/:projectId/tasks/:taskId/checklist/:itemId        sửa / tích xong     [member+]
//   DELETE /api/projects/:projectId/tasks/:taskId/checklist/:itemId        xoá mục             [member+]
//
//   GET    /api/projects/:projectId/invites                link mời còn hiệu lực                   [admin+]
//   POST   /api/projects/:projectId/invites                tạo link {role, expiresInDays}          [admin+]
//   DELETE /api/projects/:projectId/invites/:inviteId      thu hồi                                 [admin+]
import { Router } from 'express';
import * as c from '../controllers/project.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { loadProject, requirePermission as perm } from '../middlewares/project.js';
import { validate } from '../middlewares/validate.js';
import * as v from '../validations/project.validation.js';

const router = Router();
router.use(requireAuth);

// ---- Không gắn với một dự án cụ thể (đặt TRƯỚC '/:projectId') ----
router.get('/', c.list);
router.post('/', validate({ body: v.createProjectSchema }), c.create);
router.get('/assigned', validate({ query: v.assignedQuerySchema }), c.assignedToMe);

// ---- Trong một dự án: validate id -> nạp dự án (404 nếu không phải thành viên) -> kiểm tra quyền ----
const p = Router({ mergeParams: true });
router.use('/:projectId', validate({ params: v.projectParamSchema }), loadProject(), p);

p.get('/', perm('project:read'), c.getOne);
p.patch('/', perm('project:update'), validate({ body: v.updateProjectSchema }), c.update);
p.delete('/', perm('project:delete'), c.remove);
p.get('/stats', perm('project:read'), c.stats);
p.get('/activity', perm('project:read'), validate({ query: v.activityQuerySchema }), c.activity);

// Thành viên
p.post('/members', perm('member:manage'), validate({ body: v.addMemberSchema }), c.addMember);
p.patch('/members/:userId', perm('member:manage'), validate({ params: v.memberParamSchema, body: v.changeRoleSchema }), c.changeRole);
// Ai cũng tự rời được dự án; xoá người khác cần member:manage (kiểm tra trong service).
p.delete('/members/:userId', validate({ params: v.memberParamSchema }), (req, _res, next) => {
  if (req.valid.params.userId === req.user.id) return next();
  return perm('member:manage')(req, _res, next);
}, c.removeMember);
p.post('/transfer', perm('project:transfer'), validate({ body: v.transferSchema }), c.transfer);

// Task
p.get('/tasks', perm('project:read'), validate({ query: v.listProjectTasksQuerySchema }), c.listTasks);
p.post('/tasks', perm('task:write'), validate({ body: v.createProjectTaskSchema }), c.createTask);
p.get('/tasks/:taskId', perm('project:read'), validate({ params: v.taskParamSchema }), c.getTask);
p.patch('/tasks/:taskId', perm('task:write'), validate({ params: v.taskParamSchema, body: v.updateProjectTaskSchema }), c.updateTask);
p.patch('/tasks/:taskId/move', perm('task:write'), validate({ params: v.taskParamSchema, body: v.moveTaskSchema }), c.moveTask);
p.delete('/tasks/:taskId', perm('task:delete_own'), validate({ params: v.taskParamSchema }), c.deleteTask);

// Bình luận
p.get('/tasks/:taskId/comments', perm('project:read'), validate({ params: v.taskParamSchema }), c.listComments);
p.post('/tasks/:taskId/comments', perm('comment:create'), validate({ params: v.taskParamSchema, body: v.commentSchema }), c.addComment);
p.patch('/tasks/:taskId/comments/:commentId', perm('comment:create'), validate({ params: v.commentParamSchema, body: v.commentSchema }), c.updateComment);
p.delete('/tasks/:taskId/comments/:commentId', perm('comment:create'), validate({ params: v.commentParamSchema }), c.deleteComment);

// Checklist
p.post('/tasks/:taskId/checklist', perm('task:write'), validate({ params: v.taskParamSchema, body: v.addChecklistSchema }), c.addChecklistItem);
p.patch('/tasks/:taskId/checklist/:itemId', perm('task:write'), validate({ params: v.checklistItemParamSchema, body: v.updateChecklistSchema }), c.updateChecklistItem);
p.delete('/tasks/:taskId/checklist/:itemId', perm('task:write'), validate({ params: v.checklistItemParamSchema }), c.deleteChecklistItem);

// Link mời
p.get('/invites', perm('member:manage'), c.listInvites);
p.post('/invites', perm('member:manage'), validate({ body: v.createInviteSchema }), c.createInvite);
p.delete('/invites/:inviteId', perm('member:manage'), validate({ params: v.inviteParamSchema }), c.revokeInvite);

export default router;
