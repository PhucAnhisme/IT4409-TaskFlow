// BTL – Realtime với Socket.IO (WebSocket, tự fallback sang long-polling).
//
// Mô hình "room":
//   user:<userId>        mỗi người dùng tự động vào room của mình   -> nhận thông báo cá nhân
//   project:<projectId>  vào khi mở bảng Kanban của dự án (có kiểm tra thành viên)
//                        -> nhận task:upsert, task:delete, comment:*, activity:new...
//
// Service chỉ gọi emitToProject/emitToUser. Khi chạy test (không có server Socket.IO)
// các hàm này không làm gì => service không phụ thuộc vào tầng realtime.
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { Project } from '../models/Project.js';
import { verifyAccessToken } from '../utils/tokens.js';

let io = null;
const OBJECT_ID = /^[a-f\d]{24}$/i;

const projectRoom = (id) => `project:${id}`;
const userRoom = (id) => `user:${id}`;

export function initRealtime(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.clientOrigins, credentials: true },
    serveClient: false,
    maxHttpBufferSize: 10_000, // client chỉ gửi lệnh join/leave nhỏ
  });

  // Xác thực khi bắt tay (handshake): client gửi access token trong `auth.token`.
  io.use((socket, next) => {
    try {
      const payload = verifyAccessToken(socket.handshake.auth?.token ?? '');
      socket.data.userId = payload.sub;
      next();
    } catch (err) {
      const error = new Error(err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'UNAUTHORIZED');
      next(error);
    }
  });

  io.on('connection', (socket) => {
    const { userId } = socket.data;
    socket.join(userRoom(userId));

    // Vào room dự án: CHỈ khi là thành viên (kiểm tra trên server, không tin client).
    socket.on('project:join', async (projectId, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      if (typeof projectId !== 'string' || !OBJECT_ID.test(projectId)) return reply({ ok: false });
      try {
        const isMember = await Project.exists({ _id: projectId, 'members.user': userId });
        if (!isMember) return reply({ ok: false });
        socket.join(projectRoom(projectId));
        const online = await broadcastPresence(projectId);
        return reply({ ok: true, online });
      } catch (err) {
        console.error('project:join lỗi:', err.message);
        return reply({ ok: false });
      }
    });

    socket.on('project:leave', (projectId) => {
      if (typeof projectId !== 'string' || !socket.rooms.has(projectRoom(projectId))) return;
      socket.leave(projectRoom(projectId));
      broadcastPresence(projectId);
    });

    // Mất kết nối / đóng tab => cập nhật danh sách "đang xem" của các dự án socket đang ở.
    let joinedProjects = [];
    socket.on('disconnecting', () => {
      joinedProjects = [...socket.rooms].filter((r) => r.startsWith('project:')).map((r) => r.slice(8));
    });
    socket.on('disconnect', () => {
      for (const pid of joinedProjects) broadcastPresence(pid);
    });
  });

  return io;
}

// Ai đang mở bảng của dự án? Tính trực tiếp từ các socket trong room (luôn đúng, kể cả khi
// có người bị đá khỏi room) rồi gửi cho cả room. Một người mở 2 tab vẫn chỉ tính 1 lần.
export async function broadcastPresence(projectId) {
  if (!io) return [];
  try {
    const sockets = await io.in(projectRoom(projectId)).fetchSockets();
    const online = [...new Set(sockets.map((s) => s.data.userId))];
    io.to(projectRoom(projectId)).emit('presence:update', { projectId: String(projectId), online });
    return online;
  } catch (err) {
    console.error('presence lỗi:', err.message);
    return [];
  }
}

export function emitToProject(projectId, event, payload) {
  io?.to(projectRoom(projectId)).emit(event, payload);
}

export function emitToUser(userId, event, payload) {
  io?.to(userRoom(userId)).emit(event, payload);
}

// Bị xoá khỏi dự án / dự án bị xoá => đá mọi kết nối của người đó ra khỏi room dự án.
export function kickFromProject(projectId, userId) {
  if (!io) return;
  io.in(userRoom(userId)).socketsLeave(projectRoom(projectId));
  emitToUser(userId, 'project:removed', { projectId: String(projectId) });
  broadcastPresence(projectId);
}

export function closeProjectRoom(projectId) {
  if (!io) return;
  emitToProject(projectId, 'project:deleted', { projectId: String(projectId) });
  io.in(projectRoom(projectId)).socketsLeave(projectRoom(projectId));
}

export async function closeRealtime() {
  if (io) await io.close();
  io = null;
}
