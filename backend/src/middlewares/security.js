// Lec 9 – Các middleware bảo mật.
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

// Chống CSRF cho các endpoint dùng cookie (refresh/logout):
// Origin/Referer Validation – từ chối request đến từ trang web lạ.
// (Request không có Origin như Postman/curl thì không phải tấn công CSRF qua trình duyệt.)
export function checkOrigin(req, _res, next) {
  const origin = req.get('origin');
  if (origin && !env.clientOrigins.includes(origin)) {
    throw ApiError.forbidden('Origin không được phép');
  }
  next();
}

// Rate limiting (Fixed Window): tối đa 20 lần đăng nhập/đăng ký mỗi 15 phút / IP.
// Chống brute-force đoán mật khẩu.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: { message: 'Bạn thử quá nhiều lần, vui lòng đợi 15 phút' },
    });
  },
});
