# TaskFlow – Website quản lý công việc nhóm (full-stack)

Bài tập lớn môn **IT4409 – Công nghệ web và dịch vụ trực tuyến** (kỳ 20261). Nhóm tạo dự án, chia việc trên **bảng Kanban kéo thả**, phân quyền theo vai trò, bình luận và thấy thay đổi của nhau **realtime**. Project áp dụng **toàn bộ 10 bài giảng**: HTML, CSS, JavaScript, React, Web API, Node.js/Express, MongoDB, bảo mật web, Docker và CI/CD.

📄 **Báo cáo bài tập lớn:** [docs/bao-cao-btl.md](docs/bao-cao-btl.md). Gồm phân tích yêu cầu, kiến trúc, thiết kế CSDL, bảng phân quyền, API, realtime, kiểm thử.

📚 **Tài liệu học lại môn này:** [docs/README.md](docs/README.md). Gồm 10 bài viết bằng tiếng Việt; mỗi bài giải thích lý thuyết rồi chỉ ra đoạn code tương ứng trong project, kèm câu hỏi tự kiểm tra và bài tập.

![Bảng Kanban](docs/images/btl-01-board.png)

<p>
  <img src="docs/images/btl-02-task.png" width="49%" alt="Chi tiết công việc và bình luận" />
  <img src="docs/images/btl-03-members.png" width="35%" alt="Thành viên và phân quyền" />
  <img src="docs/images/btl-05-mobile.png" width="13%" alt="Giao diện mobile" />
</p>

## Tính năng

**Làm việc nhóm (bài tập lớn)**

- Dự án: tạo, đổi tên/màu, xoá; mời thành viên bằng email hoặc **link mời** (chọn vai trò, có hạn, thu hồi được)
- Phân quyền theo dự án với 4 vai trò **Chủ dự án, Quản trị, Thành viên, Người xem**. Chỉ quản lý được người cấp thấp hơn mình; chuyển quyền sở hữu
- Bảng Kanban kéo thả (HTML5 Drag and Drop), lưu thứ tự trên server; lọc theo người làm, độ ưu tiên, từ khoá; trên điện thoại có ô **"Chuyển sang"** thay cho kéo thả
- Giao việc, hạn chót, độ ưu tiên, tag, **checklist** con (thẻ hiện tiến độ "☑ 2/3")
- Bình luận trên từng công việc: **sửa** được (hiện "đã sửa"), **@nhắc tên** có gợi ý khi gõ `@`
- **Realtime (Socket.IO):** thẻ, bình luận, lịch sử, thông báo hiện ngay trên máy người khác; thấy **ai đang cùng xem bảng**; bị xoá khỏi dự án thì tự rời trang
- Thông báo (được thêm vào dự án, có người tham gia qua link, được giao việc, có bình luận mới, được nhắc tên) và **tự động nhắc việc sắp đến hạn / quá hạn**; "Việc được giao cho tôi" ở mọi dự án
- Lịch sử hoạt động (ai làm gì, lúc nào), thống kê tiến độ theo thành viên

**Nền tảng**

- Đăng ký, đăng nhập, đăng xuất; tự giữ phiên khi F5 (JWT access token + refresh token rotation)
- Việc cá nhân (chỉ mình thấy): tiêu đề, mô tả, trạng thái, độ ưu tiên, hạn chót, tag
- Tìm kiếm (debounce), lọc theo trạng thái/độ ưu tiên, sắp xếp, phân trang. Bộ lọc nằm trên URL nên F5 hay chia sẻ link vẫn giữ nguyên
- Thống kê tiến độ, cảnh báo việc quá hạn
- Giao diện responsive (mobile, tablet, desktop), chế độ sáng/tối, hỗ trợ bàn phím và trình đọc màn hình
- Bảo mật: bcrypt, chống XSS, CSRF, NoSQL injection, IDOR, mass assignment, brute-force (rate limit); CSP và các security header khác
- **Bài tập Lec 8:** 4 API CRUD quản lý người dùng (chỉ admin), chạy được với MongoDB Atlas, kèm Postman collection. Xem [docs/bai-tap-lec8.md](docs/bai-tap-lec8.md)
- Tách code theo trang (`React.lazy`): trang nào mở mới tải JS của trang đó
- 81 test tự động (API + realtime), Postman collection 49 request, Docker Compose, Nginx reverse proxy (cả WebSocket), CI/CD với GitHub Actions

