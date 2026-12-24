// BTL – Controller dự án, thành viên, task trong dự án, bình luận, lịch sử.
// req.project & req.projectRole do middleware loadProject() gắn vào.
import { listActivity } from '../services/activity.service.js';
import * as invites from '../services/invite.service.js';
import * as projects from '../services/project.service.js';
import * as tasks from '../services/projectTask.service.js';

// ---- Dự án ----
export async function list(req, res) {
  res.json({ data: await projects.listMyProjects(req.user.id) });
}

export async function create(req, res) {
  const project = await projects.createProject(req.user.id, req.valid.body);
  res.status(201).location(`/api/projects/${project.id}`).json({ data: project });
}

export async function getOne(req, res) {
  res.json({ data: await projects.getProject(req.project, req.user.id) });
}

export async function update(req, res) {
  res.json({ data: await projects.updateProject(req.project, req.user.id, req.valid.body) });
}

export async function remove(req, res) {
  await projects.deleteProject(req.project);
  res.status(204).end();
}

export async function stats(req, res) {
  res.json({ data: await projects.getStats(req.project) });
}

export async function activity(req, res) {
  const { items, hasMore } = await listActivity(req.project._id, req.valid.query);
  res.json({ data: items, hasMore });
}

// ---- Thành viên ----
export async function addMember(req, res) {
  const project = await projects.addMember(req.project, req.user.id, req.projectRole, req.valid.body);
  res.status(201).json({ data: project });
}

export async function changeRole(req, res) {
  const { userId } = req.valid.params;
  res.json({ data: await projects.changeMemberRole(req.project, req.user.id, req.projectRole, userId, req.valid.body.role) });
}

export async function removeMember(req, res) {
  await projects.removeMember(req.project, req.user.id, req.projectRole, req.valid.params.userId);
  res.status(204).end();
}

export async function transfer(req, res) {
  res.json({ data: await projects.transferOwnership(req.project, req.user.id, req.valid.body.userId) });
}

// ---- Task ----
export async function assignedToMe(req, res) {
  res.json({ data: await tasks.listAssignedToMe(req.user.id, req.valid.query) });
}

export async function listTasks(req, res) {
  res.json({ data: await tasks.listTasks(req.project, req.valid.query, req.user.id) });
}

export async function createTask(req, res) {
  const task = await tasks.createTask(req.project, req.user.id, req.valid.body);
  res.status(201).location(`/api/projects/${req.project.id}/tasks/${task.id}`).json({ data: task });
}

export async function getTask(req, res) {
  res.json({ data: await tasks.getTask(req.project, req.valid.params.taskId) });
}

export async function updateTask(req, res) {
  res.json({ data: await tasks.updateTask(req.project, req.user.id, req.valid.params.taskId, req.valid.body) });
}

export async function moveTask(req, res) {
  res.json({ data: await tasks.moveTask(req.project, req.user.id, req.valid.params.taskId, req.valid.body) });
}

export async function deleteTask(req, res) {
  await tasks.deleteTask(req.project, req.user.id, req.projectRole, req.valid.params.taskId);
  res.status(204).end();
}

// ---- Bình luận ----
export async function listComments(req, res) {
  res.json({ data: await tasks.listComments(req.project, req.valid.params.taskId) });
}

export async function addComment(req, res) {
  const comment = await tasks.addComment(req.project, req.user.id, req.valid.params.taskId, req.valid.body.body);
  res.status(201).json({ data: comment });
}

export async function updateComment(req, res) {
  const { taskId, commentId } = req.valid.params;
  res.json({ data: await tasks.updateComment(req.project, req.user.id, taskId, commentId, req.valid.body.body) });
}

export async function deleteComment(req, res) {
  const { taskId, commentId } = req.valid.params;
  await tasks.deleteComment(req.project, req.user.id, req.projectRole, taskId, commentId);
  res.status(204).end();
}

// ---- Checklist ----
export async function addChecklistItem(req, res) {
  const task = await tasks.addChecklistItem(req.project, req.valid.params.taskId, req.valid.body.text);
  res.status(201).json({ data: task });
}

export async function updateChecklistItem(req, res) {
  const { taskId, itemId } = req.valid.params;
  res.json({ data: await tasks.updateChecklistItem(req.project, req.user.id, taskId, itemId, req.valid.body) });
}

export async function deleteChecklistItem(req, res) {
  const { taskId, itemId } = req.valid.params;
  res.json({ data: await tasks.deleteChecklistItem(req.project, taskId, itemId) });
}

// ---- Link mời ----
export async function createInvite(req, res) {
  const invite = await invites.createInvite(req.project, req.user.id, req.projectRole, req.valid.body);
  res.status(201).json({ data: invite });
}

export async function listInvites(req, res) {
  res.json({ data: await invites.listInvites(req.project) });
}

export async function revokeInvite(req, res) {
  await invites.revokeInvite(req.project, req.user.id, req.valid.params.inviteId);
  res.status(204).end();
}

export async function previewInvite(req, res) {
  res.json({ data: await invites.previewInvite(req.valid.params.token, req.user.id) });
}

export async function acceptInvite(req, res) {
  res.json({ data: await invites.acceptInvite(req.valid.params.token, req.user.id) });
}
