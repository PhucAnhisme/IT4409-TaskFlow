// Lec 9 – Chống NoSQL Injection: xoá mọi key bắt đầu bằng "$" hoặc chứa "."
// trong body. Ví dụ tấn công: { "email": "a@b.c", "password": { "$ne": null } }
// Đây là lớp phòng thủ thứ 2 (defense in depth) – lớp chính là validate kiểu dữ liệu.
function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        delete value[key];
      } else {
        value[key] = clean(value[key]);
      }
    }
  }
  return value;
}

export function sanitizeBody(req, _res, next) {
  if (req.body) clean(req.body);
  next();
}
