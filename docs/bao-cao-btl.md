# Báo cáo bài tập lớn – Website quản lý công việc nhóm (TaskFlow)

> Học phần **IT4409 – Công nghệ web và dịch vụ trực tuyến**, kỳ 20261 · Làm một mình
> Sinh viên: `<Họ tên>` – MSSV `<MSSV>` · Repo: `<link GitHub>` · Bản chạy online: `<link deploy>`

![Bảng Kanban](images/btl-01-board.png)

## Mục lục

1. [Giới thiệu](#1-giới-thiệu)
2. [Phân tích yêu cầu](#2-phân-tích-yêu-cầu)
3. [Kiến trúc hệ thống](#3-kiến-trúc-hệ-thống)
4. [Thiết kế cơ sở dữ liệu](#4-thiết-kế-cơ-sở-dữ-liệu)
5. [Phân quyền (RBAC) theo dự án](#5-phân-quyền-rbac-theo-dự-án)
6. [Thiết kế API](#6-thiết-kế-api)
7. [Realtime với Socket.IO](#7-realtime-với-socketio)
8. [Bảng Kanban: lưu thứ tự kéo thả](#8-bảng-kanban-lưu-thứ-tự-kéo-thả)
9. [Bảo mật](#9-bảo-mật)
10. [Kiểm thử](#10-kiểm-thử)
11. [Triển khai](#11-triển-khai)
12. [Đối chiếu với nội dung học phần](#12-đối-chiếu-với-nội-dung-học-phần)
13. [Hạn chế và hướng phát triển](#13-hạn-chế-và-hướng-phát-triển)

---

## 1. Giới thiệu

### Bài toán

Khi làm bài tập nhóm, việc chia việc thường nằm rải rác trong tin nhắn: không ai biết chắc việc nào đã có người nhận, việc nào sắp trễ hạn, ai đang làm gì. TaskFlow giải quyết việc này bằng một nơi chung để:

- tạo **dự án** và mời thành viên bằng email hoặc gửi **link mời**,
- chia việc trên **bảng Kanban** (Cần làm → Đang làm → Hoàn thành), giao cho từng người, đặt hạn chót và độ ưu tiên, chia nhỏ thành **checklist**,
- trao đổi bằng **bình luận** ngay trên từng việc, **@nhắc tên** người cần đọc,
- thấy thay đổi của người khác **ngay lập tức** (realtime), biết **ai đang cùng xem bảng**,
- được **tự động nhắc** khi việc của mình sắp đến hạn hoặc đã quá hạn,
- biết **ai đã làm gì, lúc nào** qua lịch sử hoạt động.

### Phạm vi

| Có | Không (ngoài phạm vi) |
|---|---|
| Dự án, thành viên, 4 vai trò, link mời có hạn | Đăng nhập Google/OAuth |
| Kanban kéo thả, giao việc, hạn chót, tag, checklist | Đính kèm file |
| Bình luận (sửa được, @nhắc tên), thông báo trong ứng dụng, nhắc hạn tự động | Gửi email nhắc hạn |
| Realtime cho bảng, bình luận, thông báo, người đang xem | Chat riêng giữa 2 người |
| Lịch sử hoạt động, thống kê | Biểu đồ Gantt |
| Việc cá nhân (riêng tư), quản trị người dùng (admin) | Ứng dụng mobile native |

---

## 2. Phân tích yêu cầu

### Tác nhân

| Tác nhân | Mô tả |
|---|---|
| Khách | Chưa đăng nhập: xem trang giới thiệu, đăng ký, đăng nhập |
| Người dùng | Đã đăng nhập: tạo dự án, quản lý việc cá nhân, nhận thông báo |
| Thành viên dự án | Người dùng thuộc một dự án, với 1 trong 4 vai trò: **Chủ dự án, Quản trị, Thành viên, Người xem** |
| Quản trị hệ thống | Tài khoản `role = admin`: quản lý toàn bộ người dùng (bài tập Lec 8) |

### Chức năng (use case)

| Mã | Chức năng | Ai làm được |
|---|---|---|
| UC01 | Đăng ký, đăng nhập, đăng xuất, giữ phiên khi F5 | Khách / Người dùng |
| UC02 | Tạo dự án (người tạo thành Chủ dự án) | Người dùng |
| UC03 | Xem danh sách dự án tham gia, tiến độ từng dự án | Người dùng |
| UC04 | Thêm thành viên bằng email, chọn vai trò | Chủ dự án, Quản trị |
| UC05 | Đổi vai trò, xoá thành viên (chỉ với người cấp thấp hơn mình) | Chủ dự án, Quản trị |
| UC06 | Tự rời dự án | Mọi thành viên trừ Chủ dự án |
| UC07 | Chuyển quyền sở hữu, xoá dự án | Chủ dự án |
| UC08 | Xem bảng Kanban, lọc theo người làm / độ ưu tiên / từ khoá | Mọi thành viên |
| UC09 | Tạo, sửa, kéo thả công việc; giao việc | Chủ dự án, Quản trị, Thành viên |
| UC10 | Xoá công việc | Người tạo việc đó; Chủ dự án, Quản trị xoá được mọi việc |
| UC11 | Bình luận; xoá bình luận | Viết: từ Thành viên trở lên. Xoá: tác giả, Chủ dự án, Quản trị |
| UC12 | Nhận thông báo (được thêm vào dự án, được giao việc, có bình luận mới) | Người dùng |
| UC13 | Xem "Việc được giao cho tôi" ở mọi dự án | Người dùng |
| UC14 | Xem lịch sử hoạt động, thống kê dự án | Mọi thành viên |
| UC15 | Quản lý việc cá nhân (chỉ mình thấy) | Người dùng |
| UC16 | CRUD người dùng | Quản trị hệ thống |
| UC17 | Tạo link mời (chọn vai trò, hạn 1–30 ngày), xem, thu hồi | Chủ dự án, Quản trị |
| UC18 | Mở link mời → xem trước dự án → tham gia (chưa đăng nhập thì đăng nhập/đăng ký rồi quay lại) | Người dùng |
| UC19 | Thêm, tích xong, xoá mục checklist trong công việc | Chủ dự án, Quản trị, Thành viên |
| UC20 | Sửa bình luận của chính mình; @nhắc tên thành viên (có gợi ý khi gõ `@`) | Tác giả bình luận |
| UC21 | Xem ai đang cùng mở bảng Kanban | Mọi thành viên |
| UC22 | Nhận nhắc việc "sắp đến hạn" / "quá hạn" | Người được giao việc (hệ thống tự gửi) |

### Yêu cầu phi chức năng

- **Bảo mật:** không lộ dữ liệu dự án cho người ngoài; mọi quyền được kiểm tra ở server (xem mục 5, 9).
- **Realtime:** thay đổi hiện trên máy người khác trong khoảng dưới 1 giây.
- **Responsive:** dùng được trên điện thoại (cột Kanban vuốt ngang, ô "Chuyển sang" thay cho kéo thả trên màn hình cảm ứng), máy tính bảng, laptop; có chế độ tối.
- **Hiệu năng:** mỗi trang là một file JS riêng (code splitting bằng `React.lazy`), chỉ tải khi mở trang đó.
- **Truy cập:** dùng được bằng bàn phím (đổi trạng thái trong cửa sổ chi tiết thay cho kéo thả), có nhãn cho trình đọc màn hình.
- **Triển khai được:** đóng gói Docker, chạy bằng một lệnh.

---

## 3. Kiến trúc hệ thống

```mermaid
flowchart LR
  subgraph Client["Trình duyệt"]
    SPA["React SPA<br/>(Vite build)"]
  end
  subgraph Docker["Docker Compose"]
    NGINX["Nginx :80<br/>file tĩnh + reverse proxy"]
    API["Node.js / Express 5<br/>REST API"]
    WS["Socket.IO<br/>(cùng tiến trình, cùng cổng 3000)"]
    DB[("MongoDB 8")]
  end
  SPA -- "HTTPS /api/*  (JSON, JWT)" --> NGINX
  SPA <-- "WebSocket /socket.io/*" --> NGINX
  NGINX --> API
  NGINX --> WS
  API --> DB
  WS --> DB
  API -. "emit sự kiện" .-> WS
```

- **Frontend** (React 19, React Router 7, Axios, socket.io-client): SPA, CSS thuần.
- **Backend** theo lớp: `routes → middlewares → controllers → services → models`. Service chỉ gọi `emitToProject()`/`emitToUser()` nên không phụ thuộc vào Socket.IO; khi chạy test không có server realtime, các hàm này không làm gì.
- **Nginx** phục vụ file tĩnh, chuyển `/api/*` và `/socket.io/*` vào backend. Riêng WebSocket cần thêm header `Upgrade`/`Connection` (xem `frontend/nginx/default.conf`).

### Cấu trúc mã nguồn phần bài tập lớn

```
backend/src/
├── models/         Project (thành viên nhúng bên trong), Task (+project, assignee, position, checklist),
│                   Comment (+mentions, editedAt), Activity, Notification, Invite
├── utils/permissions.js     bảng vai trò → quyền
├── middlewares/project.js   loadProject (404 nếu không phải thành viên), requirePermission (403)
├── services/project.service.js       dự án, thành viên, chuyển quyền, thống kê
├── services/projectTask.service.js   Kanban, kéo thả, giao việc, checklist, bình luận, @nhắc tên
├── services/invite.service.js        link mời: tạo, thu hồi, xem trước, tham gia
├── services/reminder.service.js      job nền nhắc hạn chót
├── services/activity.service.js      lịch sử + thông báo
├── realtime/index.js        Socket.IO: xác thực, room, emit, presence
└── routes/project.routes.js, invite.routes.js, notification.routes.js

frontend/src/
├── context/SocketContext.jsx         kết nối realtime, useSocketEvent, useProjectRoom (trả về ai đang xem)
├── pages/ProjectsPage.jsx            danh sách dự án + việc được giao cho tôi
├── pages/ProjectBoardPage.jsx        bảng Kanban
├── pages/ProjectSettingsPage.jsx     thành viên & cài đặt
├── pages/InvitePage.jsx              nhận lời mời /invite/:token
├── components/board/                 KanbanColumn, BoardCard, TaskModal, ProjectSidebar,
│                                     MentionTextarea (gợi ý @tên), InviteLinks
└── components/NotificationBell.jsx
```

---

## 4. Thiết kế cơ sở dữ liệu

```mermaid
erDiagram
  USER ||--o{ PROJECT : "là owner"
  PROJECT ||--|{ MEMBER : "members[] (nhúng)"
  USER ||--o{ MEMBER : ""
  PROJECT ||--o{ TASK : ""
  USER ||--o{ TASK : "createdBy / assignee"
  TASK ||--o{ COMMENT : ""
  USER ||--o{ COMMENT : "author"
  PROJECT ||--o{ ACTIVITY : ""
  USER ||--o{ NOTIFICATION : "người nhận"
  TASK ||--o{ CHECKLIST_ITEM : "checklist[] (nhúng)"
  PROJECT ||--o{ INVITE : ""

  USER { ObjectId _id string name string email "unique" string passwordHash "bcrypt" string role "user|admin" }
  PROJECT { ObjectId _id string name string description string color ObjectId owner }
  MEMBER { ObjectId user string role "owner|admin|member|viewer" date joinedAt }
  TASK { ObjectId _id string title string status "todo|doing|done" string priority date dueDate array tags ObjectId project ObjectId createdBy ObjectId assignee number position date remindedDueSoonAt date remindedOverdueAt }
  CHECKLIST_ITEM { ObjectId _id string text boolean done }
  COMMENT { ObjectId _id ObjectId project ObjectId task ObjectId author string body array mentions date editedAt }
  INVITE { ObjectId _id ObjectId project string tokenHash "SHA-256, unique" string role ObjectId createdBy date expiresAt "TTL" number uses date revokedAt }
  ACTIVITY { ObjectId _id ObjectId project ObjectId actor string type ObjectId task object meta }
  NOTIFICATION { ObjectId _id ObjectId user string type ObjectId actor ObjectId project ObjectId task date readAt }
```

### Các quyết định thiết kế

| Quyết định | Lý do |
|---|---|
| **Nhúng** danh sách thành viên trong `Project` (không tách collection riêng) | Mỗi API đều phải kiểm tra quyền. Nhúng thì chỉ cần **một truy vấn** `Project.findOne({ _id, 'members.user': userId })` vừa kiểm tra thành viên vừa lấy vai trò. Thêm/xoá thành viên là thao tác nguyên tử trên 1 document. Giới hạn 50 thành viên nên document không phình to. |
| Dùng chung model `Task` cho việc cá nhân và việc dự án | Việc cá nhân có `owner` và `project = null`; việc dự án có `project` và `owner = null`. Truy vấn việc cá nhân luôn lọc theo `owner`, nên việc dự án không bao giờ lẫn vào. |
| `Activity.meta` lưu kèm tiêu đề task, tên người | Lịch sử vẫn đọc được khi task hoặc tài khoản đã bị xoá (giống audit log). |
| TTL index trên `Notification.createdAt` (60 ngày) | MongoDB tự xoá thông báo cũ, không cần cron job. |
| Xoá dây chuyền | Xoá dự án thì xoá task, bình luận, lịch sử, thông báo, link mời. Xoá tài khoản thì xoá dự án người đó làm chủ, rút họ khỏi các dự án khác, bỏ giao các việc của họ và huỷ link mời họ đã tạo. |
| **Nhúng** checklist trong `Task` (tối đa 30 mục) | Checklist luôn được đọc cùng task, nên thẻ trên bảng có sẵn tiến độ "☑ 2/3" mà không cần truy vấn thêm. Mỗi thao tác là 1 lệnh cập nhật nguyên tử (`$push`, `$set` với `arrayFilters`, `$pull`), nên 2 người tick 2 mục cùng lúc không ghi đè lên nhau. |
| `Invite` chỉ lưu **hash** của token | Giống refresh token: token gốc (48 byte ngẫu nhiên) chỉ trả về **một lần** khi tạo. Người đọc được database cũng không dùng được link. Link sai, hết hạn hay đã thu hồi đều trả 404 như nhau để không giúp kẻ dò link. TTL index trên `expiresAt` tự xoá link hết hạn. |
| `remindedDueSoonAt`, `remindedOverdueAt` trên `Task` | Job nhắc hạn đánh dấu đã nhắc bằng cập nhật **có điều kiện** (`{ _id, remindedDueSoonAt: null }`), nên mỗi việc chỉ được nhắc 1 lần kể cả khi có 2 tiến trình chạy job cùng lúc. Đổi hạn chót thì 2 trường này về `null` để được nhắc lại theo hạn mới. |

### Index

| Collection | Index | Phục vụ |
|---|---|---|
| projects | `{ 'members.user': 1, updatedAt: -1 }` | "Dự án của tôi", kiểm tra thành viên |
| tasks | `{ project: 1, status: 1, position: 1 }` | Bảng Kanban (nhóm theo cột, sắp theo vị trí) |
| tasks | `{ assignee: 1, status: 1 }` | "Việc được giao cho tôi" |
| comments | `{ task: 1, createdAt: 1 }` | Bình luận của một task |
| activities | `{ project: 1, createdAt: -1 }` | Lịch sử mới nhất trước, phân trang theo cursor |
| notifications | `{ user: 1, createdAt: -1 }`, TTL `{ createdAt: 1 }` | Chuông thông báo |
| tasks | `{ dueDate: 1, status: 1 }` (partial: chỉ task dự án) | Job nhắc hạn chót |
| invites | `{ tokenHash: 1 }` unique, `{ project: 1, createdAt: -1 }`, TTL `{ expiresAt: 1 }` | Tra link mời, danh sách link của dự án |

---

## 5. Phân quyền (RBAC) theo dự án

Hệ thống có **hai tầng** phân quyền độc lập:

1. **Vai trò toàn hệ thống** (`User.role`: `user` | `admin`) chỉ quyết định quyền quản trị người dùng (`/api/users`).
2. **Vai trò trong từng dự án** (`Project.members[].role`). Cùng một người có thể là Chủ dự án ở dự án A nhưng chỉ là Người xem ở dự án B. Admin hệ thống **không** tự động có quyền trong dự án của người khác.

### Bảng vai trò → quyền (`backend/src/utils/permissions.js`)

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

Code nghiệp vụ chỉ hỏi *"có quyền X không?"* (`can(role, 'task:write')`), không so sánh tên vai trò rải rác. Muốn đổi chính sách thì chỉ cần sửa bảng này.

### Quy tắc bổ sung

- **Chỉ quản lý được người có cấp thấp hơn mình**, và chỉ gán vai trò thấp hơn mình. Ví dụ Quản trị không thể xoá hay hạ quyền một Quản trị khác, cũng không thể phong ai lên Quản trị.
- Không ai tự đổi vai trò của chính mình. Chủ dự án không thể rời dự án mà phải chuyển quyền sở hữu trước, nên dự án luôn có đúng 1 chủ.
- Chỉ giao việc được cho thành viên có quyền `task:write` (không giao cho Người xem hay người ngoài).

### 404 hay 403?

| Tình huống | Mã trả về | Lý do |
|---|---|---|
| Không phải thành viên của dự án | **404** | Không tiết lộ dự án đó có tồn tại hay không. Người ngoài đoán được id cũng không dò được gì (chống IDOR). |
| Là thành viên nhưng vai trò không đủ quyền | **403** | Họ đã biết dự án tồn tại; báo rõ là thiếu quyền để giao diện hiển thị đúng. |
| Task thuộc dự án khác (đổi id trên URL) | **404** | Mọi truy vấn task đều có điều kiện `{ project: <id dự án đã kiểm tra quyền> }`. |

Luồng kiểm tra một request, ví dụ `PATCH /api/projects/:projectId/tasks/:taskId`:

```
requireAuth          → 401 nếu thiếu / sai / hết hạn JWT
validate(params)     → 400 nếu id không phải ObjectId
loadProject()        → 404 nếu không phải thành viên; gắn req.project, req.projectRole
requirePermission('task:write') → 403 nếu là Người xem
validate(body)       → 400 nếu dữ liệu sai; loại bỏ field lạ (chống mass assignment)
service              → 404 nếu task không thuộc dự án này
```

Giao diện cũng ẩn hoặc hiện nút theo `myPermissions` mà server trả về. Đây chỉ là trải nghiệm người dùng: quyền thật luôn được kiểm tra lại ở server.

---

## 6. Thiết kế API

Tất cả endpoint cần header `Authorization: Bearer <access token>`. Định dạng lỗi thống nhất: `{ success: false, error: { message, details?: [{ field, message }] } }`.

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

Vì sao kéo thả là endpoint riêng `/move` mà không dùng `PATCH` thường? Kéo thả gửi **vị trí trong cột** (`index`) chứ không gửi giá trị `position`. Server tự tính `position` (mục 8), client không thể ghi đè trực tiếp.

Các API cá nhân (`/api/auth`, `/api/tasks`) và quản trị (`/api/users`) giữ nguyên, xem [07-web-api.md](07-web-api.md#2-api-của-taskflow) và [bai-tap-lec8.md](bai-tap-lec8.md).

---

## 7. Realtime với Socket.IO

### Vì sao Socket.IO?

HTTP chỉ cho client **hỏi** server. Muốn server **chủ động đẩy** thay đổi tới mọi người đang mở bảng thì cần WebSocket: một kết nối hai chiều, mở suốt phiên làm việc. Socket.IO bọc WebSocket và tự kết nối lại khi mất mạng, tự chuyển sang long-polling nếu mạng chặn WebSocket. Nó cũng có sẵn khái niệm *room*.

### Xác thực và room

```
1. Client kết nối: io({ auth: (cb) => cb({ token: accessToken }) })
2. Server (io.use) verify JWT → sai: từ chối với lỗi UNAUTHORIZED; hết hạn: lỗi TOKEN_EXPIRED
   → client gọi /api/auth/refresh lấy token mới rồi kết nối lại
3. Mỗi socket tự vào room  user:<userId>          (thông báo cá nhân)
4. Mở bảng Kanban → emit('project:join', id)      server KIỂM TRA THÀNH VIÊN rồi mới cho vào room project:<id>
5. Rời trang → emit('project:leave', id)
```

Client không tự chọn room được: server luôn kiểm tra quyền trước khi `join`.

### Các sự kiện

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

### Các tình huống đặc biệt

- **Người gửi cũng nhận lại sự kiện của chính mình:** client cập nhật theo kiểu *upsert theo id* nên áp dụng 2 lần vẫn cho cùng kết quả (idempotent).
- **Mất mạng rồi kết nối lại:** những sự kiện trong lúc mất kết nối đã bị lỡ. Sự kiện `reconnect` kích hoạt tải lại toàn bộ bảng; `useProjectRoom` tự `join` lại room.
- **Bị xoá khỏi dự án khi đang mở bảng:** server `socketsLeave` mọi kết nối của người đó khỏi room, nên họ không nhận thêm dữ liệu nào nữa (có test kiểm chứng).

### Ai đang xem bảng (presence)

Server không lưu danh sách "đang online" riêng mà **tính trực tiếp từ các socket đang ở trong room** (`io.in(room).fetchSockets()`), rồi gửi `presence:update` cho cả room mỗi khi có người `join`, `leave`, mất kết nối hoặc bị xoá khỏi dự án. Vì vậy danh sách không bao giờ bị lệch, và một người mở 2 tab vẫn chỉ tính 1 lần. Lúc vào room, server trả lời (ack) kèm danh sách hiện tại, nên giao diện có ngay dữ liệu mà không phải chờ sự kiện.

Một chi tiết khi kiểm thử: lúc đầu, đóng tab xong phải **~44 giây** sau người kia mới hết thấy mình "đang xem". Nguyên nhân là nếu kết nối đang chạy bằng long-polling, server chỉ biết client đã đi khi hết `pingInterval + pingTimeout` (25 s + 20 s). Sửa bằng tuỳ chọn `closeOnBeforeunload: true` ở client: trình duyệt báo ngắt kết nối ngay khi đóng hay tải lại trang. Sau khi sửa, thời gian còn **dưới 1 giây**.

### Nhắc hạn chót (job nền)

`startReminderJob()` chạy trong cùng tiến trình backend: lần đầu sau 5 giây, sau đó mỗi `REMINDER_INTERVAL_MINUTES` phút (mặc định 60; đặt `0` để tắt). Mỗi lần chạy, job tìm việc **có người được giao, chưa xong** với hạn chót là hôm nay hoặc ngày mai (sắp đến hạn) hay đã qua (quá hạn) và **chưa được nhắc**. Người được giao nhận thông báo hệ thống (không có người gửi, hiện là "⏰ TaskFlow") qua chuông realtime. Timer dùng `unref()` và được dừng khi graceful shutdown.

---

## 8. Bảng Kanban: lưu thứ tự kéo thả

Mỗi task có trường `position` là **số thực**. Trong một cột, các task được sắp tăng dần theo `position`.

Khi thả thẻ vào vị trí thứ `i` của cột, server lấy 2 thẻ hàng xóm `prev`, `next` rồi tính:

```
cột trống          → position = 1024
đầu cột            → position = next − 1024
cuối cột           → position = prev + 1024
giữa 2 thẻ         → position = (prev + next) / 2
```

Như vậy mỗi lần kéo thả **chỉ cập nhật đúng 1 document**, thay vì đánh số lại cả cột. Nếu chèn vào cùng một khe quá nhiều lần (khoảng cách `next − prev` nhỏ hơn 1e-6), server đánh số lại cả cột một lần bằng `bulkWrite`. Test `chèn giữa nhiều lần vẫn giữ đúng thứ tự` kéo 60 lần liên tiếp vào cùng một khe để kiểm chứng.

**Phía client** dùng HTML5 Drag and Drop API (`draggable`, `dragstart`, `dragover`, `drop`):

- `dragover` tìm thẻ đầu tiên có điểm giữa nằm dưới con trỏ để biết vị trí chèn, rồi vẽ ô *placeholder* ở đó.
- Thẻ đang kéo **không bị gỡ khỏi DOM** mà chỉ làm mờ, vì gỡ nó giữa lúc kéo sẽ khiến trình duyệt huỷ thao tác.
- **Optimistic update:** giao diện đổi ngay, rồi mới gọi API. API lỗi thì quay về trạng thái cũ và tải lại dữ liệu thật.
- Khi đang lọc (ví dụ "Việc của tôi"), vị trí thả được quy đổi từ danh sách đang hiển thị sang vị trí trong cột đầy đủ.
- HTML5 Drag and Drop không chạy trên màn hình cảm ứng. Trên điện thoại, mỗi thẻ hiện thêm ô chọn **"Chuyển sang"**, dùng media query `(hover: none), (max-width: 576px)` nên máy tính không thấy ô này. Chọn cột thì thẻ được đưa xuống cuối cột đó, dùng chung API `/move`. Người dùng bàn phím có thể đổi trạng thái trong cửa sổ chi tiết.

---

## 9. Bảo mật

| Mối đe doạ | Biện pháp trong TaskFlow |
|---|---|
| Lộ dữ liệu dự án cho người ngoài (IDOR) | `loadProject` lọc theo `members.user`; task, bình luận lọc theo `project`; trả 404 |
| Leo thang đặc quyền | Bảng quyền ở server, quy tắc "chỉ quản lý người cấp thấp hơn", không gán được `owner` qua API thành viên |
| Mass assignment (tự gửi `owner`, `createdBy`, `position`, `role`) | Zod chỉ giữ field được khai báo; `createdBy`, `owner` lấy từ token |
| XSS qua tiêu đề task, bình luận | React tự escape, CSP `script-src 'self'` (E2E: bình luận chứa `<img onerror>` không chạy) |
| NoSQL injection | Zod ép kiểu chuỗi, `sanitizeFilter`, escape regex khi tìm kiếm |
| Nghe lén / giả mạo kết nối realtime | JWT bắt buộc khi bắt tay; server kiểm tra thành viên trước khi cho vào room; giới hạn payload 10 KB |
| Lộ / đoán link mời | Token 48 byte ngẫu nhiên, chỉ lưu hash SHA-256; có hạn (tối đa 30 ngày), thu hồi được; tối đa 20 link đang hoạt động mỗi dự án; Quản trị không tạo được link vai trò Quản trị (chỉ cấp thấp hơn mình); tham gia bằng cập nhật có điều kiện nên bấm 2 lần không bị thêm trùng |
| Sửa lời người khác | Chỉ **tác giả** sửa được bình luận (kể cả Chủ dự án cũng không), để không ai "nói thay" người khác; @nhắc tên chỉ tìm trong thành viên dự án |
| CSRF, brute-force, lộ mật khẩu | Như phần cá nhân: refresh token HttpOnly + SameSite=Strict + kiểm tra Origin, rate limit, bcrypt (xem [09-bao-mat.md](09-bao-mat.md)) |

---

## 10. Kiểm thử

### Test tự động (backend): 81 test

```bash
cd backend && npm test
```

| File | Số test | Nội dung |
|---|---|---|
| `tests/api.test.js` | 23 | Auth, refresh token rotation, việc cá nhân, các tấn công cơ bản |
| `tests/users.test.js` | 10 | CRUD người dùng (bài tập Lec 8) |
| `tests/projects.test.js` | 27 | Dự án, RBAC (404/403 cho từng vai trò), Kanban, kéo thả, chèn giữa 60 lần, IDOR, bình luận, xoá dây chuyền, lịch sử + cursor, thống kê, thông báo, rời dự án, chuyển quyền |
| `tests/realtime.test.js` | 5 | Socket.IO thật: từ chối token sai, người ngoài không vào được room, thông báo + `task:upsert` tới đúng người, presence khi vào/rời bảng, bị xoá thì không nhận sự kiện nữa |
| `tests/features.test.js` | 16 | Checklist (quyền, giới hạn 30 mục, ghi lịch sử không trùng); link mời (rank, hết hạn, thu hồi, bấm 2 lần, không lộ hash); @nhắc tên (không khớp nhầm "@Dungg", không báo trùng, không tự báo mình); sửa bình luận chỉ tác giả; job nhắc hạn (gửi đúng 1 lần, đổi hạn thì nhắc lại, bỏ qua việc đã xong / chưa giao) |

### Postman: 49 request, 76 kiểm tra

Folder **"4. Dự án – BTL"** trong [postman/TaskFlow.postman_collection.json](../postman/TaskFlow.postman_collection.json) chạy trọn luồng: tạo dự án → thêm thành viên → giao việc → kéo thả → bình luận → sửa bình luận (người khác sửa bị 403) → checklist → tạo / xem trước / thu hồi link mời → thành viên nhận thông báo → hạ xuống Người xem thì bị chặn (403) → xoá dự án.

### Kiểm thử giao diện (2 trình duyệt cùng lúc)

Đã chạy tự động bằng Chrome headless với 2 người dùng A, B ở 2 phiên trình duyệt riêng. Có thể làm lại bằng tay với 2 cửa sổ (1 cửa sổ thường, 1 cửa sổ ẩn danh):

| # | Thao tác | Kết quả mong đợi |
|---|---|---|
| 1 | A tạo dự án, thêm B bằng email | Chuông của B đỏ ngay, danh sách dự án của B tự hiện dự án mới |
| 2 | B bấm thông báo | Mở đúng bảng dự án |
| 3 | A thêm 3 việc | Bảng của B hiện 3 thẻ, đúng thứ tự |
| 4 | B kéo thẻ sang "Đang làm", kéo thẻ khác lên đầu cột | Bảng và lịch sử hoạt động của A cập nhật ngay |
| 5 | A giao việc cho B, ưu tiên Cao | Thẻ bên B đổi màu, có avatar; B có thông báo "đã giao cho bạn" |
| 6 | B bình luận `<img src=x onerror=...>` | Bình luận hiện bên A dạng chữ, script không chạy |
| 7 | B nhấn F5 | Thứ tự thẻ giữ nguyên |
| 8 | A hạ B xuống Người xem | Ô "Thêm công việc" của B biến mất ngay, thẻ không kéo được nữa |
| 9 | A xoá B khỏi dự án | B đang xem bảng bị đưa về trang Dự án kèm thông báo; mở lại link thì thấy "Không tìm thấy dự án" |
| 10 | Thu nhỏ màn hình còn 390px | Không tràn ngang; các cột vuốt ngang |

Kịch bản thứ hai cho các tính năng mở rộng (14 bước, cũng chạy tự động):

| # | Thao tác | Kết quả mong đợi |
|---|---|---|
| 1 | B (chưa đăng nhập) mở link mời | Bị chuyển sang đăng nhập; đăng nhập xong **quay lại đúng trang lời mời**, thấy tên dự án, vai trò, người mời |
| 2 | B bấm "Tham gia dự án" | Vào thẳng bảng Kanban, có lời chào |
| 3 | A và B cùng mở bảng | Mỗi bên thấy "… cũng đang xem", avatar có chấm xanh |
| 4 | A thêm 3 mục checklist, tích xong 1 mục | Thẻ trên bảng của B đổi "☑ 0/3" → "☑ 1/3" ngay |
| 5 | A gõ `@Mi` trong ô bình luận | Hiện gợi ý "Minh Bạn"; Enter chèn `@Minh Bạn ` |
| 6 | A gửi bình luận | Tên được tô màu; chuông của B báo "đã nhắc đến bạn"; bấm vào mở đúng công việc |
| 7 | A sửa bình luận | Cả 2 bên thấy nội dung mới + "(đã sửa)"; B không có nút Sửa trên bình luận của A |
| 8 | B chuyển sang màn hình điện thoại, chọn "→ Đang làm" trên thẻ | Thẻ chuyển cột, A thấy ngay; trên máy tính không có ô này |
| 9 | A tạo link vai trò Người xem rồi thu hồi | Link chỉ hiện 1 lần; mở link đã thu hồi thấy "Link mời không dùng được" |
| 10 | B rời bảng | Dòng "đang xem" bên A biến mất trong dưới 1 giây |
| 11 | Kiểm tra tài nguyên đã tải | Mỗi trang là một file JS riêng (code splitting) |

Khi chạy kịch bản này đã phát hiện và sửa 2 lỗi:

- Presence chậm ~44 giây khi đóng tab (xem mục 7).
- Trang bảng và trang cài đặt bị **tràn ngang trên điện thoại**. Lỗi này có từ trước nhưng chưa ai thấy. Nguyên nhân thứ nhất: lưới `.app-shell` dùng cột `auto` nên bị nội dung rộng kéo giãn; sửa bằng `grid-template-columns: minmax(0, 1fr)`. Nguyên nhân thứ hai: các nhãn ẩn `.sr-only` dùng `position: absolute` "thoát" khỏi vùng cuộn `overflow-x: auto` vì khối chứa của chúng nằm bên ngoài vùng đó; sửa bằng cách đặt `position: relative` cho `.board` và `.table-wrap`.

---

## 11. Triển khai

```bash
cp .env.example .env    # đặt JWT_ACCESS_SECRET
docker compose up -d --build     # http://localhost:8080
```

Production: CI (GitHub Actions) chạy test, build image lên GHCR rồi deploy bằng `docker-compose.prod.yml`. Có thể dùng MongoDB Atlas qua `MONGO_URI`. Xem [10-trien-khai.md](10-trien-khai.md). Nếu deploy lên PaaS (Render, Railway...), cần chọn dịch vụ **hỗ trợ WebSocket**; Nginx cần khối `location /socket.io/` như trong `frontend/nginx/default.conf`.

> Lưu ý khi chạy **nhiều instance** backend: room của Socket.IO nằm trong bộ nhớ từng tiến trình. Khi đó cần thêm `@socket.io/redis-adapter` để các instance chia sẻ sự kiện. Với quy mô bài tập lớn thì 1 instance là đủ.

---

## 12. Đối chiếu với nội dung học phần

| Bài | Áp dụng trong bài tập lớn |
|---|---|
| Lec 1 – HTTP | Phân biệt HTTP (request/response) với WebSocket (kết nối hai chiều, `Upgrade` header) |
| Lec 2 – HTML | `<dialog>` gốc cho cửa sổ chi tiết, `<table>` có `caption`/`scope`, `<fieldset>`/radio chọn màu, `<details>` giải thích vai trò, `<time>`, nhãn `sr-only` |
| Lec 3 – CSS | Grid `auto-fill`/`minmax`, `scroll-snap` cho cột Kanban trên mobile, `:has()`, `::backdrop`, `color-mix()`, `position: sticky`, media query |
| Lec 4 – JS/DOM | HTML5 Drag and Drop API, `getBoundingClientRect`, sự kiện `mousedown`/`keydown` để đóng popup |
| Lec 5 – JS nâng cao | Optimistic update, debounce (tìm kiếm, tải lại thống kê), `Promise.all`, `AbortController` |
| Lec 6 – React | Context (Auth, Socket), custom hook (`useSocketEvent`, `useProjectRoom`, `useSocketReconnect`), `memo`, `useMemo`, `useCallback`, `useRef`, URL state (`?task=`), `React.lazy` + `Suspense` (code splitting), combobox có gợi ý (ARIA `aria-activedescendant`) |
| Lec 7 – Web API | REST lồng nhau (`/projects/:id/tasks/:taskId/comments`), 201 + `Location`, 204, 400/401/403/404/409, phân trang theo cursor |
| Lec 8 – Backend | Middleware nạp tài nguyên + kiểm tra quyền, aggregate, `bulkWrite`, TTL index, embedded document, cập nhật mảng con với `arrayFilters`, job nền định kỳ, xoá dây chuyền |
| Lec 9 – Bảo mật | RBAC hai tầng, 404 chống dò tài nguyên, xác thực WebSocket, chống mass assignment, link mời chỉ lưu hash + có hạn + thu hồi được |
| Lec 10 – Triển khai | Nginx proxy WebSocket, graceful shutdown cho cả HTTP và Socket.IO, test trong CI |

---

## 13. Hạn chế và hướng phát triển

- Link mời đã có nhưng phải tự gửi link (Zalo, Messenger...). Bước tiếp theo là gửi email mời (Nodemailer) và nhắc hạn qua email.
- Chưa có đính kèm file (Multer + lưu trữ S3/Cloudinary).
- Trên điện thoại, thẻ chỉ chuyển được xuống **cuối** cột đích (ô "Chuyển sang"), chưa kéo thả chính xác vị trí. Có thể dùng thư viện như `@dnd-kit` hỗ trợ cảm ứng.
- Job nhắc hạn so sánh theo **ngày UTC**; người dùng ở múi giờ khác nhiều có thể nhận nhắc lệch vài giờ.
- Nhiều instance backend cần Redis adapter cho Socket.IO (mục 11); job nhắc hạn đã an toàn khi chạy song song nhờ cập nhật có điều kiện.

## Phụ lục: ảnh giao diện

| | |
|---|---|
| ![Danh sách dự án](images/btl-06-projects.png) | ![Chi tiết công việc + bình luận](images/btl-02-task.png) |
| ![Thành viên & phân quyền](images/btl-03-members.png) | ![Chế độ tối](images/btl-04-dark.png) |
| ![Người đang xem + tiến độ checklist trên thẻ](images/btl-07-presence-checklist.png) | ![Checklist, @nhắc tên, bình luận đã sửa](images/btl-09-checklist-mention.png) |
| ![Trang nhận lời mời](images/btl-08-invite.png) | ![Quản lý link mời](images/btl-11-invite-links.png) |

<img src="images/btl-05-mobile.png" width="260" alt="Bảng Kanban trên điện thoại, vai trò Người xem" /> <img src="images/btl-10-mobile-move.png" width="260" alt="Điện thoại: người đang xem và ô Chuyển sang trên thẻ" />
