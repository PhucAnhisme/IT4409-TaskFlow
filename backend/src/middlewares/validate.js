// Lec 5/9 – Validate input ở SERVER (validate ở client chỉ để trải nghiệm người dùng,
// kẻ tấn công có thể gửi request thẳng bằng Postman/curl để bỏ qua).
import { ApiError } from '../utils/ApiError.js';

/**
 * validate({ body, query, params }) – mỗi phần là một Zod schema.
 * Dữ liệu sạch (đã ép kiểu, đã bỏ field lạ) được gắn vào req.valid.
 * Nhờ schema loại bỏ field không khai báo, client không thể tự gửi "owner" hay "role"
 * (lỗ hổng Mass Assignment).
 */
export function validate(schemas) {
  return (req, _res, next) => {
    req.valid = {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          field: issue.path.join('.') || part,
          message: issue.message,
        }));
        throw ApiError.badRequest('Dữ liệu không hợp lệ', { details });
      }
      req.valid[part] = result.data;
    }
    next();
  };
}
