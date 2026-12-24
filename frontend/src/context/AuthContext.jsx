// Lec 6 – Context API: chia sẻ trạng thái đăng nhập cho toàn bộ cây component,
// tránh "prop drilling" (truyền props qua nhiều tầng không cần thiết).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/auth.js';
import {
  hasSessionHint,
  refreshSession,
  setAccessToken,
  setSessionExpiredHandler,
  setSessionHint,
} from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // 'loading' khi đang kiểm tra phiên đăng nhập lúc mở trang
  const [status, setStatus] = useState(() => (hasSessionHint() ? 'loading' : 'guest'));

  // Khi mở/tải lại trang: thử dùng refresh token (cookie) để khôi phục phiên.
  // Khách chưa từng đăng nhập thì bỏ qua, tránh một request 401 vô ích.
  useEffect(() => {
    if (!hasSessionHint()) return undefined;
    let ignore = false;
    refreshSession()
      .then((data) => {
        if (ignore) return;
        setUser(data.user);
        setStatus('authenticated');
      })
      .catch(() => {
        if (!ignore) setStatus('guest');
      });
    // Cleanup: nếu component unmount trước khi xong thì bỏ qua kết quả.
    return () => {
      ignore = true;
    };
  }, []);

  // Refresh thất bại giữa chừng (phiên hết hạn/bị thu hồi) => về trạng thái khách.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      setStatus('guest');
    });
  }, []);

  const startSession = useCallback(({ user: nextUser, accessToken }) => {
    setAccessToken(accessToken);
    setSessionHint(true);
    setUser(nextUser);
    setStatus('authenticated');
  }, []);

  const login = useCallback(async (credentials) => startSession(await authApi.login(credentials)), [startSession]);

  const register = useCallback(async (payload) => startSession(await authApi.register(payload)), [startSession]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setAccessToken(null);
      setSessionHint(false);
      setUser(null);
      setStatus('guest');
    }
  }, []);

  // useMemo: chỉ tạo object mới khi dữ liệu đổi => tránh re-render thừa ở component con.
  const value = useMemo(
    () => ({ user, status, login, register, logout }),
    [user, status, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Custom Hook: gói useContext lại cho gọn và báo lỗi rõ ràng nếu dùng sai chỗ.
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong <AuthProvider>');
  return ctx;
}
