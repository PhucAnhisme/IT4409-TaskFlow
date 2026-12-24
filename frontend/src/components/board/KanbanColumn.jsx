// Một cột của bảng Kanban: nhận thẻ được thả vào (dragover/drop) + ô thêm nhanh công việc.
import { useRef, useState } from 'react';
import { STATUS_LABELS } from '../../utils/format.js';
import BoardCard from './BoardCard.jsx';

// Tìm vị trí chèn: thẻ đầu tiên có điểm giữa nằm DƯỚI con trỏ chuột.
function dropIndexAt(listEl, clientY, draggingId) {
  const cards = [...listEl.querySelectorAll('.board-card')].filter((el) => el.dataset.taskId !== draggingId);
  const index = cards.findIndex((el) => {
    const box = el.getBoundingClientRect();
    return clientY < box.top + box.height / 2;
  });
  return index === -1 ? cards.length : index;
}

export default function KanbanColumn({
  status,
  tasks,
  canWrite,
  draggingId,
  dropIndex,
  onOpen,
  onDragStart,
  onDragEnd,
  onDragOverAt,
  onDropAt,
  onQuickAdd,
  onMove,
}) {
  const listRef = useRef(null);
  const [title, setTitle] = useState('');
  const [adding, setAdding] = useState(false);

  const visible = tasks.filter((t) => t.id !== draggingId);
  const showPlaceholder = draggingId && dropIndex !== null;

  async function handleQuickAdd(e) {
    e.preventDefault();
    const value = title.trim();
    if (!value) return;
    setAdding(true);
    try {
      await onQuickAdd(status, value);
      setTitle('');
    } finally {
      setAdding(false);
    }
  }

  return (
    <section
      className={`board-column column-${status}${showPlaceholder ? ' is-over' : ''}`}
      aria-labelledby={`col-${status}`}
      onDragOver={(e) => {
        if (!draggingId) return;
        e.preventDefault(); // bắt buộc: mặc định trình duyệt KHÔNG cho thả
        e.dataTransfer.dropEffect = 'move';
        onDragOverAt(status, dropIndexAt(listRef.current, e.clientY, draggingId));
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) onDragOverAt(null, null);
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (draggingId) onDropAt(status, dropIndexAt(listRef.current, e.clientY, draggingId));
      }}
    >
      <header className="board-column-head">
        <h2 id={`col-${status}`}>{STATUS_LABELS[status]}</h2>
        <span className="count" aria-label={`${tasks.length} công việc`}>
          {tasks.length}
        </span>
      </header>

      <div className="board-list" ref={listRef}>
        {/* Thẻ đang kéo GIỮ NGUYÊN chỗ trong DOM (chỉ làm mờ): xoá/di chuyển nó giữa lúc kéo
            sẽ khiến trình duyệt huỷ thao tác kéo. Chỗ thả được đánh dấu bằng placeholder. */}
        {tasks.map((task) => {
          const isDragged = task.id === draggingId;
          const before = !isDragged && showPlaceholder && visible.indexOf(task) === dropIndex;
          return (
            <div key={task.id} className="board-slot">
              {before && <div className="drop-placeholder" aria-hidden="true" />}
              <BoardCard
                task={task}
                draggable={canWrite}
                dragging={isDragged}
                onOpen={onOpen}
                onDragStart={onDragStart}
                onDragEnd={onDragEnd}
                onMove={onMove}
              />
            </div>
          );
        })}
        {showPlaceholder && dropIndex >= visible.length && <div className="drop-placeholder" aria-hidden="true" />}
        {tasks.length === 0 && !showPlaceholder && <p className="board-empty">Chưa có công việc</p>}
      </div>

      {canWrite && (
        <form className="quick-add" onSubmit={handleQuickAdd}>
          <label htmlFor={`quick-${status}`} className="sr-only">
            Thêm công việc vào cột {STATUS_LABELS[status]}
          </label>
          <input
            id={`quick-${status}`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="+ Thêm công việc"
            maxLength={120}
            disabled={adding}
          />
        </form>
      )}
    </section>
  );
}
