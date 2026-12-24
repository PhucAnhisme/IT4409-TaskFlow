// Cửa sổ chi tiết công việc: sửa thông tin, giao việc, checklist, bình luận + @nhắc tên (realtime).
// Lec 2 – Thẻ <dialog> gốc của HTML: showModal() tự khoá nền, bẫy focus, Esc để đóng.
import { useEffect, useMemo, useRef, useState } from 'react';
import { getErrorMessage, getFieldErrors } from '../../api/client.js';
import * as projectsApi from '../../api/projects.js';
import { useSocketEvent } from '../../context/SocketContext.jsx';
import { formatDateTime, PRIORITY_LABELS, STATUS_LABELS, timeAgo, toDateInputValue } from '../../utils/format.js';
import Alert from '../Alert.jsx';
import Avatar from '../Avatar.jsx';
import FormField from '../FormField.jsx';
import MentionTextarea, { renderMentions } from './MentionTextarea.jsx';

function toForm(task) {
  return {
    title: task.title,
    description: task.description ?? '',
    status: task.status,
    priority: task.priority,
    dueDate: toDateInputValue(task.dueDate),
    assignee: task.assignee?.id ?? '',
    tags: (task.tags ?? []).join(', '),
  };
}

function toPayload(values) {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    status: values.status,
    priority: values.priority,
    dueDate: values.dueDate || null,
    assignee: values.assignee || null,
    tags: [...new Set(values.tags.split(',').map((t) => t.trim()).filter(Boolean))],
  };
}

// ---- Checklist con: tiến độ, thêm, tích xong, xoá ----
function Checklist({ projectId, task, canWrite, onChange }) {
  const items = task.checklist ?? [];
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const done = items.filter((i) => i.done).length;
  const percent = items.length ? Math.round((done / items.length) * 100) : 0;

  async function run(action) {
    setPending(true);
    setError('');
    try {
      onChange(await action());
      return true;
    } catch (err) {
      setError(getErrorMessage(err));
      return false;
    } finally {
      setPending(false);
    }
  }

  async function handleAdd(e) {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    if (await run(() => projectsApi.addChecklistItem(projectId, task.id, value))) setText('');
  }

  if (!canWrite && items.length === 0) return null;

  return (
    <section className="checklist" aria-labelledby="checklist-heading">
      <h3 id="checklist-heading">
        Checklist {items.length > 0 && <span className="muted">({done}/{items.length})</span>}
      </h3>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {items.length > 0 && (
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Tiến độ checklist">
          <span className={percent === 100 ? 'is-complete' : ''} style={{ width: `${percent}%` }} />
        </div>
      )}
      <ul className="checklist-items">
        {items.map((item) => (
          <li key={item.id} className={item.done ? 'is-done' : ''}>
            <label>
              <input
                type="checkbox"
                checked={item.done}
                disabled={!canWrite || pending}
                onChange={() => run(() => projectsApi.updateChecklistItem(projectId, task.id, item.id, { done: !item.done }))}
              />
              <span>{item.text}</span>
            </label>
            {canWrite && (
              <button
                type="button"
                className="btn btn-icon checklist-remove"
                disabled={pending}
                aria-label={`Xoá mục “${item.text}”`}
                onClick={() => run(() => projectsApi.deleteChecklistItem(projectId, task.id, item.id))}
              >
                ✕
              </button>
            )}
          </li>
        ))}
      </ul>
      {canWrite && items.length < 30 && (
        <form className="checklist-add" onSubmit={handleAdd}>
          <label htmlFor="checklist-new" className="sr-only">
            Thêm mục checklist
          </label>
          <input id="checklist-new" value={text} maxLength={200} placeholder="+ Thêm mục" onChange={(e) => setText(e.target.value)} disabled={pending} />
          <button type="submit" className="btn btn-ghost" disabled={pending || !text.trim()}>
            Thêm
          </button>
        </form>
      )}
    </section>
  );
}

