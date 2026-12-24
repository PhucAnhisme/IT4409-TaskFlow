# Học lại môn Lập trình Web qua project TaskFlow

Bộ tài liệu này đi lại **toàn bộ 10 bài giảng** của môn. Mỗi bài có 4 phần:

1. **Kiến thức cốt lõi**: giải thích lại ngắn gọn, có ví dụ.
2. **Trong TaskFlow**: chỉ ra *chính xác file nào, dòng code nào* áp dụng kiến thức đó.
3. **Tự kiểm tra**: câu hỏi kiểu thi, có đáp án (bấm để mở).
4. **Bài tập**: mở rộng chính project này.

| # | Bài | Nội dung chính | Phần tương ứng trong project |
|---|-----|----------------|------------------------------|
| 1 | [Internet, Web & HTTP](01-internet-http.md) | DNS, TCP, HTTP request/response, status code, hosting | Toàn bộ luồng request trình duyệt → Nginx → API |
| 2 | [HTML](02-html.md) | Cấu trúc tài liệu, form, semantic HTML, SEO | `frontend/index.html`, các component JSX |
| 3 | [CSS](03-css.md) | Selector, box model, Flexbox, Grid, responsive | `frontend/src/styles/global.css` |
| 4 | [JavaScript](04-javascript.md) | Biến, kiểu dữ liệu, hàm, closure, array, DOM, event | Khắp frontend & backend |
| 5 | [JavaScript nâng cao](05-js-nang-cao.md) | Form, debounce, event loop, Promise, async/await | `useDebounce`, `api/client.js`, `TasksPage` |
| 6 | [React](06-react.md) | SPA, Virtual DOM, props, state, hooks, router, context | `frontend/src/**` |
| 7 | [Web API](07-web-api.md) | JSON, REST, status code, CORS, Fetch/Axios | `backend/src/routes`, `frontend/src/api` |
| 8 | [Backend](08-backend.md) | Node.js, npm, Express, middleware, MVC, MongoDB | `backend/src/**` |
| 9 | [Bảo mật Web](09-bao-mat.md) | XSS, CSRF, injection, bcrypt, JWT, IDOR, HTTPS | `middlewares/`, `auth.service.js`, `nginx/` |
| 10 | [Triển khai](10-trien-khai.md) | Docker, Compose, CI/CD, Nginx, PaaS, monitoring | `Dockerfile`, `docker-compose.yml`, `.github/workflows` |

📄 **Báo cáo bài tập lớn (Website quản lý công việc nhóm):** [bao-cao-btl.md](bao-cao-btl.md)

📝 **Bài tập nộp Lec 8:** [API quản lý người dùng + MongoDB Atlas + Postman](bai-tap-lec8.md) (hướng dẫn đặt tên theo MSSV, checklist nộp bài).

## Lộ trình học gợi ý (2 tuần, mỗi ngày 2 đến 3 giờ)

| Ngày | Việc cần làm |
|------|--------------|
| 1 | Đọc bài 1. Chạy project bằng Docker (xem [README gốc](../README.md)). Mở DevTools → tab Network, quan sát các request. |
| 2 | Bài 2 + 3. Đọc `index.html`, `Layout.jsx`, `global.css`. Làm bài tập CSS. |
| 3–4 | Bài 4 + 5. Làm các bài tập JavaScript thuần (chưa dùng React) ở cuối mỗi bài. |
| 5–7 | Bài 6. Đọc frontend theo thứ tự: `main.jsx` → `App.jsx` → `context/` → `pages/TasksPage.jsx`. Làm bài tập thêm tính năng. |
| 8 | Bài 7. Gọi thử API bằng Postman/Thunder Client/curl. |
| 9–10 | Bài 8. Đọc backend theo đường đi của 1 request: `app.js` → `routes` → `middlewares` → `controllers` → `services` → `models`. Chạy test. |
| 11–12 | Bài 9. Thử tự "tấn công" project (các lệnh có sẵn trong bài) và xem nó bị chặn thế nào. |
| 13–14 | Bài 10. Đẩy code lên GitHub, xem CI chạy, deploy lên Render/VPS. |

> **Cách học hiệu quả nhất:** đọc lý thuyết xong thì **mở file code tương ứng**, đọc comment trong code (comment đều ghi `Lec X` để bạn biết đang áp dụng bài nào), rồi **tự sửa thử** một chỗ và xem điều gì xảy ra. Có test tự động (`npm test`) nên sửa hỏng sẽ biết ngay.

## Bản đồ tổng thể

```
                        ┌──────────────── Docker Compose (Lec 10) ────────────────┐
 Trình duyệt            │                                                          │
 (React SPA, Lec 2–6)   │  ┌────────────┐   /api/*   ┌──────────────┐    ┌───────┐ │
 ── HTTP (Lec 1, 7) ───►│  │   Nginx    │──────────►│  Express API │───►│MongoDB│ │
                        │  │ (Lec 10)   │           │  (Lec 8, 9)  │    │(Lec 8)│ │
                        │  │ file tĩnh  │◄──────────│ JWT, bcrypt  │◄───│       │ │
                        │  └────────────┘   JSON    └──────────────┘    └───────┘ │
                        └──────────────────────────────────────────────────────────┘
```
