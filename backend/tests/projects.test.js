// Kiểm thử BTL: dự án, RBAC theo dự án, Kanban, bình luận, lịch sử, thông báo.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET ??= 'test-secret';
process.env.MONGO_URI ??= 'mongodb://localhost:27017/taskflow_test';

const { app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { Task } = await import('../src/models/Task.js');
const { Comment } = await import('../src/models/Comment.js');

// 5 người: owner, admin, member, viewer của dự án + 1 người ngoài.
const people = {
  owner: { name: 'Chủ dự án', email: 'owner@example.com', password: 'password123' },
  admin: { name: 'Quản trị', email: 'admin@example.com', password: 'password123' },
  member: { name: 'Thành viên', email: 'member@example.com', password: 'password123' },
  viewer: { name: 'Người xem', email: 'viewer@example.com', password: 'password123' },
  outsider: { name: 'Người ngoài', email: 'outsider@example.com', password: 'password123' },
};
const token = {};
const id = {};
let projectId;

const as = (who, req) => req.set('Authorization', `Bearer ${token[who]}`);
const api = {
  get: (who, url) => as(who, request(app).get(url)),
  post: (who, url, body) => as(who, request(app).post(url)).send(body),
  patch: (who, url, body) => as(who, request(app).patch(url)).send(body),
  delete: (who, url) => as(who, request(app).delete(url)),
};

before(async () => {
  await connectDB(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  for (const [key, person] of Object.entries(people)) {
    const res = await request(app).post('/api/auth/register').send(person).expect(201);
    token[key] = res.body.data.accessToken;
    id[key] = res.body.data.user.id;
  }
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

describe('Dự án', () => {
  test('tạo dự án: người tạo là owner, có đủ quyền', async () => {
    const res = await api.post('owner', '/api/projects', { name: 'Đồ án IT4409', color: '#0ea5e9', owner: id.outsider }).expect(201);
    projectId = res.body.data.id;
    assert.equal(res.headers.location, `/api/projects/${projectId}`);
    assert.equal(res.body.data.myRole, 'owner');
    assert.ok(res.body.data.myPermissions.includes('project:delete'));
    // Mass assignment: không tự đặt được owner cho người khác
    assert.equal(res.body.data.owner, id.owner);
    assert.equal(res.body.data.members.length, 1);
    assert.equal(res.body.data.members[0].user.name, people.owner.name);
  });

  test('dữ liệu sai => 400 theo từng field', async () => {
    const res = await api.post('owner', '/api/projects', { name: '', color: 'red' }).expect(400);
    const fields = res.body.error.details.map((d) => d.field);
    assert.deepEqual(fields.sort(), ['color', 'name']);
  });

  test('thêm thành viên theo email với các vai trò', async () => {
    await api.post('owner', `/api/projects/${projectId}/members`, { email: people.admin.email, role: 'admin' }).expect(201);
    await api.post('owner', `/api/projects/${projectId}/members`, { email: people.member.email }).expect(201);
    const res = await api.post('owner', `/api/projects/${projectId}/members`, { email: 'VIEWER@example.com', role: 'viewer' }).expect(201);
    const roles = Object.fromEntries(res.body.data.members.map((m) => [m.user.email, m.role]));
    assert.deepEqual(roles, {
      [people.owner.email]: 'owner',
      [people.admin.email]: 'admin',
      [people.member.email]: 'member',
      [people.viewer.email]: 'viewer',
    });
  });

  test('thêm trùng => 409, email chưa đăng ký => 404, gán "owner" => 400', async () => {
    await api.post('owner', `/api/projects/${projectId}/members`, { email: people.member.email }).expect(409);
    await api.post('owner', `/api/projects/${projectId}/members`, { email: 'chua-co@example.com' }).expect(404);
    await api.post('owner', `/api/projects/${projectId}/members`, { email: people.outsider.email, role: 'owner' }).expect(400);
  });

  test('danh sách dự án của tôi có vai trò + số task', async () => {
    const res = await api.get('member', '/api/projects').expect(200);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].myRole, 'member');
    assert.equal(res.body.data[0].memberCount, 4);
    assert.deepEqual(res.body.data[0].taskCounts, { todo: 0, doing: 0, done: 0 });
    const outsider = await api.get('outsider', '/api/projects').expect(200);
    assert.equal(outsider.body.data.length, 0);
  });
});

describe('RBAC theo dự án', () => {
  test('người ngoài => 404 (không lộ dự án tồn tại), id sai => 400', async () => {
    await api.get('outsider', `/api/projects/${projectId}`).expect(404);
    await api.get('outsider', `/api/projects/${projectId}/tasks`).expect(404);
    await api.post('outsider', `/api/projects/${projectId}/tasks`, { title: 'Xâm nhập' }).expect(404);
    await api.get('owner', '/api/projects/abc').expect(400);
  });

  test('viewer chỉ xem, không tạo task / bình luận / quản lý thành viên', async () => {
    await api.get('viewer', `/api/projects/${projectId}`).expect(200);
    await api.post('viewer', `/api/projects/${projectId}/tasks`, { title: 'Không được' }).expect(403);
    await api.post('viewer', `/api/projects/${projectId}/members`, { email: people.outsider.email }).expect(403);
    await api.patch('viewer', `/api/projects/${projectId}`, { name: 'Đổi tên' }).expect(403);
  });

  test('member không sửa dự án, không quản lý thành viên', async () => {
    await api.patch('member', `/api/projects/${projectId}`, { name: 'Đổi tên' }).expect(403);
    await api.delete('member', `/api/projects/${projectId}/members/${id.viewer}`).expect(403);
  });

  test('admin: sửa được dự án, nhưng không xoá dự án và không đụng tới admin/owner', async () => {
    const res = await api.patch('admin', `/api/projects/${projectId}`, { description: 'Bài tập lớn' }).expect(200);
    assert.equal(res.body.data.description, 'Bài tập lớn');
    await api.delete('admin', `/api/projects/${projectId}`).expect(403);
    await api.delete('admin', `/api/projects/${projectId}/members/${id.owner}`).expect(403);
    await api.patch('admin', `/api/projects/${projectId}/members/${id.member}`, { role: 'admin' }).expect(403);
    await api.post('admin', `/api/projects/${projectId}/transfer`, { userId: id.admin }).expect(403);
  });

  test('admin đổi vai trò người cấp thấp hơn', async () => {
    const res = await api.patch('admin', `/api/projects/${projectId}/members/${id.viewer}`, { role: 'member' }).expect(200);
    assert.equal(res.body.data.members.find((m) => m.user.id === id.viewer).role, 'member');
    await api.patch('admin', `/api/projects/${projectId}/members/${id.viewer}`, { role: 'viewer' }).expect(200);
  });

  test('không ai tự đổi vai trò của mình, owner không rời dự án được', async () => {
    await api.patch('owner', `/api/projects/${projectId}/members/${id.owner}`, { role: 'admin' }).expect(400);
    await api.delete('owner', `/api/projects/${projectId}/members/${id.owner}`).expect(400);
  });
});

describe('Kanban', () => {
  const taskIds = {};

  test('member tạo task, giao cho người khác => thông báo', async () => {
    for (const title of ['A', 'B', 'C']) {
      const res = await api.post('member', `/api/projects/${projectId}/tasks`, { title }).expect(201);
      taskIds[title] = res.body.data.id;
      assert.equal(res.body.data.createdBy.id, id.member);
      assert.equal(res.body.data.status, 'todo');
    }
    const res = await api
      .patch('member', `/api/projects/${projectId}/tasks/${taskIds.A}`, { assignee: id.admin, priority: 'high' })
      .expect(200);
    assert.equal(res.body.data.assignee.name, people.admin.name);
    assert.equal(res.body.data.assignee.passwordHash, undefined);

    const noti = await api.get('admin', '/api/notifications').expect(200);
    assert.ok(noti.body.data.some((n) => n.type === 'task.assigned' && n.meta.title === 'A'));
  });

  test('không giao được cho người ngoài hoặc viewer', async () => {
    await api.patch('member', `/api/projects/${projectId}/tasks/${taskIds.A}`, { assignee: id.outsider }).expect(400);
    await api.patch('member', `/api/projects/${projectId}/tasks/${taskIds.A}`, { assignee: id.viewer }).expect(400);
  });

  test('kéo thả: đổi thứ tự trong cột và chuyển cột', async () => {
    const order = async (status) =>
      (await api.get('viewer', `/api/projects/${projectId}/tasks?status=${status}`).expect(200)).body.data.map((t) => t.title);

    assert.deepEqual(await order('todo'), ['A', 'B', 'C']);
    await api.patch('member', `/api/projects/${projectId}/tasks/${taskIds.C}/move`, { status: 'todo', index: 0 }).expect(200);
    assert.deepEqual(await order('todo'), ['C', 'A', 'B']);
    await api.patch('member', `/api/projects/${projectId}/tasks/${taskIds.B}/move`, { status: 'todo', index: 1 }).expect(200);
    assert.deepEqual(await order('todo'), ['C', 'B', 'A']);

    await api.patch('member', `/api/projects/${projectId}/tasks/${taskIds.A}/move`, { status: 'doing', index: 0 }).expect(200);
    assert.deepEqual(await order('todo'), ['C', 'B']);
    assert.deepEqual(await order('doing'), ['A']);
    await api.patch('member', `/api/projects/${projectId}/tasks/${taskIds.A}/move`, { status: 'xyz', index: 0 }).expect(400);
  });

  test('chèn giữa nhiều lần vẫn giữ đúng thứ tự (đánh số lại khi cần)', async () => {
    const ids = [];
    for (let i = 0; i < 3; i += 1) {
      ids.push((await api.post('owner', `/api/projects/${projectId}/tasks`, { title: `D${i}`, status: 'done' }).expect(201)).body.data.id);
    }
    // Liên tục chèn D2 vào giữa D0 và D1 rồi đổi lại => position bị chia đôi rất nhiều lần.
    for (let i = 0; i < 60; i += 1) {
      await api.patch('owner', `/api/projects/${projectId}/tasks/${ids[i % 2 === 0 ? 2 : 1]}/move`, { status: 'done', index: 1 }).expect(200);
    }
    const res = await api.get('owner', `/api/projects/${projectId}/tasks?status=done`).expect(200);
    assert.deepEqual(res.body.data.map((t) => t.title), ['D0', 'D1', 'D2']);
  });

  test('lọc theo người được giao và từ khoá', async () => {
    const mine = await api.get('admin', `/api/projects/${projectId}/tasks?assignee=me`).expect(200);
    assert.deepEqual(mine.body.data.map((t) => t.title), ['A']);
    const none = await api.get('admin', `/api/projects/${projectId}/tasks?assignee=none&q=d`).expect(200);
    assert.deepEqual(none.body.data.map((t) => t.title).sort(), ['D0', 'D1', 'D2']);
    const assigned = await api.get('admin', '/api/projects/assigned').expect(200);
    assert.equal(assigned.body.data[0].project.name, 'Đồ án IT4409');
  });

  test('task của dự án khác => 404 (chống IDOR)', async () => {
    const other = await api.post('outsider', '/api/projects', { name: 'Dự án khác' }).expect(201);
    const t = await api.post('outsider', `/api/projects/${other.body.data.id}/tasks`, { title: 'Bí mật' }).expect(201);
    await api.get('owner', `/api/projects/${projectId}/tasks/${t.body.data.id}`).expect(404);
    await api.patch('owner', `/api/projects/${projectId}/tasks/${t.body.data.id}`, { title: 'Hack' }).expect(404);
  });

  test('task dự án không lẫn vào danh sách task cá nhân', async () => {
    const res = await api.get('member', '/api/tasks').expect(200);
    assert.equal(res.body.data.length, 0);
  });

  test('bình luận: thông báo cho người được giao + người tạo; xoá theo quyền', async () => {
    const res = await api.post('owner', `/api/projects/${projectId}/tasks/${taskIds.A}/comments`, { body: 'Cố lên!' }).expect(201);
    assert.equal(res.body.data.author.name, people.owner.name);
    await api.post('viewer', `/api/projects/${projectId}/tasks/${taskIds.A}/comments`, { body: 'x' }).expect(403);
    await api.post('member', `/api/projects/${projectId}/tasks/${taskIds.A}/comments`, { body: '   ' }).expect(400);

    for (const who of ['admin', 'member']) {
      const noti = await api.get(who, '/api/notifications?unread=true').expect(200);
      assert.ok(noti.body.data.some((n) => n.type === 'comment.created'), `${who} phải nhận thông báo`);
    }

    const list = await api.get('viewer', `/api/projects/${projectId}/tasks/${taskIds.A}/comments`).expect(200);
    assert.equal(list.body.data.length, 1);
    await api.delete('member', `/api/projects/${projectId}/tasks/${taskIds.A}/comments/${res.body.data.id}`).expect(403);
    await api.delete('admin', `/api/projects/${projectId}/tasks/${taskIds.A}/comments/${res.body.data.id}`).expect(204);
  });

  test('xoá task: member chỉ xoá task mình tạo, admin xoá được tất cả', async () => {
    const ownerTask = (await api.post('owner', `/api/projects/${projectId}/tasks`, { title: 'Của owner' }).expect(201)).body.data.id;
    await api.delete('member', `/api/projects/${projectId}/tasks/${ownerTask}`).expect(403);
    await api.delete('admin', `/api/projects/${projectId}/tasks/${ownerTask}`).expect(204);

    await api.post('member', `/api/projects/${projectId}/tasks/${taskIds.B}/comments`, { body: 'sẽ bị xoá theo' }).expect(201);
    await api.delete('member', `/api/projects/${projectId}/tasks/${taskIds.B}`).expect(204);
    assert.equal(await Comment.countDocuments({ task: taskIds.B }), 0);
  });
});

describe('Lịch sử, thống kê, thông báo', () => {
  test('lịch sử ghi đủ hành động, mới nhất trước, phân trang bằng cursor', async () => {
    const res = await api.get('viewer', `/api/projects/${projectId}/activity?limit=100`).expect(200);
    const types = res.body.data.map((a) => a.type);
    for (const t of ['project.created', 'member.added', 'member.role_changed', 'task.created', 'task.assigned', 'task.moved', 'comment.created', 'task.deleted']) {
      assert.ok(types.includes(t), `thiếu ${t}`);
    }
    assert.equal(types.at(-1), 'project.created');
    assert.equal(res.body.data[0].actor.passwordHash, undefined);

    const page1 = await api.get('viewer', `/api/projects/${projectId}/activity?limit=2`).expect(200);
    assert.equal(page1.body.hasMore, true);
    const page2 = await api.get('viewer', `/api/projects/${projectId}/activity?limit=2&before=${page1.body.data[1].createdAt}`).expect(200);
    assert.ok(page2.body.data.every((a) => a.createdAt < page1.body.data[1].createdAt));
  });

  test('thống kê theo trạng thái và người được giao', async () => {
    const res = await api.get('member', `/api/projects/${projectId}/stats`).expect(200);
    assert.deepEqual(res.body.data.byStatus, { todo: 1, doing: 1, done: 3 });
    assert.equal(res.body.data.total, 5);
    const admin = res.body.data.byAssignee.find((g) => g.user?.id === id.admin);
    assert.equal(admin.total, 1);
  });

  test('đánh dấu đã đọc: của mình 204, của người khác 404, đọc tất cả', async () => {
    const list = await api.get('admin', '/api/notifications').expect(200);
    const first = list.body.data[0];
    await api.post('member', `/api/notifications/${first.id}/read`).expect(404);
    await api.post('admin', `/api/notifications/${first.id}/read`).expect(204);
    await api.post('admin', '/api/notifications/read-all').expect(200);
    const after = await api.get('admin', '/api/notifications').expect(200);
    assert.equal(after.body.unreadCount, 0);
  });
});

describe('Rời dự án, chuyển quyền, xoá dự án', () => {
  test('xoá thành viên => task của họ được bỏ giao', async () => {
    await api.delete('owner', `/api/projects/${projectId}/members/${id.admin}`).expect(204);
    assert.equal(await Task.countDocuments({ project: projectId, assignee: id.admin }), 0);
    await api.get('admin', `/api/projects/${projectId}`).expect(404);
  });

  test('thành viên tự rời dự án', async () => {
    await api.delete('viewer', `/api/projects/${projectId}/members/${id.viewer}`).expect(204);
    await api.get('viewer', `/api/projects/${projectId}`).expect(404);
  });

  test('chuyển quyền sở hữu: owner cũ thành admin', async () => {
    await api.post('owner', `/api/projects/${projectId}/transfer`, { userId: id.outsider }).expect(404);
    const res = await api.post('owner', `/api/projects/${projectId}/transfer`, { userId: id.member }).expect(200);
    assert.equal(res.body.data.myRole, 'admin');
    assert.equal(res.body.data.owner, id.member);
    await api.delete('owner', `/api/projects/${projectId}`).expect(403);
  });

  test('owner mới xoá dự án => xoá sạch task', async () => {
    await api.delete('member', `/api/projects/${projectId}`).expect(204);
    await api.get('member', `/api/projects/${projectId}`).expect(404);
    assert.equal(await Task.countDocuments({ project: projectId }), 0);
  });
});
