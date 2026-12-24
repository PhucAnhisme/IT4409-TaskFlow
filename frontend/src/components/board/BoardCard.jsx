// Thẻ công việc trên bảng Kanban.
// Lec 4 – HTML5 Drag and Drop API: draggable + dragstart/dragend.
// Màn hình cảm ứng không kéo thả được bằng HTML5 DnD => hiện thêm ô "Chuyển sang" (CSS media query).
import { memo } from 'react';
import { formatDate, isOverdue, PRIORITY_LABELS, STATUS_LABELS } from '../../utils/format.js';
import Avatar from '../Avatar.jsx';

function BoardCard({ task, draggable, dragging, onOpen, onDragStart, onDragEnd, onMove }) {
  const overdue = isOverdue(task);
  const checklist = task.checklist ?? [];
  const checked = checklist.filter((i) => i.done).length;
  return (
    <article
      className={`board-card priority-${task.priority}${dragging ? ' is-dragging' : ''}${task.status === 'done' ? ' is-done' : ''}`}
      draggable={draggable}
      data-task-id={task.id}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', task.id); // Firefox bắt buộc có dữ liệu mới cho kéo
        onDragStart(task.id);
      }}
      onDragEnd={onDragEnd}
    >
      <button type="button" className="board-card-open" onClick={() => onOpen(task.id)}>
        <span className="board-card-title">{task.title}</span>
      </button>
      {task.tags?.length > 0 && (
        <ul className="task-meta">
          {task.tags.slice(0, 3).map((tag) => (
            <li key={tag} className="tag">
              #{tag}
            </li>
          ))}
        </ul>
      )}
      <div className="board-card-foot">
        <span className={`badge badge-priority-${task.priority}`}>{PRIORITY_LABELS[task.priority]}</span>
        {task.dueDate && (
          <span className={`badge${overdue ? ' badge-overdue' : ''}`} title={overdue ? 'Quá hạn' : 'Hạn chót'}>
            📅 {formatDate(task.dueDate)}
          </span>
        )}
        {checklist.length > 0 && (
          <span
            className={`badge${checked === checklist.length ? ' badge-complete' : ''}`}
            title={`Checklist: xong ${checked}/${checklist.length}`}
          >
            ☑ {checked}/{checklist.length}
          </span>
        )}
        <Avatar user={task.assignee} size={24} />
      </div>
      {draggable && onMove && (
        <label className="card-move">
          <span className="sr-only">Chuyển “{task.title}” sang cột</span>
          <select value={task.status} onChange={(e) => onMove(task.id, e.target.value)}>
            {Object.entries(STATUS_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {v === task.status ? `Đang ở: ${l}` : `→ ${l}`}
              </option>
            ))}
          </select>
        </label>
      )}
    </article>
  );
}

// memo: chỉ render lại thẻ khi props thay đổi (bảng có thể có hàng trăm thẻ).
export default memo(BoardCard);
