// BTL – Dự án & thành viên.
import mongoose from 'mongoose';
import { Activity } from '../models/Activity.js';
import { Comment } from '../models/Comment.js';
import { Invite } from '../models/Invite.js';
import { Notification } from '../models/Notification.js';
import { MAX_MEMBERS, Project } from '../models/Project.js';
import { Task, TASK_STATUSES } from '../models/Task.js';
import { User } from '../models/User.js';
import { closeProjectRoom, emitToProject, kickFromProject } from '../realtime/index.js';
import { ApiError } from '../utils/ApiError.js';
import { permissionsOf, rank } from '../utils/permissions.js';
import { logActivity, notify } from './activity.service.js';

const USER_FIELDS = 'name email';

// Định dạng trả về cho client: kèm vai trò + danh sách quyền của người đang xem,
// để frontend ẩn/hiện nút (server VẪN kiểm tra lại quyền ở mọi API).
async function present(project, viewerId) {
  await project.populate('members.user', USER_FIELDS);
  const json = project.toJSON();
  json.members = json.members.filter((m) => m.user); // bỏ thành viên có tài khoản đã bị xoá
  json.myRole = project.roleOf(viewerId);
  json.myPermissions = permissionsOf(json.myRole);
  return json;
}

function broadcastProject(project, json) {
  emitToProject(project.id, 'project:updated', { ...json, myRole: undefined, myPermissions: undefined });
}

export async function listMyProjects(userId) {
  const projects = await Project.find({ 'members.user': userId }).sort({ updatedAt: -1 }).limit(100);
  const ids = projects.map((p) => p._id);

  // Đếm task theo trạng thái của TẤT CẢ dự án bằng 1 truy vấn aggregate (tránh N+1 query).
  const counts = await Task.aggregate([
    { $match: { project: mongoose.trusted({ $in: ids }) } },
    { $group: { _id: { project: '$project', status: '$status' }, count: { $sum: 1 } } },
  ]);
  const byProject = {};
  for (const { _id, count } of counts) {
    byProject[_id.project] ??= Object.fromEntries(TASK_STATUSES.map((s) => [s, 0]));
    byProject[_id.project][_id.status] = count;
  }

  return projects.map((p) => {
    const json = p.toJSON();
    const taskCounts = byProject[p.id] ?? Object.fromEntries(TASK_STATUSES.map((s) => [s, 0]));
    return {
      id: json.id,
      name: json.name,
      description: json.description,
      color: json.color,
      createdAt: json.createdAt,
      updatedAt: json.updatedAt,
      memberCount: json.members.length,
      myRole: p.roleOf(userId),
      taskCounts,
    };
  });
}

export async function createProject(userId, data) {
  const project = await Project.create({
    ...data,
    owner: userId,
    members: [{ user: userId, role: 'owner' }],
  });
  await logActivity({ project: project.id, actor: userId, type: 'project.created', meta: { name: project.name } });
  return present(project, userId);
}

export async function getProject(project, viewerId) {
  return present(project, viewerId);
}

export async function updateProject(project, actorId, data) {
  const changed = Object.keys(data).filter((k) => data[k] !== project[k]);
  Object.assign(project, data);
  await project.save();
  if (changed.length) {
    await logActivity({ project: project.id, actor: actorId, type: 'project.updated', meta: { fields: changed } });
  }
  const json = await present(project, actorId);
  broadcastProject(project, json);
  return json;
}

// Xoá dự án => xoá luôn task, bình luận, lịch sử, thông báo, link mời liên quan.
export async function deleteProject(project) {
  const id = project._id;
  await Promise.all([
    Task.deleteMany({ project: id }),
    Comment.deleteMany({ project: id }),
    Activity.deleteMany({ project: id }),
    Notification.deleteMany({ project: id }),
    Invite.deleteMany({ project: id }),
  ]);
  await project.deleteOne();
  closeProjectRoom(id);
}

export async function getStats(project) {
  const pid = project._id;
  const [byStatusRaw, byAssigneeRaw, overdue] = await Promise.all([
    Task.aggregate([{ $match: { project: pid } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Task.aggregate([
      { $match: { project: pid } },
      {
        $group: {
          _id: '$assignee',
          total: { $sum: 1 },
          done: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } },
        },
      },
    ]),
    Task.countDocuments({
      project: pid,
      status: mongoose.trusted({ $ne: 'done' }),
      dueDate: mongoose.trusted({ $lt: new Date() }),
    }),
  ]);

  const byStatus = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0]));
  for (const g of byStatusRaw) byStatus[g._id] = g.count;
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);

  const users = await User.find({ _id: mongoose.trusted({ $in: byAssigneeRaw.map((g) => g._id).filter(Boolean) }) }, USER_FIELDS);
  const nameOf = Object.fromEntries(users.map((u) => [u.id, u.toJSON()]));
  const byAssignee = byAssigneeRaw
    .map((g) => ({ user: g._id ? (nameOf[g._id] ?? null) : null, total: g.total, done: g.done }))
    .sort((a, b) => b.total - a.total);

  return { total, byStatus, overdue, byAssignee };
}

