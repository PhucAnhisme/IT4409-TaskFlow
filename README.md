# TaskFlow – Website quản lý công việc nhóm

**Bản chạy online:** https://taskflow-it4409.onrender.com (gói miễn phí, lần mở đầu có thể chờ khoảng 1 phút)

Bài tập lớn môn **IT4409 – Công nghệ Web và dịch vụ trực tuyến** (kỳ 20261). Nhóm tạo dự án, chia việc trên bảng Kanban và thấy thay đổi của nhau ngay lập tức.

![Bảng Kanban](docs/images/btl-01-board.png)

## Tính năng

- **Dự án:** mời thành viên bằng email hoặc link mời; 4 vai trò Chủ dự án, Quản trị, Thành viên, Người xem
- **Bảng Kanban:** kéo thả, giao việc, hạn chót, độ ưu tiên, checklist, bộ lọc
- **Cộng tác realtime:** bình luận có @nhắc tên, thông báo, lịch sử hoạt động, xem ai đang mở bảng
- **Nhắc hạn tự động** cho việc sắp đến hạn hoặc quá hạn
- **Việc cá nhân** và API quản trị người dùng dành cho admin
- Giao diện responsive, chế độ sáng/tối

## Công nghệ

| Tầng | Công nghệ |
|---|---|
| Frontend | React 19, React Router 7, Axios, Vite, CSS thuần |
| Backend | Node.js 24, Express 5, Socket.IO 4, Zod, JWT, bcrypt |
| Database | MongoDB 8, Mongoose 9 |
| Triển khai | Docker Compose, Nginx, GitHub Actions |

## Chạy bằng Docker

```bash
cp .env.example .env        # đặt JWT_ACCESS_SECRET là một chuỗi ngẫu nhiên dài
docker compose up -d --build
```

Mở http://localhost:8080 và đăng ký tài khoản. Để thử làm việc nhóm, đăng ký tài khoản thứ hai trong cửa sổ ẩn danh rồi mời vào dự án.

## Chạy để phát triển

Cần Node.js ≥ 20 và Docker.

```bash
docker run -d --name taskflow-mongo -p 27017:27017 mongo:8

# Backend: http://localhost:3000
cd backend
cp .env.example .env
npm install
npm run dev

# Frontend (terminal khác): http://localhost:5173
cd frontend
npm install
npm run dev
```

Các lệnh khác, chạy trong `backend/`:

| Lệnh | Tác dụng |
|---|---|
| `npm test` | Chạy 81 test (cần MongoDB đang chạy) |
| `npm run create-admin -- <email> <mật-khẩu>` | Tạo tài khoản admin |
| `npm run check-db` | Kiểm tra kết nối database |

Các biến môi trường chính được giải thích trong [backend/.env.example](backend/.env.example). Muốn dùng MongoDB Atlas thì đặt chuỗi kết nối vào `MONGO_URI`.

## Cấu trúc

```
backend/     REST API và Socket.IO (src/), test tự động (tests/)
frontend/    Ứng dụng React (src/), cấu hình Nginx (nginx/)
docs/        Tài liệu API, ảnh giao diện
postman/     Postman collection (49 request)
```

Danh sách endpoint, bảng phân quyền và sự kiện realtime: [docs/README.md](docs/README.md).

## Triển khai

**Render (miễn phí):** tạo cluster MongoDB Atlas, vào Render chọn *New > Blueprint*, trỏ tới repo này và nhập `MONGO_URI`. Cấu hình nằm trong [render.yaml](render.yaml), giao diện và API chạy chung một service.

**Server riêng:**

Mỗi lần push lên `main`, GitHub Actions chạy test rồi đẩy Docker image lên GHCR. Trên server (cần HTTPS phía trước), đặt `IMAGE_PREFIX=ghcr.io/<user>/<repo>`, `JWT_ACCESS_SECRET` và `CLIENT_ORIGINS` trong `.env` rồi chạy:

```bash
docker compose -f docker-compose.prod.yml up -d
```
