// Lec 8 – Service layer cho Task.
// Lec 9 – Chống IDOR: MỌI truy vấn đều có điều kiện { owner: userId }.
// User A đoán được id task của user B thì cũng chỉ nhận về 404.
import mongoose from 'mongoose';
import { Task, TASK_STATUSES } from '../models/Task.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/regex.js';

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  dueDate: { dueDate: 1, createdAt: -1 },
  title: { title: 1 },
};

export async function listTasks(ownerId, { status, priority, q, sort, page, limit }) {
  const filter = { owner: ownerId };
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (q) {
    // Toán tử do CHÍNH server tạo ra => đánh dấu trusted (xem config/db.js).
    filter.title = mongoose.trusted({ $regex: escapeRegex(q), $options: 'i' });
  }

  // Lec 7 – Promise.all: chạy 2 truy vấn song song, tổng thời gian = truy vấn chậm nhất.
  const [items, total] = await Promise.all([
    Task.find(filter)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit),
    Task.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getTask(ownerId, id) {
  const task = await Task.findOne({ _id: id, owner: ownerId });
  if (!task) throw ApiError.notFound('Không tìm thấy công việc');
  return task;
}

export async function createTask(ownerId, data) {
  return Task.create({ ...data, owner: ownerId });
}

export async function updateTask(ownerId, id, data) {
  const task = await Task.findOneAndUpdate({ _id: id, owner: ownerId }, data, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!task) throw ApiError.notFound('Không tìm thấy công việc');
  return task;
}

export async function deleteTask(ownerId, id) {
  const task = await Task.findOneAndDelete({ _id: id, owner: ownerId });
  if (!task) throw ApiError.notFound('Không tìm thấy công việc');
}

export async function getStats(ownerId) {
  const owner = new mongoose.Types.ObjectId(ownerId);
  const [groups, overdue] = await Promise.all([
    Task.aggregate([{ $match: { owner } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Task.countDocuments({
      owner,
      status: mongoose.trusted({ $ne: 'done' }),
      dueDate: mongoose.trusted({ $lt: new Date() }),
    }),
  ]);

  const byStatus = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0]));
  for (const g of groups) byStatus[g._id] = g.count;
  const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
  return { total, byStatus, overdue };
}
