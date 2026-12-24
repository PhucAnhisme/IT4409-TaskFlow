// BTL – Mời vào dự án bằng link.
//   Tạo link:   POST /api/projects/:id/invites  -> trả token gốc MỘT lần (server chỉ lưu hash)
//   Xem trước:  GET  /api/invites/:token        -> tên dự án, vai trò, người mời
//   Tham gia:   POST /api/invites/:token/accept
import mongoose from 'mongoose';
import { Invite, MAX_ACTIVE_INVITES } from '../models/Invite.js';
import { MAX_MEMBERS, Project } from '../models/Project.js';
import { User } from '../models/User.js';
import { emitToProject } from '../realtime/index.js';
import { ApiError } from '../utils/ApiError.js';
import { rank } from '../utils/permissions.js';
import { generateRefreshToken, hashToken } from '../utils/tokens.js';
import { logActivity, notify } from './activity.service.js';

const activeFilter = (projectId) => ({
  project: projectId,
  revokedAt: null,
  expiresAt: mongoose.trusted({ $gt: new Date() }),
});

export async function createInvite(project, actorId, actorRole, { role, expiresInDays }) {
  // Giống thêm thành viên: chỉ mời được vai trò THẤP HƠN mình.
  if (rank(role) >= rank(actorRole)) throw ApiError.forbidden(`Bạn không thể tạo link mời với vai trò "${role}"`);
  if ((await Invite.countDocuments(activeFilter(project._id))) >= MAX_ACTIVE_INVITES) {
    throw ApiError.badRequest(`Mỗi dự án tối đa ${MAX_ACTIVE_INVITES} link mời đang hoạt động`);
  }

  const token = generateRefreshToken(); // 48 byte ngẫu nhiên, không đoán được
  const invite = await Invite.create({
    project: project._id,
    tokenHash: hashToken(token),
    role,
    createdBy: actorId,
    expiresAt: new Date(Date.now() + expiresInDays * 24 * 3600 * 1000),
  });
  await logActivity({ project: project.id, actor: actorId, type: 'invite.created', meta: { role, days: expiresInDays } });
  await invite.populate('createdBy', 'name email');
  return { ...invite.toJSON(), token };
}

export async function listInvites(project) {
  return Invite.find(activeFilter(project._id)).sort({ createdAt: -1 }).populate('createdBy', 'name email');
}

export async function revokeInvite(project, actorId, inviteId) {
  const invite = await Invite.findOneAndUpdate(
    { _id: inviteId, project: project._id, revokedAt: null },
    { revokedAt: new Date() },
    { returnDocument: 'after' },
  );
  if (!invite) throw ApiError.notFound('Không tìm thấy link mời');
  await logActivity({ project: project.id, actor: actorId, type: 'invite.revoked', meta: { role: invite.role } });
}

async function findUsable(token) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 200) throw ApiError.notFound('Link mời không hợp lệ');
  const invite = await Invite.findOne({ tokenHash: hashToken(token) });
  // Không phân biệt "sai" / "hết hạn" / "đã thu hồi" quá chi tiết => không giúp kẻ dò link.
  if (!invite || invite.revokedAt || invite.expiresAt <= new Date()) {
    throw ApiError.notFound('Link mời không tồn tại, đã hết hạn hoặc đã bị thu hồi');
  }
  const project = await Project.findById(invite.project);
  if (!project) throw ApiError.notFound('Dự án không còn tồn tại');
  return { invite, project };
}

export async function previewInvite(token, userId) {
  const { invite, project } = await findUsable(token);
  const inviter = await User.findById(invite.createdBy, 'name');
  return {
    project: { id: project.id, name: project.name, description: project.description, color: project.color, memberCount: project.members.length },
    role: invite.role,
    invitedBy: inviter?.name ?? null,
    expiresAt: invite.expiresAt,
    alreadyMember: Boolean(project.roleOf(userId)),
  };
}

export async function acceptInvite(token, userId) {
  const { invite, project } = await findUsable(token);
  if (project.roleOf(userId)) return { projectId: project.id, alreadyMember: true };
  if (project.members.length >= MAX_MEMBERS) throw ApiError.badRequest(`Dự án đã đủ ${MAX_MEMBERS} thành viên`);

  // Cập nhật có điều kiện "chưa là thành viên" => bấm "Tham gia" 2 lần cùng lúc không bị thêm trùng.
  const updated = await Project.findOneAndUpdate(
    { _id: project._id, 'members.user': mongoose.trusted({ $ne: userId }) },
    { $push: { members: { user: userId, role: invite.role } } },
    { returnDocument: 'after' },
  );
  if (!updated) return { projectId: project.id, alreadyMember: true };
  await Invite.updateOne({ _id: invite._id }, { $inc: { uses: 1 } });

  const user = await User.findById(userId, 'name');
  await logActivity({ project: project.id, actor: userId, type: 'member.joined', meta: { user: user?.name, role: invite.role } });
  await notify([invite.createdBy], {
    type: 'member.joined',
    actor: userId,
    project: project.id,
    meta: { projectName: project.name, role: invite.role },
  });
  emitToProject(project.id, 'project:updated', { id: project.id });
  return { projectId: project.id, alreadyMember: false, role: invite.role };
}
