// Lec 5 – Validation realtime bằng JavaScript + Regular Expression.
// Lỗi hiện ngay khi người dùng gõ (sau khi đã chạm vào ô đó).
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getErrorMessage, getFieldErrors } from '../api/client.js';
import Alert from '../components/Alert.jsx';
import FormField from '../components/FormField.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate({ name, email, password, confirm }) {
  const errors = {};
  if (name.trim().length < 2) errors.name = 'Tên tối thiểu 2 ký tự';
  if (!EMAIL_RE.test(email.trim())) errors.email = 'Email không hợp lệ';
  if (password.length < 8) errors.password = 'Mật khẩu tối thiểu 8 ký tự';
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = 'Mật khẩu phải có cả chữ và số';
  if (confirm !== password) errors.confirm = 'Mật khẩu nhập lại không khớp';
  return errors;
}

// Độ mạnh mật khẩu đơn giản: đếm số tiêu chí đạt được (Lec 4 – filter + Boolean)
function passwordStrength(pw) {
  const score = [pw.length >= 8, pw.length >= 12, /[a-z]/.test(pw) && /[A-Z]/.test(pw), /\d/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length;
  return ['Rất yếu', 'Yếu', 'Trung bình', 'Khá', 'Mạnh', 'Rất mạnh'][score];
}

export default function RegisterPage() {
  useDocumentTitle('Đăng ký');
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const errors = validate(form);
  const errorFor = (f) => serverErrors[f] ?? (touched[f] ? errors[f] : undefined);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setTouched((prev) => ({ ...prev, [name]: true }));
    setServerErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true, confirm: true });
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    setError('');
    try {
      await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      navigate(location.state?.from?.pathname ?? '/projects', { replace: true });
    } catch (err) {
      setServerErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card card">
      <h1>Tạo tài khoản</h1>
      <p className="muted">Miễn phí, chỉ mất 30 giây.</p>

      <form onSubmit={handleSubmit} noValidate>
        <Alert onClose={() => setError('')}>{error}</Alert>
        <FormField label="Họ tên" id="name" error={errorFor('name')}>
          <input id="name" name="name" autoComplete="name" value={form.name} onChange={handleChange} aria-invalid={Boolean(errorFor('name'))} />
        </FormField>
        <FormField label="Email" id="email" error={errorFor('email')}>
          <input id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={handleChange} aria-invalid={Boolean(errorFor('email'))} />
        </FormField>
        <FormField
          label="Mật khẩu"
          id="password"
          error={errorFor('password')}
          hint={form.password ? `Độ mạnh: ${passwordStrength(form.password)}` : 'Ít nhất 8 ký tự, gồm chữ và số'}
        >
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={handleChange}
            aria-invalid={Boolean(errorFor('password'))}
          />
        </FormField>
        <FormField label="Nhập lại mật khẩu" id="confirm" error={errorFor('confirm')}>
          <input
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            value={form.confirm}
            onChange={handleChange}
            aria-invalid={Boolean(errorFor('confirm'))}
          />
        </FormField>
        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Đang tạo tài khoản...' : 'Đăng ký'}
        </button>
      </form>

      <p className="auth-switch">
        Đã có tài khoản? <Link to="/login" state={location.state}>
          Đăng nhập
        </Link>
      </p>
    </section>
  );
}
