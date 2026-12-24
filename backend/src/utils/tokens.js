// Lec 9 – JWT & Refresh Token.
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

// Access token: JWT ngắn hạn (15 phút), gửi trong header Authorization: Bearer <token>.
// Payload chỉ chứa id + role – JWT chỉ được KÝ chứ không MÃ HOÁ, ai cũng decode được.
export function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtAccessSecret, {
    expiresIn: env.accessTokenTtl,
    algorithm: 'HS256',
  });
}

// Chỉ chấp nhận đúng thuật toán HS256 (tránh tấn công "alg: none"/đổi thuật toán).
export function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtAccessSecret, { algorithms: ['HS256'] });
}

// Refresh token: chuỗi ngẫu nhiên (opaque), dài hạn, lưu trong cookie HttpOnly.
export function generateRefreshToken() {
  return crypto.randomBytes(48).toString('base64url');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}
