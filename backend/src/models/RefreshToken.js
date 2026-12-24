// Lec 9 – Refresh Token Rotation.
// Mỗi refresh token chỉ dùng được MỘT lần. Ta chỉ lưu HASH của token (giống mật khẩu),
// nên dù database bị lộ, kẻ tấn công cũng không dùng được token.
import mongoose from 'mongoose';

const refreshTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    // Lý do thu hồi: 'rotated' (đã đổi sang token mới), 'logout', 'reuse' (nghi bị đánh cắp),
    // 'admin' (admin đổi mật khẩu/quyền của tài khoản => buộc đăng nhập lại)
    revokedReason: { type: String, enum: ['rotated', 'logout', 'reuse', 'admin'], default: null },
  },
  { timestamps: true },
);

// TTL index: MongoDB tự xoá document khi đã quá expiresAt.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);
