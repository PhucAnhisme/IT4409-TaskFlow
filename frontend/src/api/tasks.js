// Lec 7 – Gọi REST API bằng Axios (async/await).
import { api } from './client.js';

// params: { status, priority, q, sort, page, limit } -> query string ?status=...&page=...
// signal: AbortSignal để huỷ request khi component unmount hoặc bộ lọc thay đổi.
export async function listTasks(params, { signal } = {}) {
  const res = await api.get('/tasks', { params, signal });
  return res.data; // { data, pagination }
}

export async function getStats({ signal } = {}) {
  const res = await api.get('/tasks/stats', { signal });
  return res.data.data;
}

export async function getTask(id, { signal } = {}) {
  const res = await api.get(`/tasks/${id}`, { signal });
  return res.data.data;
}

export async function createTask(payload) {
  const res = await api.post('/tasks', payload);
  return res.data.data;
}

export async function updateTask(id, payload) {
  const res = await api.patch(`/tasks/${id}`, payload);
  return res.data.data;
}

export async function deleteTask(id) {
  await api.delete(`/tasks/${id}`);
}
