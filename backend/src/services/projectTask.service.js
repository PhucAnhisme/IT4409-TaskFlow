// BTL – Task trong dự án: bảng Kanban, giao việc, kéo thả, bình luận.
// Mọi truy vấn đều có điều kiện { project: <id dự án đã kiểm tra quyền> } => task của dự án khác
// luôn trả 404 dù đoán đúng id (chống IDOR).
import mongoose from 'mongoose';
import { Comment } from '../models/Comment.js';
import { Project } from '../models/Project.js';
import { MAX_CHECKLIST, Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { emitToProject } from '../realtime/index.js';
import { ApiError } from '../utils/ApiError.js';
import { can } from '../utils/permissions.js';
import { escapeRegex } from '../utils/regex.js';
import { logActivity, notify } from './activity.service.js';

const USER_FIELDS = 'name email';
const POPULATE = [
  { path: 'assignee', select: USER_FIELDS },
  { path: 'createdBy', select: USER_FIELDS },
];
const GAP = 1024; // khoảng cách mặc định giữa 2 thẻ liền nhau
const MAX_BOARD = 500;

const TRACKED_FIELDS = ['title', 'description', 'priority', 'dueDate', 'tags'];

function same(a, b) {
  if (a instanceof Date || b instanceof Date) return (a ? new Date(a).getTime() : null) === (b ? new Date(b).getTime() : null);
  if (Array.isArray(a) || Array.isArray(b)) return JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
  return String(a ?? '') === String(b ?? '');
}

// Người được giao phải là thành viên có quyền làm task (không phải viewer).
function assertAssignable(project, userId) {
  if (userId == null) return;
  const role = project.roleOf(userId);
  if (!role) throw ApiError.badRequest('Người được giao không phải thành viên dự án', { details: [{ field: 'assignee', message: 'Không phải thành viên dự án' }] });
  if (!can(role, 'task:write')) throw ApiError.badRequest('Không thể giao việc cho người chỉ có quyền xem', { details: [{ field: 'assignee', message: 'Người này chỉ có quyền xem' }] });
}

async function findTask(project, taskId) {
  const task = await Task.findOne({ _id: taskId, project: project._id });
  if (!task) throw ApiError.notFound('Không tìm thấy công việc');
  return task;
}

async function publish(project, task) {
  await task.populate(POPULATE);
  const json = task.toJSON();
  emitToProject(project.id, 'task:upsert', json);
  // "Chạm" vào dự án để danh sách dự án sắp xếp theo hoạt động gần nhất.
  await Project.updateOne({ _id: project._id }, { $currentDate: { updatedAt: true } }, { timestamps: false });
  return json;
}

async function endOfColumn(projectId, status) {
  const last = await Task.findOne({ project: projectId, status }).sort({ position: -1 }).select('position');
  return (last?.position ?? 0) + GAP;
}

// Tính vị trí mới khi thả thẻ vào chỗ thứ `index` của cột `status`.
// Dùng số thực: đặt vào GIỮA 2 thẻ hàng xóm => chỉ cập nhật đúng 1 document.
async function positionAt(projectId, status, index, excludeId) {
  const siblings = await Task.find({ project: projectId, status, _id: mongoose.trusted({ $ne: excludeId }) })
    .sort({ position: 1 })
    .select('position');
  const i = Math.min(Math.max(index, 0), siblings.length);
  const prev = siblings[i - 1]?.position;
  const next = siblings[i]?.position;

  if (prev === undefined && next === undefined) return GAP;
  if (prev === undefined) return next - GAP;
  if (next === undefined) return prev + GAP;
  if (next - prev > 1e-6) return (prev + next) / 2;

  // Hai thẻ quá sát nhau (chèn giữa quá nhiều lần) => đánh số lại cả cột rồi tính lại.
  await Task.bulkWrite(
    siblings.map((s, k) => ({ updateOne: { filter: { _id: s._id }, update: { position: (k + 1) * GAP } } })),
  );
  return i * GAP + GAP / 2;
}

export async function listTasks(project, { status, priority, assignee, q }, viewerId) {
  const filter = { project: project._id };
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (assignee === 'me') filter.assignee = viewerId;
  else if (assignee === 'none') filter.assignee = null;
  else if (assignee) filter.assignee = assignee;
  if (q) filter.title = mongoose.trusted({ $regex: escapeRegex(q), $options: 'i' });

  const items = await Task.find(filter).sort({ status: 1, position: 1 }).limit(MAX_BOARD).populate(POPULATE);
  return items;
}

export async function getTask(project, taskId) {
  const task = await findTask(project, taskId);
  return task.populate(POPULATE);
}

export async function createTask(project, actorId, data) {
  assertAssignable(project, data.assignee);
  const status = data.status ?? 'todo';
  const task = await Task.create({
    ...data,
    status,
    project: project._id,
    createdBy: actorId,
    position: await endOfColumn(project._id, status),
  });

  const json = await publish(project, task);
  await logActivity({ project: project.id, actor: actorId, type: 'task.created', task: task.id, meta: { title: task.title } });
  if (task.assignee) {
    await notify([task.assignee], {
      type: 'task.assigned',
      actor: actorId,
      project: project.id,
      task: task.id,
      meta: { title: task.title, projectName: project.name },
    });
  }
  return json;
}

export async function updateTask(project, actorId, taskId, data) {
  const task = await findTask(project, taskId);
  if ('assignee' in data) assertAssignable(project, data.assignee);

  const changed = TRACKED_FIELDS.filter((f) => f in data && !same(data[f], task[f]));
  const statusChanged = data.status !== undefined && data.status !== task.status;
  const assigneeChanged = 'assignee' in data && !same(data.assignee, task.assignee);
  const fromStatus = task.status;

  Object.assign(task, data);
  if (statusChanged) task.position = await endOfColumn(project._id, data.status);
  if (changed.includes('dueDate')) {
    // Đổi hạn chót => cho phép nhắc lại theo hạn mới.
    task.remindedDueSoonAt = null;
    task.remindedOverdueAt = null;
  }
  await task.save();

  const json = await publish(project, task);
  const base = { project: project.id, actor: actorId, task: task.id };
  if (changed.length) await logActivity({ ...base, type: 'task.updated', meta: { title: task.title, fields: changed } });
  if (statusChanged) await logActivity({ ...base, type: 'task.moved', meta: { title: task.title, from: fromStatus, to: task.status } });
  if (assigneeChanged) {
    await logActivity({ ...base, type: 'task.assigned', meta: { title: task.title, assignee: json.assignee?.name ?? null } });
    if (task.assignee) {
      await notify([task.assignee], {
        type: 'task.assigned',
        actor: actorId,
        project: project.id,
        task: task.id,
        meta: { title: task.title, projectName: project.name },
      });
    }
  }
  return json;
}

// Kéo thả: đổi cột (status) và/hoặc vị trí trong cột.
export async function moveTask(project, actorId, taskId, { status, index }) {
  const task = await findTask(project, taskId);
  const fromStatus = task.status;
  task.position = await positionAt(project._id, status, index, task._id);
  task.status = status;
  await task.save();

  const json = await publish(project, task);
  if (fromStatus !== status) {
    await logActivity({
      project: project.id,
      actor: actorId,
      type: 'task.moved',
      task: task.id,
      meta: { title: task.title, from: fromStatus, to: status },
    });
  }
  return json;
}

export async function deleteTask(project, actorId, actorRole, taskId) {
  const task = await findTask(project, taskId);
  const isCreator = String(task.createdBy) === String(actorId);
  if (!can(actorRole, 'task:delete_any') && !(isCreator && can(actorRole, 'task:delete_own'))) {
    throw ApiError.forbidden('Bạn chỉ được xoá công việc do chính mình tạo');
  }
  await Promise.all([task.deleteOne(), Comment.deleteMany({ task: task._id })]);
  emitToProject(project.id, 'task:delete', { id: task.id });
  await logActivity({ project: project.id, actor: actorId, type: 'task.deleted', meta: { title: task.title } });
}

// Việc được giao cho tôi ở TẤT CẢ dự án đang tham gia.
export async function listAssignedToMe(userId, { includeDone }) {
  const projectIds = await Project.find({ 'members.user': userId }).distinct('_id');
  const filter = { assignee: userId, project: mongoose.trusted({ $in: projectIds }) };
  if (!includeDone) filter.status = mongoose.trusted({ $ne: 'done' });
  return Task.find(filter)
    .sort({ dueDate: 1, updatedAt: -1 })
    .limit(100)
    .populate([...POPULATE, { path: 'project', select: 'name color' }]);
}

// ---------------- Checklist ----------------

// Mỗi thao tác checklist là 1 lệnh cập nhật NGUYÊN TỬ trên MongoDB ($push, $set theo vị trí, $pull)
// => 2 người cùng tick 2 mục khác nhau một lúc không ghi đè lên nhau.
async function checklistResult(project, taskId, update, arrayFilters) {
  const task = await Task.findOneAndUpdate({ _id: taskId, project: project._id }, update, {
    returnDocument: 'after',
    runValidators: true,
    ...(arrayFilters && { arrayFilters }),
  });
  if (!task) throw ApiError.notFound('Không tìm thấy công việc');
  return task;
}

export async function addChecklistItem(project, taskId, text) {
  const current = await findTask(project, taskId);
  if (current.checklist.length >= MAX_CHECKLIST) throw ApiError.badRequest(`Checklist tối đa ${MAX_CHECKLIST} mục`);
  const task = await checklistResult(project, taskId, { $push: { checklist: { text } } });
  return publish(project, task);
}

export async function updateChecklistItem(project, actorId, taskId, itemId, data) {
  const current = await findTask(project, taskId);
  const item = current.checklist.id(itemId);
  if (!item) throw ApiError.notFound('Không tìm thấy mục checklist');

  const set = {};
  if (data.text !== undefined) set['checklist.$[item].text'] = data.text;
  if (data.done !== undefined) set['checklist.$[item].done'] = data.done;
  const task = await checklistResult(project, taskId, { $set: set }, [
    { 'item._id': new mongoose.Types.ObjectId(itemId) },
  ]);

  const json = await publish(project, task);
  if (data.done === true && !item.done) {
    const done = task.checklist.filter((i) => i.done).length;
    await logActivity({
      project: project.id,
      actor: actorId,
      type: 'checklist.completed',
      task: task.id,
      meta: { title: task.title, item: data.text ?? item.text, progress: `${done}/${task.checklist.length}` },
    });
  }
  return json;
}

export async function deleteChecklistItem(project, taskId, itemId) {
  const current = await findTask(project, taskId);
  if (!current.checklist.id(itemId)) throw ApiError.notFound('Không tìm thấy mục checklist');
  const task = await checklistResult(project, taskId, {
    $pull: { checklist: { _id: new mongoose.Types.ObjectId(itemId) } },
  });
  return publish(project, task);
}

// ---------------- Bình luận ----------------

const LETTER = /[\p{L}\p{N}_]/u;

// Tìm các thành viên được @nhắc tên trong nội dung: "@Nguyễn Văn An ơi..." => [id của An].
// So khớp tên DÀI trước (để "@An Nguyễn" không bị hiểu nhầm là "@An"), không phân biệt hoa thường,
// và ký tự ngay sau tên không được là chữ/số (để "@Anh" không khớp với "@An").
export async function findMentions(project, body) {
  const users = await User.find({ _id: mongoose.trusted({ $in: project.members.map((m) => m.user) }) }, 'name');
  const text = body.toLocaleLowerCase('vi');
  const found = new Set();
  const taken = [];
  for (const u of [...users].sort((a, b) => b.name.length - a.name.length)) {
    const needle = `@${u.name.toLocaleLowerCase('vi')}`;
    let from = 0;
    while ((from = text.indexOf(needle, from)) !== -1) {
      const end = from + needle.length;
      const overlaps = taken.some(([s, e]) => from < e && end > s);
      if (!overlaps && !LETTER.test(text[end] ?? '')) {
        found.add(u.id);
        taken.push([from, end]);
      }
      from = end;
    }
  }
  return [...found];
}

async function notifyComment(project, actorId, task, body, mentions, previousMentions = []) {
  const meta = { title: task.title, projectName: project.name, excerpt: body.slice(0, 80) };
  const base = { actor: actorId, project: project.id, task: task.id, meta };
  const newlyMentioned = mentions.filter((id) => !previousMentions.includes(id));
  if (newlyMentioned.length) await notify(newlyMentioned, { ...base, type: 'comment.mentioned' });
  return newlyMentioned;
}

export async function listComments(project, taskId) {
  await findTask(project, taskId);
  return Comment.find({ project: project._id, task: taskId })
    .sort({ createdAt: 1 })
    .limit(500)
    .populate('author', USER_FIELDS);
}

export async function addComment(project, actorId, taskId, body) {
  const task = await findTask(project, taskId);
  const mentions = await findMentions(project, body);
  const comment = await Comment.create({ project: project._id, task: task._id, author: actorId, body, mentions });
  await comment.populate('author', USER_FIELDS);
  const json = comment.toJSON();
  emitToProject(project.id, 'comment:new', json);

  await logActivity({
    project: project.id,
    actor: actorId,
    type: 'comment.created',
    task: task.id,
    meta: { title: task.title, excerpt: body.slice(0, 80) },
  });
  // Người được @nhắc tên nhận "comment.mentioned"; người được giao + người tạo task nhận
  // "comment.created" (trừ khi đã được nhắc tên, để không nhận 2 thông báo cho 1 bình luận).
  const mentioned = await notifyComment(project, actorId, task, body, mentions);
  const watchers = [task.assignee, task.createdBy].filter((id) => id && !mentioned.includes(String(id)));
  await notify(watchers, {
    type: 'comment.created',
    actor: actorId,
    project: project.id,
    task: task.id,
    meta: { title: task.title, projectName: project.name, excerpt: body.slice(0, 80) },
  });
  return json;
}

// Chỉ TÁC GIẢ được sửa bình luận của mình (admin xoá được nhưng không sửa được lời người khác).
export async function updateComment(project, actorId, taskId, commentId, body) {
  const comment = await Comment.findOne({ _id: commentId, task: taskId, project: project._id });
  if (!comment) throw ApiError.notFound('Không tìm thấy bình luận');
  if (String(comment.author) !== String(actorId)) throw ApiError.forbidden('Bạn chỉ được sửa bình luận của chính mình');

  const previous = comment.mentions.map(String);
  comment.body = body;
  comment.mentions = await findMentions(project, body);
  comment.editedAt = new Date();
  await comment.save();
  await comment.populate('author', USER_FIELDS);
  const json = comment.toJSON();
  emitToProject(project.id, 'comment:update', json);

  const task = await findTask(project, taskId);
  await notifyComment(project, actorId, task, body, comment.mentions.map(String), previous);
  return json;
}

export async function deleteComment(project, actorId, actorRole, taskId, commentId) {
  const comment = await Comment.findOne({ _id: commentId, task: taskId, project: project._id });
  if (!comment) throw ApiError.notFound('Không tìm thấy bình luận');
  if (String(comment.author) !== String(actorId) && !can(actorRole, 'comment:delete_any')) {
    throw ApiError.forbidden('Bạn chỉ được xoá bình luận của chính mình');
  }
  await comment.deleteOne();
  emitToProject(project.id, 'comment:delete', { id: comment.id, task: String(taskId) });
}
