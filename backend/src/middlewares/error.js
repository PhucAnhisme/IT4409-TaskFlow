// Lec 8 – Error-handling middleware: có ĐỦ 4 tham số (err, req, res, next).
// Mọi lỗi trong app đều đổ về đây => một định dạng lỗi thống nhất, server không bị crash.
// Express 5 tự chuyển lỗi của hàm async (Promise reject) tới middleware này.
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function notFound(req, _res, next) {
  next(ApiError.notFound(`Không có route ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let error = err;

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    error = ApiError.badRequest('Dữ liệu không hợp lệ', { details });
  } else if (err instanceof mongoose.Error.CastError) {
    error = ApiError.badRequest(`Giá trị không hợp lệ cho trường ${err.path}`);
  } else if (err?.code === 11000) {
    error = ApiError.conflict('Dữ liệu đã tồn tại');
  } else if (err?.type === 'entity.parse.failed') {
    error = ApiError.badRequest('Body JSON không đúng cú pháp');
  } else if (err?.type === 'entity.too.large') {
    error = new ApiError(413, 'Body quá lớn');
  }

  const status = error instanceof ApiError ? error.status : 500;
  if (status >= 500) console.error(err);

  res.status(status).json({
    success: false,
    error: {
      // Không lộ chi tiết lỗi nội bộ (stack trace, câu query...) ra ngoài ở production.
      message: status >= 500 && env.isProd ? 'Lỗi máy chủ' : error.message,
      ...(error.code && { code: error.code }),
      ...(error.details && { details: error.details }),
    },
  });
}
