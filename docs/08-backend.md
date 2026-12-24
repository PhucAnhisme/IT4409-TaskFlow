# Bài 8: Backend với Node.js, Express, MongoDB

> Tương ứng **Lec 8 – Backend**. Toàn bộ code nằm trong [backend/](../backend/). Bài này đi theo đường đi của **một request** qua từng lớp.

## 1. Vì sao cần backend?

Frontend chạy trên máy người dùng, ai cũng xem và sửa được code. Vì vậy frontend **không thể**:
- truy cập database trực tiếp (lộ mật khẩu DB),
- giữ bí mật (secret key, logic tính tiền),
- tự quyết định quyền của người dùng.

Backend làm những việc đó: lưu trữ dữ liệu, chạy **business logic**, xác thực và phân quyền, rồi trả về JSON.

```
Frontend ──HTTP request──► Backend (Node/Express) ──query──► Database (MongoDB)
         ◄──JSON response──                        ◄─result──
```

## 2. Node.js và npm

### Node.js

Node.js là **môi trường chạy JavaScript ngoài trình duyệt**, gồm hai phần chính:
- **V8**: engine của Chrome, biên dịch JS thành mã máy.
- **libuv**: thư viện C lo các tác vụ I/O bất đồng bộ (file, mạng) và cung cấp **event loop**.

**Đơn luồng + non-blocking I/O:** code JS chạy trên một luồng chính. Các việc I/O chậm (đọc file, truy vấn DB, gọi mạng) được giao cho libuv/hệ điều hành; xong việc thì callback hoặc Promise được đưa lại vào event loop. Nhờ đó một tiến trình Node xử lý được hàng nghìn kết nối đồng thời mà không cần mỗi kết nối một thread.

> ⚠️ Hệ quả: **đừng chạy tác vụ CPU nặng** (ví dụ vòng lặp tính toán hàng tỷ lần) trên luồng chính vì cả server sẽ đứng. Đó cũng là lý do `bcrypt` có bản bất đồng bộ (`bcrypt.hash` trả Promise và chạy trong thread pool).

Node không có `window` hay `document` (không có DOM). Thay vào đó có `globalThis`, `process` (`process.env`, `process.exit`), và các module có sẵn như `fs`, `path`, `crypto`, `http`.

### ES Modules

```js
// package.json: "type": "module"
export function sum(a, b) { return a + b; }       // math.js
import { sum } from './math.js';                  // app.js – phải ghi rõ đuôi .js
import express from 'express';                    // default import
```

### npm, package.json, node_modules

| Lệnh | Tác dụng |
|---|---|
| `npm init -y` | tạo `package.json` |
| `npm install express` | cài vào `dependencies` (cần khi chạy thật) |
| `npm install -D nodemon` | cài vào `devDependencies` (chỉ cần khi phát triển: nodemon, test, eslint) |
| `npm ci` | cài **đúng** phiên bản trong `package-lock.json` (dùng trong CI và Docker) |
| `npm run dev` | chạy script `dev` trong `package.json` |

**Semantic Versioning** `MAJOR.MINOR.PATCH`, ví dụ `4.18.2`: MAJOR có thay đổi phá vỡ tương thích, MINOR thêm tính năng, PATCH sửa lỗi.
- `^4.18.2` cho phép cập nhật MINOR và PATCH (`4.x.x`).
- `~4.18.2` chỉ cho phép cập nhật PATCH (`4.18.x`).

`node_modules/` chứa mọi thư viện kèm thư viện con của chúng. **Không commit** thư mục này (đã có trong `.gitignore`); ai clone về chỉ cần `npm install`.

## 3. Express

Express là web framework tối giản chạy trên Node: lo **routing**, **middleware**, `req` và `res`.

```js
import express from 'express';
const app = express();
app.use(express.json());                       // middleware parse JSON body

app.get('/api/users/:id', (req, res) => {      // app.METHOD(PATH, HANDLER)
  req.params.id;    // /users/123        -> "123"
  req.query.page;   // ?page=2           -> "2"
  req.body.name;    // body JSON         -> cần express.json()
  res.status(200).json({ data: ... });
});

app.listen(3000);
```

### Middleware: các trạm kiểm soát

Middleware là hàm `(req, res, next)` mà request phải đi qua **theo thứ tự khai báo**. Mỗi middleware hoặc gọi `next()` để chuyển tiếp, hoặc tự trả response để dừng chuỗi.

```js
function logger(req, res, next) {
  console.log(req.method, req.url);
  next();          // quên next() => request bị "treo" mãi mãi
}
```

