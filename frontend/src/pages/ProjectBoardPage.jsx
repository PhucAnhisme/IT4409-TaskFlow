// BTL – Bảng Kanban của một dự án.
//  - Kéo thả thẻ giữa các cột (HTML5 Drag and Drop) với optimistic update.
//  - Realtime: thẻ do người khác tạo/sửa/kéo hiện ngay, không cần F5 (Socket.IO).
//  - ?task=<id> trên URL mở cửa sổ chi tiết => chia sẻ link tới đúng công việc.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import * as projectsApi from '../api/projects.js';
import Alert from '../components/Alert.jsx';
import Avatar from '../components/Avatar.jsx';
import KanbanColumn from '../components/board/KanbanColumn.jsx';
import ProjectSidebar from '../components/board/ProjectSidebar.jsx';
import TaskModal from '../components/board/TaskModal.jsx';
import Spinner from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useProjectRoom, useSocketEvent, useSocketReconnect } from '../context/SocketContext.jsx';
import { useDebounce } from '../hooks/useDebounce.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { PRIORITY_LABELS, ROLE_LABELS } from '../utils/format.js';

const STATUSES = ['todo', 'doing', 'done'];
const GAP = 1024;

const byPosition = (a, b) => a.position - b.position;

// Cập nhật bất biến: thêm mới hoặc thay thế theo id.
function upsert(list, task) {
  const i = list.findIndex((t) => t.id === task.id);
  if (i === -1) return [...list, task];
  const next = list.slice();
  next[i] = task;
  return next;
}

// Cùng thuật toán với server: đặt thẻ vào giữa 2 thẻ hàng xóm.
function positionBetween(siblings, index) {
  const prev = siblings[index - 1]?.position;
  const next = siblings[index]?.position;
  if (prev === undefined && next === undefined) return GAP;
  if (prev === undefined) return next - GAP;
  if (next === undefined) return prev + GAP;
  return (prev + next) / 2;
}

