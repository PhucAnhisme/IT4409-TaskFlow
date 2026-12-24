// Lec 2 – Semantic HTML: <header>, <nav>, <main>, <footer> thay cho <div> chung chung.
// Lec 6 – Layout route: <Outlet /> là chỗ React Router render trang con.
import { Suspense } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import NotificationBell from './NotificationBell.jsx';
import Spinner from './Spinner.jsx';

export default function Layout() {
  const { user, status, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { connected } = useSocket();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="logo" aria-label="TaskFlow – trang chủ">
            <img src="/favicon.svg" alt="" width="28" height="28" />
            <span>TaskFlow</span>
          </Link>

          <nav aria-label="Điều hướng chính" className="main-nav">
            {status === 'authenticated' ? (
              <>
                <NavLink to="/projects">Dự án</NavLink>
                <NavLink to="/tasks">Việc cá nhân</NavLink>
                <NotificationBell />
                <span className="user-chip" title={`${user.email} · ${connected ? 'Đang kết nối realtime' : 'Mất kết nối realtime'}`}>
                  <span className={`live-dot${connected ? ' is-on' : ''}`} aria-hidden="true" /> {user.name}
                </span>
                <button type="button" className="btn btn-ghost" onClick={handleLogout}>
                  Đăng xuất
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login">Đăng nhập</NavLink>
                <Link to="/register" className="btn btn-primary">
                  Đăng ký
                </Link>
              </>
            )}
            <button
              type="button"
              className="btn btn-icon"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
          </nav>
        </div>
      </header>

      <main className="container site-main">
        {/* Trang đang tải (lazy) => hiện spinner, header/footer vẫn giữ nguyên */}
        <Suspense fallback={<Spinner />}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="site-footer">
        <div className="container">
          <p>
            TaskFlow · Website quản lý công việc nhóm · Bài tập lớn IT4409 · <small>HTML · CSS · JavaScript · React · Node.js · MongoDB · Docker</small>
          </p>
        </div>
      </footer>
    </div>
  );
}