**Error-handling middleware** có **4 tham số** `(err, req, res, next)` và luôn đặt **cuối cùng**. Mọi lỗi đều đổ về đây. Với **Express 5**, lỗi trong hàm `async` (Promise bị reject) tự động được chuyển tới đây nên không cần `try/catch` trong mọi controller.

### Kiến trúc nhiều lớp (MVC + Service)

| Lớp | Trách nhiệm | KHÔNG được làm |
|---|---|---|
| **Route** | ánh xạ URL + method → middleware + controller | logic |
| **Middleware** | xác thực, validate, log, giới hạn tần suất | |
| **Controller** | đọc `req`, gọi service, chọn status code, trả `res` | business logic, query DB |
| **Service** | business logic | biết về `req` / `res` |
| **Model** | schema, truy cập DB | |

Controller "mỏng", service "dày". Lợi ích: dễ test, dễ thay đổi, và dùng lại được logic (ví dụ một service dùng chung cho cả REST API lẫn cron job).

### Biến môi trường

Cấu hình (port, chuỗi kết nối DB, secret) **không được hard-code**. Giá trị đặt trong file `.env` (không commit) hoặc biến môi trường của Docker/PaaS, rồi đọc qua `process.env`. Xem [config/env.js](../backend/src/config/env.js) và [.env.example](../backend/.env.example).

## 4. MongoDB và Mongoose

### SQL và NoSQL

| | SQL (MySQL, PostgreSQL) | NoSQL (MongoDB) |
|---|---|---|
| Lưu dưới dạng | bảng, hàng, cột | **document** (giống JSON, lưu ở dạng nhị phân BSON) |
| Schema | cố định | linh hoạt |
| Hợp với | dữ liệu quan hệ phức tạp, giao dịch | dữ liệu đa dạng, thay đổi nhanh, khối lượng lớn |

Thuật ngữ MongoDB: **database** chứa các **collection** (tương đương bảng), collection chứa các **document** (tương đương hàng). Mỗi document có `_id` kiểu ObjectId (24 ký tự hex).

### Mongoose (ODM)

Mongoose thêm **schema, validation, model** cho MongoDB:

```js
const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  status: { type: String, enum: ['todo', 'doing', 'done'], default: 'todo' },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });                          // tự thêm createdAt, updatedAt

const Task = mongoose.model('Task', taskSchema);   // collection "tasks"

await Task.create({ title: 'A', owner: userId });                    // Create
await Task.find({ owner: userId, status: 'done' }).sort({ createdAt: -1 }).skip(10).limit(10);  // Read
await Task.findById(id);
await Task.findOneAndUpdate({ _id: id, owner }, { status: 'done' }, { returnDocument: 'after' }); // Update
await Task.findOneAndDelete({ _id: id, owner });                     // Delete
await Task.countDocuments({ owner });
```

- **Index** giúp truy vấn nhanh: `taskSchema.index({ owner: 1, status: 1, createdAt: -1 })`.
- **toJSON transform**: đổi `_id` thành `id`, bỏ `__v` và các trường nhạy cảm trước khi trả cho client.
- `select: false` (dùng cho `passwordHash`): mặc định không lấy trường này ra.

## 5. Theo dấu một request: `POST /api/tasks`

```
app.js
 ├─ helmet()            thêm security header
 ├─ cors()              kiểm tra origin
 ├─ morgan()            ghi log request
 ├─ express.json()      parse body -> req.body
 ├─ cookieParser()      parse cookie -> req.cookies
 ├─ sanitizeBody        xoá key "$..." (chống NoSQL injection)
 └─ /api/tasks ─► routes/task.routes.js
                   ├─ requireAuth                     middlewares/auth.js: kiểm tra JWT -> req.user
                   ├─ validate({ body: createTaskSchema })  middlewares/validate.js: Zod -> req.valid.body
                   └─ tasks.create                    controllers/task.controller.js
                        └─ taskService.createTask()  services/task.service.js
                             └─ Task.create()        models/Task.js -> MongoDB
                        ◄─ res.status(201).location(...).json({ data })
 (lỗi ở bất kỳ bước nào) ─► errorHandler            middlewares/error.js -> { success:false, error }
```

Hãy mở lần lượt từng file trên và đọc theo đúng thứ tự này.

