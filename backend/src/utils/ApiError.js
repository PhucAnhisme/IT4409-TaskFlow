// Lỗi có kèm HTTP status code (Lec 7 – HTTP Status Code).
// Service/Controller chỉ cần `throw ApiError.notFound(...)`, error middleware lo phần trả về.
export class ApiError extends Error {
  constructor(status, message, { code, details } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message = 'Yêu cầu không hợp lệ', opts) {
    return new ApiError(400, message, opts);
  }

  static unauthorized(message = 'Bạn cần đăng nhập', opts) {
    return new ApiError(401, message, opts);
  }

  static forbidden(message = 'Bạn không có quyền thực hiện thao tác này', opts) {
    return new ApiError(403, message, opts);
  }

  static notFound(message = 'Không tìm thấy tài nguyên', opts) {
    return new ApiError(404, message, opts);
  }

  static conflict(message = 'Dữ liệu bị trùng', opts) {
    return new ApiError(409, message, opts);
  }
}
