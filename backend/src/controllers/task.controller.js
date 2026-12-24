// Lec 7 – RESTful: đúng method, đúng status code (200, 201, 204, 404...).
import * as taskService from '../services/task.service.js';

export async function list(req, res) {
  const { items, pagination } = await taskService.listTasks(req.user.id, req.valid.query);
  res.json({ data: items, pagination });
}

export async function stats(req, res) {
  res.json({ data: await taskService.getStats(req.user.id) });
}

export async function getOne(req, res) {
  res.json({ data: await taskService.getTask(req.user.id, req.valid.params.id) });
}

export async function create(req, res) {
  const task = await taskService.createTask(req.user.id, req.valid.body);
  res.status(201).location(`/api/tasks/${task.id}`).json({ data: task });
}

export async function update(req, res) {
  res.json({ data: await taskService.updateTask(req.user.id, req.valid.params.id, req.valid.body) });
}

export async function remove(req, res) {
  await taskService.deleteTask(req.user.id, req.valid.params.id);
  res.status(204).end();
}
