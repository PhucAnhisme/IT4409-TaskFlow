# Bài 1: Internet, Web & HTTP

> Tương ứng **Lec 1 – Introduction**. Mục tiêu: hiểu điều gì xảy ra từ lúc gõ URL đến lúc trang hiện ra, vì mọi bài sau đều xây trên nền này.

## 1. Kiến thức cốt lõi

### Internet khác Web như thế nào?

- **Internet** là *hạ tầng mạng vật lý* nối các máy tính với nhau bằng bộ giao thức TCP/IP.
- **Web (World Wide Web)** là *một ứng dụng chạy trên Internet*: các tài liệu siêu văn bản (HTML) liên kết với nhau, truy cập qua trình duyệt bằng giao thức HTTP/HTTPS.
- Email, SSH, FTP và game online cũng chạy trên Internet nhưng **không phải** Web.

Lịch sử cần nhớ: ARPANET (1969) → email (1971) → Tim Berners-Lee phát minh HTML + HTTP (1989) → trình duyệt Mosaic (1993) → Internet chính thức vào Việt Nam ngày 19/11/1997.

### IP và Port

- **IP** là địa chỉ của *máy* (ví dụ `8.8.8.8`).
- **Port** là số hiệu của *dịch vụ* trên máy đó. Một máy chạy được nhiều dịch vụ, mỗi dịch vụ một port.
- Port thường gặp: `80` HTTP, `443` HTTPS, `22` SSH, `27017` MongoDB, `3000` (hay dùng cho Node.js khi dev).

**Trong TaskFlow:** khi chạy bằng Docker, trình duyệt gọi `localhost:8080`. Docker chuyển tới cổng `80` của container Nginx. Nginx gọi tiếp `backend:3000`, còn backend gọi `mongo:27017`.

### Chuyện gì xảy ra khi gõ `https://example.com/tasks`?

1. **DNS lookup**: đổi tên miền thành địa chỉ IP. Trình duyệt hỏi DNS resolver; resolver hỏi lần lượt root server → server `.com` → server của `example.com`.
2. **Kết nối TCP**: bắt tay 3 bước `SYN → SYN-ACK → ACK`. Nếu là HTTPS thì làm thêm **TLS handshake** (xem bài 9).
3. **Gửi HTTP request**: `GET /tasks HTTP/1.1`.
4. **Server xử lý**: trả file tĩnh (static) hoặc chạy code sinh nội dung (dynamic).
5. **Trả HTTP response**: gồm status code, header và body.
6. **Trình duyệt render**: parse HTML thành **DOM**, tải CSS rồi tính layout, chạy JavaScript, cuối cùng vẽ pixel lên màn hình. Trong lúc đó nó tải thêm CSS, JS và ảnh mà HTML yêu cầu.

### Các loại bản ghi DNS

| Bản ghi | Ý nghĩa | Ví dụ |
|---|---|---|
| `A` | tên miền → IPv4 | `hust.edu.vn A 202.191.59.134` |
| `AAAA` | tên miền → IPv6 | |
| `CNAME` | tên miền → tên miền khác | `www.taskflow.vn CNAME taskflow.onrender.com` |
| `MX` | máy chủ nhận mail | |
| `TXT` | dữ liệu xác minh/cấu hình | xác minh quyền sở hữu domain |

Cấu trúc tên miền `soict.hust.edu.vn`: `soict` (subdomain) . `hust` (tên miền cấp 2) . `edu` (lĩnh vực) . `vn` (tên miền quốc gia).

### URI, URL, URN

- **URI** là khái niệm chung: một chuỗi định danh tài nguyên.
- **URL** cho biết tài nguyên *nằm ở đâu*: `https://example.com/tasks?page=2#top`

  ```
  https  ://  example.com  :443  /tasks  ?page=2   #top
  scheme      host         port  path    query     fragment
  ```
- **URN** đặt *tên* cho tài nguyên, không chỉ vị trí: `urn:isbn:0451450523`.

### HTTP: giao thức request/response và *stateless*

**Request** gồm: dòng request, các header, một dòng trống, rồi body (không bắt buộc).

```http
POST /api/tasks HTTP/1.1
Host: localhost:8080
Content-Type: application/json
Authorization: Bearer eyJhbGciOi...

{"title":"Học HTTP","priority":"high"}
```

**Response** gồm: dòng trạng thái, các header, một dòng trống, rồi body.

```http
HTTP/1.1 201 Created
Content-Type: application/json; charset=utf-8
Location: /api/tasks/6b28a98a4128b68507941b68

{"data":{"id":"6b28a98a4128b68507941b68","title":"Học HTTP",...}}
```

**Status code** chia theo chữ số đầu: `1xx` thông tin, `2xx` thành công, `3xx` chuyển hướng, `4xx` lỗi do client, `5xx` lỗi do server.

**Stateless** nghĩa là server *không nhớ* gì về client giữa các request. Muốn "nhớ" người dùng đã đăng nhập thì client phải tự gửi kèm thông tin trong **mọi** request, qua cookie hoặc token. Đây là lý do có cả bài 9 về session, JWT và refresh token.

Các phiên bản HTTP: HTTP/1.1 (1997), HTTP/2 (2015, ghép nhiều request trên một kết nối), HTTP/3 (2022, chạy trên QUIC/UDP).

