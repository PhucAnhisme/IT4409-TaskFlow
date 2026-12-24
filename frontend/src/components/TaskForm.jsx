// Form tạo/sửa công việc.
// Lec 6 – Controlled component ("two-way binding"): value lấy từ state, onChange cập nhật state.
// Lec 5 – Validation realtime: báo lỗi ngay khi người dùng rời ô nhập (blur).
import { useState } from 'react';
import { getErrorMessage, getFieldErrors } from '../api/client.js';
import { PRIORITY_LABELS, STATUS_LABELS, toDateInputValue } from '../utils/format.js';
import Alert from './Alert.jsx';
import FormField from './FormField.jsx';

const EMPTY = { title: '', description: '', status: 'todo', priority: 'medium', dueDate: '', tags: '' };

function toFormValues(task) {
  if (!task) return EMPTY;
  return {
    title: task.title,
    description: task.description ?? '',
    status: task.status,
    priority: task.priority,
    dueDate: toDateInputValue(task.dueDate),
    tags: task.tags.join(', '),
  };
}

function validate(values) {
  const errors = {};
  if (!values.title.trim()) errors.title = 'Tiêu đề không được để trống';
  else if (values.title.trim().length > 120) errors.title = 'Tiêu đề tối đa 120 ký tự';
  if (values.description.length > 2000) errors.description = 'Mô tả tối đa 2000 ký tự';
  return errors;
}

export default function TaskForm({ initialTask, submitLabel = 'Lưu', onSubmit, onCancel }) {
  const [values, setValues] = useState(() => toFormValues(initialTask));
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const clientErrors = validate(values);
  const errorFor = (field) => serverErrors[field] ?? (touched[field] ? clientErrors[field] : undefined);

  // Một handler cho mọi ô input nhờ thuộc tính name. State là bất biến => tạo object mới.
  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setServerErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  function handleBlur(event) {
    setTouched((prev) => ({ ...prev, [event.target.name]: true }));
  }

  async function handleSubmit(event) {
    event.preventDefault(); // Lec 5 – chặn trình duyệt tải lại trang khi submit form
    setTouched({ title: true, description: true });
    if (Object.keys(clientErrors).length > 0) return;

    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      status: values.status,
      priority: values.priority,
      dueDate: values.dueDate || null,
      // "web, react , ,học" -> ["web", "react", "học"] (Lec 4 – map/filter)
      tags: [...new Set(values.tags.split(',').map((t) => t.trim()).filter(Boolean))],
    };

    setSubmitting(true);
    setFormError('');
    try {
      await onSubmit(payload);
      if (!initialTask) {
        setValues(EMPTY);
        setTouched({});
      }
    } catch (error) {
      setServerErrors(getFieldErrors(error));
      setFormError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="task-form" onSubmit={handleSubmit} noValidate>
      <Alert onClose={() => setFormError('')}>{formError}</Alert>

      <FormField label="Tiêu đề *" id="title" error={errorFor('title')}>
        <input
          id="title"
          name="title"
          value={values.title}
          onChange={handleChange}
          onBlur={handleBlur}
          maxLength={120}
          required
          placeholder="Ví dụ: Làm bài tập Lec 7"
          aria-invalid={Boolean(errorFor('title'))}
        />
      </FormField>

      <FormField label="Mô tả" id="description" error={errorFor('description')}>
        <textarea
          id="description"
          name="description"
          rows={3}
          value={values.description}
          onChange={handleChange}
          onBlur={handleBlur}
          maxLength={2000}
          placeholder="Chi tiết công việc (không bắt buộc)"
        />
      </FormField>

      <div className="form-row">
        <FormField label="Trạng thái" id="status">
          <select id="status" name="status" value={values.status} onChange={handleChange}>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Độ ưu tiên" id="priority">
          <select id="priority" name="priority" value={values.priority} onChange={handleChange}>
            {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Hạn chót" id="dueDate" error={errorFor('dueDate')}>
          <input id="dueDate" name="dueDate" type="date" value={values.dueDate} onChange={handleChange} />
        </FormField>
      </div>

      <FormField label="Tag" id="tags" hint="Phân cách bằng dấu phẩy, tối đa 10 tag" error={errorFor('tags')}>
        <input id="tags" name="tags" value={values.tags} onChange={handleChange} placeholder="web, react, bài tập" />
      </FormField>

      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
            Huỷ
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Đang lưu...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
