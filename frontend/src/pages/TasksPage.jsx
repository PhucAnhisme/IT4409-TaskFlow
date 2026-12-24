// Trang chính: danh sách công việc. Kết hợp gần như mọi kiến thức React + Web API:
// - useSearchParams: bộ lọc nằm trên URL (?status=done&page=2) => F5 hay chia sẻ link vẫn giữ nguyên
// - useEffect + AbortController: huỷ request cũ khi bộ lọc đổi (tránh "race condition")
// - Debounce ô tìm kiếm, cập nhật state bất biến, optimistic update
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import * as tasksApi from '../api/tasks.js';
import Alert from '../components/Alert.jsx';
import Pagination from '../components/Pagination.jsx';
import Spinner from '../components/Spinner.jsx';
import StatsBar from '../components/StatsBar.jsx';
import TaskCard from '../components/TaskCard.jsx';
import TaskFilters from '../components/TaskFilters.jsx';
import TaskForm from '../components/TaskForm.jsx';
import { useDebounce } from '../hooks/useDebounce.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const PAGE_SIZE = 8;

export default function TasksPage() {
  useDocumentTitle('Công việc');
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = {
    status: searchParams.get('status') ?? '',
    priority: searchParams.get('priority') ?? '',
    sort: searchParams.get('sort') ?? 'newest',
    q: searchParams.get('q') ?? '',
    page: Number(searchParams.get('page')) || 1,
  };
  const queryString = searchParams.toString();

  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [showForm, setShowForm] = useState(false);
  // Tăng số này để buộc tải lại dữ liệu sau khi thêm/sửa/xoá.
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  const [search, setSearch] = useState(filters.q);
  const debouncedSearch = useDebounce(search, 400);

  function updateParams(changes) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value === '' || value == null) next.delete(key);
          else next.set(key, String(value));
        }
        return next;
      },
      { replace: true },
    );
  }

  // Đưa từ khoá (đã debounce) lên URL, đồng thời quay về trang 1.
  useEffect(() => {
    if (debouncedSearch.trim() !== (searchParams.get('q') ?? '')) {
      updateParams({ q: debouncedSearch.trim(), page: '' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // Tải danh sách mỗi khi query string (bộ lọc/trang) đổi.
  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      try {
        const params = { ...Object.fromEntries(new URLSearchParams(queryString)), limit: PAGE_SIZE };
        const res = await tasksApi.listTasks(params, { signal: controller.signal });
        setTasks(res.data);
        setPagination(res.pagination);
        setError('');
      } catch (err) {
        const message = getErrorMessage(err); // null nếu request bị huỷ chủ động
        if (message) setError(message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => controller.abort(); // cleanup: huỷ request đang chạy
  }, [queryString, reloadKey]);

  // Thống kê tải độc lập với danh sách.
  useEffect(() => {
    const controller = new AbortController();
    tasksApi
      .getStats({ signal: controller.signal })
      .then(setStats)
      .catch(() => {});
    return () => controller.abort();
  }, [reloadKey]);

  function setBusy(id, isBusy) {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (isBusy) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function handleCreate(payload) {
    await tasksApi.createTask(payload); // lỗi sẽ được TaskForm bắt và hiển thị
    setNotice(`Đã thêm "${payload.title}"`);
    setShowForm(false);
    if (filters.page !== 1) updateParams({ page: '' });
    reload();
  }

  // Optimistic update: đổi giao diện NGAY, gọi API sau; lỗi thì hoàn tác.
  async function handleToggleDone(task) {
    const nextStatus = task.status === 'done' ? 'todo' : 'done';
    const replaceStatus = (status) => setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status } : t)));

    replaceStatus(nextStatus);
    setBusy(task.id, true);
    try {
      await tasksApi.updateTask(task.id, { status: nextStatus });
      reload();
    } catch (err) {
      replaceStatus(task.status);
      setError(getErrorMessage(err));
    } finally {
      setBusy(task.id, false);
    }
  }

  async function handleDelete(task) {
    if (!window.confirm(`Xoá công việc "${task.title}"?`)) return;
    setBusy(task.id, true);
    try {
      await tasksApi.deleteTask(task.id);
      setNotice(`Đã xoá "${task.title}"`);
      // Xoá phần tử cuối cùng của một trang => lùi về trang trước.
      if (tasks.length === 1 && filters.page > 1) updateParams({ page: filters.page - 1 });
      reload();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(task.id, false);
    }
  }

  const hasFilters = Boolean(filters.status || filters.priority || filters.q);

  return (
    <div className="tasks-page">
      <div className="page-head">
        <h1>Công việc của tôi</h1>
        <button type="button" className="btn btn-primary" onClick={() => setShowForm((v) => !v)} aria-expanded={showForm}>
          {showForm ? 'Đóng' : '+ Thêm công việc'}
        </button>
      </div>

      <StatsBar stats={stats} />

      {showForm && (
        <section className="card" aria-label="Thêm công việc mới">
          <h2 className="card-title">Công việc mới</h2>
          <TaskForm submitLabel="Thêm" onSubmit={handleCreate} onCancel={() => setShowForm(false)} />
        </section>
      )}

      <Alert type="success" onClose={() => setNotice('')}>
        {notice}
      </Alert>
      <Alert onClose={() => setError('')}>{error}</Alert>

      <TaskFilters
        search={search}
        onSearchChange={setSearch}
        filters={filters}
        onFilterChange={(key, value) => updateParams({ [key]: value, page: '' })}
      />

      {loading && tasks.length === 0 ? (
        <Spinner />
      ) : tasks.length === 0 ? (
        <div className="empty card">
          {hasFilters ? (
            <p>Không có công việc nào khớp bộ lọc.</p>
          ) : (
            <p>
              Bạn chưa có công việc nào. Bấm <strong>+ Thêm công việc</strong> để bắt đầu! 🚀
            </p>
          )}
        </div>
      ) : (
        <section className={`task-list${loading ? ' is-loading' : ''}`} aria-label="Danh sách công việc">
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              busy={busyIds.has(task.id)}
              onToggleDone={handleToggleDone}
              onDelete={handleDelete}
            />
          ))}
        </section>
      )}

      {pagination && (
        <Pagination page={pagination.page} totalPages={pagination.totalPages} onChange={(page) => updateParams({ page })} />
      )}
    </div>
  );
}
