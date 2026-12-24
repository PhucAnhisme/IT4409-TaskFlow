// Escape ký tự đặc biệt trước khi đưa chuỗi người dùng nhập vào RegExp.
// Không escape => người dùng có thể gửi pattern như ".*" hoặc "(a+)+$" (ReDoS).
export function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
