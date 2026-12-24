// BTL – Chuông thông báo: tải danh sách khi mở trang, nhận thông báo mới qua Socket.IO.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as projectsApi from '../api/projects.js';
import { useSocketEvent } from '../context/SocketContext.jsx';
import { describeNotification, timeAgo } from '../utils/format.js';
import Avatar from './Avatar.jsx';

// Thông báo do hệ thống tự gửi (job nhắc hạn chót), không có người gửi.
const SYSTEM_TYPES = new Set(['task.due_soon', 'task.overdue']);

export default function NotificationBell() {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    projectsApi
      .listNotifications({ limit: 15 }, { signal: controller.signal })
      .then((res) => {
        setItems(res.data);
        setUnread(res.unreadCount);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useSocketEvent('notification:new', (n) => {
    setItems((prev) => [n, ...prev].slice(0, 15));
    setUnread((c) => c + 1);
  });

  // Bấm ra ngoài hoặc nhấn Esc => đóng danh sách (Lec 4 – DOM events).
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function handleOpen(n) {
    setOpen(false);
    if (!n.readAt) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
      setUnread((c) => Math.max(0, c - 1));
      projectsApi.markNotificationRead(n.id).catch(() => {});
    }
    navigate(n.task ? `/projects/${n.project}?task=${n.task}` : `/projects/${n.project}`);
  }

  async function handleReadAll() {
    setItems((prev) => prev.map((x) => ({ ...x, readAt: x.readAt ?? new Date().toISOString() })));
    setUnread(0);
    await projectsApi.markAllNotificationsRead().catch(() => {});
  }

  return (
    <div className="noti" ref={wrapRef}>
      <button
        type="button"
        className="btn btn-icon noti-button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
      >
        🔔
        {unread > 0 && <span className="noti-count">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div className="noti-panel" role="dialog" aria-label="Thông báo">
          <div className="noti-head">
            <strong>Thông báo</strong>
            {unread > 0 && (
              <button type="button" className="link-button" onClick={handleReadAll}>
                Đánh dấu đã đọc hết
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="muted noti-empty">Chưa có thông báo nào.</p>
          ) : (
            <ul className="noti-list">
              {items.map((n) => (
                <li key={n.id}>
                  <button type="button" className={`noti-item${n.readAt ? '' : ' is-unread'}`} onClick={() => handleOpen(n)}>
                    {SYSTEM_TYPES.has(n.type) ? (
                      <span className="avatar avatar-system" aria-hidden="true">
                        ⏰
                      </span>
                    ) : (
                      <Avatar user={n.actor} size={30} />
                    )}
                    <span>
                      <strong>{SYSTEM_TYPES.has(n.type) ? 'TaskFlow' : (n.actor?.name ?? 'Tài khoản đã xoá')}</strong> {describeNotification(n)}
                      <small className="muted">{timeAgo(n.createdAt)}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
