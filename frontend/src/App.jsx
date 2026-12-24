// Lec 6 – React Router: ánh xạ URL -> Component. Không tải lại trang khi chuyển route.
// Code splitting: mỗi trang là một file JS riêng, chỉ tải khi người dùng mở trang đó
// (React.lazy + import() động) => lần tải đầu nhẹ hơn. <Suspense> nằm trong Layout.
import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { GuestRoute, ProtectedRoute } from './components/RouteGuards.jsx';
import HomePage from './pages/HomePage.jsx';

const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage.jsx'));
const ProjectBoardPage = lazy(() => import('./pages/ProjectBoardPage.jsx'));
const ProjectSettingsPage = lazy(() => import('./pages/ProjectSettingsPage.jsx'));
const InvitePage = lazy(() => import('./pages/InvitePage.jsx'));
const TasksPage = lazy(() => import('./pages/TasksPage.jsx'));
const TaskDetailPage = lazy(() => import('./pages/TaskDetailPage.jsx'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'));

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />

        {/* Chỉ dành cho khách (đã đăng nhập thì chuyển sang /projects) */}
        <Route element={<GuestRoute />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>

        {/* Cần đăng nhập */}
        <Route element={<ProtectedRoute />}>
          {/* BTL – quản lý công việc nhóm */}
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:projectId" element={<ProjectBoardPage />} />
          <Route path="projects/:projectId/settings" element={<ProjectSettingsPage />} />
          <Route path="invite/:token" element={<InvitePage />} />
          {/* Việc cá nhân (chỉ mình tôi thấy) */}
          <Route path="tasks" element={<TasksPage />} />
          <Route path="tasks/:id" element={<TaskDetailPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
