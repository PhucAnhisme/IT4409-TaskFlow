// Lec 8 – Mongoose Schema & Model: định nghĩa cấu trúc document trong collection "users".
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';

export const USER_ROLES = ['user', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 50 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Lec 9 – KHÔNG lưu mật khẩu dạng plaintext, chỉ lưu hash bcrypt.
    // select:false => mặc định không trả field này trong các truy vấn.
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, default: 'user' },
  },
  {
    timestamps: true, // tự thêm createdAt, updatedAt
    toJSON: {
      // Định dạng lại khi trả JSON cho client: đổi _id -> id, bỏ field nhạy cảm.
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      },
    },
  },
);

userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

export const User = mongoose.model('User', userSchema);
