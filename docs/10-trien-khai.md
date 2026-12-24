# Bài 10: Triển khai (Deployment) và DevOps

> Tương ứng **Lec 10 – Deployment**. Code chạy trên máy bạn mới là một nửa công việc. Bài này đưa TaskFlow lên **production**: Docker → Docker Compose → CI/CD với GitHub Actions → server/PaaS → giám sát.

## 1. Tư duy DevOps

DevOps = **Văn hoá** (*you build it, you run it*: dev cũng chịu trách nhiệm khi chạy thật) + **Tự động hoá** (build, test, deploy bằng pipeline) + **Phản hồi** (log, metric, cảnh báo từ production quay về để cải thiện).

DevOps **không phải** là một công cụ (Docker, Kubernetes), cũng không chỉ là CI/CD hay một chức danh. Đó là **cách cả team làm việc**.

Luồng chuẩn:

```
git push ─► CI (build + test) ─► Docker image ─► Registry ─► Server pull & run ─► Monitoring ─► feedback
```

## 2. Docker

### Vấn đề "máy tôi chạy được mà!"

Máy dev và server khác nhau đủ thứ: hệ điều hành, phiên bản Node, thư viện hệ thống, biến môi trường. Docker giải quyết bằng cách **đóng gói ứng dụng cùng toàn bộ môi trường chạy**.

| Khái niệm | Ý nghĩa | Ví dụ |
|---|---|---|
| **Image** | bản thiết kế, bất biến (code + runtime + thư viện) | `taskflow-backend:local` |
| **Container** | một **tiến trình đang chạy** từ image | `taskflow-backend-1` |
| **Registry** | kho chứa image | Docker Hub, GitHub Container Registry (GHCR) |

| | Docker container | Máy ảo (VM) |
|---|---|---|
| Ảo hoá | mức ứng dụng, **dùng chung kernel** của host | mức phần cứng, mỗi VM có OS riêng |
| Khởi động | vài giây | vài phút |
| Tài nguyên | nhẹ | nặng |

### Dockerfile

Đọc [backend/Dockerfile](../backend/Dockerfile):

```dockerfile
FROM node:24-alpine           # base image: OS + runtime. Ghi phiên bản cụ thể, tránh "latest"
WORKDIR /app
COPY package*.json ./         # ① copy file khai báo dependency trước
RUN npm ci --omit=dev         # ② cài dependency (layer này được CACHE)
COPY src ./src                # ③ rồi mới copy code (hay thay đổi)
USER node                     # không chạy bằng root
HEALTHCHECK CMD wget -qO- http://localhost:3000/api/health || exit 1
CMD ["node", "src/server.js"]
```

**Layer cache:** mỗi lệnh tạo ra một layer. Khi build lại, Docker dùng lại cache cho tới layer **đầu tiên có thay đổi**. Đặt bước ít thay đổi (cài dependency) **trước** bước hay thay đổi (copy code), nhờ vậy sửa code chỉ mất vài giây để build lại.

**Multi-stage build:** đọc [frontend/Dockerfile](../frontend/Dockerfile). Stage 1 dùng Node để `npm run build` ra file tĩnh. Stage 2 **chỉ** copy thư mục `dist/` sang image Nginx. Image cuối không chứa Node, `node_modules` hay mã nguồn, nên nhỏ và an toàn hơn.

`.dockerignore` (giống `.gitignore`) loại `node_modules`, `.env` và `tests` khỏi image. **Secret không bao giờ được nằm trong image.**

### Docker Compose

Định nghĩa **nhiều container** trong một file YAML, khởi động cả hệ thống bằng một lệnh. Đọc [docker-compose.yml](../docker-compose.yml):

