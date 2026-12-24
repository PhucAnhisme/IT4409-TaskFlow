// Lec 10 – Phục vụ frontend đã build ngay từ Express khi deploy 1 service (vd Render).
// Làm đúng việc của frontend/nginx/default.conf: file tĩnh, cache, SPA fallback, security header.
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { notFound } from './error.js';

export function serveFrontend(dir) {
  const root = path.resolve(dir);
  const router = express.Router();

  // Giữ CSP giống frontend/nginx/security-headers.conf (chặt hơn mặc định của helmet).
  router.use(
    helmet.contentSecurityPolicy({
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    }),
    (_req, res, next) => {
      res.set({
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      });
      next();
    }
  );

  // File trong /assets có hash trong tên => cache 1 năm; file không tồn tại => 404.
  router.use('/assets', express.static(path.join(root, 'assets'), { immutable: true, maxAge: '1y' }), notFound);
  router.use(express.static(root, { setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));

  // SPA fallback: /projects/123 không phải file thật => trả index.html (trừ /api).
  router.get('/{*path}', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next();
    res.set('Cache-Control', 'no-cache').sendFile(path.join(root, 'index.html'));
  });
  return router;
}
