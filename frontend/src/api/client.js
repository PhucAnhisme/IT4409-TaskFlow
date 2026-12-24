// Lec 7 – Axios instance + Interceptors. Lec 9 – Access token & Refresh token.
import axios from 'axios';

const BASE_URL = '/api';

// Access token chỉ lưu trong BỘ NHỚ (biến JS), không lưu localStorage
// => mã độc XSS khó đánh cắp hơn. Tải lại trang thì mất, khi đó ta dùng
// refresh token (nằm trong cookie HttpOnly) để xin access token mới.
let accessToken = null;
let onSessionExpired = () => {};

export function setAccessToken(token) {
  accessToken = token;
}

// Socket.IO cần token khi bắt tay (xem context/SocketContext.jsx).
export function getAccessToken() {
  return accessToken;
}

// Cờ "trình duyệt này từng đăng nhập". JS không đọc được cookie HttpOnly nên cần cờ này để biết
// có nên gọi /auth/refresh lúc mở trang không (khách mà gọi thì chắc chắn nhận 401).
// Đây KHÔNG phải token: lộ hay sửa cờ này cũng không đăng nhập được.
const SESSION_FLAG = 'hasSession';

export function hasSessionHint() {
  return localStorage.getItem(SESSION_FLAG) === '1';
}

export function setSessionHint(on) {
  if (on) localStorage.setItem(SESSION_FLAG, '1');
  else localStorage.removeItem(SESSION_FLAG);
}

export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

// Instance dùng chung: cấu hình base URL, timeout một lần cho cả ứng dụng.
export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 10_000,
  withCredentials: true,
});

// Request interceptor: tự gắn header Authorization vào MỌI request.
api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// "Single flight": nhiều request cùng hết hạn token một lúc thì chỉ gọi /refresh MỘT lần.
// (Quan trọng vì server dùng refresh token rotation: dùng 1 token 2 lần = bị coi là đánh cắp.)
let refreshPromise = null;

export function refreshSession() {
  refreshPromise ??= axios
    .post(`${BASE_URL}/auth/refresh`, null, { withCredentials: true, timeout: 10_000 })
    .then((res) => {
      setAccessToken(res.data.data.accessToken);
      setSessionHint(true);
      return res.data.data;
    })
    .catch((error) => {
      // Chỉ xoá cờ khi server từ chối phiên; mất mạng tạm thời thì giữ để lần sau thử lại.
      if (error.response?.status === 401) setSessionHint(false);
      throw error;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

// Response interceptor: gặp 401 do token hết hạn => refresh rồi gửi lại request ban đầu.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const expired = error.response?.status === 401 && error.response.data?.error?.code === 'TOKEN_EXPIRED';

    if (expired && original && !original._retried) {
      original._retried = true;
      try {
        await refreshSession();
        return api(original);
      } catch (refreshError) {
        setAccessToken(null);
        onSessionExpired();
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  },
);

// Chuẩn hoá thông báo lỗi để hiển thị cho người dùng.
export function getErrorMessage(error) {
  if (axios.isCancel(error)) return null;
  if (error.code === 'ECONNABORTED') return 'Máy chủ phản hồi quá lâu, vui lòng thử lại';
  if (!error.response) return 'Không kết nối được máy chủ';
  return error.response.data?.error?.message ?? `Lỗi ${error.response.status}`;
}

// Lấy lỗi theo từng field (server trả về error.details) => hiển thị dưới từng ô input.
export function getFieldErrors(error) {
  const details = error.response?.data?.error?.details ?? [];
  return Object.fromEntries(details.map((d) => [d.field, d.message]));
}