Header hay gặp trong response: `Content-Type`, `Content-Length`, `Date`, `Location` (dùng khi redirect hoặc 201), `Last-Modified`, `Expires`, `ETag`, `Cache-Control`.

### Hosting và Web server

- **Web server (phần mềm)** nhận HTTP request và trả response. Ví dụ: Nginx, Apache, IIS.
- **Hosting (dịch vụ)** là nơi cung cấp hạ tầng để website "sống": Shared hosting, VPS, Dedicated server, Cloud, hoặc PaaS (Render, Vercel...).

TaskFlow dùng **Nginx** làm web server, có thể chạy trên **VPS** hoặc **PaaS** (xem bài 10).

## 2. Trong TaskFlow

Đường đi của request khi bạn bấm "Thêm công việc":

```
Trình duyệt ──POST /api/tasks──► Nginx :80 ──proxy_pass──► Express :3000 ──► MongoDB :27017
           ◄──201 Created JSON──           ◄──────────────               ◄──
```

| Khái niệm | Xem ở đâu |
|---|---|
| Nginx là web server, phục vụ file tĩnh + chuyển tiếp API | [frontend/nginx/default.conf](../frontend/nginx/default.conf) |
| Status code đúng ngữ nghĩa (201, 204, 400, 401, 404, 409) | [backend/src/controllers/task.controller.js](../backend/src/controllers/task.controller.js), [ApiError.js](../backend/src/utils/ApiError.js) |
| Header `Location` khi tạo mới | `res.status(201).location(...)` trong `task.controller.js` |
| Header `Cache-Control` cho file tĩnh | `location /assets/` trong `default.conf` |
| Stateless: mỗi request mang theo `Authorization: Bearer ...` | [frontend/src/api/client.js](../frontend/src/api/client.js) (request interceptor) |

## 3. Thực hành ngay

1. Chạy project (`docker compose up -d --build`), mở `http://localhost:8080`, nhấn **F12 → Network**.
   - Đăng nhập rồi xem request `login`: method, status, request payload và response header `Set-Cookie`.
   - Bấm vào một request bất kỳ rồi chọn tab **Timing** để xem các giai đoạn: DNS, kết nối, chờ server (TTFB), tải nội dung.
2. Xem toàn bộ request/response "thô" bằng curl:
   ```bash
   curl -v http://localhost:8080/api/health
   ```
   Dòng bắt đầu bằng `>` là request, `<` là response.
3. Tra DNS:
   ```bash
   nslookup hust.edu.vn
   nslookup -type=MX gmail.com
   ```

## 4. Tự kiểm tra

<details><summary>1. Internet và Web khác nhau thế nào? Nêu 2 dịch vụ chạy trên Internet nhưng không phải Web.</summary>

Internet là hạ tầng mạng (TCP/IP), còn Web là một ứng dụng chạy trên nó (HTML + HTTP + trình duyệt). Email (SMTP) và SSH chạy trên Internet nhưng không phải Web.
</details>

<details><summary>2. "HTTP là stateless" nghĩa là gì? Vậy làm sao website biết bạn đã đăng nhập?</summary>

Server không lưu trạng thái của client giữa các request; mỗi request độc lập. Website biết bạn đã đăng nhập nhờ client gửi kèm thông tin xác thực trong mỗi request: cookie chứa session ID, hoặc header `Authorization: Bearer <JWT>`.
</details>

<details><summary>3. 401 và 403 khác nhau thế nào? 404 thì sao?</summary>

401 Unauthorized: *chưa xác thực* (chưa đăng nhập hoặc token sai/hết hạn). 403 Forbidden: *đã biết bạn là ai nhưng bạn không có quyền*. 404 Not Found: tài nguyên không tồn tại. TaskFlow trả 404 (thay vì 403) khi bạn truy cập task của người khác để không tiết lộ là task đó có tồn tại (xem bài 9 – IDOR).
</details>

<details><summary>4. Bản ghi A và CNAME khác nhau thế nào?</summary>

A ánh xạ tên miền sang **địa chỉ IPv4**. CNAME ánh xạ tên miền sang **một tên miền khác** (bí danh). Ví dụ khi deploy lên PaaS, bạn thường tạo CNAME `www` trỏ tới domain mà PaaS cấp.
</details>

<details><summary>5. Liệt kê 6 bước từ khi gõ URL đến khi trang hiện ra.</summary>

DNS lookup → kết nối TCP (và TLS nếu là HTTPS) → gửi HTTP request → server xử lý → trả HTTP response → trình duyệt render (HTML→DOM, CSS→layout, chạy JS, vẽ pixel).
</details>

## 5. Bài tập

1. Dùng tab Network, đếm xem trang `/tasks` gửi bao nhiêu request khi tải lần đầu, và bao nhiêu request khi bạn F5 lần thứ hai (để ý các file `/assets/...` được lấy từ cache).
2. Đăng ký một tên miền miễn phí `.id.vn` (link trong slide Lec 1), sau này dùng nó để trỏ tới bản deploy ở bài 10.
3. Học Git cơ bản (`clone`, `add`, `commit`, `push`) vì bài 10 cần đẩy project lên GitHub.
