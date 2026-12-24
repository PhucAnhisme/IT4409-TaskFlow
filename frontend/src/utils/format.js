export const STATUS_LABELS = { todo: 'Cần làm', doing: 'Đang làm', done: 'Hoàn thành' };
export const PRIORITY_LABELS = { low: 'Thấp', medium: 'Trung bình', high: 'Cao' };
export const SORT_LABELS = {
  newest: 'Mới nhất',
  oldest: 'Cũ nhất',
  dueDate: 'Hạn chót gần nhất',
  title: 'Tên A → Z',
};

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});

// Server lưu hạn chót dạng "YYYY-MM-DD" (00:00 UTC) => hiển thị theo UTC để không lệch ngày.
export function formatDate(iso) {
  return iso ? dateFormatter.format(new Date(iso)) : '';
}

// "2026-12-31T00:00:00.000Z" -> "2026-12-31" (định dạng của <input type="date">)
export function toDateInputValue(iso) {
  return iso ? iso.slice(0, 10) : '';
}

export function todayInputValue() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function isOverdue(task) {
  return Boolean(task.dueDate) && task.status !== 'done' && toDateInputValue(task.dueDate) < todayInputValue();
}

// ---------------- BTL – quản lý công việc nhóm ----------------
export const ROLE_LABELS = { owner: 'Chủ dự án', admin: 'Quản trị', member: 'Thành viên', viewer: 'Người xem' };
export const ROLE_HINTS = {
  owner: 'Toàn quyền, kể cả xoá dự án và chuyển quyền sở hữu',
  admin: 'Quản lý thành viên, sửa dự án, xoá mọi công việc',
  member: 'Tạo, sửa, kéo thả công việc và bình luận',
  viewer: 'Chỉ xem',
};
export const PROJECT_COLORS = ['#4f46e5', '#0ea5e9', '#16a34a', '#d97706', '#dc2626', '#db2777', '#7c3aed', '#475569'];

const relative = new Intl.RelativeTimeFormat('vi', { numeric: 'auto' });
const STEPS = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

// "2 phút trước", "hôm qua"...
export function timeAgo(iso) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  for (const [unit, size] of STEPS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return 'vừa xong';
}

const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
export const formatDateTime = (iso) => dateTime.format(new Date(iso));

// Mô tả 1 dòng lịch sử hoạt động (không gồm tên người làm).
export function describeActivity(a) {
  const m = a.meta ?? {};
  const t = m.title ? `“${m.title}”` : '';
  switch (a.type) {
    case 'project.created':
      return `đã tạo dự án “${m.name}”`;
    case 'project.updated':
      return 'đã cập nhật thông tin dự án';
    case 'project.transferred':
      return `đã chuyển quyền sở hữu cho ${m.user}`;
    case 'member.added':
      return `đã thêm ${m.user} với vai trò ${ROLE_LABELS[m.role] ?? m.role}`;
    case 'member.removed':
      return `đã xoá ${m.user} khỏi dự án`;
    case 'member.left':
      return 'đã rời dự án';
    case 'member.role_changed':
      return `đã đổi vai trò của ${m.user}: ${ROLE_LABELS[m.from]} → ${ROLE_LABELS[m.to]}`;
    case 'task.created':
      return `đã tạo công việc ${t}`;
    case 'task.updated':
      return `đã sửa công việc ${t}`;
    case 'task.moved':
      return `đã chuyển ${t}: ${STATUS_LABELS[m.from]} → ${STATUS_LABELS[m.to]}`;
    case 'task.assigned':
      return m.assignee ? `đã giao ${t} cho ${m.assignee}` : `đã bỏ giao ${t}`;
    case 'task.deleted':
      return `đã xoá công việc ${t}`;
    case 'comment.created':
      return `đã bình luận trong ${t}`;
    case 'member.joined':
      return `đã tham gia dự án qua link mời (${ROLE_LABELS[m.role] ?? m.role})`;
    case 'invite.created':
      return `đã tạo link mời vai trò ${ROLE_LABELS[m.role] ?? m.role} (hạn ${m.days} ngày)`;
    case 'invite.revoked':
      return `đã thu hồi một link mời (${ROLE_LABELS[m.role] ?? m.role})`;
    case 'checklist.completed':
      return `đã hoàn thành “${m.item}” trong ${t} (${m.progress})`;
    default:
      return a.type;
  }
}

export function describeNotification(n) {
  const m = n.meta ?? {};
  switch (n.type) {
    case 'member.added':
      return `đã thêm bạn vào dự án “${m.projectName}” (${ROLE_LABELS[m.role] ?? m.role})`;
    case 'task.assigned':
      return `đã giao cho bạn “${m.title}” trong ${m.projectName}`;
    case 'comment.created':
      return `đã bình luận trong “${m.title}”: ${m.excerpt}`;
    case 'comment.mentioned':
      return `đã nhắc đến bạn trong “${m.title}”: ${m.excerpt}`;
    case 'member.joined':
      return `đã tham gia “${m.projectName}” qua link mời của bạn (${ROLE_LABELS[m.role] ?? m.role})`;
    // Thông báo hệ thống (không có người gửi) – từ job nhắc hạn chót
    case 'task.due_soon':
      return `“${m.title}” (${m.projectName}) sắp đến hạn: ${formatDate(m.dueDate)}`;
    case 'task.overdue':
      return `“${m.title}” (${m.projectName}) đã quá hạn từ ${formatDate(m.dueDate)}`;
    default:
      return n.type;
  }
}