export default function ProjectBoardPage() {
  const { projectId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const openTaskId = searchParams.get('task');

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState('');
  const location = useLocation();
  const [notice, setNotice] = useState(location.state?.notice ?? ''); // vd "Chào mừng..." sau khi nhận lời mời
  const [notFound, setNotFound] = useState(false);
  const [drag, setDrag] = useState({ id: null, status: null, index: null });
  const [version, setVersion] = useState(0); // đổi mỗi khi task thay đổi => panel thống kê tải lại
  const [showSidebar, setShowSidebar] = useState(() => window.matchMedia?.('(min-width: 1100px)').matches ?? true);

  const [search, setSearch] = useState('');
  const q = useDebounce(search.trim().toLowerCase(), 200);
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  useDocumentTitle(project?.name ?? 'Dự án');
  const online = useProjectRoom(projectId); // id những người đang mở bảng này

  const loadProject = useCallback(
    (signal) =>
      projectsApi.getProject(projectId, { signal }).then(setProject, (err) => {
        if (err.response?.status === 404) setNotFound(true);
        else if (getErrorMessage(err)) setError(getErrorMessage(err));
      }),
    [projectId],
  );

  const loadTasks = useCallback(
    (signal) =>
      projectsApi.listBoardTasks(projectId, {}, { signal }).then(setTasks, (err) => {
        if (err.response?.status !== 404 && getErrorMessage(err)) setError(getErrorMessage(err));
      }),
    [projectId],
  );

  useEffect(() => {
    const controller = new AbortController();
    setProject(null);
    setTasks(null);
    setNotFound(false);
    loadProject(controller.signal);
    loadTasks(controller.signal);
    return () => controller.abort();
  }, [loadProject, loadTasks]);

  // ---- Realtime ----
  useSocketEvent('task:upsert', (task) => {
    if (task.project !== projectId) return;
    setTasks((prev) => (prev ? upsert(prev, task) : prev));
    setVersion((v) => v + 1);
  });
  useSocketEvent('task:delete', ({ id }) => {
    setTasks((prev) => prev?.filter((t) => t.id !== id) ?? prev);
    setVersion((v) => v + 1);
  });
  // Thành viên / vai trò thay đổi => tải lại dự án (quyền của chính mình có thể đã đổi).
  useSocketEvent('project:updated', (p) => p.id === projectId && loadProject());
  // Sau khi mất kết nối rồi kết nối lại có thể đã lỡ vài sự kiện => đồng bộ lại toàn bộ.
  useSocketReconnect(() => {
    loadProject();
    loadTasks();
  });
  const kicked = (message) => (payload) => {
    if (payload.projectId === projectId) navigate('/projects', { replace: true, state: { notice: message } });
  };
  useSocketEvent('project:removed', kicked('Bạn không còn là thành viên của dự án đó.'));
  useSocketEvent('project:deleted', kicked('Dự án bạn đang xem đã bị xoá.'));

  const perms = useMemo(() => new Set(project?.myPermissions ?? []), [project]);
  const canWrite = perms.has('task:write');

  // ---- Lọc phía client (bảng đã có đủ dữ liệu) ----
  const matches = useCallback(
    (t) =>
      (!q || t.title.toLowerCase().includes(q) || t.tags?.some((tag) => tag.toLowerCase().includes(q))) &&
      (!priorityFilter || t.priority === priorityFilter) &&
      (!assigneeFilter ||
        (assigneeFilter === 'none' ? !t.assignee : (t.assignee?.id ?? null) === (assigneeFilter === 'me' ? user.id : assigneeFilter))),
    [q, priorityFilter, assigneeFilter, user.id],
  );

  const columns = useMemo(() => {
    const result = Object.fromEntries(STATUSES.map((s) => [s, []]));
    for (const t of tasks ?? []) result[t.status]?.push(t);
    for (const s of STATUSES) result[s].sort(byPosition);
    return result;
  }, [tasks]);

  // ---- Kéo thả ----
  const onDragStart = useCallback((id) => setDrag({ id, status: null, index: null }), []);
  const onDragEnd = useCallback(() => setDrag({ id: null, status: null, index: null }), []);
  const onDragOverAt = useCallback(
    (status, index) => setDrag((d) => (d.status === status && d.index === index ? d : { ...d, status, index })),
    [],
  );

  async function onDropAt(status, visibleIndex) {
    const id = drag.id;
    setDrag({ id: null, status: null, index: null });
    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    // visibleIndex tính trên danh sách ĐANG LỌC => đổi sang vị trí trong cột đầy đủ.
    const full = columns[status].filter((t) => t.id !== id);
    const visible = full.filter(matches);
    let index = full.length;
    if (visibleIndex < visible.length) index = full.indexOf(visible[visibleIndex]);
    else if (visible.length) index = full.indexOf(visible.at(-1)) + 1;

    // Thả lại đúng chỗ cũ => không cần gọi API.
    if (task.status === status && columns[status].indexOf(task) === index) return;
    await moveTo(task, status, index, full);
  }

  // Optimistic update: cập nhật giao diện NGAY, gọi API sau. Lỗi => tải lại dữ liệu thật.
  async function moveTo(task, status, index, siblings) {
    const position = positionBetween(siblings, index);
    const previous = tasks;
    setTasks((prev) => upsert(prev, { ...task, status, position }));
    try {
      const saved = await projectsApi.moveBoardTask(projectId, task.id, { status, index });
      setTasks((prev) => upsert(prev, saved));
    } catch (err) {
      setTasks(previous);
      setError(getErrorMessage(err));
      loadTasks();
    }
  }

  // Ô "Chuyển sang" trên điện thoại: đưa thẻ xuống CUỐI cột đích.
  // Hàm ổn định (không đổi giữa các lần render) để BoardCard (memo) không render lại thừa.
  const moveRef = useRef(null);
  useEffect(() => {
    moveRef.current = (id, status) => {
      const task = tasks?.find((t) => t.id === id);
      if (!task || task.status === status) return;
      const siblings = columns[status].filter((t) => t.id !== id);
      moveTo(task, status, siblings.length, siblings);
    };
  });
  const onMove = useCallback((id, status) => moveRef.current?.(id, status), []);

  async function handleQuickAdd(status, title) {
    try {
      const task = await projectsApi.createBoardTask(projectId, { title, status });
      setTasks((prev) => upsert(prev, task));
    } catch (err) {
      setError(getErrorMessage(err));
      throw err;
    }
  }

  const openTask = useCallback(
    (id) =>
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('task', id);
        return next;
      }),
    [setSearchParams],
  );
  const closeTask = () =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('task');
        return next;
      },
      { replace: true },
    );

  if (notFound) {
    return (
      <div className="card empty">
        <h1>Không tìm thấy dự án</h1>
        <p className="muted">Dự án không tồn tại hoặc bạn không phải thành viên.</p>
        <Link to="/projects" className="btn btn-primary">
          Về danh sách dự án
        </Link>
      </div>
    );
  }
  if (!project || !tasks) return error ? <Alert>{error}</Alert> : <Spinner />;

  const openTaskData = openTaskId ? tasks.find((t) => t.id === openTaskId) : null;
  const doneCount = columns.done.length;
  const percent = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const filtering = Boolean(q || assigneeFilter || priorityFilter);
  const onlineSet = new Set(online);
  const sortedMembers = [...project.members].sort((a, b) => onlineSet.has(b.user.id) - onlineSet.has(a.user.id));
  const viewers = project.members.filter((m) => m.user.id !== user.id && onlineSet.has(m.user.id)).map((m) => m.user);

  return (
    <div className="board-page">
      <Link to="/projects" className="back-link">
        ← Tất cả dự án
      </Link>

      <header className="board-head" style={{ borderLeftColor: project.color }}>
        <div>
          <h1>{project.name}</h1>
          {project.description && <p className="muted">{project.description}</p>}
          <p className="small muted">
            Vai trò của bạn: <strong>{ROLE_LABELS[project.myRole]}</strong> · {percent}% hoàn thành ({doneCount}/{tasks.length})
          </p>
        </div>
        <div className="board-head-actions">
          {viewers.length > 0 && (
            <p className="presence" title={viewers.map((u) => u.name).join(', ')}>
              <span className="presence-dot" aria-hidden="true" />
              {viewers.length === 1 ? `${viewers[0].name} cũng đang xem` : `${viewers.length} người khác đang xem`}
            </p>
          )}
          <ul className="avatar-stack" aria-label="Thành viên">
            {/* Người đang online xếp lên trước, có chấm xanh */}
            {sortedMembers.slice(0, 6).map((m) => (
              <li key={m.user.id} className={onlineSet.has(m.user.id) ? 'is-online' : ''}>
                <Avatar user={m.user} size={30} />
                {onlineSet.has(m.user.id) && <span className="sr-only"> (đang online)</span>}
              </li>
            ))}
            {project.members.length > 6 && <li className="avatar-more">+{project.members.length - 6}</li>}
          </ul>
          <Link to={`/projects/${project.id}/settings`} className="btn btn-ghost">
            {perms.has('member:manage') ? '👥 Thành viên & cài đặt' : '👥 Thành viên'}
          </Link>
          <button type="button" className="btn btn-ghost" onClick={() => setShowSidebar((s) => !s)} aria-pressed={showSidebar}>
            {showSidebar ? 'Ẩn hoạt động' : 'Hiện hoạt động'}
          </button>
        </div>
      </header>

      <Alert type="success" onClose={() => setNotice('')}>
        {notice}
      </Alert>
      <Alert onClose={() => setError('')}>{error}</Alert>

      <div className="board-filters" role="search">
        <label htmlFor="board-search" className="sr-only">
          Tìm công việc
        </label>
        <input id="board-search" type="search" placeholder="🔎 Tìm theo tiêu đề hoặc tag..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <label htmlFor="board-assignee" className="sr-only">
          Lọc theo người thực hiện
        </label>
        <select id="board-assignee" value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)}>
          <option value="">Mọi người</option>
          <option value="me">Việc của tôi</option>
          <option value="none">Chưa giao</option>
          {project.members
            .filter((m) => m.user.id !== user.id)
            .map((m) => (
              <option key={m.user.id} value={m.user.id}>
                {m.user.name}
              </option>
            ))}
        </select>
        <label htmlFor="board-priority" className="sr-only">
          Lọc theo độ ưu tiên
        </label>
        <select id="board-priority" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
          <option value="">Mọi độ ưu tiên</option>
          {Object.entries(PRIORITY_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        {filtering && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setSearch('');
              setAssigneeFilter('');
              setPriorityFilter('');
            }}
          >
            Xoá lọc
          </button>
        )}
      </div>

      <div className={`board-layout${showSidebar ? ' with-sidebar' : ''}`}>
        <div className="board" aria-label="Bảng Kanban">
          {STATUSES.map((status) => (
            <KanbanColumn
              key={status}
              status={status}
              tasks={columns[status].filter(matches)}
              canWrite={canWrite}
              draggingId={drag.id}
              dropIndex={drag.status === status ? drag.index : null}
              onOpen={openTask}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
              onDragOverAt={onDragOverAt}
              onDropAt={onDropAt}
              onQuickAdd={handleQuickAdd}
              onMove={onMove}
            />
          ))}
        </div>
        {showSidebar && <ProjectSidebar projectId={project.id} version={version} />}
      </div>

      {!canWrite && <p className="muted small">Bạn đang ở chế độ chỉ xem – không thể thêm hay kéo thả công việc.</p>}

      {openTaskId && (
        <TaskModal
          key={openTaskId}
          project={project}
          task={openTaskData}
          meId={user.id}
          onClose={closeTask}
          onSaved={(saved) => setTasks((prev) => upsert(prev, saved))}
          onDeleted={(id) => {
            setTasks((prev) => prev.filter((t) => t.id !== id));
            closeTask();
          }}
        />
      )}
    </div>
  );
}
