// BTL – Bình luận trên một task của dự án.
import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const commentSchema = new mongoose.Schema(
  {
    project: { type: ObjectId, ref: 'Project', required: true },
    task: { type: ObjectId, ref: 'Task', required: true },
    author: { type: ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    // Thành viên được @nhắc tên trong bình luận (server tự tìm, không tin danh sách client gửi).
    mentions: [{ type: ObjectId, ref: 'User' }],
    editedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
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

commentSchema.index({ task: 1, createdAt: 1 });
commentSchema.index({ project: 1 });

export const Comment = mongoose.model('Comment', commentSchema);