| Khái niệm | Trong TaskFlow |
|---|---|
| **Network** | 3 service chung một mạng ảo; gọi nhau bằng **tên service**: `mongodb://mongo:27017`, `proxy_pass http://backend:3000` |
| **Volume** | `mongo-data:/data/db`, dữ liệu còn nguyên khi xoá hay tạo lại container |
| **Healthcheck** | Docker định kỳ kiểm tra container có "khoẻ" không |
| **depends_on + condition** | backend chờ mongo `service_healthy`, frontend chờ backend |
| **Restart policy** | `unless-stopped`: tự khởi động lại khi crash hoặc khi máy reboot (các lựa chọn khác: `no`, `always`, `on-failure`) |
| **ports** | chỉ frontend mở cổng `8080`; mongo và backend **không** lộ ra ngoài |

```bash
docker compose up -d --build     # build và chạy nền
docker compose ps                # trạng thái + health
docker compose logs -f backend   # xem log realtime
docker compose restart backend   # khởi động lại (không build lại)
docker compose up -d --build backend   # cập nhật: build image mới, thay container cũ
docker compose down              # dừng và xoá container (volume vẫn giữ)
docker compose down -v           # xoá cả volume => MẤT DỮ LIỆU
```

## 3. CI/CD với GitHub Actions

- **CI (Continuous Integration):** mỗi lần push hoặc mở PR thì tự động build và test, phát hiện lỗi sớm.
- **Continuous Delivery:** tự động chuẩn bị bản phát hành, nhưng **người** bấm nút deploy.
- **Continuous Deployment:** tự động deploy luôn, không cần người duyệt.

Thuật ngữ: **Workflow** (file YAML trong `.github/workflows/`) gồm các **Job** (chạy trên một **Runner**, có thể song song), mỗi job gồm các **Step** (một lệnh hoặc một action). **Trigger** (`on:`) quyết định khi nào chạy; **Secrets** lưu thông tin nhạy cảm.

Đọc [.github/workflows/ci.yml](../.github/workflows/ci.yml):

```
on: push (main) | pull_request | workflow_dispatch (chạy tay)

backend-test ──┐   (song song)        chạy 81 test với MongoDB làm "service container"
frontend-build ┴──► docker ──────────► deploy (tuỳ chọn)
                    matrix: backend, frontend   SSH vào server, pull image theo tag, up -d
                    build + push lên ghcr.io
                    tag: sha-<7 ký tự commit> và latest
```

**Đặt tag cho image:**

| Kiểu | Ví dụ | Nhận xét |
|---|---|---|
| Theo commit (**khuyên dùng**) | `taskflow-backend:sha-3f9a1c2` | bất biến, biết chính xác code nào đang chạy, rollback dễ |
| Theo phiên bản | `:1.2.0` | hợp cho release |
| Theo môi trường | `:staging`, `:prod` | dễ hiểu nhưng bị ghi đè |
| `latest` | `:latest` | tiện nhưng khó debug: không biết "latest" là bản nào |

### Đưa project lên GitHub và chạy CI

```bash
cd IT4409-TaskFlow
git init && git add . && git commit -m "TaskFlow: initial commit"
# Tạo repo trống trên github.com rồi:
git remote add origin https://github.com/<username>/taskflow.git
git branch -M main && git push -u origin main
```

Mở tab **Actions** trên GitHub để xem pipeline chạy. Sau khi xong, image nằm ở tab **Packages** của tài khoản bạn.

## 4. Production

### Nginx: reverse proxy

Vì sao **không** mở thẳng cổng của backend Node ra Internet?
- Tăng bề mặt tấn công.
- Node không phải công cụ tối ưu để phục vụ file tĩnh hay xử lý TLS.
- Khó định tuyến, cân bằng tải, cache.

Nginx đứng trước làm 4 việc: **reverse proxy** (`/api` chuyển sang backend), **phục vụ file tĩnh**, **cân bằng tải**, **TLS termination** (xử lý HTTPS). Đọc [frontend/nginx/default.conf](../frontend/nginx/default.conf):

