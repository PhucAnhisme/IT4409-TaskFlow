// Lec 6 – Vite: công cụ build frontend rất nhanh cho React.
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Khi dev, mọi request /api/* được Vite chuyển tiếp tới backend (cổng 3000).
    // Nhờ vậy frontend và API "cùng origin" => không vướng CORS, cookie hoạt động bình thường.
    // Ở production, Nginx làm đúng việc này (xem nginx.conf).
    proxy: {
      '/api': 'http://localhost:3000',
      // Realtime: chuyển tiếp cả kết nối WebSocket (ws: true) tới backend.
      '/socket.io': { target: 'http://localhost:3000', ws: true },
    },
  },
});
