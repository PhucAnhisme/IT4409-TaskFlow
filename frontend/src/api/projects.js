// BTL – API dự án, thành viên, task trong dự án, bình luận, lịch sử, thông báo.
import { api } from './client.js';

const data = (res) => res.data.data;

// ---- Dự án ----
export const listProjects = ({ signal } = {}) => api.get('/projects', { signal }).then(data);
export const createProject = (payload) => api.post('/projects', payload).then(data);
export const getProject = (id, { signal } = {}) => api.get(`/projects/${id}`, { signal }).then(data);
export const updateProject = (id, payload) => api.patch(`/projects/${id}`, payload).then(data);
export const deleteProject = (id) => api.delete(`/projects/${id}`);
export const getProjectStats = (id, { signal } = {}) => api.get(`/projects/${id}/stats`, { signal }).then(data);
export const getActivity = (id, params, { signal } = {}) =>
  api.get(`/projects/${id}/activity`, { params, signal }).then((res) => res.data); // { data, hasMore }

// ---- Thành viên ----
export const addMember = (id, payload) => api.post(`/projects/${id}/members`, payload).then(data);
export const changeRole = (id, userId, role) => api.patch(`/projects/${id}/members/${userId}`, { role }).then(data);
export const removeMember = (id, userId) => api.delete(`/projects/${id}/members/${userId}`);
export const transferOwnership = (id, userId) => api.post(`/projects/${id}/transfer`, { userId }).then(data);

// ---- Task ----
export const listAssignedToMe = (params, { signal } = {}) => api.get('/projects/assigned', { params, signal }).then(data);
export const listBoardTasks = (id, params, { signal } = {}) => api.get(`/projects/${id}/tasks`, { params, signal }).then(data);
export const createBoardTask = (id, payload) => api.post(`/projects/${id}/tasks`, payload).then(data);
export const getBoardTask = (id, taskId, { signal } = {}) => api.get(`/projects/${id}/tasks/${taskId}`, { signal }).then(data);
export const updateBoardTask = (id, taskId, payload) => api.patch(`/projects/${id}/tasks/${taskId}`, payload).then(data);
export const moveBoardTask = (id, taskId, payload) => api.patch(`/projects/${id}/tasks/${taskId}/move`, payload).then(data);
export const deleteBoardTask = (id, taskId) => api.delete(`/projects/${id}/tasks/${taskId}`);

// ---- Bình luận ----
export const listComments = (id, taskId, { signal } = {}) => api.get(`/projects/${id}/tasks/${taskId}/comments`, { signal }).then(data);
export const addComment = (id, taskId, body) => api.post(`/projects/${id}/tasks/${taskId}/comments`, { body }).then(data);
export const updateComment = (id, taskId, commentId, body) =>
  api.patch(`/projects/${id}/tasks/${taskId}/comments/${commentId}`, { body }).then(data);
export const deleteComment = (id, taskId, commentId) => api.delete(`/projects/${id}/tasks/${taskId}/comments/${commentId}`);

// ---- Checklist (mỗi API trả về task đã cập nhật) ----
export const addChecklistItem = (id, taskId, text) => api.post(`/projects/${id}/tasks/${taskId}/checklist`, { text }).then(data);
export const updateChecklistItem = (id, taskId, itemId, payload) =>
  api.patch(`/projects/${id}/tasks/${taskId}/checklist/${itemId}`, payload).then(data);
export const deleteChecklistItem = (id, taskId, itemId) => api.delete(`/projects/${id}/tasks/${taskId}/checklist/${itemId}`).then(data);

// ---- Link mời ----
export const listInvites = (id, { signal } = {}) => api.get(`/projects/${id}/invites`, { signal }).then(data);
export const createInvite = (id, payload) => api.post(`/projects/${id}/invites`, payload).then(data);
export const revokeInvite = (id, inviteId) => api.delete(`/projects/${id}/invites/${inviteId}`);
export const previewInvite = (token, { signal } = {}) => api.get(`/invites/${token}`, { signal }).then(data);
export const acceptInvite = (token) => api.post(`/invites/${token}/accept`).then(data);

// ---- Thông báo ----
export const listNotifications = (params, { signal } = {}) =>
  api.get('/notifications', { params, signal }).then((res) => res.data); // { data, unreadCount }
export const markNotificationRead = (id) => api.post(`/notifications/${id}/read`);
export const markAllNotificationsRead = () => api.post('/notifications/read-all');
