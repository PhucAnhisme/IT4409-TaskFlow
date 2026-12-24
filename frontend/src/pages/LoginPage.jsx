// Lec 2 – Form + HTML5 validation (required, type="email") – trình duyệt tự kiểm tra
// trước khi submit. Lec 6 – useNavigate/useLocation của React Router.
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import Alert from '../components/Alert.jsx';
import FormField from '../components/FormField.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function LoginPage() {
  useDocumentTitle('Đăng nhập');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await login(form);
      navigate(location.state?.from?.pathname ?? '/projects', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card card">
      <h1>Đăng nhập</h1>
      <p className="muted">Chào mừng bạn quay lại 👋</p>

      <form onSubmit={handleSubmit}>
        <Alert onClose={() => setError('')}>{error}</Alert>
        <FormField label="Email" id="email">
          <input id="email" name="email" type="email" autoComplete="email" required value={form.email} onChange={handleChange} />
        </FormField>
        <FormField label="Mật khẩu" id="password">
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={form.password}
            onChange={handleChange}
          />
        </FormField>
        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
      </form>

      <p className="auth-switch">
        Chưa có tài khoản? <Link to="/register" state={location.state}>
          Đăng ký ngay
        </Link>
      </p>
    </section>
  );
}
