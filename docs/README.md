# Tài liệu API của TaskFlow

Response thành công có dạng `{ data, pagination? }`. Response lỗi có dạng `{ success: false, error: { message, code?, details? } }`. Cách cài đặt và chạy: xem [README gốc](../README.md). Bộ request mẫu: [postman/](../postman/TaskFlow.postman_collection.json).

## 1. Tài khoản, việc cá nhân, quản trị người dùng

| Method | Endpoint | Auth | Body / Query | Kết quả |
|---|---|---|---|---|
| GET | `/api/health` | – | – | `200 {status, db}` |
| POST | `/api/auth/register` | – | `{name, email, password}` | `201 {user, accessToken}` + cookie |
| POST | `/api/auth/login` | – | `{email, password}` | `200 {user, accessToken}` + cookie |
| POST | `/api/auth/refresh` | cookie | – | `200 {user, accessToken}` + cookie mới |
| POST | `/api/auth/logout` | cookie | – | `204` |
| GET | `/api/auth/me` | Bearer | – | `200 {user}` |
| GET | `/api/tasks` | Bearer | `?status&priority&q&sort&page&limit` | `200 {data: [...], pagination}` |
| GET | `/api/tasks/stats` | Bearer | – | `200 {total, byStatus, overdue}` |
| POST | `/api/tasks` | Bearer | `{title, description?, status?, priority?, dueDate?, tags?}` | `201` + `Location` |
| GET | `/api/tasks/:id` | Bearer | – | `200` / `404` |
| PATCH | `/api/tasks/:id` | Bearer | một vài trường bất kỳ | `200` / `404` |
| DELETE | `/api/tasks/:id` | Bearer | – | `204` / `404` |
| POST | `/api/users` | Bearer **admin** | `{name, email, password, role?}` | `201` / `409` |
| GET | `/api/users` | Bearer **admin** | `?q&role&page&limit` | `200 {data, pagination}` |
| GET | `/api/users/:id` | Bearer **admin** | – | `200` / `404` |
| PATCH | `/api/users/:id` | Bearer **admin** | `{name?, email?, password?, role?}` | `200` / `404` / `409` |
| DELETE | `/api/users/:id` | Bearer **admin** | – | `204` / `404` |

Ví dụ lỗi validation (400):

```json
{
  "success": false,
  "error": {
    "message": "Dữ liệu không hợp lệ",
    "details": [{ "field": "email", "message": "Email không hợp lệ" }]
  }
}
```

Frontend dùng `details` để hiện lỗi **dưới đúng ô nhập** (`getFieldErrors` trong `client.js`).

## 2. Dự án và cộng tác

