// Lec 8 – app.js: khởi tạo Express app (KHÔNG listen ở đây để test dễ dàng).
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middlewares/error.js';
import { sanitizeBody } from './middlewares/sanitize.js';
import { serveFrontend } from './middlewares/static.js';
import authRoutes from './routes/auth.routes.js';
import inviteRoutes from './routes/invite.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import projectRoutes from './routes/project.routes.js';
import taskRoutes from './routes/task.routes.js';
import userRoutes from './routes/user.routes.js';

export const app = express();

// Chạy sau Nginx (reverse proxy) => tin header X-Forwarded-For để lấy IP thật của client.
app.set('trust proxy', env.trustProxy);

// ---- Middleware toàn cục (thứ tự quan trọng!) ----
app.use(helmet()); // Lec 9 – thêm các security header (CSP, X-Frame-Options, ...)
app.use(cors({ origin: env.clientOrigins, credentials: true })); // Lec 7/9 – CORS
if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev')); // log request
app.use(express.json({ limit: '100kb' })); // parse JSON body -> req.body
app.use(cookieParser()); // parse cookie -> req.cookies
app.use(sanitizeBody); // Lec 9 – chống NoSQL injection

// ---- Routes ----
app.get('/api/health', (_req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ status: dbUp ? 'ok' : 'degraded', db: dbUp ? 'up' : 'down', version: env.version });
});
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/users', userRoutes); // bài tập Lec 8 – chỉ admin
app.use('/api/projects', projectRoutes); // BTL – quản lý công việc nhóm
app.use('/api/notifications', notificationRoutes);
app.use('/api/invites', inviteRoutes); // BTL – tham gia dự án qua link mời

// ---- Giao diện (chỉ khi deploy chung 1 service) ----
if (env.staticDir) app.use(serveFrontend(env.staticDir));

// ---- Xử lý lỗi (luôn đặt cuối cùng) ----
app.use(notFound);
app.use(errorHandler);
