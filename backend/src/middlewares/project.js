// BTL – Middleware phân quyền theo dự án.
//
//   router.get('/:projectId/tasks', loadProject(), requirePermission('project:read'), ...)
//
// 1) loadProject: tìm dự án mà người dùng hiện tại LÀ THÀNH VIÊN. Không phải thành viên
//    => 404 (không phải 403) để người ngoài không dò được dự án nào tồn tại (chống IDOR, Lec 9).
// 2) requirePermission: là thành viên nhưng vai trò không đủ quyền => 403.
import { Project } from '../models/Project.js';
import { ApiError } from '../utils/ApiError.js';
import { can } from '../utils/permissions.js';

const OBJECT_ID = /^[a-f\d]{24}$/i;

export function loadProject(param = 'projectId') {
  return async (req, _res, next) => {
    const id = req.params[param];
    if (typeof id !== 'string' || !OBJECT_ID.test(id)) throw ApiError.badRequest('ID dự án không hợp lệ');

    const project = await Project.findOne({ _id: id, 'members.user': req.user.id });
    if (!project) throw ApiError.notFound('Không tìm thấy dự án');

    req.project = project;
    req.projectRole = project.roleOf(req.user.id);
    next();
  };
}

export function requirePermission(permission) {
  return (req, _res, next) => {
    if (!can(req.projectRole, permission)) {
      throw ApiError.forbidden(`Vai trò "${req.projectRole}" không có quyền thực hiện thao tác này`);
    }
    next();
  };
}
