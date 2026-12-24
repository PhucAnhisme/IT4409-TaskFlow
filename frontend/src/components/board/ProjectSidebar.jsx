// Panel bên phải bảng Kanban: lịch sử hoạt động (realtime) + thống kê theo thành viên.
import { useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import * as projectsApi from '../../api/projects.js';
import { useSocketEvent } from '../../context/SocketContext.jsx';
import { describeActivity, formatDateTime, timeAgo } from '../../utils/format.js';
import Avatar from '../Avatar.jsx';

function ActivityFeed({ projectId }) {
  const [items, setItems] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    projectsApi
      .getActivity(projectId, { limit: 20 }, { signal: controller.signal })
      .then((res) => {
        setItems(res.data);
        setHasMore(res.hasMore);
      })
      .catch((err) => setError(getErrorMessage(err) ?? ''))
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [projectId]);

  useSocketEvent('activity:new', (a) => {
    if (a.project === projectId) setItems((prev) => (prev.some((x) => x.id === a.id) ? prev : [a, ...prev]));
  });

  async function loadMore() {
    setLoading(true);
    try {
      const res = await projectsApi.getActivity(projectId, { limit: 20, before: items.at(-1).createdAt });
      setItems((prev) => [...prev, ...res.data]);
      setHasMore(res.hasMore);
    } catch (err) {
      setError(getErrorMessage(err) ?? '');
    } finally {
      setLoading(false);
    }
  }

  if (error) return <p className="text-danger">{error}</p>;
  return (
    <>
      <ol className="activity-list">
        {items.map((a) => (
          <li key={a.id}>
            <Avatar user={a.actor} size={26} />
            <p>
              <strong>{a.actor?.name ?? 'Ai đó'}</strong> {describeActivity(a)}
              <time className="muted" dateTime={a.createdAt} title={formatDateTime(a.createdAt)}>
                {timeAgo(a.createdAt)}
              </time>
            </p>
          </li>
        ))}
      </ol>
      {loading && <p className="muted">Đang tải...</p>}
      {hasMore && !loading && (
        <button type="button" className="btn btn-ghost btn-block" onClick={loadMore}>
          Xem thêm
        </button>
      )}
    </>
  );
}

function StatsPanel({ projectId, version }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    // Chờ 500ms sau thay đổi cuối cùng rồi mới tải lại (debounce) – tránh gọi API dồn dập khi kéo thả liên tục.
    const timer = setTimeout(() => {
      projectsApi.getProjectStats(projectId, { signal: controller.signal }).then(setStats).catch(() => {});
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [projectId, version]);

  if (!stats) return <p className="muted">Đang tải...</p>;
  const percent = stats.total ? Math.round((stats.byStatus.done / stats.total) * 100) : 0;
  return (
    <div className="stats-panel">
      <p>
        <strong>{percent}%</strong> hoàn thành · {stats.total} công việc
        {stats.overdue > 0 && <span className="text-danger"> · {stats.overdue} quá hạn</span>}
      </p>
      <div className="progress">
        <span style={{ width: `${percent}%` }} />
      </div>
      <table className="table compact">
        <caption>Theo người thực hiện</caption>
        <thead>
          <tr>
            <th scope="col">Thành viên</th>
            <th scope="col">Xong / Tổng</th>
          </tr>
        </thead>
        <tbody>
          {stats.byAssignee.map((g) => (
            <tr key={g.user?.id ?? 'none'}>
              <td>{g.user?.name ?? <em className="muted">Chưa giao</em>}</td>
              <td>
                {g.done} / {g.total}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ProjectSidebar({ projectId, version }) {
  const [tab, setTab] = useState('activity');
  return (
    <aside className="board-sidebar card" aria-label="Thông tin dự án">
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'activity'} onClick={() => setTab('activity')}>
          Hoạt động
        </button>
        <button type="button" role="tab" aria-selected={tab === 'stats'} onClick={() => setTab('stats')}>
          Thống kê
        </button>
      </div>
      <div role="tabpanel">{tab === 'activity' ? <ActivityFeed projectId={projectId} /> : <StatsPanel projectId={projectId} version={version} />}</div>
    </aside>
  );
}
