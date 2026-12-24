// Bài tập Lec 8 – CRUD quản lý người dùng (chỉ admin gọi được, xem routes/user.routes.js).
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { Activity } from '../models/Activity.js';
import { Comment } from '../models/Comment.js';
import { Invite } from '../models/Invite.js';
import { Notification } from '../models/Notification.js';
import { Project } from '../models/Project.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/regex.js';
import { BCRYPT_COST } from './auth.service.js';

// READ – danh sách (tìm kiếm, lọc theo role, phân trang)
export async function listUsers({ q, role, page, limit }) {
  const filter = {};
  if (role) filter.role = role;
  if (q) {
    const pattern = mongoose.trusted({ $regex: escapeRegex(q), $options: 'i' });
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);
  return {
    items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

// READ – một người dùng
export async function getUser(id) {
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('Không tìm thấy người dùng');
  return user;
}

// CREATE
export async function createUser({ name, email, password, role = 'user' }) {
  if (await User.exists({ email })) throw ApiError.conflict('Email đã được sử dụng');
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  return User.create({ name, email, passwordHash, role });
}

// UPDATE (một phần)
export async function updateUser(actorId, id, data) {
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('Không tìm thấy người dùng');

  // Không cho admin tự hạ quyền của chính mình => tránh hệ thống mất hết admin.
  if (id === actorId && data.role && data.role !== 'admin') {
    throw ApiError.badRequest('Bạn không thể tự hạ quyền admin của chính mình');
  }
  if (data.email && data.email !== user.email && (await User.exists({ email: data.email }))) {
    throw ApiError.conflict('Email đã được sử dụng');
  }

  const roleChanged = data.role !== undefined && data.role !== user.role;
  if (data.name !== undefined) user.name = data.name;
  if (data.email !== undefined) user.email = data.email;
  if (data.role !== undefined) user.role = data.role;
  if (data.password !== undefined) user.passwordHash = await bcrypt.hash(data.password, BCRYPT_COST);
  await user.save();

  // Đổi mật khẩu hoặc quyền => thu hồi mọi phiên đăng nhập, user phải đăng nhập lại.
  // (Access token đang có vẫn hợp lệ tới khi hết hạn – tối đa 15 phút.)
  if (data.password !== undefined || roleChanged) {
    await RefreshToken.updateMany(
      { user: user.id, revokedAt: null },
      { revokedAt: new Date(), revokedReason: 'admin' },
    );
  }
  return user;
}

// DELETE – xoá luôn dữ liệu liên quan để không còn "rác" mồ côi:
//  - task cá nhân, refresh token, thông báo của người đó
//  - dự án người đó làm CHỦ (kèm task/bình luận/lịch sử của dự án)
//  - ở dự án khác: rút khỏi danh sách thành viên, bỏ giao các task đang giao cho họ
export async function deleteUser(actorId, id) {
  if (id === actorId) throw ApiError.badRequest('Bạn không thể tự xoá tài khoản của chính mình');
  const user = await User.findByIdAndDelete(id);
  if (!user) throw ApiError.notFound('Không tìm thấy người dùng');

  const owned = await Project.find({ owner: id }).distinct('_id');
  const inOwned = { project: mongoose.trusted({ $in: owned }) };
  await Promise.all([
    Task.deleteMany({ owner: id }),
    RefreshToken.deleteMany({ user: id }),
    Notification.deleteMany({ user: id }),
    Task.deleteMany(inOwned),
    Comment.deleteMany(inOwned),
    Activity.deleteMany(inOwned),
    Notification.deleteMany(inOwned),
    Invite.deleteMany(inOwned),
    Invite.deleteMany({ createdBy: id }), // link mời do người này tạo ở dự án khác cũng hết hiệu lực
    Project.deleteMany({ _id: mongoose.trusted({ $in: owned }) }),
    Project.updateMany({ 'members.user': id }, { $pull: { members: { user: id } } }),
    Task.updateMany({ assignee: id }, { assignee: null }),
  ]);
}
