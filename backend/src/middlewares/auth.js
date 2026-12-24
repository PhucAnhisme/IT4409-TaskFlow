// Lec 9 – Authentication (bạn là ai?) & Authorization (bạn được làm gì?).
import jwt from 'jsonwebtoken';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/tokens.js';

// Yêu cầu request có header: Authorization: Bearer <access token>
export function requireAuth(req, _res, next) {
  const header = req.get('authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw ApiError.unauthorized('Thiếu access token');
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch (err) {
    // Trả mã lỗi riêng để frontend biết cần gọi /auth/refresh lấy token mới.
    if (err instanceof jwt.TokenExpiredError) {
      throw ApiError.unauthorized('Access token đã hết hạn', { code: 'TOKEN_EXPIRED' });
    }
    throw ApiError.unauthorized('Access token không hợp lệ');
  }
}

// RBAC (Role-Based Access Control): requireRole('admin')
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw ApiError.forbidden();
    }
    next();
  };
}
