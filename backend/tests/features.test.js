// Kiểm thử các tính năng mở rộng: checklist, link mời, @nhắc tên, sửa bình luận, nhắc hạn chót.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET ??= 'test-secret';
process.env.MONGO_URI ??= 'mongodb://localhost:27017/taskflow_test';

const { app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { Invite } = await import('../src/models/Invite.js');
const { Notification } = await import('../src/models/Notification.js');
const { Activity } = await import('../src/models/Activity.js');
const { Task } = await import('../src/models/Task.js');
const { runDueReminders } = await import('../src/services/reminder.service.js');

const people = {
  owner: { name: 'Chủ Nhiệm', email: 'f-owner@example.com', password: 'password123' },
  admin: { name: 'Bình', email: 'f-admin@example.com', password: 'password123' },
  member: { name: 'Cường Lê', email: 'f-member@example.com', password: 'password123' },
  viewer: { name: 'Dung', email: 'f-viewer@example.com', password: 'password123' },
  outsider: { name: 'Giang', email: 'f-outsider@example.com', password: 'password123' },
};
const token = {};
const id = {};
let projectId;
let taskId;

const as = (who, req) => req.set('Authorization', `Bearer ${token[who]}`);
const api = {
  get: (who, url) => as(who, request(app).get(url)),
  post: (who, url, body) => as(who, request(app).post(url)).send(body),
  patch: (who, url, body) => as(who, request(app).patch(url)).send(body),
  delete: (who, url) => as(who, request(app).delete(url)),
};
const P = () => `/api/projects/${projectId}`;
const countNoti = (who, type) => Notification.countDocuments({ user: id[who], type });

before(async () => {
  await connectDB(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  for (const [key, person] of Object.entries(people)) {
    const res = await request(app).post('/api/auth/register').send(person).expect(201);
    token[key] = res.body.data.accessToken;
    id[key] = res.body.data.user.id;
  }
  const p = await api.post('owner', '/api/projects', { name: 'Tính năng mở rộng' }).expect(201);
  projectId = p.body.data.id;
  for (const role of ['admin', 'member', 'viewer']) {
    await api.post('owner', `${P()}/members`, { email: people[role].email, role }).expect(201);
  }
  const t = await api.post('owner', `${P()}/tasks`, { title: 'Làm slide', assignee: id.member }).expect(201);
  taskId = t.body.data.id;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

describe('Checklist', () => {
  let itemId;

  test('member thêm mục => 201, task trả về checklist', async () => {
    const res = await api.post('member', `${P()}/tasks/${taskId}/checklist`, { text: '  Mở đầu  ' }).expect(201);
    assert.equal(res.body.data.checklist.length, 1);
    const [item] = res.body.data.checklist;
    assert.equal(item.text, 'Mở đầu');
    assert.equal(item.done, false);
    assert.match(item.id, /^[a-f\d]{24}$/);
    assert.equal(item._id, undefined);
    itemId = item.id;
  });

  test('viewer không được sửa checklist; dữ liệu sai => 400', async () => {
    await api.post('viewer', `${P()}/tasks/${taskId}/checklist`, { text: 'x' }).expect(403);
    await api.post('member', `${P()}/tasks/${taskId}/checklist`, { text: '   ' }).expect(400);
    await api.patch('member', `${P()}/tasks/${taskId}/checklist/${itemId}`, {}).expect(400);
    await api.patch('member', `${P()}/tasks/${taskId}/checklist/${new mongoose.Types.ObjectId()}`, { done: true }).expect(404);
    await api.patch('member', `${P()}/tasks/${taskId}/checklist/abc`, { done: true }).expect(400);
  });

  test('tích xong => done=true và ghi lịch sử kèm tiến độ', async () => {
    await api.post('member', `${P()}/tasks/${taskId}/checklist`, { text: 'Kết luận' }).expect(201);
    const res = await api.patch('member', `${P()}/tasks/${taskId}/checklist/${itemId}`, { done: true }).expect(200);
    assert.equal(res.body.data.checklist.find((i) => i.id === itemId).done, true);
    const act = await Activity.findOne({ project: projectId, type: 'checklist.completed' });
    assert.equal(act.meta.progress, '1/2');
    assert.equal(act.meta.item, 'Mở đầu');

    // Tích lại lần nữa (đã xong) => không ghi lịch sử trùng
    await api.patch('member', `${P()}/tasks/${taskId}/checklist/${itemId}`, { done: true }).expect(200);
    assert.equal(await Activity.countDocuments({ project: projectId, type: 'checklist.completed' }), 1);
  });

  test('sửa nội dung và xoá mục', async () => {
    const res = await api.patch('admin', `${P()}/tasks/${taskId}/checklist/${itemId}`, { text: 'Mở đầu (sửa)' }).expect(200);
    assert.equal(res.body.data.checklist[0].text, 'Mở đầu (sửa)');
    const del = await api.delete('member', `${P()}/tasks/${taskId}/checklist/${itemId}`).expect(200);
    assert.equal(del.body.data.checklist.length, 1);
    await api.delete('member', `${P()}/tasks/${taskId}/checklist/${itemId}`).expect(404);
  });

  test('tối đa 30 mục', async () => {
    await Task.updateOne({ _id: taskId }, { checklist: Array.from({ length: 30 }, (_, i) => ({ text: `Mục ${i}` })) });
    await api.post('member', `${P()}/tasks/${taskId}/checklist`, { text: 'Mục 31' }).expect(400);
    await Task.updateOne({ _id: taskId }, { checklist: [] });
  });

  test('task cá nhân không có trường checklist; người ngoài => 404', async () => {
    const res = await api.post('member', '/api/tasks', { title: 'Việc riêng' }).expect(201);
    assert.equal('checklist' in res.body.data, false);
    assert.equal('remindedDueSoonAt' in res.body.data, false);
    await api.post('outsider', `${P()}/tasks/${taskId}/checklist`, { text: 'x' }).expect(404);
  });
});

describe('Link mời', () => {
  let invite;

  test('admin tạo link vai trò member => trả token một lần, không lộ hash', async () => {
    const res = await api.post('admin', `${P()}/invites`, {}).expect(201);
    invite = res.body.data;
    assert.equal(invite.role, 'member');
    assert.equal(invite.uses, 0);
    assert.equal(typeof invite.token, 'string');
    assert.equal(invite.tokenHash, undefined);
    const days = (new Date(invite.expiresAt) - Date.now()) / 86400000;
    assert.ok(days > 6.9 && days <= 7, 'mặc định hết hạn sau 7 ngày');

    const list = await api.get('admin', `${P()}/invites`).expect(200);
    assert.equal(list.body.data.length, 1);
    assert.equal(list.body.data[0].token, undefined, 'danh sách không chứa token');
    assert.equal(list.body.data[0].createdBy.name, people.admin.name);
  });

  test('phân quyền: admin không tạo link vai trò admin; member không quản lý link', async () => {
    await api.post('admin', `${P()}/invites`, { role: 'admin' }).expect(403);
    await api.post('admin', `${P()}/invites`, { role: 'owner' }).expect(400);
    await api.post('admin', `${P()}/invites`, { expiresInDays: 31 }).expect(400);
    await api.post('member', `${P()}/invites`, {}).expect(403);
    await api.get('member', `${P()}/invites`).expect(403);
    await api.get('outsider', `${P()}/invites`).expect(404);
  });

  test('người ngoài xem trước rồi tham gia; bấm lần 2 => alreadyMember', async () => {
    const preview = await api.get('outsider', `/api/invites/${invite.token}`).expect(200);
    assert.equal(preview.body.data.project.name, 'Tính năng mở rộng');
    assert.equal(preview.body.data.project.memberCount, 4);
    assert.equal(preview.body.data.invitedBy, people.admin.name);
    assert.equal(preview.body.data.alreadyMember, false);

    const res = await api.post('outsider', `/api/invites/${invite.token}/accept`).expect(200);
    assert.deepEqual(res.body.data, { projectId, alreadyMember: false, role: 'member' });
    const project = await api.get('outsider', P()).expect(200);
    assert.equal(project.body.data.myRole, 'member');

    const again = await api.post('outsider', `/api/invites/${invite.token}/accept`).expect(200);
    assert.equal(again.body.data.alreadyMember, true);
    assert.equal((await Invite.findById(invite.id)).uses, 1);

    assert.equal(await countNoti('admin', 'member.joined'), 1, 'người tạo link được báo');
    assert.ok(await Activity.exists({ project: projectId, type: 'member.joined' }));
  });

  test('thu hồi => link không dùng được nữa (404); thu hồi lần 2 => 404', async () => {
    await api.delete('admin', `${P()}/invites/${invite.id}`).expect(204);
    await api.get('viewer', `/api/invites/${invite.token}`).expect(404);
    await api.delete('admin', `${P()}/invites/${invite.id}`).expect(404);
    const list = await api.get('admin', `${P()}/invites`).expect(200);
    assert.equal(list.body.data.length, 0);
  });

  test('link hết hạn / sai => 404; sai định dạng => 400; chưa đăng nhập => 401', async () => {
    const res = await api.post('owner', `${P()}/invites`, { role: 'viewer', expiresInDays: 1 }).expect(201);
    await Invite.updateOne({ _id: res.body.data.id }, { expiresAt: new Date(Date.now() - 1000) });
    await api.post('outsider', `/api/invites/${res.body.data.token}/accept`).expect(404);
    await api.get('outsider', `/api/invites/${'a'.repeat(64)}`).expect(404);
    await api.get('outsider', '/api/invites/ngan').expect(400);
    await request(app).get(`/api/invites/${'a'.repeat(64)}`).expect(401);
  });
});

describe('@nhắc tên và sửa bình luận', () => {
  let commentId;

  test('nhắc tên: đúng người, không trùng, không khớp nhầm tên dài hơn', async () => {
    const before = await countNoti('member', 'comment.created');
    const res = await api
      .post('admin', `${P()}/tasks/${taskId}/comments`, { body: '@cường lê ơi, nhờ @Cường Lê và @Dungg xem' })
      .expect(201);
    commentId = res.body.data.id;
    assert.deepEqual(res.body.data.mentions, [id.member]);

    assert.equal(await countNoti('member', 'comment.mentioned'), 1);
    // Người được giao đã nhận "mentioned" => không nhận thêm "comment.created"
    assert.equal(await countNoti('member', 'comment.created'), before);
    // Người tạo task (owner) vẫn nhận "comment.created"
    assert.ok((await countNoti('owner', 'comment.created')) >= 1);
    assert.equal(await countNoti('viewer', 'comment.mentioned'), 0);
  });

  test('chỉ tác giả được sửa; sửa thêm tên mới => chỉ người mới được báo', async () => {
    await api.patch('owner', `${P()}/tasks/${taskId}/comments/${commentId}`, { body: 'Chủ dự án sửa hộ' }).expect(403);
    await api.patch('viewer', `${P()}/tasks/${taskId}/comments/${commentId}`, { body: 'x' }).expect(403);
    await api.patch('admin', `${P()}/tasks/${taskId}/comments/${commentId}`, { body: '' }).expect(400);

    const res = await api
      .patch('admin', `${P()}/tasks/${taskId}/comments/${commentId}`, { body: '@Cường Lê và @Dung xem giúp' })
      .expect(200);
    assert.equal(res.body.data.body, '@Cường Lê và @Dung xem giúp');
    assert.ok(res.body.data.editedAt);
    assert.deepEqual([...res.body.data.mentions].sort(), [id.member, id.viewer].sort());
    assert.equal(await countNoti('viewer', 'comment.mentioned'), 1);
    assert.equal(await countNoti('member', 'comment.mentioned'), 1, 'không báo lại người đã được nhắc');

    const list = await api.get('viewer', `${P()}/tasks/${taskId}/comments`).expect(200);
    assert.ok(list.body.data.find((c) => c.id === commentId).editedAt);
  });

  test('tự nhắc tên mình => không tự nhận thông báo', async () => {
    await api.post('admin', `${P()}/tasks/${taskId}/comments`, { body: 'ghi chú cho @Bình' }).expect(201);
    assert.equal(await countNoti('admin', 'comment.mentioned'), 0);
  });
});

describe('Nhắc hạn chót', () => {
  const day = (offset) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + offset);
    return d.toISOString().slice(0, 10);
  };

  test('gửi đúng 1 lần cho việc sắp đến hạn / quá hạn của người được giao', async () => {
    await Task.deleteMany({ project: projectId });
    const mk = (body) => api.post('owner', `${P()}/tasks`, body).expect(201);
    const soon = await mk({ title: 'Nộp báo cáo', dueDate: day(1), assignee: id.member });
    await mk({ title: 'Quá hạn', dueDate: day(-2), assignee: id.member });
    await mk({ title: 'Đã xong', dueDate: day(0), assignee: id.member, status: 'done' });
    await mk({ title: 'Chưa giao ai', dueDate: day(0) });
    await mk({ title: 'Còn xa', dueDate: day(10), assignee: id.member });

    assert.deepEqual(await runDueReminders(), { dueSoon: 1, overdue: 1 });
    assert.deepEqual(await runDueReminders(), { dueSoon: 0, overdue: 0 }, 'không gửi trùng');

    const noti = await api.get('member', '/api/notifications').expect(200);
    const due = noti.body.data.find((n) => n.type === 'task.due_soon');
    assert.equal(due.actor, null, 'thông báo hệ thống không có người gửi');
    assert.equal(due.meta.title, 'Nộp báo cáo');
    assert.ok(noti.body.data.some((n) => n.type === 'task.overdue'));

    // Dời hạn chót => được nhắc lại theo hạn mới
    await api.patch('owner', `${P()}/tasks/${soon.body.data.id}`, { dueDate: day(0) }).expect(200);
    assert.deepEqual(await runDueReminders(), { dueSoon: 1, overdue: 0 });
  });

  test('người được giao đã rời dự án => không nhắc', async () => {
    await api.post('owner', `${P()}/tasks`, { title: 'Của Giang', dueDate: day(0), assignee: id.outsider }).expect(201);
    await Task.updateMany({ title: 'Của Giang' }, { assignee: id.outsider });
    await api.delete('outsider', `${P()}/members/${id.outsider}`).expect(204);
    // removeMember bỏ giao việc => không còn gì để nhắc
    const before = await countNoti('outsider', 'task.due_soon');
    await runDueReminders();
    assert.equal(await countNoti('outsider', 'task.due_soon'), before);
  });
});