function Comments({ projectId, taskId, canComment, canDeleteAny, meId, members }) {
  const [comments, setComments] = useState(null);
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState(null); // { id, body }
  const endRef = useRef(null);
  const others = useMemo(() => members.filter((u) => u.id !== meId), [members, meId]);
  const names = useMemo(() => members.map((u) => u.name), [members]);

  useEffect(() => {
    const controller = new AbortController();
    projectsApi
      .listComments(projectId, taskId, { signal: controller.signal })
      .then(setComments)
      .catch((err) => {
        const msg = getErrorMessage(err);
        if (msg) setError(msg);
      });
    return () => controller.abort();
  }, [projectId, taskId]);

  // Bình luận mới của người khác hiện ngay (người gửi cũng nhận => bỏ trùng theo id).
  useSocketEvent('comment:new', (c) => {
    if (c.task !== taskId) return;
    setComments((prev) => (prev && !prev.some((x) => x.id === c.id) ? [...prev, c] : prev));
  });
  useSocketEvent('comment:update', (c) => {
    if (c.task === taskId) setComments((prev) => prev?.map((x) => (x.id === c.id ? c : x)) ?? prev);
  });
  useSocketEvent('comment:delete', ({ id, task }) => {
    if (task === taskId) setComments((prev) => prev?.filter((x) => x.id !== id) ?? prev);
  });

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [comments?.length]);

  async function handleSend(e) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    setSending(true);
    setError('');
    try {
      const c = await projectsApi.addComment(projectId, taskId, text);
      setComments((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
      setBody('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  }

  async function handleEdit(e) {
    e.preventDefault();
    const text = editing.body.trim();
    if (!text) return;
    setSending(true);
    setError('');
    try {
      const c = await projectsApi.updateComment(projectId, taskId, editing.id, text);
      setComments((prev) => prev.map((x) => (x.id === c.id ? c : x)));
      setEditing(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Xoá bình luận này?')) return;
    try {
      await projectsApi.deleteComment(projectId, taskId, id);
      setComments((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <section className="comments" aria-labelledby="comments-heading">
      <h3 id="comments-heading">Bình luận {comments && <span className="muted">({comments.length})</span>}</h3>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {comments === null ? (
        <p className="muted">Đang tải...</p>
      ) : comments.length === 0 ? (
        <p className="muted">Chưa có bình luận.</p>
      ) : (
        <ol className="comment-list">
          {comments.map((c) => (
            <li key={c.id} className="comment">
              <Avatar user={c.author} size={30} />
              <div className="comment-body">
                <p className="comment-head">
                  <strong>{c.author?.name ?? 'Tài khoản đã xoá'}</strong>{' '}
                  <time className="muted" dateTime={c.createdAt} title={formatDateTime(c.createdAt)}>
                    {timeAgo(c.createdAt)}
                  </time>
                  {c.editedAt && (
                    <span className="muted small" title={`Sửa lúc ${formatDateTime(c.editedAt)}`}>
                      {' '}
                      (đã sửa)
                    </span>
                  )}
                  {c.author?.id === meId && canComment && editing?.id !== c.id && (
                    <button type="button" className="link-button" onClick={() => setEditing({ id: c.id, body: c.body })}>
                      Sửa
                    </button>
                  )}
                  {(c.author?.id === meId || canDeleteAny) && (
                    <button type="button" className="link-button danger" onClick={() => handleDelete(c.id)}>
                      Xoá
                    </button>
                  )}
                </p>
                {editing?.id === c.id ? (
                  <form className="comment-edit" onSubmit={handleEdit}>
                    <label htmlFor={`edit-${c.id}`} className="sr-only">
                      Sửa bình luận
                    </label>
                    <MentionTextarea
                      id={`edit-${c.id}`}
                      rows={2}
                      maxLength={2000}
                      value={editing.body}
                      members={others}
                      autoFocus
                      onChange={(text) => setEditing((v) => ({ ...v, body: text }))}
                      onSubmit={handleEdit}
                    />
                    <div className="comment-edit-actions">
                      <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
                        Huỷ
                      </button>
                      <button type="submit" className="btn btn-primary" disabled={sending || !editing.body.trim()}>
                        Lưu
                      </button>
                    </div>
                  </form>
                ) : (
                  // React tự escape => nội dung kiểu <script> chỉ hiện ra dạng chữ (chống XSS)
                  <p className="comment-text">{renderMentions(c.body, names)}</p>
                )}
              </div>
            </li>
          ))}
          <li ref={endRef} aria-hidden="true" />
        </ol>
      )}
      {canComment && (
        <form className="comment-form" onSubmit={handleSend}>
          <label htmlFor="comment-body" className="sr-only">
            Viết bình luận
          </label>
          <MentionTextarea
            id="comment-body"
            rows={2}
            value={body}
            maxLength={2000}
            members={others}
            onChange={setBody}
            onSubmit={handleSend}
            placeholder="Viết bình luận... gõ @ để nhắc tên (Ctrl + Enter để gửi)"
          />
          <button type="submit" className="btn btn-primary" disabled={sending || !body.trim()}>
            {sending ? 'Đang gửi...' : 'Gửi'}
          </button>
        </form>
      )}
    </section>
  );
}

export default function TaskModal({ project, task, meId, onClose, onSaved, onDeleted }) {
  const dialogRef = useRef(null);
  const perms = new Set(project.myPermissions);
  const canWrite = perms.has('task:write');
  const canDelete = perms.has('task:delete_any') || (perms.has('task:delete_own') && task?.createdBy?.id === meId);

  const [values, setValues] = useState(() => (task ? toForm(task) : null));
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // Người khác sửa task này (realtime) trong lúc mình chưa sửa gì => cập nhật form theo.
  useEffect(() => {
    if (task && !dirty) setValues(toForm(task));
  }, [task, dirty]);

  const assignable = project.members.filter((m) => m.role !== 'viewer');
  const memberUsers = useMemo(() => project.members.map((m) => m.user), [project.members]);

  function change(e) {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [e.target.name]: undefined }));
    setDirty(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!values.title.trim()) {
      setErrors({ title: 'Tiêu đề không được để trống' });
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const saved = await projectsApi.updateBoardTask(project.id, task.id, toPayload(values));
      onSaved(saved);
      setDirty(false);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Xoá công việc “${task.title}”? Bình luận của nó cũng bị xoá.`)) return;
    try {
      await projectsApi.deleteBoardTask(project.id, task.id);
      onDeleted(task.id);
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // Bấm vào vùng nền mờ (chính thẻ dialog, không phải nội dung bên trong) => đóng
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="modal-inner">
        <header className="modal-head">
          <h2 id="modal-title">{task ? task.title : 'Không tìm thấy công việc'}</h2>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Đóng">
            ✕
          </button>
        </header>

        {!task ? (
          <p className="muted">Công việc này không tồn tại hoặc đã bị xoá.</p>
        ) : (
          <>
            <Alert onClose={() => setFormError('')}>{formError}</Alert>
            <form className="task-form" onSubmit={handleSave} noValidate>
              <fieldset disabled={!canWrite || saving} className="plain-fieldset">
                <FormField label="Tiêu đề *" id="m-title" error={errors.title}>
                  <input id="m-title" name="title" value={values.title} onChange={change} maxLength={120} />
                </FormField>
                <FormField label="Mô tả" id="m-desc" error={errors.description}>
                  <textarea id="m-desc" name="description" rows={4} value={values.description} onChange={change} maxLength={2000} />
                </FormField>
                <div className="form-row">
                  <FormField label="Trạng thái" id="m-status">
                    <select id="m-status" name="status" value={values.status} onChange={change}>
                      {Object.entries(STATUS_LABELS).map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </FormField>
                  <FormField label="Độ ưu tiên" id="m-priority">
                    <select id="m-priority" name="priority" value={values.priority} onChange={change}>
                      {Object.entries(PRIORITY_LABELS).map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </FormField>
                  <FormField label="Hạn chót" id="m-due" error={errors.dueDate}>
                    <input id="m-due" name="dueDate" type="date" value={values.dueDate} onChange={change} />
                  </FormField>
                </div>
                <div className="form-row form-row-2">
                  <FormField label="Người thực hiện" id="m-assignee" error={errors.assignee}>
                    <select id="m-assignee" name="assignee" value={values.assignee} onChange={change}>
                      <option value="">— Chưa giao —</option>
                      {assignable.map((m) => (
                        <option key={m.user.id} value={m.user.id}>
                          {m.user.name}
                          {m.user.id === meId ? ' (tôi)' : ''}
                        </option>
                      ))}
                    </select>
                  </FormField>
                  <FormField label="Tag" id="m-tags" hint="Phân cách bằng dấu phẩy" error={errors.tags}>
                    <input id="m-tags" name="tags" value={values.tags} onChange={change} />
                  </FormField>
                </div>
              </fieldset>

              <p className="muted small">
                Tạo bởi {task.createdBy?.name ?? 'tài khoản đã xoá'} · {formatDateTime(task.createdAt)} · cập nhật{' '}
                {timeAgo(task.updatedAt)}
              </p>

              <div className="form-actions">
                {canDelete && (
                  <button type="button" className="btn btn-danger-ghost" onClick={handleDelete}>
                    Xoá
                  </button>
                )}
                <span className="spacer" />
                {canWrite ? (
                  <button type="submit" className="btn btn-primary" disabled={saving || !dirty}>
                    {saving ? 'Đang lưu...' : dirty ? 'Lưu thay đổi' : 'Đã lưu'}
                  </button>
                ) : (
                  <span className="muted small">Bạn chỉ có quyền xem</span>
                )}
              </div>
            </form>

            <Checklist projectId={project.id} task={task} canWrite={canWrite} onChange={onSaved} />

            <Comments
              projectId={project.id}
              taskId={task.id}
              meId={meId}
              members={memberUsers}
              canComment={perms.has('comment:create')}
              canDeleteAny={perms.has('comment:delete_any')}
            />
          </>
        )}
      </div>
    </dialog>
  );
}
