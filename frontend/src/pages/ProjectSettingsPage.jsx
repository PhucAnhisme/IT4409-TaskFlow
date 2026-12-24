// BTL – Thành viên & cài đặt dự án.
// Giao diện ẩn/hiện nút theo myPermissions, nhưng quyền thật vẫn do SERVER kiểm tra (Lec 9).
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getErrorMessage, getFieldErrors } from '../api/client.js';
import * as projectsApi from '../api/projects.js';
import Alert from '../components/Alert.jsx';
import Avatar from '../components/Avatar.jsx';
import InviteLinks from '../components/board/InviteLinks.jsx';
import FormField from '../components/FormField.jsx';
import Spinner from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocketEvent } from '../context/SocketContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatDate, PROJECT_COLORS, ROLE_HINTS, ROLE_LABELS } from '../utils/format.js';

const RANK = { owner: 3, admin: 2, member: 1, viewer: 0 };
const ASSIGNABLE = ['admin', 'member', 'viewer'];

export default function ProjectSettingsPage() {
  const { projectId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [invite, setInvite] = useState({ email: '', role: 'member' });
  const [inviteErrors, setInviteErrors] = useState({});
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  useDocumentTitle(project ? `Thành viên · ${project.name}` : 'Thành viên');

  const load = useCallback(
    (signal) =>
      projectsApi.getProject(projectId, { signal }).then(
        (p) => {
          setProject(p);
          setInfo((prev) => prev ?? { name: p.name, description: p.description, color: p.color });
        },
        (err) => {
          if (err.response?.status === 404) navigate('/projects', { replace: true, state: { notice: 'Không tìm thấy dự án.' } });
          else if (getErrorMessage(err)) setError(getErrorMessage(err));
        },
      ),
    [projectId, navigate],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useSocketEvent('project:updated', (p) => p.id === projectId && load());
  useSocketEvent('project:removed', (p) => p.projectId === projectId && navigate('/projects', { replace: true, state: { notice: 'Bạn đã bị xoá khỏi dự án.' } }));

  if (!project) return error ? <Alert>{error}</Alert> : <Spinner />;

  const perms = new Set(project.myPermissions);
  const myRank = RANK[project.myRole];
  const canManage = perms.has('member:manage');

  // Chạy một thao tác, hiện thông báo thành công/lỗi. Dùng chung cho mọi nút trên trang.
  async function run(action, success) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await action();
      if (result?.members) setProject(result);
      if (success) setNotice(success);
      return true;
    } catch (err) {
      setError(getErrorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleInvite(e) {
    e.preventDefault();
    setInviteErrors({});
    try {
      setBusy(true);
      setError('');
      const updated = await projectsApi.addMember(projectId, { email: invite.email.trim(), role: invite.role });
      setProject(updated);
      setNotice(`Đã thêm ${invite.email.trim()} vào dự án.`);
      setInvite({ email: '', role: 'member' });
    } catch (err) {
      setInviteErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const memberName = (id) => project.members.find((m) => m.user.id === id)?.user.name;

  return (
    <div className="settings-page">
      <Link to={`/projects/${projectId}`} className="back-link">
        ← Về bảng công việc
      </Link>
      <h1>{project.name}</h1>

      <Alert type="success" onClose={() => setNotice('')}>
        {notice}
      </Alert>
      <Alert onClose={() => setError('')}>{error}</Alert>

      <section className="card" aria-labelledby="members-heading">
        <h2 id="members-heading" className="card-title">
          Thành viên ({project.members.length})
        </h2>

        {canManage && (
          <form className="invite-form" onSubmit={handleInvite} noValidate>
            <FormField label="Thêm thành viên bằng email" id="invite-email" error={inviteErrors.email} hint="Người được thêm phải đăng ký tài khoản trước">
              <input
                id="invite-email"
                type="email"
                value={invite.email}
                onChange={(e) => setInvite((v) => ({ ...v, email: e.target.value }))}
                placeholder="ban@example.com"
                required
              />
            </FormField>
            <FormField label="Vai trò" id="invite-role">
              <select id="invite-role" value={invite.role} onChange={(e) => setInvite((v) => ({ ...v, role: e.target.value }))}>
                {ASSIGNABLE.filter((r) => RANK[r] < myRank).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </FormField>
            <button type="submit" className="btn btn-primary" disabled={busy || !invite.email.trim()}>
              Thêm
            </button>
          </form>
        )}

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Thành viên</th>
                <th scope="col">Vai trò</th>
                <th scope="col">Tham gia</th>
                <th scope="col">
                  <span className="sr-only">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {project.members.map((m) => {
                const isMe = m.user.id === user.id;
                const manageable = canManage && !isMe && RANK[m.role] < myRank;
                return (
                  <tr key={m.user.id}>
                    <td>
                      <span className="member-cell">
                        <Avatar user={m.user} size={32} />
                        <span>
                          {m.user.name} {isMe && <span className="muted">(bạn)</span>}
                          <br />
                          <small className="muted">{m.user.email}</small>
                        </span>
                      </span>
                    </td>
                    <td>
                      {manageable ? (
                        <>
                          <label htmlFor={`role-${m.user.id}`} className="sr-only">
                            Vai trò của {m.user.name}
                          </label>
                          <select
                            id={`role-${m.user.id}`}
                            value={m.role}
                            disabled={busy}
                            onChange={(e) =>
                              run(() => projectsApi.changeRole(projectId, m.user.id, e.target.value), `Đã đổi vai trò của ${m.user.name}.`)
                            }
                          >
                            {ASSIGNABLE.filter((r) => RANK[r] < myRank).map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABELS[r]}
                              </option>
                            ))}
                          </select>
                        </>
                      ) : (
                        <span className={`badge role-${m.role}`} title={ROLE_HINTS[m.role]}>
                          {ROLE_LABELS[m.role]}
                        </span>
                      )}
                    </td>
                    <td>{formatDate(m.joinedAt)}</td>
                    <td className="cell-actions">
                      {manageable && (
                        <button
                          type="button"
                          className="btn btn-danger-ghost"
                          disabled={busy}
                          onClick={() =>
                            window.confirm(`Xoá ${m.user.name} khỏi dự án? Các việc đang giao cho họ sẽ trở thành "chưa giao".`) &&
                            run(async () => {
                              await projectsApi.removeMember(projectId, m.user.id);
                              return projectsApi.getProject(projectId);
                            }, `Đã xoá ${m.user.name} khỏi dự án.`)
                          }
                        >
                          Xoá
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <details className="role-help">
          <summary>Mỗi vai trò làm được gì?</summary>
          <dl>
            {Object.entries(ROLE_LABELS).map(([role, label]) => (
              <div key={role}>
                <dt>{label}</dt>
                <dd>{ROLE_HINTS[role]}</dd>
              </div>
            ))}
          </dl>
        </details>
      </section>

      {canManage && <InviteLinks projectId={projectId} myRole={project.myRole} />}

      {perms.has('project:update') && info && (
        <section className="card" aria-labelledby="info-heading">
          <h2 id="info-heading" className="card-title">
            Thông tin dự án
          </h2>
          <form
            className="task-form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              run(() => projectsApi.updateProject(projectId, { ...info, name: info.name.trim(), description: info.description.trim() }), 'Đã lưu thông tin dự án.');
            }}
          >
            <FormField label="Tên dự án" id="s-name">
              <input id="s-name" value={info.name} maxLength={80} onChange={(e) => setInfo((v) => ({ ...v, name: e.target.value }))} />
            </FormField>
            <FormField label="Mô tả" id="s-desc">
              <textarea id="s-desc" rows={2} maxLength={500} value={info.description} onChange={(e) => setInfo((v) => ({ ...v, description: e.target.value }))} />
            </FormField>
            <fieldset className="color-picker">
              <legend>Màu</legend>
              {PROJECT_COLORS.map((c) => (
                <label key={c} className="color-swatch" style={{ background: c }}>
                  <input type="radio" name="s-color" value={c} checked={info.color === c} onChange={() => setInfo((v) => ({ ...v, color: c }))} aria-label={`Màu ${c}`} />
                </label>
              ))}
            </fieldset>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={busy || !info.name.trim()}>
                Lưu
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="card danger-zone" aria-labelledby="danger-heading">
        <h2 id="danger-heading" className="card-title">
          Vùng nguy hiểm
        </h2>

        {project.myRole !== 'owner' && (
          <div className="danger-row">
            <p>Rời dự án. Bạn sẽ không còn thấy các công việc của dự án này.</p>
            <button
              type="button"
              className="btn btn-danger-ghost"
              disabled={busy}
              onClick={async () => {
                if (!window.confirm('Bạn chắc chắn muốn rời dự án?')) return;
                const ok = await run(() => projectsApi.removeMember(projectId, user.id));
                if (ok) navigate('/projects', { replace: true, state: { notice: `Bạn đã rời dự án “${project.name}”.` } });
              }}
            >
              Rời dự án
            </button>
          </div>
        )}

        {perms.has('project:transfer') && project.members.length > 1 && (
          <form
            className="danger-row"
            onSubmit={(e) => {
              e.preventDefault();
              const target = new FormData(e.currentTarget).get('target');
              if (!target || !window.confirm(`Chuyển quyền chủ dự án cho ${memberName(target)}? Bạn sẽ trở thành Quản trị.`)) return;
              run(() => projectsApi.transferOwnership(projectId, target), `Đã chuyển quyền sở hữu cho ${memberName(target)}.`);
            }}
          >
            <p>
              <label htmlFor="transfer-target">Chuyển quyền chủ dự án cho</label>
            </p>
            <select id="transfer-target" name="target" defaultValue="">
              <option value="" disabled>
                — Chọn thành viên —
              </option>
              {project.members
                .filter((m) => m.user.id !== user.id)
                .map((m) => (
                  <option key={m.user.id} value={m.user.id}>
                    {m.user.name}
                  </option>
                ))}
            </select>
            <button type="submit" className="btn btn-danger-ghost" disabled={busy}>
              Chuyển quyền
            </button>
          </form>
        )}

        {perms.has('project:delete') && (
          <div className="danger-row">
            <p>Xoá vĩnh viễn dự án cùng toàn bộ công việc, bình luận và lịch sử.</p>
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={async () => {
                const typed = window.prompt(`Gõ tên dự án “${project.name}” để xác nhận xoá:`);
                if (typed !== project.name) return;
                const ok = await run(() => projectsApi.deleteProject(projectId));
                if (ok) navigate('/projects', { replace: true, state: { notice: `Đã xoá dự án “${project.name}”.` } });
              }}
            >
              Xoá dự án
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
