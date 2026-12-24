// Kiểm thử bài tập Lec 8: 4 API CRUD quản lý người dùng (chỉ admin).
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET ??= 'test-secret';
process.env.MONGO_URI ??= 'mongodb://localhost:27017/taskflow_test';

const { app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { User } = await import('../src/models/User.js');
const { Task } = await import('../src/models/Task.js');

const admin = { name: 'Admin', email: 'admin@example.com', password: 'admin12345' };
const normal = { name: 'Người dùng', email: 'user@example.com', password: 'user12345' };

let adminToken;
let adminId;
let userToken;
let userId;

before(async () => {
  await connectDB(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  const doc = await User.create({
    name: admin.name,
    email: admin.email,
    passwordHash: await bcrypt.hash(admin.password, 10),
    role: 'admin',
  });
  adminId = doc.id;
  adminToken = (await request(app).post('/api/auth/login').send(admin)).body.data.accessToken;
  const reg = await request(app).post('/api/auth/register').send(normal);
  userToken = reg.body.data.accessToken;
  userId = reg.body.data.user.id;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

const asAdmin = (req) => req.set('Authorization', `Bearer ${adminToken}`);

describe('Phân quyền', () => {
  test('không có token => 401', async () => {
    await request(app).get('/api/users').expect(401);
  });

  test('người dùng thường => 403', async () => {
    await request(app).get('/api/users').set('Authorization', `Bearer ${userToken}`).expect(403);
    await request(app).delete(`/api/users/${adminId}`).set('Authorization', `Bearer ${userToken}`).expect(403);
  });
});

describe('CRUD /api/users (admin)', () => {
  let createdId;

  test('CREATE: 201 + Location, không lộ passwordHash', async () => {
    const res = await asAdmin(request(app).post('/api/users'))
      .send({ name: 'Nguyễn Văn A', email: 'a@example.com', password: 'matkhau123', role: 'user' })
      .expect(201);
    createdId = res.body.data.id;
    assert.equal(res.headers.location, `/api/users/${createdId}`);
    assert.equal(res.body.data.passwordHash, undefined);
    assert.equal(res.body.data.role, 'user');
  });

  test('CREATE: email trùng => 409, dữ liệu sai => 400', async () => {
    await asAdmin(request(app).post('/api/users')).send({ ...normal }).expect(409);
    const res = await asAdmin(request(app).post('/api/users'))
      .send({ name: 'B', email: 'sai', password: '1', role: 'superadmin' })
      .expect(400);
    const fields = res.body.error.details.map((d) => d.field);
    assert.ok(['name', 'email', 'password', 'role'].every((f) => fields.includes(f)));
  });

  test('READ: danh sách + tìm kiếm + lọc role + phân trang', async () => {
    const all = await asAdmin(request(app).get('/api/users')).expect(200);
    assert.equal(all.body.pagination.total, 3);
    assert.ok(all.body.data.every((u) => u.passwordHash === undefined));

    const search = await asAdmin(request(app).get('/api/users?q=nguy')).expect(200);
    assert.deepEqual(search.body.data.map((u) => u.email), ['a@example.com']);

    const byEmail = await asAdmin(request(app).get('/api/users?q=example.com&limit=2&page=2')).expect(200);
    assert.equal(byEmail.body.data.length, 1);
    assert.equal(byEmail.body.pagination.totalPages, 2);

    const admins = await asAdmin(request(app).get('/api/users?role=admin')).expect(200);
    assert.deepEqual(admins.body.data.map((u) => u.email), [admin.email]);
  });

  test('READ: một user; id không tồn tại => 404; id sai => 400', async () => {
    const res = await asAdmin(request(app).get(`/api/users/${createdId}`)).expect(200);
    assert.equal(res.body.data.email, 'a@example.com');
    await asAdmin(request(app).get(`/api/users/${new mongoose.Types.ObjectId()}`)).expect(404);
    await asAdmin(request(app).get('/api/users/abc')).expect(400);
  });

  test('UPDATE: đổi tên; đổi email trùng => 409', async () => {
    const res = await asAdmin(request(app).patch(`/api/users/${createdId}`)).send({ name: 'Nguyễn Văn B' }).expect(200);
    assert.equal(res.body.data.name, 'Nguyễn Văn B');
    assert.equal(res.body.data.email, 'a@example.com');
    await asAdmin(request(app).patch(`/api/users/${createdId}`)).send({ email: normal.email }).expect(409);
    await asAdmin(request(app).patch(`/api/users/${createdId}`)).send({}).expect(400);
  });

  test('UPDATE: đặt lại mật khẩu => mật khẩu cũ hết tác dụng, phiên cũ bị thu hồi', async () => {
    const login = await request(app).post('/api/auth/login').send(normal).expect(200);
    const cookie = login.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));

    await asAdmin(request(app).patch(`/api/users/${userId}`)).send({ password: 'moi12345' }).expect(200);

    await request(app).post('/api/auth/login').send(normal).expect(401);
    await request(app).post('/api/auth/login').send({ email: normal.email, password: 'moi12345' }).expect(200);
    await request(app).post('/api/auth/refresh').set('Cookie', cookie).expect(401);
  });

  test('admin không tự hạ quyền / tự xoá chính mình => 400', async () => {
    await asAdmin(request(app).patch(`/api/users/${adminId}`)).send({ role: 'user' }).expect(400);
    await asAdmin(request(app).delete(`/api/users/${adminId}`)).expect(400);
  });

  test('DELETE: 204, xoá luôn task của user đó', async () => {
    const userLogin = await request(app).post('/api/auth/login').send({ email: 'a@example.com', password: 'matkhau123' });
    await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${userLogin.body.data.accessToken}`)
      .send({ title: 'Task sẽ bị xoá theo' })
      .expect(201);
    assert.equal(await Task.countDocuments({ owner: createdId }), 1);

    await asAdmin(request(app).delete(`/api/users/${createdId}`)).expect(204);
    await asAdmin(request(app).get(`/api/users/${createdId}`)).expect(404);
    assert.equal(await Task.countDocuments({ owner: createdId }), 0);
    await request(app).post('/api/auth/login').send({ email: 'a@example.com', password: 'matkhau123' }).expect(401);
  });
});
