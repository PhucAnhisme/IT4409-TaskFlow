// Lec 8 – Environment variables: cấu hình KHÔNG được hard-code trong code.
// Giá trị đọc từ file .env (dotenv) hoặc từ biến môi trường của Docker/PaaS.
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProd = nodeEnv === 'production';

// Secret bắt buộc phải có ở production; ở môi trường dev cho phép giá trị mặc định
// để bạn chạy thử nhanh – KHÔNG BAO GIỜ dùng giá trị mặc định này khi deploy.
function secret(name) {
  const value = process.env[name];
  if (value) return value;
  if (isProd) throw new Error(`Thiếu biến môi trường bắt buộc: ${name}`);
  return `dev-only-${name}-change-me`;
}

export const env = {
  nodeEnv,
  isProd,
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT ?? 3000),
  mongoUri: process.env.MONGO_URI ?? 'mongodb://localhost:27017/taskflow',
  jwtAccessSecret: secret('JWT_ACCESS_SECRET'),
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL ?? '15m',
  refreshTokenDays: Number(process.env.REFRESH_TOKEN_DAYS ?? 7),
  // Khoảng "ân hạn" cho phép token VỪA được rotate dùng lại (vd người dùng bấm F5 hai lần
  // thật nhanh, request đầu bị huỷ trước khi trình duyệt kịp lưu cookie mới).
  refreshReuseGraceMs: Number(process.env.REFRESH_REUSE_GRACE_SECONDS ?? 10) * 1000,
  // Danh sách origin được phép gọi API (CORS + kiểm tra Origin chống CSRF).
  clientOrigins: (process.env.CLIENT_ORIGINS ?? 'http://localhost:5173,http://localhost:8080')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  // Cookie Secure = chỉ gửi qua HTTPS. Bật ở production thật (có HTTPS).
  cookieSecure: (process.env.COOKIE_SECURE ?? String(isProd)) === 'true',
  // Bao lâu quét hạn chót một lần để gửi nhắc việc (phút). 0 = tắt.
  reminderIntervalMinutes: Number(process.env.REMINDER_INTERVAL_MINUTES ?? 60),
};