| Thư mục | Vai trò |
|---|---|
| [src/config/](../backend/src/config/) | đọc biến môi trường, kết nối DB |
| [src/routes/](../backend/src/routes/) | định nghĩa endpoint |
| [src/middlewares/](../backend/src/middlewares/) | auth, validate, sanitize, bảo mật, xử lý lỗi |
| [src/validations/](../backend/src/validations/) | schema Zod cho input |
| [src/controllers/](../backend/src/controllers/) | xử lý request/response |
| [src/services/](../backend/src/services/) | business logic |
| [src/models/](../backend/src/models/) | schema Mongoose |
| [src/utils/](../backend/src/utils/) | hàm tiện ích (ApiError, token, regex) |
| [src/app.js](../backend/src/app.js) / [src/server.js](../backend/src/server.js) | khởi tạo app / kết nối DB + listen + graceful shutdown |
| [src/scripts/](../backend/src/scripts/) | `create-admin` (tạo admin đầu tiên), `check-db` (kiểm tra kết nối DB/Atlas) |
| [tests/](../backend/tests/) | 81 test tự động (API + realtime) |

> Tách `app.js` và `server.js` để test có thể import `app` mà không mở cổng mạng (supertest tự lo việc đó).

## 6. Chạy backend ở chế độ dev

```bash
# 1. Chạy MongoDB bằng Docker (hoặc dùng MongoDB Atlas – xem bên dưới)
docker run -d --name taskflow-mongo -p 27017:27017 mongo:8

# 2. Cài đặt và chạy
cd backend
cp .env.example .env        # rồi sửa JWT_ACCESS_SECRET
npm install
npm run dev                 # nodemon: sửa code là server tự khởi động lại
npm test                    # chạy 81 test
```

**Dùng MongoDB Atlas (cloud, miễn phí):** tạo tài khoản → tạo Project → tạo Cluster gói Free → tạo user/password cho database → *Network Access* thêm IP (khi học có thể dùng `0.0.0.0/0`) → *Connect → Drivers* để lấy chuỗi `mongodb+srv://...` → dán vào `MONGO_URI` trong `.env`. Dùng **MongoDB Compass** (giao diện đồ hoạ) để xem dữ liệu.

## 7. Tự kiểm tra

<details><summary>1. Node.js đơn luồng thì làm sao phục vụ hàng nghìn người cùng lúc?</summary>

Nhờ **non-blocking I/O + event loop**: luồng chính chỉ chạy phần JS ngắn gọn; các việc chờ (DB, mạng, file) được giao cho libuv/OS, xong thì callback được xếp hàng vào event loop. Trong lúc chờ, luồng chính phục vụ request khác.
</details>

<details><summary>2. dependencies và devDependencies khác nhau thế nào? Cho ví dụ trong TaskFlow.</summary>

`dependencies` cần khi chạy production (express, mongoose, bcrypt...). `devDependencies` chỉ cần khi phát triển hoặc test (nodemon, supertest). Dockerfile chạy `npm ci --omit=dev` để image không chứa devDependencies.
</details>

<details><summary>3. Middleware quên gọi next() thì chuyện gì xảy ra?</summary>

Request bị "treo": không đi tiếp tới handler, cũng không có response, client chờ đến khi timeout.
</details>

<details><summary>4. Vì sao controller không nên chứa business logic hay query DB trực tiếp?</summary>

Để mỗi lớp có một trách nhiệm (dễ đọc, dễ test), dùng lại được logic ở nơi khác, và thay đổi DB/ORM không ảnh hưởng controller. Controller chỉ "phiên dịch" giữa HTTP và service.
</details>

<details><summary>5. Vì sao route GET /stats phải khai báo trước GET /:id?</summary>

Express so khớp route theo thứ tự. Nếu `/:id` đứng trước thì `/stats` khớp với `/:id` (id = "stats") và bị validate thành "ID không hợp lệ".
</details>

<details><summary>6. ^5.3.0 cho phép cài phiên bản nào: 5.4.1? 6.0.0? 5.3.7?</summary>

`^` cho phép MINOR và PATCH trong cùng MAJOR: **5.4.1 có, 5.3.7 có, 6.0.0 không**.
</details>

## 8. Bài tập

1. **Bài tập gốc Lec 8:** đã có trong TaskFlow (API `/api/users` + Atlas + Postman). Xem hướng dẫn làm và nộp tại [bai-tap-lec8.md](bai-tap-lec8.md). Để luyện thêm, hãy thử tự viết lại API này từ đầu trong một project trống, không nhìn code, rồi so sánh.
2. Thêm trường `completedAt` cho Task: tự gán `new Date()` khi status chuyển sang `done` và gán `null` khi chuyển ngược lại. Làm việc này ở **service**, không phải controller. Viết test.
3. Thêm endpoint `PATCH /api/auth/me` cho phép đổi tên, và `POST /api/auth/change-password` (yêu cầu mật khẩu cũ). Nhớ thu hồi mọi refresh token sau khi đổi mật khẩu.
4. Thêm một route chỉ dành cho admin `GET /api/admin/users` dùng `requireRole('admin')` có sẵn trong [middlewares/auth.js](../backend/src/middlewares/auth.js).
