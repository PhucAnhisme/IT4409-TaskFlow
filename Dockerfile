# Image gộp frontend + backend vào MỘT service, dùng để deploy lên Render (xem render.yaml).
# Chạy trên máy cá nhân / VPS thì dùng docker-compose.yml với 2 image riêng.
FROM node:24-alpine AS frontend
WORKDIR /app
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY backend/src ./src
COPY --from=frontend /app/dist ./public
ENV STATIC_DIR=/app/public
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
