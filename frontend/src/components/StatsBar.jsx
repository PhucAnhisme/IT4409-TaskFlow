// Thẻ thống kê – bố cục bằng CSS Grid (Lec 3), tự xuống hàng trên màn hình nhỏ.
export default function StatsBar({ stats }) {
  if (!stats) return null;
  const percent = stats.total ? Math.round((stats.byStatus.done / stats.total) * 100) : 0;

  const items = [
    { label: 'Tổng số', value: stats.total },
    { label: 'Cần làm', value: stats.byStatus.todo },
    { label: 'Đang làm', value: stats.byStatus.doing },
    { label: 'Hoàn thành', value: `${stats.byStatus.done} (${percent}%)` },
    { label: 'Quá hạn', value: stats.overdue, warn: stats.overdue > 0 },
  ];

  return (
    <section className="stats" aria-label="Thống kê">
      {items.map((item) => (
        <div key={item.label} className={`stat-card${item.warn ? ' stat-warn' : ''}`}>
          <span className="stat-value">{item.value}</span>
          <span className="stat-label">{item.label}</span>
        </div>
      ))}
      <div className="progress" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Tiến độ hoàn thành">
        <span style={{ width: `${percent}%` }} />
      </div>
    </section>
  );
}
