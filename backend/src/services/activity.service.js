// BTL – Ghi lịch sử hoạt động + tạo thông báo, đồng thời đẩy realtime cho client.
import mongoose from 'mongoose';
import { Activity } from '../models/Activity.js';
import { Notification } from '../models/Notification.js';
import { emitToProject, emitToUser } from '../realtime/index.js';

const USER_FIELDS = 'name email';

export async function logActivity({ project, actor, type, task = null, meta = {} }) {
  const activity = await Activity.create({ project, actor, type, task, meta });
  await activity.populate('actor', USER_FIELDS);
  emitToProject(project, 'activity:new', activity.toJSON());
  return activity;
}

export async function listActivity(projectId, { before, limit }) {
  const filter = { project: projectId };
  if (before) filter.createdAt = mongoose.trusted({ $lt: before });
  const items = await Activity.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit + 1)
    .populate('actor', USER_FIELDS);
  // Phân trang kiểu "cursor": lấy dư 1 bản ghi để biết còn trang sau không.
  const hasMore = items.length > limit;
  return { items: items.slice(0, limit), hasMore };
}

// Gửi thông báo cho danh sách người nhận (bỏ qua chính người gây ra hành động, bỏ trùng).
export async function notify(recipients, { type, actor, project, task = null, meta = {} }) {
  // recipients có thể là id hoặc document User đã populate => chuẩn hoá về chuỗi id.
  const toId = (r) => String(r?._id ?? r);
  const userIds = [...new Set(recipients.filter(Boolean).map(toId))].filter((id) => id !== toId(actor));
  if (userIds.length === 0) return;

  const docs = await Notification.insertMany(
    userIds.map((user) => ({ user, type, actor, project, task, meta })),
  );
  await Notification.populate(docs, { path: 'actor', select: USER_FIELDS });
  for (const doc of docs) emitToUser(doc.user, 'notification:new', doc.toJSON());
}

export async function listNotifications(userId, { unread, limit }) {
  const filter = { user: userId };
  if (unread) filter.readAt = null;
  const [items, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(limit).populate('actor', USER_FIELDS),
    Notification.countDocuments({ user: userId, readAt: null }),
  ]);
  return { items, unreadCount };
}

export async function markRead(userId, id) {
  // Lọc theo user => không đánh dấu được thông báo của người khác (IDOR).
  const doc = await Notification.findOneAndUpdate(
    { _id: id, user: userId, readAt: null },
    { readAt: new Date() },
    { returnDocument: 'after' },
  );
  return Boolean(doc) || Boolean(await Notification.exists({ _id: id, user: userId }));
}

export async function markAllRead(userId) {
  const res = await Notification.updateMany({ user: userId, readAt: null }, { readAt: new Date() });
  return res.modifiedCount;
}
