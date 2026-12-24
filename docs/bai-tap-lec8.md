# Bài tập Lec 8: API quản lý người dùng + MongoDB Atlas + Postman

> Trong tài liệu này, **`<MSSV>`** là mã số sinh viên của bạn. Ví dụ dùng `20202020` giống slide; khi làm hãy thay bằng MSSV thật.

## 1. Đề bài (trích slide Lec 8) và đáp ứng trong TaskFlow

> Xây dựng Backend bằng JavaScript thực hiện các yêu cầu sau:
> - Kết nối tới MongoDB Atlas
> - Định nghĩa 4 APIs cho thao tác CRUD quản lý thông tin người dùng
> - Kiểm thử với Postman/ThunderClient
>
> Lưu ý thiết lập trong Mongo: tên project là `it4409-<MSSV>`; truy cập qua user-password với user là `<MSSV>`.

| Yêu cầu | Đáp ứng ở đâu |
|---|---|
| Kết nối MongoDB Atlas | biến `MONGO_URI` dạng `mongodb+srv://...` ([backend/.env.example](../backend/.env.example)), kiểm tra bằng `npm run check-db` ([check-db.js](../backend/src/scripts/check-db.js)) |
| 4 API CRUD người dùng | [routes/user.routes.js](../backend/src/routes/user.routes.js) → [controllers/user.controller.js](../backend/src/controllers/user.controller.js) → [services/user.service.js](../backend/src/services/user.service.js) |
| Validate + xử lý lỗi | [validations/user.validation.js](../backend/src/validations/user.validation.js), [middlewares/error.js](../backend/src/middlewares/error.js) |
| Kiểm thử Postman | [postman/TaskFlow.postman_collection.json](../postman/TaskFlow.postman_collection.json): 49 request, 76 assertion tự động (folder 3 là bài Lec 8) |
| Kiểm thử tự động bằng code | [tests/users.test.js](../backend/tests/users.test.js): 10 test |

## 2. Bốn API CRUD

Tất cả đều cần đăng nhập bằng tài khoản **admin** (gửi header `Authorization: Bearer <token>`).

| CRUD | Method & URL | Body / Query | Thành công | Lỗi có thể gặp |
|---|---|---|---|---|
| **C**reate | `POST /api/users` | `{ name, email, password, role? }` | `201` + header `Location` | 400 dữ liệu sai, 409 email trùng |
| **R**ead | `GET /api/users` | `?q=` (tìm theo tên/email), `?role=user\|admin`, `?page=`, `?limit=` | `200 { data: [...], pagination }` | |
| **R**ead | `GET /api/users/:id` | – | `200 { data }` | 400 id sai định dạng, 404 không có |
| **U**pdate | `PATCH /api/users/:id` | một vài trường bất kỳ trong `{ name, email, password, role }` | `200 { data }` | 400, 404, 409 |
| **D**elete | `DELETE /api/users/:id` | – | `204` | 400, 404 |

Lỗi chung cho cả nhóm: **401** khi chưa đăng nhập, **403** khi đã đăng nhập nhưng không phải admin.

Ví dụ:

```http
POST /api/users
Authorization: Bearer eyJhbGciOi...
Content-Type: application/json

{ "name": "Nguyễn Văn A", "email": "a@sis.hust.edu.vn", "password": "matkhau123", "role": "user" }
```

```http
HTTP/1.1 201 Created
Location: /api/users/6b29fe9467cc868b899e7e04

{ "data": { "id": "6b29fe9467cc868b899e7e04", "name": "Nguyễn Văn A", "email": "a@sis.hust.edu.vn",
            "role": "user", "createdAt": "...", "updatedAt": "..." } }
```

### Các quyết định thiết kế (nên trình bày khi bảo vệ bài)

- **Chỉ admin mới được dùng** (RBAC, Lec 9): API này đọc và sửa được thông tin của *mọi* người dùng, nên nếu ai cũng gọi được thì đây là một lỗ hổng nghiêm trọng. Dòng `router.use(requireAuth, requireRole('admin'))` áp dụng cho cả nhóm route.
- **Không bao giờ trả `passwordHash`**: dùng `select: false` và `toJSON` trong [models/User.js](../backend/src/models/User.js). Mật khẩu luôn được băm bằng bcrypt trước khi lưu.
- **PATCH thay vì PUT**: PATCH cập nhật *một phần* (ví dụ chỉ đổi tên). PUT theo đúng chuẩn REST là *thay thế toàn bộ*, bắt client gửi lại mọi trường, kể cả mật khẩu (xem bài 7).
- **Đổi mật khẩu hoặc quyền thì thu hồi mọi phiên đăng nhập** của người đó (refresh token), buộc họ đăng nhập lại.
- **Xoá user thì xoá luôn task và refresh token của họ**, để không còn dữ liệu "mồ côi" trong DB.
- **Admin không thể tự xoá mình hay tự hạ quyền của mình**, để hệ thống không rơi vào tình trạng không còn admin nào.
- **Mã lỗi đúng ngữ nghĩa**: `400` khi id sai định dạng, `404` khi id đúng định dạng nhưng không tồn tại, `409` khi email trùng.

