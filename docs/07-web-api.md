# Bài 7: Web API

> Tương ứng **Lec 7 – Web API**. Đây là "hợp đồng" giữa frontend và backend: frontend **gọi** API ([frontend/src/api/](../frontend/src/api/)), backend **cung cấp** API ([backend/src/routes/](../backend/src/routes/)).

## 1. Kiến thức cốt lõi

### API là gì?

API (Application Programming Interface) là tập quy tắc để các phần mềm nói chuyện với nhau. Ví dụ quen thuộc là người phục vụ nhà hàng: bạn (client) gọi món với người phục vụ (API), người phục vụ báo bếp (server) rồi mang món ra.

Lợi ích: **tách module** (frontend và backend phát triển độc lập), **kiểm soát truy cập** (chỉ lộ ra những gì cần), **tích hợp** (web, mobile, đối tác dùng chung một API).

Các loại: Web API (HTTP, phổ biến nhất), Library API (DOM API, Node API), OS API, API bên thứ ba (Google Maps, VNPay, Momo, OpenAI), API nội bộ.

Bốn thành phần của một Web API request: **URL** (tài nguyên nào), **Method** (làm gì), **Headers** (metadata: định dạng, xác thực), **Body** (dữ liệu gửi đi).

### JSON

```json
{
  "id": "6b28a98a4128b68507941b68",
  "title": "Học REST",
  "done": false,
  "tags": ["web", "api"],
  "dueDate": "2026-12-31T00:00:00.000Z",
  "owner": { "name": "An", "city": "Hà Nội" }
}
```

- Hai cấu trúc: **object** `{ "key": value }` (key luôn là chuỗi trong nháy kép) và **array** `[ ... ]`.
- Kiểu được hỗ trợ: string, number, boolean, null, object, array.
- **Không** hỗ trợ: `Date` (phải chuyển thành chuỗi ISO), `undefined`, hàm, `NaN`, RegExp, dữ liệu nhị phân. Không có comment.
- `JSON.stringify(obj)` đổi object thành chuỗi; `JSON.parse(str)` đổi chuỗi thành object.
- Ngày tháng: server gửi `"2026-12-31T00:00:00.000Z"`, client phải tự `new Date(str)` (xem [utils/format.js](../frontend/src/utils/format.js)).

### REST

REST là bộ nguyên tắc thiết kế API: client–server tách biệt, **stateless**, cacheable, giao diện đồng nhất, phân lớp.

**Đặt tên tài nguyên:**
- Dùng **danh từ số nhiều**: `/tasks`, `/users/10/orders`. Không dùng động từ như `/getTasks` hay `/createTask`.
- Chữ thường, nối bằng gạch ngang: `/user-profiles`. Không có dấu `/` ở cuối.
- **Path parameter** để định danh *một* tài nguyên: `/tasks/123`.
- **Query parameter** để lọc, sắp xếp, phân trang: `/tasks?status=done&sort=dueDate&page=2&limit=10`.

**CRUD và HTTP method:**

| Thao tác | Method | Ví dụ | Status thành công |
|---|---|---|---|
| Create | `POST` | `POST /tasks` | **201 Created** (+ header `Location`) |
| Read | `GET` | `GET /tasks`, `GET /tasks/5` | 200 OK |
| Update toàn bộ | `PUT` | `PUT /tasks/5` | 200 |
| Update một phần | `PATCH` | `PATCH /tasks/5` | 200 |
| Delete | `DELETE` | `DELETE /tasks/5` | **204 No Content** |

**Status code hay dùng:**

| Code | Khi nào |
|---|---|
| 200 / 201 / 204 | thành công / đã tạo / thành công nhưng không có body |
| 301 / 302 / 304 | chuyển hướng vĩnh viễn / tạm thời / dùng bản cache |
| 400 Bad Request | dữ liệu gửi lên sai |
| 401 Unauthorized | chưa đăng nhập hoặc token sai/hết hạn |
| 403 Forbidden | đã đăng nhập nhưng không đủ quyền |
| 404 Not Found | không có tài nguyên |
| 409 Conflict | trùng dữ liệu (email đã tồn tại) |
| 429 Too Many Requests | vượt giới hạn tần suất |
| 500 / 502 / 503 / 504 | lỗi server / gateway nhận phản hồi lỗi / quá tải / gateway chờ quá lâu |

