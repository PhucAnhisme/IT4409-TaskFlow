// Lec 8 – server.js: kết nối DB rồi mới mở cổng nhận request.
import http from 'node:http';
import { app } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { closeRealtime, initRealtime } from './realtime/index.js';
import { startReminderJob } from './services/reminder.service.js';

try {
  await connectDB(env.mongoUri);
} catch (err) {
  console.error('✖ Không kết nối được MongoDB:', err.message);
  process.exit(1);
}

// Express (HTTP) và Socket.IO (WebSocket) dùng CHUNG một cổng.
const server = http.createServer(app);
initRealtime(server);

server.listen(env.port, () => {
  console.log(`🚀 API + realtime đang chạy tại http://localhost:${env.port} (${env.nodeEnv})`);
});

// BTL – Job nền: nhắc việc sắp đến hạn / quá hạn cho người được giao.
const stopReminders = env.reminderIntervalMinutes > 0 ? startReminderJob(env.reminderIntervalMinutes) : () => {};

// Lec 10 – Graceful shutdown: khi Docker dừng container (SIGTERM), xử lý xong
// các request đang dở rồi mới tắt, tránh mất dữ liệu.
let shuttingDown = false;
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Nhận ${signal}, đang tắt server...`);
    stopReminders();
    // io.close() ngắt các WebSocket rồi đóng luôn HTTP server bên dưới.
    await closeRealtime();
    await disconnectDB();
    process.exit(0);
  });
}
