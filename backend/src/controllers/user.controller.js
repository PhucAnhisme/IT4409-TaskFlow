// Bài tập Lec 8 – Controller mỏng: nhận request -> gọi service -> trả response.
import * as userService from '../services/user.service.js';

export async function list(req, res) {
  const { items, pagination } = await userService.listUsers(req.valid.query);
  res.json({ data: items, pagination });
}

export async function getOne(req, res) {
  res.json({ data: await userService.getUser(req.valid.params.id) });
}

export async function create(req, res) {
  const user = await userService.createUser(req.valid.body);
  res.status(201).location(`/api/users/${user.id}`).json({ data: user });
}

export async function update(req, res) {
  res.json({ data: await userService.updateUser(req.user.id, req.valid.params.id, req.valid.body) });
}

export async function remove(req, res) {
  await userService.deleteUser(req.user.id, req.valid.params.id);
  res.status(204).end();
}
