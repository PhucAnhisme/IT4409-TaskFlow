// BTL – Trang "Dự án": các dự án tôi tham gia + việc được giao cho tôi ở mọi dự án.
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getErrorMessage, getFieldErrors } from '../api/client.js';
import * as projectsApi from '../api/projects.js';
import Alert from '../components/Alert.jsx';
import FormField from '../components/FormField.jsx';
import Spinner from '../components/Spinner.jsx';
import { useSocketEvent } from '../context/SocketContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatDate, isOverdue, PRIORITY_LABELS, PROJECT_COLORS, ROLE_LABELS, STATUS_LABELS } from '../utils/format.js';

function CreateProjectForm({ onCreated, onCancel }) {
  const [values, setValues] = useState({ name: '', description: '', color: PROJECT_COLORS[0] });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const change = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    if (!values.name.trim()) {
      setErrors({ name: 'Tên dự án không được trống' });
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      onCreated(await projectsApi.createProject({ ...values, name: values.name.trim(), description: values.description.trim() }));
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card task-form" onSubmit={handleSubmit} noValidate>
      <h2 className="card-title">Dự án mới</h2>
      <Alert onClose={() => setFormError('')}>{formError}</Alert>
      <FormField label="Tên dự án *" id="p-name" error={errors.name}>
        <input id="p-name" name="name" value={values.name} onChange={change} maxLength={80} placeholder="Ví dụ: Đồ án IT4409" autoFocus />
      </FormField>
      <FormField label="Mô tả" id="p-desc" error={errors.description}>
        <textarea id="p-desc" name="description" rows={2} value={values.description} onChange={change} maxLength={500} />
      </FormField>
      <fieldset className="color-picker">
        <legend>Màu</legend>
        {PROJECT_COLORS.map((c) => (
          <label key={c} className="color-swatch" style={{ background: c }} title={c}>
            <input type="radio" name="color" value={c} checked={values.color === c} onChange={change} aria-label={`Màu ${c}`} />
          </label>
        ))}
      </fieldset>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
          Huỷ
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Đang tạo...' : 'Tạo dự án'}
        </button>
      </div>
    </form>
  );
}

function ProjectCard({ project }) {
  const { todo, doing, done } = project.taskCounts;
  const total = todo + doing + done;
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <article className="card project-card" style={{ borderTopColor: project.color }}>
      <h3 className="project-name">
        <Link to={`/projects/${project.id}`}>{project.name}</Link>
      </h3>
      {project.description && <p className="task-desc">{project.description}</p>}
      <ul className="task-meta">
        <li className="badge">{ROLE_LABELS[project.myRole]}</li>
        <li className="badge">👥 {project.memberCount}</li>
        <li className="badge">
          {todo} cần làm · {doing} đang làm · {done} xong
        </li>
      </ul>
      <div className="progress" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Tiến độ">
        <span style={{ width: `${percent}%` }} />
      </div>
    </article>
  );
}

export default function ProjectsPage() {
  useDocumentTitle('Dự án');
  const location = useLocation();
  const [projects, setProjects] = useState(null);
  const [assigned, setAssigned] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.notice ?? '');
  const [showForm, setShowForm] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([projectsApi.listProjects({ signal }), projectsApi.listAssignedToMe({}, { signal })])
      .then(([list, mine]) => {
        setProjects(list);
        setAssigned(mine);
        setError('');
      })
      .catch((err) => {
        const msg = getErrorMessage(err);
        if (msg) setError(msg);
      });
    return () => controller.abort();
  }, [reloadKey]);

  // Được thêm vào / bị xoá khỏi dự án, được giao việc => tải lại danh sách.
  const reload = () => setReloadKey((k) => k + 1);
  useSocketEvent('notification:new', reload);
  useSocketEvent('project:removed', reload);

  function handleCreated(project) {
    setShowForm(false);
    setNotice(`Đã tạo dự án “${project.name}”. Bấm vào để mở bảng công việc.`);
    reload();
  }

  return (
    <>
      <div className="page-head">
        <h1>Dự án của tôi</h1>
        {!showForm && (
          <button type="button" className="btn btn-primary" onClick={() => setShowForm(true)}>
            + Dự án mới
          </button>
        )}
      </div>

      <Alert type="success" onClose={() => setNotice('')}>
        {notice}
      </Alert>
      <Alert onClose={() => setError('')}>{error}</Alert>

      {showForm && <CreateProjectForm onCreated={handleCreated} onCancel={() => setShowForm(false)} />}

      {projects === null ? (
        !error && <Spinner />
      ) : projects.length === 0 ? (
        <div className="card empty">
          <p>Bạn chưa tham gia dự án nào.</p>
          <p className="muted">Tạo dự án mới rồi mời bạn bè bằng email, hoặc nhờ trưởng nhóm thêm bạn vào dự án.</p>
        </div>
      ) : (
        <div className="project-grid">
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
      )}

      <section aria-labelledby="assigned-heading" className="assigned">
        <h2 id="assigned-heading" className="section-title-left">
          Việc được giao cho tôi <span className="muted">({assigned.length})</span>
        </h2>
        {assigned.length === 0 ? (
          <p className="muted">Không có việc nào đang chờ bạn 🎉</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Công việc chưa hoàn thành được giao cho tôi</caption>
              <thead>
                <tr>
                  <th scope="col">Công việc</th>
                  <th scope="col">Dự án</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Ưu tiên</th>
                  <th scope="col">Hạn chót</th>
                </tr>
              </thead>
              <tbody>
                {assigned.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <Link to={`/projects/${t.project.id}?task=${t.id}`}>{t.title}</Link>
                    </td>
                    <td>
                      <span className="dot" style={{ background: t.project.color }} aria-hidden="true" /> {t.project.name}
                    </td>
                    <td>{STATUS_LABELS[t.status]}</td>
                    <td>{PRIORITY_LABELS[t.priority]}</td>
                    <td className={isOverdue(t) ? 'text-danger' : undefined}>
                      {t.dueDate ? formatDate(t.dueDate) : '—'}
                      {isOverdue(t) && ' (quá hạn)'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
