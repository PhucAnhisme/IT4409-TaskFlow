// BTL – RBAC theo dự án (Role-Based Access Control).
//
// Khác với role toàn hệ thống (user/admin ở models/User.js), mỗi người có một vai trò RIÊNG
// trong từng dự án: cùng một người có thể là owner ở dự án A nhưng chỉ là viewer ở dự án B.
//
// Thiết kế: vai trò -> tập quyền (permission). Code nghiệp vụ chỉ hỏi "có quyền X không?"
// chứ không so sánh tên vai trò rải rác khắp nơi => đổi chính sách chỉ cần sửa bảng này.
//
// | Quyền               | owner | admin | member | viewer |
// |---------------------|:-----:|:-----:|:------:|:------:|
// | project:read        |   ✔   |   ✔   |   ✔    |   ✔    |  xem dự án, task, bình luận, lịch sử
// | task:write          |   ✔   |   ✔   |   ✔    |        |  tạo, sửa, kéo thả task
// | task:delete_own     |   ✔   |   ✔   |   ✔    |        |  xoá task do chính mình tạo
// | comment:create      |   ✔   |   ✔   |   ✔    |        |
// | task:delete_any     |   ✔   |   ✔   |        |        |  xoá task bất kỳ
// | comment:delete_any  |   ✔   |   ✔   |        |        |  xoá bình luận của người khác
// | member:manage       |   ✔   |   ✔   |        |        |  thêm/xoá/đổi vai trò (chỉ với cấp thấp hơn mình)
// | project:update      |   ✔   |   ✔   |        |        |  đổi tên, mô tả, màu
// | project:delete      |   ✔   |       |        |        |
// | project:transfer    |   ✔   |       |        |        |  chuyển quyền sở hữu
import { PROJECT_ROLES } from '../models/Project.js';

const VIEWER = ['project:read'];
const MEMBER = [...VIEWER, 'task:write', 'task:delete_own', 'comment:create'];
const ADMIN = [...MEMBER, 'task:delete_any', 'comment:delete_any', 'member:manage', 'project:update'];
const OWNER = [...ADMIN, 'project:delete', 'project:transfer'];

const ROLE_PERMISSIONS = {
  owner: new Set(OWNER),
  admin: new Set(ADMIN),
  member: new Set(MEMBER),
  viewer: new Set(VIEWER),
};

export const PERMISSIONS = [...new Set(OWNER)];

export function can(role, permission) {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function permissionsOf(role) {
  return [...(ROLE_PERMISSIONS[role] ?? [])];
}

// Cấp của vai trò: owner = 3 ... viewer = 0. Dùng cho quy tắc "chỉ quản lý được người cấp thấp hơn".
export function rank(role) {
  return PROJECT_ROLES.length - 1 - PROJECT_ROLES.indexOf(role);
}