## Công nghệ

| Tầng | Công nghệ | Bài giảng |
|---|---|---|
| Giao diện | HTML5 semantic, CSS thuần (Variables, Flexbox, Grid, Media Query) | Lec 2, 3 |
| Frontend | React 19, React Router 7, Axios, socket.io-client, Vite | Lec 4, 5, 6, 7 |
| Backend | Node.js 24, Express 5, Socket.IO 4, Zod, JWT, bcrypt, helmet | Lec 7, 8, 9 |
| Database | MongoDB 8 + Mongoose 9 | Lec 8 |
| Triển khai | Docker (multi-stage), Docker Compose, Nginx, GitHub Actions, GHCR | Lec 10 |

## Chạy nhanh bằng Docker (khuyên dùng)

Yêu cầu: Docker Desktop.

```bash
cp .env.example .env        # rồi đặt JWT_ACCESS_SECRET là một chuỗi ngẫu nhiên dài
docker compose up -d --build
```

Mở **http://localhost:8080**. Muốn thử làm việc nhóm: mở thêm một cửa sổ ẩn danh, đăng ký tài khoản thứ hai rồi thêm nó vào dự án (hoặc tạo link mời ở trang "Thành viên & cài đặt" rồi mở link đó trong cửa sổ ẩn danh). Kiểm tra trạng thái bằng `docker compose ps`, dừng bằng `docker compose down`.

## Chạy ở chế độ phát triển (sửa code là thấy ngay)

Yêu cầu: Node.js ≥ 20 và Docker (để chạy MongoDB; hoặc dùng MongoDB Atlas).

```bash
# Terminal 1 – Database
docker run -d --name taskflow-mongo -p 27017:27017 mongo:8

# Terminal 2 – Backend: http://localhost:3000
cd backend
cp .env.example .env
npm install
npm run dev

# Terminal 3 – Frontend: http://localhost:5173 (Vite proxy /api và /socket.io -> :3000)
cd frontend
npm install
npm run dev
```

Chạy test backend (cần MongoDB đang chạy): `cd backend && npm test`

Tạo tài khoản admin (để dùng API `/api/users`): `cd backend && npm run create-admin -- <email> <mật-khẩu>`. Nếu chạy bằng Docker thì dùng `docker compose exec backend node src/scripts/create-admin.js <email> <mật-khẩu>`.

Kiểm tra kết nối database (local hoặc Atlas): `cd backend && npm run check-db`

## Cấu trúc thư mục

```
IT4409-TaskFlow/
├── backend/                     # REST API – Node.js + Express + MongoDB
│   ├── src/
│   │   ├── config/              # biến môi trường, kết nối DB
│   │   ├── models/              # User, Task, RefreshToken, Project, Comment, Activity, Notification, Invite
│   │   ├── validations/         # Zod schema cho input
│   │   ├── middlewares/         # auth (JWT), phân quyền dự án, validate, sanitize, rate limit, error handler
│   │   ├── services/            # business logic (dự án, Kanban, link mời, nhắc hạn, lịch sử, thông báo...)
│   │   ├── controllers/         # nhận request -> gọi service -> trả response
│   │   ├── routes/              # định nghĩa endpoint
│   │   ├── realtime/            # Socket.IO: xác thực, room, phát sự kiện
│   │   ├── utils/               # ApiError, tokens, regex, permissions (bảng vai trò -> quyền)
│   │   ├── scripts/             # create-admin, check-db
│   │   ├── app.js               # khởi tạo Express app
│   │   └── server.js            # kết nối DB + listen + graceful shutdown
│   ├── tests/                   # 81 test (node:test + supertest + socket.io-client)
│   └── Dockerfile
├── frontend/                    # SPA – React + Vite
│   ├── src/
│   │   ├── api/                 # Axios instance, interceptor, các hàm gọi API
│   │   ├── context/             # AuthContext, ThemeContext, SocketContext (realtime)
│   │   ├── hooks/               # useDebounce, useDocumentTitle
│   │   ├── components/          # Layout, NotificationBell, Avatar, board/ (Kanban, TaskModal...), ...
│   │   ├── pages/               # Projects, ProjectBoard, ProjectSettings, Invite, Tasks, Login, Register, ...
│   │   ├── styles/global.css    # toàn bộ CSS
│   │   └── utils/format.js
│   ├── nginx/                   # cấu hình Nginx + security headers
│   ├── index.html
│   └── Dockerfile               # multi-stage: build bằng Node -> chạy bằng Nginx
├── docs/                        # 📚 báo cáo BTL, tài liệu học lại 10 bài, hướng dẫn bài tập Lec 8
├── postman/                     # Postman collection (49 request, test tự động)
├── docker-compose.yml           # chạy local: mongo + backend + frontend
├── docker-compose.prod.yml      # chạy trên server: dùng image từ GHCR
└── .github/workflows/ci.yml     # CI/CD
```

