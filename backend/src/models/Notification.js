// BTL – Thông báo gửi tới một người dùng (được giao việc, được thêm vào dự án, có bình luận mới...).
import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

export const NOTIFICATION_TYPES = [
  'member.added',
  'member.joined', // có người vào dự án bằng link mời của bạn
  'task.assigned',
  'comment.created',
  'comment.mentioned', // bạn được @nhắc tên
  'task.due_soon', // thông báo hệ thống: sắp đến hạn
  'task.overdue', // thông báo hệ thống: đã quá hạn
];
const KEEP_DAYS = 60;

const notificationSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    // null = thông báo do hệ thống gửi (vd nhắc hạn chót)
    actor: { type: ObjectId, ref: 'User', default: null },
    project: { type: ObjectId, ref: 'Project', required: true },
    task: { type: ObjectId, ref: 'Task', default: null },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
    readAt: { type: Date, default: null },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.user;
        return ret;
      },
    },
  },
);

notificationSchema.index({ user: 1, createdAt: -1 });
// TTL index: MongoDB tự xoá thông báo cũ hơn 60 ngày.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: KEEP_DAYS * 24 * 3600 });

export const Notification = mongoose.model('Notification', notificationSchema);