## 3. Bước 1: Tạo MongoDB Atlas theo đúng quy ước đặt tên

Làm theo slide Lec 8 (giao diện Atlas có thể thay đổi đôi chút theo thời gian):

| Bước | Thao tác | Đặt tên |
|---|---|---|
| 1 | Truy cập https://www.mongodb.com/cloud/atlas | |
| 2 | Tạo tài khoản hoặc đăng nhập bằng Gmail | |
| 3 | Tạo **Project** | **`it4409-<MSSV>`**, ví dụ `it4409-20202020` |
| 4 | Tạo **Cluster**: gói **Free**, vùng gần Việt Nam (Hong Kong, Singapore...) | để mặc định `Cluster0` |
| 5 | *Security → Database Access* → **Add New Database User**, xác thực bằng Password | **username = `<MSSV>`**, ví dụ `20202020`, kèm một mật khẩu do bạn tự đặt |
| 6 | *Security → Network Access → IP Access List* → **Add IP Address** | `0.0.0.0/0` (cho phép mọi IP, đủ dùng khi học) |
| 7 | *(Tuỳ chọn)* *Browse Collections → Create Database* | database **`it4409-db`**, collection `users` |
| 8 | *Connect → Drivers* → copy chuỗi kết nối | xem bước 2 bên dưới |

> **Lưu ý bước 7:** ứng dụng **tự tạo** collection `users`, `tasks`, `refreshtokens` khi ghi dữ liệu lần đầu, nên bạn có thể bỏ qua bước này. Nếu đã tự thêm document mẫu như `{ "name": "Nguyễn Văn A", "age": 30 }` vào `users`, hãy xoá nó đi: document đó thiếu `email` và `passwordHash` nên không đăng nhập được.

## 4. Bước 2: Cấu hình chuỗi kết nối

Chuỗi copy từ Atlas có dạng:

```
mongodb+srv://20202020:<db_password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
```

Hãy sửa hai chỗ: thay `<db_password>` bằng mật khẩu ở bước 5, và **thêm tên database `it4409-db` vào sau dấu `/`**:

```
mongodb+srv://20202020:MatKhauCuaBan@cluster0.abcde.mongodb.net/it4409-db?retryWrites=true&w=majority&appName=Cluster0
```

> ⚠️ Nếu mật khẩu chứa ký tự đặc biệt thì phải mã hoá URL: `@` thành `%40`, `#` thành `%23`, `/` thành `%2F`, `:` thành `%3A`. Cách dễ nhất là đặt mật khẩu chỉ gồm chữ và số.
> ⚠️ **Không commit** chuỗi này lên GitHub. File `.env` đã có trong `.gitignore`.

**Chạy dev (npm run dev):** mở `backend/.env`, sửa dòng `MONGO_URI`:

```env
MONGO_URI=mongodb+srv://20202020:MatKhauCuaBan@cluster0.abcde.mongodb.net/it4409-db?retryWrites=true&w=majority&appName=Cluster0
```

**Chạy bằng Docker:** thêm đúng dòng trên vào file `.env` ở **thư mục gốc**, rồi chạy `docker compose up -d`. Backend sẽ dùng Atlas thay cho MongoDB trong Docker. Container `mongo` vẫn chạy nhưng không được dùng tới; bỏ dòng `MONGO_URI` đi là quay lại dùng nó.

**Kiểm tra kết nối:**

```bash
cd backend
npm run check-db
```

Kết quả mong đợi:

```
Đang kết nối: mongodb+srv://20202020:****@cluster0.abcde.mongodb.net/it4409-db?...
✔ Đã kết nối MongoDB (it4409-db)
Host: ac-xxxx-shard-00-01.abcde.mongodb.net
Database: it4409-db
```

Lỗi thường gặp:

