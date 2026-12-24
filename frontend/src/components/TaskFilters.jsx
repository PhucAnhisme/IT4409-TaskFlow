import { PRIORITY_LABELS, SORT_LABELS, STATUS_LABELS } from '../utils/format.js';

export default function TaskFilters({ search, onSearchChange, filters, onFilterChange }) {
  return (
    <div className="filters" role="search">
      <input
        type="search"
        className="filter-search"
        placeholder="🔍 Tìm theo tiêu đề..."
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        aria-label="Tìm công việc theo tiêu đề"
      />

      <select value={filters.status} onChange={(e) => onFilterChange('status', e.target.value)} aria-label="Lọc theo trạng thái">
        <option value="">Mọi trạng thái</option>
        {Object.entries(STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>

      <select value={filters.priority} onChange={(e) => onFilterChange('priority', e.target.value)} aria-label="Lọc theo độ ưu tiên">
        <option value="">Mọi độ ưu tiên</option>
        {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>

      <select value={filters.sort} onChange={(e) => onFilterChange('sort', e.target.value)} aria-label="Sắp xếp">
        {Object.entries(SORT_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}
