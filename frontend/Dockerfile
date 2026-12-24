# Lec 10 – Multi-stage build
# Stage 1 (build): cần Node.js để build React ra HTML/CSS/JS tĩnh.
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2 (run): chỉ cần Nginx phục vụ thư mục dist/ – image cuối rất nhỏ,
# không chứa Node.js, node_modules hay mã nguồn.
FROM nginx:stable-alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
