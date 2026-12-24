// BTL – Trang nhận lời mời: /invite/:token
// Chưa đăng nhập => ProtectedRoute đưa sang /login, đăng nhập xong quay lại đúng trang này.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import * as projectsApi from '../api/projects.js';
import Alert from '../components/Alert.jsx';
import Spinner from '../components/Spinner.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatDate, ROLE_HINTS, ROLE_LABELS } from '../utils/format.js';

export default function InvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [invite, setInvite] = useState(null);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);
  useDocumentTitle(invite ? `Lời mời · ${invite.project.name}` : 'Lời mời tham gia dự án');

  useEffect(() => {
    const controller = new AbortController();
    projectsApi.previewInvite(token, { signal: controller.signal }).then(setInvite, (err) => {
      const status = err.response?.status;
      if (status === 404 || status === 400) setInvalid(true);
      else if (getErrorMessage(err)) setError(getErrorMessage(err));
    });
    return () => controller.abort();
  }, [token]);

  async function handleJoin() {
    setJoining(true);
    setError('');
    try {
      const { projectId, alreadyMember } = await projectsApi.acceptInvite(token);
      navigate(`/projects/${projectId}`, {
        replace: true,
        state: { notice: alreadyMember ? 'Bạn đã là thành viên của dự án này.' : `Chào mừng bạn đến với “${invite.project.name}”!` },
      });
    } catch (err) {
      if (err.response?.status === 404) setInvalid(true);
      else setError(getErrorMessage(err));
      setJoining(false);
    }
  }

  if (invalid) {
    return (
      <div className="card empty invite-card">
        <h1>Link mời không dùng được</h1>
        <p className="muted">Link không tồn tại, đã hết hạn hoặc đã bị thu hồi. Hãy xin người mời gửi link mới.</p>
        <Link to="/projects" className="btn btn-primary">
          Về danh sách dự án
        </Link>
      </div>
    );
  }
  if (!invite) return error ? <Alert>{error}</Alert> : <Spinner />;

  const { project } = invite;
  return (
    <div className="card invite-card" style={{ borderTopColor: project.color }}>
      <p className="muted">{invite.invitedBy ? `${invite.invitedBy} mời bạn tham gia dự án` : 'Bạn được mời tham gia dự án'}</p>
      <h1>{project.name}</h1>
      {project.description && <p>{project.description}</p>}
      <ul className="invite-facts">
        <li>
          Vai trò: <strong>{ROLE_LABELS[invite.role]}</strong> <span className="muted">– {ROLE_HINTS[invite.role]}</span>
        </li>
        <li>{project.memberCount} thành viên</li>
        <li>Link hết hạn ngày {formatDate(invite.expiresAt)}</li>
      </ul>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {invite.alreadyMember ? (
        <Link to={`/projects/${project.id}`} className="btn btn-primary">
          Bạn đã là thành viên – mở bảng công việc
        </Link>
      ) : (
        <div className="form-actions">
          <Link to="/projects" className="btn btn-ghost">
            Để sau
          </Link>
          <button type="button" className="btn btn-primary" onClick={handleJoin} disabled={joining}>
            {joining ? 'Đang tham gia...' : 'Tham gia dự án'}
          </button>
        </div>
      )}
    </div>
  );
}