| Thông báo | Nguyên nhân |
|---|---|
| `bad auth : authentication failed` | sai user/mật khẩu, hoặc mật khẩu có ký tự đặc biệt chưa mã hoá |
| `Server selection timed out` / `ETIMEOUT` | chưa thêm IP ở *Network Access*, hoặc mạng (wifi trường, công ty) chặn cổng 27017 |
| `querySrv ENOTFOUND` | sai tên cluster (copy lại chuỗi kết nối từ Atlas) |
| `querySrv ECONNREFUSED` / `ETIMEOUT` | Node trên Windows không tra được bản ghi DNS SRV (hay gặp khi bật VPN). Backend **tự thử lại** với DNS 8.8.8.8 và in cảnh báo `⚠ Tra DNS SRV thất bại...`. Muốn chỉ định sẵn thì đặt `DNS_SERVERS=8.8.8.8,1.1.1.1` trong `.env`. **Máy của bạn đang gặp đúng trường hợp này** khi chạy bằng `npm run dev`; chạy trong Docker thì không bị |

## 5. Bước 3: Tạo tài khoản admin

API `/api/users` chỉ admin gọi được, nên cần tạo admin đầu tiên bằng script:

```bash
# Chạy dev (dùng DB trong backend/.env)
cd backend
npm run create-admin -- admin@taskflow.vn Admin12345 "Quản trị viên"

# Chạy bằng Docker
docker compose exec backend node src/scripts/create-admin.js admin@taskflow.vn Admin12345 "Quản trị viên"
```

Nếu email đó đã có tài khoản, script chỉ **nâng quyền** lên admin và giữ nguyên mật khẩu cũ.

> Trên MongoDB trong Docker của máy bạn, tài khoản **`admin@taskflow.vn` / `Admin12345`** đã được tạo sẵn. Khi chuyển sang Atlas thì database mới hoàn toàn trống, bạn cần chạy lại lệnh trên. Nên đổi mật khẩu admin thành mật khẩu của riêng bạn.

## 6. Bước 4: Kiểm thử bằng Postman

1. Mở Postman, bấm **Import** rồi chọn file [postman/TaskFlow.postman_collection.json](../postman/TaskFlow.postman_collection.json).
2. Bấm vào collection, chọn tab **Variables**, kiểm tra các biến:
   - `baseUrl`: dùng `http://localhost:8080/api` khi chạy bằng Docker, `http://localhost:3000/api` khi chạy `npm run dev`.
   - `adminEmail`, `adminPassword`: khớp với tài khoản admin ở bước 3.
3. Bấm **Run** trên collection rồi **Run TaskFlow API**. Postman chạy lần lượt từ trên xuống, tự lưu token và id vào biến, và tự kiểm tra status code.
4. Kết quả mong đợi: **tất cả đều xanh** (49 request, 76 test – gồm cả folder 4 của bài tập lớn).

Nhóm request **"3. Users – Bài tập Lec 8"** là phần chính của bài tập:

```
Người dùng thường gọi API users (403)   ← chứng minh phân quyền
Đăng nhập admin                          ← lưu adminToken
[C] Tạo người dùng – POST /users         ← lưu userId
[C] Tạo người dùng – dữ liệu sai (400)
[R] Danh sách người dùng – GET /users
[R] Xem một người dùng – GET /users/:id
[U] Cập nhật người dùng – PATCH /users/:id
[D] Xoá người dùng – DELETE /users/:id
[R] Xem người dùng đã xoá (404)
```

**Dùng Thunder Client** (extension của VS Code): vào tab *Collections → menu ≡ → Import*, chọn cùng file trên. Thunder Client đọc được định dạng Postman.

**Chạy từ dòng lệnh** (tuỳ chọn):

```bash
npx newman run postman/TaskFlow.postman_collection.json
```

## 7. Checklist trước khi nộp

- [ ] Project trên Atlas tên **`it4409-<MSSV>`**
- [ ] Database user là **`<MSSV>`**
- [ ] `npm run check-db` in ra host `...mongodb.net` (đang dùng Atlas, không phải localhost)
- [ ] Đã tạo admin trên Atlas và Postman Runner chạy **xanh toàn bộ**
- [ ] Chụp màn hình để nộp:
  1. Trang Atlas thấy tên project `it4409-<MSSV>` và cluster
  2. *Database Access* thấy user `<MSSV>`
  3. *Browse Collections* thấy collection `users` có dữ liệu
  4. Kết quả Postman Runner
  5. Từng request C, R, U, D với status code tương ứng 201, 200, 200, 204
- [ ] File `.env` **không** nằm trong bài nộp hay trên GitHub
- [ ] Chạy `npm test`: 81 test qua (cần MongoDB local đang chạy)
