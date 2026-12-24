# Lec 10 – Dockerfile cho backend Node.js
# Base image cụ thể (không dùng "latest"), bản alpine cho nhẹ.
FROM node:24-alpine

ENV NODE_ENV=production
WORKDIR /app

# Layer cache: copy package*.json và cài dependency TRƯỚC khi copy source.
# Sửa code mà không đổi dependency => Docker dùng lại cache, build rất nhanh.
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src

# Không chạy bằng root (image node có sẵn user "node").
USER node

EXPOSE 3000

# Healthcheck: Docker định kỳ gọi /api/health để biết container còn "khoẻ" không.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "src/server.js"]
