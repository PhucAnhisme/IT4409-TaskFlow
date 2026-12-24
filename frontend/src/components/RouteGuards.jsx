// Bảo vệ route phía client. LƯU Ý (Lec 9): đây chỉ là trải nghiệm người dùng –
// bảo mật thật nằm ở server (requireAuth). Người dùng có thể sửa mã JS ở trình duyệt.
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Spinner from './Spinner.jsx';

export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <Spinner label="Đang kiểm tra phiên đăng nhập..." />;
  if (status === 'guest') {
    // Ghi nhớ trang đang muốn vào để đăng nhập xong quay lại đúng chỗ.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

export function GuestRoute() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Spinner />;
  // Vừa đăng nhập/đăng ký xong => về trang đã định vào trước đó (vd link mời /invite/...).
  if (status === 'authenticated') return <Navigate to={location.state?.from?.pathname ?? '/projects'} replace />;
  return <Outlet />;
}