## API

Bảng đầy đủ: API dự án ở [docs/bao-cao-btl.md](docs/bao-cao-btl.md#6-thiết-kế-api), API còn lại ở [docs/07-web-api.md](docs/07-web-api.md#2-api-của-taskflow). Tóm tắt:

```
GET|POST /api/projects        GET /api/projects/assigned
GET|PATCH|DELETE /api/projects/:id      GET /api/projects/:id/stats | /activity
POST /api/projects/:id/members   PATCH|DELETE /api/projects/:id/members/:userId   POST /api/projects/:id/transfer
GET|POST /api/projects/:id/tasks   GET|PATCH|DELETE /api/projects/:id/tasks/:taskId   PATCH .../tasks/:taskId/move
GET|POST /api/projects/:id/tasks/:taskId/comments   PATCH|DELETE .../comments/:commentId
POST /api/projects/:id/tasks/:taskId/checklist   PATCH|DELETE .../checklist/:itemId
GET|POST /api/projects/:id/invites   DELETE /api/projects/:id/invites/:inviteId
GET /api/invites/:token   POST /api/invites/:token/accept
GET /api/notifications   POST /api/notifications/:id/read | /read-all
WebSocket /socket.io  (sự kiện: task:upsert, task:delete, comment:new|update|delete, activity:new, presence:update, notification:new, ...)

POST   /api/auth/register | /login | /refresh | /logout      GET /api/auth/me
GET    /api/tasks?status=&priority=&q=&sort=&page=&limit=    POST /api/tasks
GET    /api/tasks/stats
GET    /api/tasks/:id     PATCH /api/tasks/:id     DELETE /api/tasks/:id
POST   /api/users   GET /api/users   GET|PATCH|DELETE /api/users/:id      (chỉ admin – bài tập Lec 8)
GET    /api/health
```

## Biến môi trường (backend)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `MONGO_URI` | `mongodb://localhost:27017/taskflow` | chuỗi kết nối MongoDB (local hoặc Atlas `mongodb+srv://...`) |
| `JWT_ACCESS_SECRET` | *(bắt buộc ở production)* | khoá ký JWT |
| `ACCESS_TOKEN_TTL` | `15m` | thời hạn access token |
| `REFRESH_TOKEN_DAYS` | `7` | thời hạn refresh token |
| `REFRESH_REUSE_GRACE_SECONDS` | `10` | thời gian ân hạn khi refresh token vừa rotate bị gửi lại |
| `CLIENT_ORIGINS` | `http://localhost:5173,http://localhost:8080` | origin được phép (CORS, chống CSRF) |
| `COOKIE_SECURE` | `true` khi production | cookie chỉ gửi qua HTTPS |
| `PORT` | `3000` | cổng API |
| `REMINDER_INTERVAL_MINUTES` | `60` | bao lâu quét hạn chót một lần để nhắc việc; `0` = tắt |
| `DNS_SERVERS` | *(trống)* | DNS dùng để tra chuỗi `mongodb+srv://` của Atlas; backend tự dùng 8.8.8.8 nếu tra SRV lỗi |

## Triển khai

Xem [docs/10-trien-khai.md](docs/10-trien-khai.md): đẩy lên GitHub để CI chạy test và build image lên GHCR, sau đó deploy lên VPS bằng `docker-compose.prod.yml` hoặc lên Render + MongoDB Atlas.
