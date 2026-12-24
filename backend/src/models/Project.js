// BTL – Model "Project": không gian làm việc chung của một nhóm.
// Thành viên được NHÚNG (embed) ngay trong document dự án => kiểm tra quyền chỉ cần 1 truy vấn,
// thêm/xoá thành viên là thao tác nguyên tử (atomic) trên 1 document.
import mongoose from 'mongoose';

// Thứ tự từ cao xuống thấp – dùng để so sánh "cấp" của vai trò (xem utils/permissions.js).
export const PROJECT_ROLES = ['owner', 'admin', 'member', 'viewer'];
export const MAX_MEMBERS = 50;

const memberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: PROJECT_ROLES, required: true },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    color: { type: String, default: '#4f46e5', match: /^#[0-9a-f]{6}$/i },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members: {
      type: [memberSchema],
      validate: [(v) => v.length <= MAX_MEMBERS, `Dự án tối đa ${MAX_MEMBERS} thành viên`],
    },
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

// "Các dự án tôi tham gia" => truy vấn theo members.user
projectSchema.index({ 'members.user': 1, updatedAt: -1 });

projectSchema.methods.roleOf = function roleOf(userId) {
  return this.members.find((m) => String(m.user?._id ?? m.user) === String(userId))?.role ?? null;
};

export const Project = mongoose.model('Project', projectSchema);