### CORS

**Origin** = protocol + domain + port. `http://localhost:5173` và `http://localhost:3000` là **hai origin khác nhau** (khác port).

Trình duyệt áp dụng **Same-Origin Policy**: JS của trang A **không đọc được** response từ origin B, trừ khi B cho phép bằng header CORS.

- **Simple request** (GET/POST/HEAD, chỉ dùng header đơn giản, Content-Type là `text/plain`, `multipart/form-data` hoặc `application/x-www-form-urlencoded`): trình duyệt gửi ngay.
- **Non-simple request** (PUT/PATCH/DELETE, gửi JSON, có header `Authorization`...): trình duyệt gửi trước một request **preflight** `OPTIONS` để hỏi xin phép:

```http
OPTIONS /api/tasks/5 HTTP/1.1
Origin: http://localhost:5173
Access-Control-Request-Method: PATCH
Access-Control-Request-Headers: authorization, content-type

HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization,content-type
Access-Control-Allow-Credentials: true
```

> CORS do **trình duyệt** thực thi để bảo vệ người dùng. Postman hay curl không bị CORS chặn. Lỗi CORS phải sửa ở **server**, không sửa ở frontend.

**TaskFlow né CORS hoàn toàn** bằng cách cho frontend và API **cùng origin**: khi dev thì Vite proxy `/api` sang backend ([vite.config.js](../frontend/vite.config.js)); khi production thì Nginx proxy ([nginx/default.conf](../frontend/nginx/default.conf)). Backend vẫn cấu hình `cors()` trong [app.js](../backend/src/app.js) cho trường hợp bạn deploy frontend và API ở hai domain khác nhau.

### Fetch và Axios

```js
// Fetch (có sẵn trong trình duyệt)
const res = await fetch('/api/tasks', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify({ title: 'Học API' }),
});
if (!res.ok) throw new Error(`HTTP ${res.status}`); // ⚠ fetch KHÔNG reject khi gặp 404/500!
const data = await res.json();                       // bước 2: đọc body

// Axios (thư viện)
const { data } = await api.post('/tasks', { title: 'Học API' }); // tự stringify, tự parse, 4xx/5xx => throw
```

| | Fetch | Axios |
|---|---|---|
| Cài đặt | có sẵn | `npm install axios` |
| JSON | tự gọi `JSON.stringify` và `res.json()` | tự động |
| Lỗi HTTP 4xx/5xx | **không** throw, phải tự kiểm tra `res.ok` | throw, lỗi nằm ở `error.response` |
| Timeout | không có sẵn (dùng `AbortController` hoặc `Promise.race`) | `timeout: 10000` |
| Interceptor | không | có |

**Huỷ request** bằng `AbortController` (dùng được với cả hai):

```js
const controller = new AbortController();
api.get('/tasks', { signal: controller.signal });
controller.abort(); // request bị huỷ, Promise reject với lỗi "canceled"
```

**Axios instance và interceptor** (xem [api/client.js](../frontend/src/api/client.js)):
- **Instance**: cấu hình `baseURL`, `timeout`, `withCredentials` **một lần** cho cả app.
- **Request interceptor**: tự gắn `Authorization: Bearer <token>` vào mọi request.
- **Response interceptor**: gặp `401 TOKEN_EXPIRED` thì tự gọi `/auth/refresh`, rồi **gửi lại** request ban đầu. Người dùng không hề biết token vừa hết hạn.

**Retry:** với lỗi `503` hoặc `429` có thể thử lại sau một khoảng chờ tăng dần (exponential backoff). Không retry với 4xx khác vì gửi lại vẫn sai.

## 2. API của TaskFlow

