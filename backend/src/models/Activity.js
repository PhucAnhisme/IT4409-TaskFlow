// BTL – Lịch sử hoạt động (audit log) của dự án: ai làm gì, lúc nào.
// Lưu kèm "meta" (vd tiêu đề task) để vẫn đọc được khi task đã bị xoá.
import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

export const ACTIVITY_TYPES = [
  'project.created',
  'project.updated',
  'project.transferred',
  'member.added',
  'member.removed',
  'member.left',
  'member.role_changed',
  'member.joined',
  'invite.created',
  'invite.revoked',
  'task.created',
  'checklist.completed',
  'task.updated',
  'task.moved',
  'task.assigned',
  'task.deleted',
  'comment.created',
];

const activitySchema = new mongoose.Schema(
  {
    project: { type: ObjectId, ref: 'Project', required: true },
    actor: { type: ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ACTIVITY_TYPES, required: true },
    task: { type: ObjectId, ref: 'Task', default: null },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

activitySchema.index({ project: 1, createdAt: -1 });

export const Activity = mongoose.model('Activity', activitySchema);
