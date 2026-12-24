// Tạo tài khoản admin đầu tiên (hoặc nâng quyền một tài khoản có sẵn lên admin).
// API /api/users chỉ admin gọi được, nên cần script này để có admin đầu tiên.
//
// Cách dùng:
//   npm run create-admin -- <email> <mật-khẩu> [họ tên]
//   docker compose exec backend node src/scripts/create-admin.js <email> <mật-khẩu> [họ tên]
import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { BCRYPT_COST } from '../services/auth.service.js';
import { registerSchema } from '../validations/auth.validation.js';

const [email, password, name = 'Quản trị viên'] = process.argv.slice(2);

if (!email || !password) {
  console.error('Cách dùng: npm run create-admin -- <email> <mật-khẩu> [họ tên]');
  process.exit(1);
}

const parsed = registerSchema.safeParse({ name, email, password });
if (!parsed.success) {
  for (const issue of parsed.error.issues) console.error(`✖ ${issue.path.join('.')}: ${issue.message}`);
  process.exit(1);
}

await connectDB(env.mongoUri);
try {
  const existing = await User.findOne({ email: parsed.data.email });
  if (existing) {
    existing.role = 'admin';
    await existing.save();
    console.log(`✔ Đã nâng quyền admin cho tài khoản có sẵn: ${existing.email} (mật khẩu giữ nguyên)`);
  } else {
    const user = await User.create({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash: await bcrypt.hash(parsed.data.password, BCRYPT_COST),
      role: 'admin',
    });
    console.log(`✔ Đã tạo admin mới: ${user.email} (id: ${user.id})`);
  }
} finally {
  await disconnectDB();
}
