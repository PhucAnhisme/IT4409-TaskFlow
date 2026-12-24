// Lec 5 – Debouncing: chỉ cập nhật giá trị khi người dùng NGỪNG gõ `delay` ms.
// Dùng cho ô tìm kiếm: gõ "react" => chỉ gọi API 1 lần thay vì 5 lần.
import { useEffect, useState } from 'react';

export function useDebounce(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    // Cleanup (Lec 6): value đổi trước khi hết giờ => huỷ timer cũ, đặt timer mới.
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
