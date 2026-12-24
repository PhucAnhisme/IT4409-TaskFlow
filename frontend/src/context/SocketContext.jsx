// BTL – Kết nối realtime (Socket.IO) dùng chung cho cả ứng dụng.
// - Chỉ kết nối khi đã đăng nhập, ngắt khi đăng xuất.
// - Gửi access token lúc bắt tay. Token hết hạn (sau 15 phút, khi mạng chập chờn phải kết nối lại)
//   => xin token mới bằng refresh token rồi kết nối lại.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { getAccessToken, refreshSession } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const SocketContext = createContext({ socket: null, connected: false });

export function SocketProvider({ children }) {
  const { status, user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const userId = user?.id;

  useEffect(() => {
    if (status !== 'authenticated' || !userId) return undefined;

    // auth là HÀM => mỗi lần (kết nối lại) đều lấy token mới nhất trong bộ nhớ.
    // closeOnBeforeunload: đóng tab / tải lại trang => báo server ngắt NGAY (không phải chờ ~45 giây
    // hết ping timeout) => danh sách "đang xem" (presence) cập nhật tức thì.
    const s = io({ path: '/socket.io', auth: (cb) => cb({ token: getAccessToken() }), closeOnBeforeunload: true });

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('connect_error', async (err) => {
      setConnected(false);
      if (err.message === 'TOKEN_EXPIRED') {
        try {
          await refreshSession();
          s.connect();
        } catch {
          /* phiên hết hạn hẳn – AuthContext sẽ đưa về trang đăng nhập */
        }
      }
    });

    setSocket(s);
    return () => {
      s.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [status, userId]);

  return <SocketContext.Provider value={{ socket, connected }}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  return useContext(SocketContext);
}

// Đăng ký lắng nghe 1 sự kiện. Handler luôn là bản mới nhất (useRef) => không cần
// đưa handler vào dependency, tránh huỷ/đăng ký lại liên tục mỗi lần render.
export function useSocketEvent(event, handler) {
  const { socket } = useSocket();
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (!socket) return undefined;
    const listener = (payload) => ref.current(payload);
    socket.on(event, listener);
    return () => socket.off(event, listener);
  }, [socket, event]);
}

// Vào "phòng" của dự án khi mở bảng Kanban; tự vào lại sau khi mất kết nối.
// Trả về danh sách id người dùng ĐANG MỞ bảng này (presence), cập nhật realtime.
export function useProjectRoom(projectId) {
  const { socket } = useSocket();
  const [online, setOnline] = useState([]);
  useEffect(() => {
    if (!socket || !projectId) return undefined;
    // Server trả lời (ack) kèm danh sách người đang xem ngay khi vào phòng.
    const join = () =>
      socket.emit('project:join', projectId, (res) => {
        if (res?.ok) setOnline(res.online ?? []);
      });
    const onPresence = (p) => {
      if (p.projectId === projectId) setOnline(p.online);
    };
    const onDisconnect = () => setOnline([]);
    if (socket.connected) join();
    socket.on('connect', join);
    socket.on('presence:update', onPresence);
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('connect', join);
      socket.off('presence:update', onPresence);
      socket.off('disconnect', onDisconnect);
      socket.emit('project:leave', projectId);
      setOnline([]);
    };
  }, [socket, projectId]);
  return online;
}

// Chạy handler khi KẾT NỐI LẠI sau lúc mất mạng (không chạy ở lần kết nối đầu tiên)
// => dùng để tải lại dữ liệu, bù cho những sự kiện đã lỡ trong lúc mất kết nối.
export function useSocketReconnect(handler) {
  const { socket } = useSocket();
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (!socket) return undefined;
    const listener = () => ref.current();
    socket.io.on('reconnect', listener);
    return () => socket.io.off('reconnect', listener);
  }, [socket]);
}
