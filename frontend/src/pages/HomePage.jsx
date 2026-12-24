// Trang giới thiệu – Lec 2: semantic HTML (section, article, h1 duy nhất, h2...) + SEO.
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const FEATURES = [
  { icon: '🗂️', title: 'Bảng Kanban', text: 'Kéo thả công việc giữa các cột Cần làm, Đang làm, Hoàn thành. Thứ tự được lưu lại cho cả nhóm.' },
  { icon: '⚡', title: 'Cập nhật realtime', text: 'Bạn bè kéo thẻ, bình luận hay giao việc là màn hình của bạn đổi ngay, không cần tải lại trang.' },
  { icon: '👥', title: 'Phân quyền theo dự án', text: 'Chủ dự án, Quản trị, Thành viên, Người xem: mỗi vai trò làm được đúng những việc của mình.' },
  { icon: '💬', title: 'Bình luận & thông báo', text: 'Trao đổi ngay trên từng công việc. Được giao việc hay có bình luận mới là có thông báo.' },
  { icon: '📜', title: 'Lịch sử hoạt động', text: 'Ai tạo, ai sửa, ai chuyển việc sang Hoàn thành, lúc nào: tất cả đều được ghi lại.' },
  { icon: '🔒', title: 'An toàn', text: 'Mật khẩu băm bằng bcrypt, JWT + refresh token, chống XSS, CSRF, IDOR, NoSQL injection.' },
];

export default function HomePage() {
  useDocumentTitle();
  const { status } = useAuth();
  const ctaTo = status === 'authenticated' ? '/projects' : '/register';

  return (
    <>
      <section className="hero">
        <h1>
          Cả nhóm cùng về đích với <span className="gradient-text">TaskFlow</span>
        </h1>
        <p className="hero-sub">
          Website quản lý công việc nhóm: chia việc, theo dõi tiến độ trên bảng Kanban và cập nhật realtime cho mọi
          thành viên. Bài tập lớn môn IT4409 – Công nghệ web và dịch vụ trực tuyến.
        </p>
        <div className="hero-actions">
          <Link to={ctaTo} className="btn btn-primary btn-lg">
            {status === 'authenticated' ? 'Mở dự án của tôi' : 'Bắt đầu miễn phí'}
          </Link>
          {status !== 'authenticated' && (
            <Link to="/login" className="btn btn-ghost btn-lg">
              Tôi đã có tài khoản
            </Link>
          )}
        </div>
      </section>

      <section aria-labelledby="features-heading">
        <h2 id="features-heading" className="section-title">
          Tính năng
        </h2>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <article key={f.title} className="card feature">
              <span className="feature-icon" aria-hidden="true">
                {f.icon}
              </span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
