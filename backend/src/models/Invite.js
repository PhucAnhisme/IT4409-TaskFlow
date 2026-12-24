// BTL – Link mời vào dự án.
// Giống refresh token: chỉ lưu HASH (SHA-256) của token. Token gốc chỉ hiện MỘT lần khi tạo,
// nên kẻ đọc được database cũng không dùng được link.
import mongoose from 'mongoose';
import { PROJECT_ROLES } from './Project.js';

const { ObjectId } = mongoose.Schema.Types;
export const MAX_ACTIVE_INVITES = 20;

const inviteSchema = new mongoose.Schema(
  {
    project: { type: ObjectId, ref: 'Project', required: true },
    tokenHash: { type: String, required: true, unique: true },
    role: { type: String, enum: PROJECT_ROLES.filter((r) => r !== 'owner'), required: true },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
    uses: { type: Number, default: 0 },
    revokedAt: { type: Date, default: null },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.tokenHash;
        return ret;
      },
    },
  },
);

inviteSchema.index({ project: 1, createdAt: -1 });
// TTL: MongoDB tự xoá link đã hết hạn.
inviteSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Invite = mongoose.model('Invite', inviteSchema);