| | API | Frontend (SPA) |
|---|---|---|
| `location` | `/api/` | `/` |
| Chỉ thị chính | `proxy_pass http://backend:3000;` | `root` + `try_files $uri $uri/ /index.html;` |
| Lỗi thường gặp | mở lộ cổng backend; nhầm dấu `/` cuối `proxy_pass` | thiếu `try_files` nên F5 ở `/tasks` bị 404 |

> **Dấu `/` cuối `proxy_pass`:** `proxy_pass http://backend:3000;` giữ nguyên `/api/tasks`. Còn `proxy_pass http://backend:3000/;` **cắt** tiền tố, backend nhận `/tasks`. Slide Lec 10 dùng kiểu thứ hai, TaskFlow dùng kiểu thứ nhất vì route backend có sẵn tiền tố `/api`.

### IaaS, PaaS, SaaS

| | IaaS | PaaS | SaaS |
|---|---|---|---|
| Bạn quản lý | ứng dụng, runtime, OS | chỉ ứng dụng + cấu hình | không gì cả |
| Ví dụ | AWS EC2, Google Compute, Azure VM, VPS | Render, Railway, Heroku, Vercel | Gmail, GitHub |

PaaS gói sẵn Docker + Nginx + CI/CD + giám sát: chỉ cần `git push` là app chạy. Đổi lại bạn ít quyền kiểm soát hơn và có thể tốn phí khi lớn.

### Cách A: Deploy lên VPS bằng Docker Compose

1. Thuê VPS (Ubuntu) và cài Docker.
2. Trỏ domain: tạo bản ghi `A` trỏ tới IP của VPS (bài 1).
3. Trên server:
   ```bash
   mkdir ~/taskflow && cd ~/taskflow
   # copy docker-compose.prod.yml lên, tạo file .env:
   cat > .env <<'EOF'
   IMAGE_PREFIX=ghcr.io/<username>/taskflow
   JWT_ACCESS_SECRET=<chuỗi ngẫu nhiên dài>
   CLIENT_ORIGINS=https://taskflow.example.com
   COOKIE_SECURE=true
   EOF
   docker compose -f docker-compose.prod.yml up -d
   ```
   (Nếu package trên GHCR để private thì cần `docker login ghcr.io` trước.)
