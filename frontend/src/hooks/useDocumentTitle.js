// Lec 6 – useEffect với dependency array: chỉ chạy lại khi `title` thay đổi.
// Lec 2 – Mỗi trang có <title> riêng, mô tả đúng nội dung (tốt cho SEO).
import { useEffect } from 'react';

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · TaskFlow` : 'TaskFlow – Quản lý công việc nhóm';
  }, [title]);
}
