// Lec 6 – Props (dữ liệu từ cha xuống) + callback (con báo ngược lên cha).
// Component này KHÔNG tự gọi API; nó chỉ báo "người dùng muốn đổi trạng thái/xoá",
// component cha (TasksPage) quyết định làm gì.
import { Link } from 'react-router-dom';
import { formatDate, isOverdue, PRIORITY_LABELS, STATUS_LABELS } from '../utils/format.js';

export default function TaskCard({ task, onToggleDone, onDelete, busy }) {
  const overdue = isOverdue(task);
  const done = task.status === 'done';

  return (
    <article className={`task-card priority-${task.priority}${done ? ' is-done' : ''}`} aria-busy={busy}>
      <input
        type="checkbox"
        className="task-check"
        checked={done}
        disabled={busy}
        onChange={() => onToggleDone(task)}
        aria-label={done ? `Đánh dấu "${task.title}" chưa xong` : `Đánh dấu "${task.title}" đã xong`}
      />

      <div className="task-body">
        <h3 className="task-title">
          {/* React tự escape nội dung => tiêu đề chứa <script> cũng chỉ hiện ra dạng chữ (chống XSS, Lec 9) */}
          <Link to={`/tasks/${task.id}`}>{task.title}</Link>
        </h3>
        {task.description && <p className="task-desc">{task.description}</p>}

        <ul className="task-meta" aria-label="Thông tin công việc">
          <li className={`badge badge-${task.status}`}>{STATUS_LABELS[task.status]}</li>
          <li className={`badge badge-priority-${task.priority}`}>Ưu tiên: {PRIORITY_LABELS[task.priority]}</li>
          {task.dueDate && (
            <li className={`badge${overdue ? ' badge-overdue' : ''}`}>
              <time dateTime={task.dueDate}>Hạn: {formatDate(task.dueDate)}</time>
              {overdue && ' · Quá hạn'}
            </li>
          )}
          {task.tags.map((tag) => (
            <li key={tag} className="tag">
              #{tag}
            </li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        className="btn btn-icon btn-danger-ghost"
        onClick={() => onDelete(task)}
        disabled={busy}
        aria-label={`Xoá "${task.title}"`}
        title="Xoá"
      >
        🗑
      </button>
    </article>
  );
}