4. HTTPS: đặt thêm Caddy hoặc Nginx + Certbot (Let's Encrypt) ở phía trước, hoặc dùng Cloudflare.
5. Bật CD tự động: trên GitHub, vào *Settings → Secrets and variables → Actions*, tạo các secret `SERVER_HOST`, `SERVER_USER`, `SERVER_SSH_KEY` và variable `DEPLOY_ENABLED=true`. Từ đó mỗi lần push lên `main` thì server tự cập nhật.

### Cách B: Deploy lên PaaS miễn phí (Render + MongoDB Atlas)

1. Tạo cluster **MongoDB Atlas** miễn phí (bài 8) và lấy chuỗi kết nối.
2. Trên **Render**, tạo **Web Service** từ repo GitHub, Root Directory `backend`, Runtime Docker (Render tự đọc Dockerfile). Thêm các biến môi trường: `MONGO_URI`, `JWT_ACCESS_SECRET`, `NODE_ENV=production`, `COOKIE_SECURE=true`, `CLIENT_ORIGINS=<URL frontend>`.
3. Frontend có hai lựa chọn:
   - Deploy luôn image `frontend/` lên Render dưới dạng Docker. Khi đó cần sửa `proxy_pass` trong nginx thành URL của backend trên Render.
   - Hoặc deploy frontend lên **Vercel/Netlify** (build `npm run build`, thư mục `dist`). Lúc này frontend và API **khác origin**: cần cấu hình rewrite `/api/*` tới backend (cách đơn giản nhất), hoặc đổi `baseURL` của axios sang URL backend và đổi cookie sang `SameSite=None; Secure`.

### Checklist trước khi lên production

- [ ] `NODE_ENV=production`, secret dài và ngẫu nhiên, **không** commit `.env`
- [ ] HTTPS, `COOKIE_SECURE=true`, `CLIENT_ORIGINS` đúng domain thật
- [ ] DB không mở ra Internet (hoặc Atlas chỉ cho phép IP của server)
- [ ] Có backup cho volume hoặc DB
- [ ] Healthcheck và restart policy
- [ ] Log và giám sát (bên dưới)

## 5. Giám sát (Monitoring)

> "Bạn không thể quản lý hay cải thiện thứ bạn không quan sát được."

| Loại | Theo dõi gì | Trong TaskFlow |
|---|---|---|
| Metric hệ thống | CPU, RAM, ổ đĩa | `docker stats` |
| Metric ứng dụng | độ trễ, tỷ lệ lỗi 4xx/5xx, số request | log của morgan (`combined` khi production) |
| Health | app còn sống không, kết nối DB còn không | `GET /api/health` trả 503 khi mất DB |
| Log | lỗi, crash, start/stop | `docker compose logs -f backend`; lỗi 5xx được `console.error` |
| Cảnh báo | báo khi vượt ngưỡng | gợi ý: UptimeRobot (miễn phí) ping `/api/health` mỗi 5 phút |

*Metric cho bạn biết có vấn đề, cảnh báo đánh thức bạn dậy, còn log cho bạn biết vì sao.*

## 6. Tự kiểm tra

<details><summary>1. Image và container khác nhau thế nào?</summary>

Image là bản thiết kế bất biến (đóng gói code + môi trường). Container là một **tiến trình đang chạy** được tạo từ image. Một image chạy được nhiều container.
</details>

<details><summary>2. Vì sao trong Dockerfile phải COPY package*.json và RUN npm ci TRƯỚC khi COPY toàn bộ code?</summary>

Để tận dụng layer cache: code thay đổi thường xuyên còn dependency hiếm khi đổi. Nếu copy code trước thì mọi lần sửa code đều làm mất cache bước `npm ci`, khiến build lâu.
</details>

<details><summary>3. Volume để làm gì? Chạy docker compose down -v thì sao?</summary>

Volume lưu dữ liệu **bên ngoài** vòng đời container, nên dữ liệu còn nguyên khi xoá hay tạo lại container. `down -v` xoá luôn volume, nghĩa là **mất toàn bộ dữ liệu DB**.
</details>

<details><summary>4. Continuous Delivery và Continuous Deployment khác nhau thế nào?</summary>

Delivery: pipeline tự động đưa bản build tới trạng thái sẵn sàng deploy, nhưng **người** bấm nút deploy. Deployment: tự động deploy luôn khi pipeline xanh, không cần người duyệt.
</details>

<details><summary>5. F5 ở trang /tasks trên bản deploy bị 404, lỗi ở đâu?</summary>

Nginx (hoặc host tĩnh) tìm file `/tasks` trên đĩa, không thấy nên trả 404. Cần cấu hình fallback về `index.html` (`try_files $uri $uri/ /index.html;`) để React Router xử lý route.
</details>

<details><summary>6. Vì sao nên tag image theo commit SHA thay vì chỉ dùng latest?</summary>

Tag theo SHA là bất biến và gắn với đúng một commit: biết chính xác code nào đang chạy, rollback chỉ cần deploy lại tag cũ. `latest` bị ghi đè liên tục nên khó truy vết.
</details>

## 7. Bài tập

1. Chạy `docker compose up -d --build`, sau đó `docker compose stop mongo`, rồi gọi `/api/health` và xem `docker compose ps`. Bật lại mongo và quan sát backend tự phục hồi.
2. Sửa một dòng trong `backend/src`, chạy lại `docker compose build backend` và để ý dòng `CACHED` ở bước `npm ci`.
3. Đẩy project lên GitHub, xem CI chạy xanh. Cố tình làm hỏng một test rồi push, xem CI báo đỏ và job `docker` không chạy.
4. Deploy TaskFlow lên Render + Atlas (cách B) hoặc lên VPS (cách A), gắn domain `.id.vn` đã đăng ký ở bài 1 và bật HTTPS.
