// BTL – Link mời vào dự án (cho admin trở lên).
// Token gốc chỉ trả về MỘT lần khi tạo (server chỉ lưu hash) => phải sao chép ngay.
import { useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import * as projectsApi from '../../api/projects.js';
import { formatDate, ROLE_LABELS, timeAgo } from '../../utils/format.js';
import Alert from '../Alert.jsx';
import FormField from '../FormField.jsx';

const RANK = { owner: 3, admin: 2, member: 1, viewer: 0 };

export default function InviteLinks({ projectId, myRole }) {
  const [invites, setInvites] = useState(null);
  const [form, setForm] = useState({ role: 'member', expiresInDays: 7 });
  const [created, setCreated] = useState(null); // { link, role, expiresAt }
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const roles = ['admin', 'member', 'viewer'].filter((r) => RANK[r] < RANK[myRole]);

  useEffect(() => {
    const controller = new AbortController();
    projectsApi
      .listInvites(projectId, { signal: controller.signal })
      .then(setInvites)
      .catch((err) => getErrorMessage(err) && setError(getErrorMessage(err)));
    return () => controller.abort();
  }, [projectId]);

  async function handleCreate(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setCopied(false);
    try {
      const invite = await projectsApi.createInvite(projectId, { role: form.role, expiresInDays: Number(form.expiresInDays) });
      const { token, ...rest } = invite;
      setInvites((prev) => [rest, ...(prev ?? [])]);
      setCreated({ id: invite.id, link: `${window.location.origin}/invite/${token}`, role: invite.role, expiresAt: invite.expiresAt });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(created.link);
      setCopied(true);
    } catch {
      // Trình duyệt chặn clipboard (vd trang không phải HTTPS) => chọn sẵn chữ để người dùng tự Ctrl+C
      document.getElementById('invite-link')?.select();
    }
  }

  async function handleRevoke(invite) {
    if (!window.confirm('Thu hồi link mời này? Ai giữ link sẽ không dùng được nữa.')) return;
    try {
      await projectsApi.revokeInvite(projectId, invite.id);
      setInvites((prev) => prev.filter((x) => x.id !== invite.id));
      if (created?.id === invite.id) setCreated(null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <section className="card" aria-labelledby="invites-heading">
      <h2 id="invites-heading" className="card-title">
        Link mời
      </h2>
      <p className="muted small">Gửi link cho bạn cùng nhóm: ai có tài khoản bấm vào là tham gia được ngay, không cần bạn nhập email.</p>
      <Alert onClose={() => setError('')}>{error}</Alert>

      <form className="invite-form" onSubmit={handleCreate}>
        <FormField label="Vai trò khi tham gia" id="link-role">
          <select id="link-role" value={form.role} onChange={(e) => setForm((v) => ({ ...v, role: e.target.value }))}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Hết hạn sau" id="link-days">
          <select id="link-days" value={form.expiresInDays} onChange={(e) => setForm((v) => ({ ...v, expiresInDays: e.target.value }))}>
            {[1, 3, 7, 14, 30].map((d) => (
              <option key={d} value={d}>
                {d} ngày
              </option>
            ))}
          </select>
        </FormField>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          Tạo link
        </button>
      </form>

      {created && (
        <div className="invite-created" role="status">
          <label htmlFor="invite-link">
            Link mời ({ROLE_LABELS[created.role]}, hết hạn {formatDate(created.expiresAt)}) – <strong>chỉ hiện một lần</strong>, hãy sao chép ngay:
          </label>
          <div className="invite-copy">
            <input id="invite-link" readOnly value={created.link} onFocus={(e) => e.target.select()} />
            <button type="button" className="btn btn-ghost" onClick={handleCopy}>
              {copied ? '✔ Đã sao chép' : 'Sao chép'}
            </button>
          </div>
        </div>
      )}

      {invites === null ? (
        <p className="muted">Đang tải...</p>
      ) : invites.length === 0 ? (
        <p className="muted small">Chưa có link mời nào đang hoạt động.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Vai trò</th>
                <th scope="col">Người tạo</th>
                <th scope="col">Hết hạn</th>
                <th scope="col">Đã dùng</th>
                <th scope="col">
                  <span className="sr-only">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {invites.map((inv) => (
                <tr key={inv.id}>
                  <td>
                    <span className={`badge role-${inv.role}`}>{ROLE_LABELS[inv.role]}</span>
                  </td>
                  <td>
                    {inv.createdBy?.name ?? '—'} <small className="muted">{timeAgo(inv.createdAt)}</small>
                  </td>
                  <td>{formatDate(inv.expiresAt)}</td>
                  <td>{inv.uses} lần</td>
                  <td className="cell-actions">
                    <button type="button" className="btn btn-danger-ghost" onClick={() => handleRevoke(inv)}>
                      Thu hồi
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