Tất cả cần header `Authorization: Bearer <access token>`.

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/projects` | đăng nhập | Dự án tôi tham gia (kèm vai trò, số task theo cột) |
| POST | `/api/projects` | đăng nhập | Tạo dự án → 201 + `Location` |
| GET | `/api/projects/assigned?includeDone=` | đăng nhập | Việc được giao cho tôi ở mọi dự án |
| GET | `/api/projects/:id` | viewer+ | Chi tiết + thành viên + `myRole`, `myPermissions` |
| PATCH | `/api/projects/:id` | admin+ | Sửa tên, mô tả, màu |
| DELETE | `/api/projects/:id` | owner | Xoá dự án (xoá dây chuyền) → 204 |
| GET | `/api/projects/:id/stats` | viewer+ | Thống kê theo trạng thái, theo người, số việc quá hạn |
| GET | `/api/projects/:id/activity?before=&limit=` | viewer+ | Lịch sử, phân trang theo cursor |
| POST | `/api/projects/:id/members` | admin+ | Thêm thành viên `{ email, role }` → 201; 404 nếu email chưa đăng ký; 409 nếu đã là thành viên |
| PATCH | `/api/projects/:id/members/:userId` | admin+ | Đổi vai trò `{ role }` |
| DELETE | `/api/projects/:id/members/:userId` | admin+ hoặc chính mình | Xoá thành viên / tự rời dự án → 204 |
| POST | `/api/projects/:id/transfer` | owner | Chuyển quyền sở hữu `{ userId }` |
| GET | `/api/projects/:id/tasks?status=&priority=&assignee=me\|none\|<id>&q=` | viewer+ | Bảng Kanban |
| POST | `/api/projects/:id/tasks` | member+ | Tạo task (có thể kèm `assignee`) → 201 |
| GET | `/api/projects/:id/tasks/:taskId` | viewer+ | Chi tiết |
| PATCH | `/api/projects/:id/tasks/:taskId` | member+ | Sửa / giao việc (`assignee: null` để bỏ giao) |
| PATCH | `/api/projects/:id/tasks/:taskId/move` | member+ | Kéo thả `{ status, index }` |
| DELETE | `/api/projects/:id/tasks/:taskId` | người tạo / admin+ | Xoá (kèm bình luận) → 204 |
| GET / POST | `/api/projects/:id/tasks/:taskId/comments` | viewer+ / member+ | Danh sách / viết bình luận |
| PATCH | `/api/projects/:id/tasks/:taskId/comments/:commentId` | tác giả | Sửa bình luận `{ body }` (ghi `editedAt`, báo cho người **mới** được nhắc tên) |
| DELETE | `/api/projects/:id/tasks/:taskId/comments/:commentId` | tác giả / admin+ | Xoá bình luận → 204 |
| POST | `/api/projects/:id/tasks/:taskId/checklist` | member+ | Thêm mục `{ text }` → 201, trả task |
| PATCH / DELETE | `/api/projects/:id/tasks/:taskId/checklist/:itemId` | member+ | Sửa `{ text?, done? }` / xoá mục, trả task |
| GET / POST | `/api/projects/:id/invites` | admin+ | Link đang hoạt động / tạo link `{ role, expiresInDays }` → 201 (token chỉ trả 1 lần) |
| DELETE | `/api/projects/:id/invites/:inviteId` | admin+ | Thu hồi link → 204 |
| GET | `/api/invites/:token` | đăng nhập | Xem trước: tên dự án, vai trò, người mời, hạn, đã là thành viên chưa |
| POST | `/api/invites/:token/accept` | đăng nhập | Tham gia dự án → `{ projectId, alreadyMember }` |
| GET | `/api/notifications?unread=&limit=` | đăng nhập | Thông báo + `unreadCount` |
| POST | `/api/notifications/:id/read`, `/api/notifications/read-all` | đăng nhập | Đánh dấu đã đọc |

Vì sao kéo thả là endpoint riêng `/move` mà không dùng `PATCH` thường? Kéo thả gửi **vị trí trong cột** (`index`) chứ không gửi giá trị `position`. Server tự tính `position`, client không thể ghi đè trực tiếp.

## 3. Phân quyền trong dự án

| Quyền | Chủ dự án | Quản trị | Thành viên | Người xem |
|---|:-:|:-:|:-:|:-:|
| `project:read`: xem dự án, task, bình luận, lịch sử | ✔ | ✔ | ✔ | ✔ |
| `task:write`: tạo, sửa, kéo thả, giao việc | ✔ | ✔ | ✔ | |
| `task:delete_own`: xoá task mình tạo | ✔ | ✔ | ✔ | |
| `comment:create` | ✔ | ✔ | ✔ | |
| `task:delete_any`, `comment:delete_any` | ✔ | ✔ | | |
| `member:manage`: thêm, xoá, đổi vai trò | ✔ | ✔ | | |
| `project:update`: đổi tên, mô tả, màu | ✔ | ✔ | | |
| `project:delete`, `project:transfer` | ✔ | | | |

Không phải thành viên thì nhận **404** (không tiết lộ dự án có tồn tại hay không); là thành viên nhưng thiếu quyền thì nhận **403**.

## 4. Realtime (Socket.IO)

```
1. Client kết nối: io({ auth: (cb) => cb({ token: accessToken }) })
2. Server (io.use) verify JWT → sai: từ chối với lỗi UNAUTHORIZED; hết hạn: lỗi TOKEN_EXPIRED
   → client gọi /api/auth/refresh lấy token mới rồi kết nối lại
3. Mỗi socket tự vào room  user:<userId>          (thông báo cá nhân)
4. Mở bảng Kanban → emit('project:join', id)      server KIỂM TRA THÀNH VIÊN rồi mới cho vào room project:<id>
5. Rời trang → emit('project:leave', id)
```

| Sự kiện | Gửi tới room | Khi nào |
|---|---|---|
| `task:upsert` | project | Task được tạo, sửa, kéo thả, giao việc |
| `task:delete` | project | Task bị xoá |
| `comment:new`, `comment:update`, `comment:delete` | project | Bình luận mới / được sửa / bị xoá |
| `presence:update` | project | Có người mở hoặc rời bảng → `{ projectId, online: [userId] }` |
| `activity:new` | project | Mọi hành động được ghi lịch sử |
| `project:updated` | project | Đổi thông tin dự án, thành viên, vai trò (client tải lại dự án để cập nhật quyền của chính mình) |
| `project:deleted` | project | Dự án bị xoá → mọi người đang xem được đưa về trang Dự án |
| `notification:new` | user | Có thông báo mới → chuông đỏ |
| `project:removed` | user | Mình bị xoá khỏi dự án → bị đẩy khỏi room, giao diện tự rời trang |