// ---------------- Thành viên ----------------

function assertCanManage(actorRole, targetRole, nextRole) {
  // Chỉ quản lý được người có vai trò THẤP HƠN mình, và chỉ gán vai trò thấp hơn mình.
  // => admin không thể xoá/hạ quyền admin khác hay tự phong ai đó lên owner.
  if (targetRole && rank(targetRole) >= rank(actorRole)) {
    throw ApiError.forbidden('Bạn chỉ quản lý được thành viên có vai trò thấp hơn mình');
  }
  if (nextRole && rank(nextRole) >= rank(actorRole)) {
    throw ApiError.forbidden(`Bạn không thể gán vai trò "${nextRole}"`);
  }
}

export async function addMember(project, actorId, actorRole, { email, role }) {
  assertCanManage(actorRole, null, role);
  const user = await User.findOne({ email });
  if (!user) throw ApiError.notFound('Không có tài khoản nào dùng email này. Hãy nhờ họ đăng ký trước.');
  if (project.roleOf(user.id)) throw ApiError.conflict('Người này đã là thành viên của dự án');
  if (project.members.length >= MAX_MEMBERS) throw ApiError.badRequest(`Dự án tối đa ${MAX_MEMBERS} thành viên`);

  project.members.push({ user: user.id, role });
  await project.save();

  await Promise.all([
    logActivity({ project: project.id, actor: actorId, type: 'member.added', meta: { user: user.name, role } }),
    notify([user.id], { type: 'member.added', actor: actorId, project: project.id, meta: { projectName: project.name, role } }),
  ]);
  const json = await present(project, actorId);
  broadcastProject(project, json);
  return json;
}

export async function changeMemberRole(project, actorId, actorRole, targetId, role) {
  const current = project.roleOf(targetId);
  if (!current) throw ApiError.notFound('Không tìm thấy thành viên');
  if (String(targetId) === String(actorId)) throw ApiError.badRequest('Bạn không thể tự đổi vai trò của mình');
  if (current === 'owner') throw ApiError.badRequest('Muốn đổi chủ dự án, hãy dùng chức năng chuyển quyền sở hữu');
  assertCanManage(actorRole, current, role);

  const member = project.members.find((m) => String(m.user) === String(targetId));
  member.role = role;
  await project.save();

  const user = await User.findById(targetId, USER_FIELDS);
  await logActivity({
    project: project.id,
    actor: actorId,
    type: 'member.role_changed',
    meta: { user: user?.name, from: current, to: role },
  });
  const json = await present(project, actorId);
  broadcastProject(project, json);
  return json;
}

export async function removeMember(project, actorId, actorRole, targetId) {
  const current = project.roleOf(targetId);
  if (!current) throw ApiError.notFound('Không tìm thấy thành viên');
  const leaving = String(targetId) === String(actorId);
  if (current === 'owner') {
    if (leaving) throw ApiError.badRequest('Chủ dự án không thể rời dự án. Hãy chuyển quyền sở hữu trước.');
    throw ApiError.forbidden('Không thể xoá chủ dự án');
  }
  if (!leaving) assertCanManage(actorRole, current, null);

  project.members = project.members.filter((m) => String(m.user) !== String(targetId));
  await project.save();
  // Task đang giao cho người đó => bỏ giao, để không có task "mồ côi" người làm.
  await Task.updateMany({ project: project._id, assignee: targetId }, { assignee: null });

  const user = await User.findById(targetId, USER_FIELDS);
  await logActivity({
    project: project.id,
    actor: actorId,
    type: leaving ? 'member.left' : 'member.removed',
    meta: { user: user?.name },
  });
  kickFromProject(project.id, targetId);
  if (leaving) return null;
  const json = await present(project, actorId);
  broadcastProject(project, json);
  return json;
}

export async function transferOwnership(project, actorId, targetId) {
  if (String(targetId) === String(actorId)) throw ApiError.badRequest('Bạn đã là chủ dự án');
  const target = project.members.find((m) => String(m.user) === String(targetId));
  if (!target) throw ApiError.notFound('Người nhận phải là thành viên của dự án');

  const me = project.members.find((m) => String(m.user) === String(actorId));
  me.role = 'admin';
  target.role = 'owner';
  project.owner = targetId;
  await project.save();

  const user = await User.findById(targetId, USER_FIELDS);
  await logActivity({ project: project.id, actor: actorId, type: 'project.transferred', meta: { user: user?.name } });
  const json = await present(project, actorId);
  broadcastProject(project, json);
  return json;
}
