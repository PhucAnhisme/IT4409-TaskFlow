// Lec 8 – Service layer: chứa business logic. Controller chỉ gọi service.
// Lec 9 – bcrypt, JWT access token, refresh token rotation.
import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { generateRefreshToken, hashToken, signAccessToken } from '../utils/tokens.js';

export const BCRYPT_COST = 10;
// Hash giả dùng khi email không tồn tại – để thời gian phản hồi giống hệt trường hợp
// sai mật khẩu, kẻ tấn công không đoán được email nào đã đăng ký (timing attack).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', BCRYPT_COST);

async function issueTokens(user) {
  const refreshToken = generateRefreshToken();
  await RefreshToken.create({
    user: user.id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + env.refreshTokenDays * 24 * 60 * 60 * 1000),
  });
  return { user, accessToken: signAccessToken(user), refreshToken };
}

export async function register({ name, email, password }) {
  if (await User.exists({ email })) {
    throw ApiError.conflict('Email đã được sử dụng');
  }
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const user = await User.create({ name, email, passwordHash });
  return issueTokens(user);
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    // Thông báo chung chung: không tiết lộ là sai email hay sai mật khẩu.
    throw ApiError.unauthorized('Email hoặc mật khẩu không đúng');
  }
  return issueTokens(user);
}

/**
 * Refresh Token Rotation:
 * - Token hợp lệ  => thu hồi token cũ (lý do 'rotated'), cấp cặp token mới.
 * - Token vừa rotate < vài giây mà bị dùng lại => coi là trùng lặp vô hại (F5 liên tiếp),
 *   vẫn cấp token mới.
 * - Token đã thu hồi lâu hơn mà vẫn được dùng lại => có thể đã bị đánh cắp
 *   => thu hồi TẤT CẢ refresh token của user, bắt đăng nhập lại.
 */
export async function refresh(rawToken) {
  if (!rawToken) throw ApiError.unauthorized('Thiếu refresh token');
  const tokenHash = hashToken(rawToken);
  const now = new Date();

  // findOneAndUpdate là thao tác nguyên tử: hai request cùng lúc không thể cùng dùng 1 token.
  let current = await RefreshToken.findOneAndUpdate(
    { tokenHash, revokedAt: null },
    { revokedAt: now, revokedReason: 'rotated' },
  );

  if (!current) {
    const reused = await RefreshToken.findOne({ tokenHash });
    const withinGrace =
      reused?.revokedReason === 'rotated' && now - reused.revokedAt <= env.refreshReuseGraceMs;

    if (!withinGrace) {
      if (reused) {
        await RefreshToken.updateMany(
          { user: reused.user, revokedAt: null },
          { revokedAt: now, revokedReason: 'reuse' },
        );
      }
      throw ApiError.unauthorized('Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại');
    }
    current = reused;
  }
  if (current.expiresAt < now) {
    throw ApiError.unauthorized('Phiên đăng nhập đã hết hạn');
  }

  const user = await User.findById(current.user);
  if (!user) throw ApiError.unauthorized('Tài khoản không còn tồn tại');
  return issueTokens(user);
}

export async function logout(rawToken) {
  if (!rawToken) return;
  await RefreshToken.updateOne(
    { tokenHash: hashToken(rawToken), revokedAt: null },
    { revokedAt: new Date(), revokedReason: 'logout' },
  );
}

export async function getProfile(userId) {
  const user = await User.findById(userId);
  if (!user) throw ApiError.notFound('Không tìm thấy người dùng');
  return user;
}
