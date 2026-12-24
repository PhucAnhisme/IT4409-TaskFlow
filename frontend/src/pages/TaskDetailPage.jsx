// Lec 6 – URL parameter: /tasks/:id  =>  useParams() lấy ra id.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import * as tasksApi from '../api/tasks.js';
import Alert from '../components/Alert.jsx';
import Spinner from '../components/Spinner.jsx';
import TaskForm from '../components/TaskForm.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatDate } from '../utils/format.js';

export default function TaskDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [task, setTask] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | notfound | error
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useDocumentTitle(task?.title ?? 'Chi tiết công việc');

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    tasksApi
      .getTask(id, { signal: controller.signal })
      .then((data) => {
        setTask(data);
        setStatus('ready');
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const code = err.response?.status;
        if (code === 404 || code === 400) setStatus('notfound');
        else {
          setError(getErrorMessage(err));
          setStatus('error');
        }
      });
    return () => controller.abort();
  }, [id]); // chạy lại khi id trên URL đổi

  async function handleSave(payload) {
    const updated = await tasksApi.updateTask(id, payload);
    setTask(updated);
    setNotice('Đã lưu thay đổi ✔');
  }

  async function handleDelete() {
    if (!window.confirm(`Xoá công việc "${task.title}"?`)) return;
    try {
      await tasksApi.deleteTask(id);
      navigate('/tasks', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  if (status === 'loading') return <Spinner />;
  if (status === 'notfound') {
    return (
      <section className="card empty">
        <h1>Không tìm thấy công việc</h1>
        <p>Công việc không tồn tại hoặc bạn không có quyền xem.</p>
        <Link to="/tasks" className="btn btn-primary">
          ← Về danh sách
        </Link>
      </section>
    );
  }
  if (status === 'error') return <Alert>{error}</Alert>;

  return (
    <article className="detail">
      <Link to="/tasks" className="back-link">
        ← Danh sách công việc
      </Link>
      <div className="page-head">
        <h1>{task.title}</h1>
        <button type="button" className="btn btn-danger" onClick={handleDelete}>
          Xoá
        </button>
      </div>
      <p className="muted">
        Tạo ngày {formatDate(task.createdAt)} · Cập nhật lần cuối {new Date(task.updatedAt).toLocaleString('vi-VN')}
      </p>

      <Alert type="success" onClose={() => setNotice('')}>
        {notice}
      </Alert>
      <Alert onClose={() => setError('')}>{error}</Alert>

      <section className="card">
        <h2 className="card-title">Chỉnh sửa</h2>
        <TaskForm key={task.updatedAt} initialTask={task} submitLabel="Lưu thay đổi" onSubmit={handleSave} />
      </section>
    </article>
  );
}