Mọi response thành công có dạng `{ data, pagination? }`. Response lỗi có dạng `{ success: false, error: { message, code?, details? } }`.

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

Nhóm `/api/users` là bài tập Lec 8, xem [bai-tap-lec8.md](bai-tap-lec8.md). Bộ request Postman có sẵn ở [postman/](../postman/TaskFlow.postman_collection.json).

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

## 3. Thực hành: gọi API bằng curl / Postman

```bash
# Đăng ký và lấy access token
curl -s -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","email":"test@example.com","password":"matkhau123"}'

# Gán token vào biến (copy từ kết quả trên)
TOKEN=eyJhbGciOi...

curl -s http://localhost:8080/api/tasks -H "Authorization: Bearer $TOKEN"
curl -s -X POST http://localhost:8080/api/tasks -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"title":"Học REST","priority":"high"}'
curl -s "http://localhost:8080/api/tasks?status=todo&sort=dueDate&page=1&limit=5" -H "Authorization: Bearer $TOKEN"
curl -s -i -X DELETE http://localhost:8080/api/tasks/<id> -H "Authorization: Bearer $TOKEN"   # để ý HTTP/1.1 204
```

Trong Postman hoặc Thunder Client (extension của VS Code), tạo collection với biến `{{token}}` để khỏi copy lại nhiều lần.

## 4. Tự kiểm tra

<details><summary>1. Path parameter và query parameter dùng khi nào? <code>/products/category/phone</code> có RESTful không?</summary>

Path parameter để **định danh** một tài nguyên cụ thể (`/products/42`). Query parameter để **lọc, sắp xếp, phân trang** (`/products?category=phone`). `/products/category/phone` không RESTful vì "category/phone" là bộ lọc chứ không phải định danh tài nguyên.
</details>

<details><summary>2. PUT và PATCH khác nhau thế nào? TaskFlow dùng cái nào, vì sao?</summary>

PUT **thay thế toàn bộ** tài nguyên (thiếu trường nào là mất trường đó). PATCH **cập nhật một phần**. TaskFlow dùng PATCH vì thường chỉ đổi một trường (ví dụ tick hoàn thành chỉ gửi `{status: 'done'}`).
</details>

<details><summary>3. fetch('/api/x') nhận về 500. Promise resolve hay reject?</summary>

**Resolve.** fetch chỉ reject khi lỗi mạng (không kết nối được, bị huỷ). Phải kiểm tra `res.ok` (đúng khi status trong khoảng 200–299) để tự ném lỗi. Axios thì reject với mọi status ngoài khoảng 2xx.
</details>

<details><summary>4. Vì sao request PATCH gửi JSON từ localhost:5173 tới localhost:3000 lại sinh ra request OPTIONS?</summary>

Hai origin khác nhau (khác port), và request không "simple" (method PATCH, Content-Type JSON, có header Authorization), nên trình duyệt gửi **preflight OPTIONS** để hỏi server có cho phép không trước khi gửi request thật.
</details>

<details><summary>5. Promise.all([getUsers(), getPosts()]) mất bao lâu nếu hai request lần lượt mất 300ms và 500ms?</summary>

Khoảng **500ms** (bằng request chậm nhất) vì chạy song song. Nếu `await` lần lượt từng cái thì mất khoảng 800ms.
</details>

## 5. Bài tập

1. Thêm endpoint `GET /api/tags` trả về danh sách tag (không trùng) của người dùng kèm số lần dùng. Gợi ý: Mongoose `aggregate` với `$unwind` và `$group`. Viết test cho nó trong [api.test.js](../backend/tests/api.test.js).
2. Thêm vào `TaskFilters` một dropdown lọc theo tag, gửi `?tag=web` lên server, và xử lý query đó trong `task.service.js`.
3. **Bài tập gốc của Lec 7:** viết một trang HTML + JS thuần (không React) làm CRUD với `https://jsonplaceholder.typicode.com/users`: bảng danh sách, form thêm, sửa, xoá, tìm kiếm theo tên. Dùng async/await và xử lý lỗi.
