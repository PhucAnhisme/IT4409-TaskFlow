// Lec 8 – Controller "mỏng": nhận request -> gọi service -> trả response.
import { env } from '../config/env.js';
import * as authService from '../services/auth.service.js';

const REFRESH_COOKIE = 'refreshToken';

// Lec 9 – Cookie Security Flags:
//  HttpOnly  : JavaScript không đọc được => XSS không đánh cắp được refresh token
//  Secure    : chỉ gửi qua HTTPS
//  SameSite  : Strict => trình duyệt không gửi cookie trong request từ site khác (chống CSRF)
//  path      : chỉ gửi cookie tới /api/auth, không gửi kèm mọi request khác
const cookieOptions = () => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: 'strict',
  path: '/api/auth',
  maxAge: env.refreshTokenDays * 24 * 60 * 60 * 1000,
});

function sendSession(res, status, { user, accessToken, refreshToken }) {
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions());
  res.status(status).json({ data: { user, accessToken } });
}

export async function register(req, res) {
  sendSession(res, 201, await authService.register(req.valid.body));
}

export async function login(req, res) {
  sendSession(res, 200, await authService.login(req.valid.body));
}

export async function refresh(req, res) {
  try {
    sendSession(res, 200, await authService.refresh(req.cookies[REFRESH_COOKIE]));
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
    throw err;
  }
}

export async function logout(req, res) {
  await authService.logout(req.cookies[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
  res.status(204).end();
}

export async function me(req, res) {
  res.json({ data: { user: await authService.getProfile(req.user.id) } });
}
