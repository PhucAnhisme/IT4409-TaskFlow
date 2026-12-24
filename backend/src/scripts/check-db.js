// Kiểm tra kết nối MongoDB (local hoặc Atlas) và liệt kê các collection.
// Cách dùng: npm run check-db
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';

// Ẩn mật khẩu khi in chuỗi kết nối ra màn hình
const safeUri = env.mongoUri.replace(/\/\/([^:/@]+):([^@]+)@/, '//$1:****@');
console.log(`Đang kết nối: ${safeUri}`);

try {
  await connectDB(env.mongoUri);
} catch (err) {
  console.error(`✖ Kết nối thất bại: ${err.message}`);
  console.error('Gợi ý: kiểm tra user/mật khẩu, Network Access (IP Access List) trên Atlas,');
  console.error('       và mã hoá ký tự đặc biệt trong mật khẩu (vd "@" -> "%40").');
  process.exit(1);
}

const { host, name } = mongoose.connection;
console.log(`Host: ${host}`);
console.log(`Database: ${name}`);
const collections = await mongoose.connection.db.listCollections().toArray();
if (collections.length === 0) console.log('(chưa có collection nào – sẽ được tạo khi ghi dữ liệu đầu tiên)');
for (const c of collections) {
  const count = await mongoose.connection.db.collection(c.name).countDocuments();
  console.log(`  - ${c.name}: ${count} document`);
}
await disconnectDB();
