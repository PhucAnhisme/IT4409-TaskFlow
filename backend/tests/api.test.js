// Kiểm thử API tự động bằng node:test (có sẵn trong Node) + supertest.
// Cần MongoDB đang chạy: docker run -d -p 27017:27017 --name taskflow-mongo mongo:8
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET ??= 'test-secret';
process.env.MONGO_URI ??= 'mongodb://localhost:27017/taskflow_test';

const { app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { env } = await import('../src/config/env.js');

const alice = { name: 'Alice', email: 'alice@example.com', password: 'password123' };
const bob = { name: 'Bob', email: 'bob@example.com', password: 'password456' };

function refreshCookie(res) {
  return res.headers['set-cookie']?.find((c) => c.startsWith('refreshToken='));
}

before(async () => {
  await connectDB(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

describe('Health & lỗi chung', () => {
  test('GET /api/health trả về ok', async () => {
    const res = await request(app).get('/api/health').expect(200);
    assert.equal(res.body.status, 'ok');
  });

  test('route không tồn tại trả 404', async () => {
    await request(app).get('/api/khong-co').expect(404);
  });

  test('JSON sai cú pháp trả 400', async () => {
    await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ')
      .expect(400);
  });
});

describe('Auth', () => {
  let aliceCookie;

  test('đăng ký với dữ liệu sai trả 400 kèm chi tiết', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'khong-phai-email', password: '123' })
      .expect(400);
    const fields = res.body.error.details.map((d) => d.field);
    assert.ok(fields.includes('name') && fields.includes('email') && fields.includes('password'));
  });

  test('đăng ký thành công: 201, có access token và cookie HttpOnly', async () => {
    const res = await request(app).post('/api/auth/register').send(alice).expect(201);
    assert.ok(res.body.data.accessToken);
    assert.equal(res.body.data.user.email, alice.email);
    assert.equal(res.body.data.user.passwordHash, undefined, 'không được lộ hash mật khẩu');
    const cookie = refreshCookie(res);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    aliceCookie = cookie;
  });

  test('client không tự gán được role admin (mass assignment)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...bob, role: 'admin' })
      .expect(201);
    assert.equal(res.body.data.user.role, 'user');
  });

  test('email trùng trả 409', async () => {
    await request(app).post('/api/auth/register').send(alice).expect(409);
  });

  test('sai mật khẩu trả 401', async () => {
    await request(app)
      .post('/api/auth/login')
      .send({ email: alice.email, password: 'sai-mat-khau1' })
      .expect(401);
  });

  test('NoSQL injection {"$ne": null} bị chặn', async () => {
    await request(app)
      .post('/api/auth/login')
      .send({ email: alice.email, password: { $ne: null } })
      .expect(400);
  });

  test('/me cần token', async () => {
    await request(app).get('/api/auth/me').expect(401);
    await request(app).get('/api/auth/me').set('Authorization', 'Bearer abc.def.ghi').expect(401);
  });

  test('refresh token rotation: mỗi lần refresh nhận token mới', async () => {
    const r1 = await request(app).post('/api/auth/refresh').set('Cookie', aliceCookie).expect(200);
    const newCookie = refreshCookie(r1);
    assert.ok(newCookie && newCookie !== aliceCookie);
    assert.ok(r1.body.data.accessToken);

    // Dùng lại token cũ NGAY (trong thời gian ân hạn, vd F5 hai lần) -> vẫn được chấp nhận
    await request(app).post('/api/auth/refresh').set('Cookie', aliceCookie).expect(200);
    aliceCookie = newCookie;
  });

  test('dùng lại refresh token cũ sau thời gian ân hạn => thu hồi toàn bộ phiên', async () => {
    const graceMs = env.refreshReuseGraceMs;
    env.refreshReuseGraceMs = 0; // giả lập đã quá thời gian ân hạn
    try {
      const r1 = await request(app).post('/api/auth/refresh').set('Cookie', aliceCookie).expect(200);
      const newCookie = refreshCookie(r1);
      await new Promise((resolve) => setTimeout(resolve, 5));

      // Kẻ gian dùng token CŨ -> 401, và token mới của nạn nhân cũng bị thu hồi
      await request(app).post('/api/auth/refresh').set('Cookie', aliceCookie).expect(401);
      await request(app).post('/api/auth/refresh').set('Cookie', newCookie).expect(401);
    } finally {
      env.refreshReuseGraceMs = graceMs;
    }
  });

  test('refresh từ origin lạ bị chặn (CSRF)', async () => {
    await request(app)
      .post('/api/auth/refresh')
      .set('Origin', 'https://evil.example')
      .expect(403);
  });

  test('logout thu hồi refresh token', async () => {
    const login = await request(app).post('/api/auth/login').send(alice).expect(200);
    const cookie = refreshCookie(login);
    await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(204);
    await request(app).post('/api/auth/refresh').set('Cookie', cookie).expect(401);
  });
});

describe('Tasks', () => {
  let aliceToken;
  let bobToken;
  let taskId;

  before(async () => {
    aliceToken = (await request(app).post('/api/auth/login').send(alice)).body.data.accessToken;
    bobToken = (await request(app).post('/api/auth/login').send(bob)).body.data.accessToken;
  });

  const asAlice = (req) => req.set('Authorization', `Bearer ${aliceToken}`);
  const asBob = (req) => req.set('Authorization', `Bearer ${bobToken}`);

  test('không có token trả 401', async () => {
    await request(app).get('/api/tasks').expect(401);
  });

  test('tạo task: 201 + header Location', async () => {
    const res = await asAlice(request(app).post('/api/tasks'))
      .send({ title: 'Học React', priority: 'high', tags: ['web'], dueDate: '2020-01-01' })
      .expect(201);
    taskId = res.body.data.id;
    assert.equal(res.headers.location, `/api/tasks/${taskId}`);
    assert.equal(res.body.data.status, 'todo');
    assert.equal(res.body.data.owner, undefined);
  });

  test('tạo task thiếu tiêu đề trả 400', async () => {
    await asAlice(request(app).post('/api/tasks')).send({ priority: 'low' }).expect(400);
  });

  test('lọc, tìm kiếm và phân trang', async () => {
    for (let i = 1; i <= 12; i++) {
      await asAlice(request(app).post('/api/tasks')).send({ title: `Bài tập ${i}`, status: i % 2 ? 'done' : 'todo' });
    }
    const page2 = await asAlice(request(app).get('/api/tasks?limit=5&page=2')).expect(200);
    assert.equal(page2.body.data.length, 5);
    assert.deepEqual(page2.body.pagination, { page: 2, limit: 5, total: 13, totalPages: 3 });

    const done = await asAlice(request(app).get('/api/tasks?status=done&limit=50')).expect(200);
    assert.equal(done.body.data.length, 6);

    const search = await asAlice(request(app).get('/api/tasks?q=react')).expect(200);
    assert.equal(search.body.data.length, 1);

    // Ký tự regex đặc biệt được escape, không làm lỗi server
    await asAlice(request(app).get('/api/tasks?q=(a%2B)%2B$')).expect(200);
    await asAlice(request(app).get('/api/tasks?limit=1000')).expect(400);
  });

  test('cập nhật một phần (PATCH) không làm mất field khác', async () => {
    const res = await asAlice(request(app).patch(`/api/tasks/${taskId}`)).send({ status: 'doing' }).expect(200);
    assert.equal(res.body.data.status, 'doing');
    assert.equal(res.body.data.priority, 'high');
    assert.deepEqual(res.body.data.tags, ['web']);
  });

  test('thống kê theo trạng thái + quá hạn', async () => {
    const res = await asAlice(request(app).get('/api/tasks/stats')).expect(200);
    assert.deepEqual(res.body.data, { total: 13, byStatus: { todo: 6, doing: 1, done: 6 }, overdue: 1 });
  });

  test('IDOR: Bob không xem/sửa/xoá được task của Alice', async () => {
    await asBob(request(app).get(`/api/tasks/${taskId}`)).expect(404);
    await asBob(request(app).patch(`/api/tasks/${taskId}`)).send({ title: 'hack' }).expect(404);
    await asBob(request(app).delete(`/api/tasks/${taskId}`)).expect(404);
    const list = await asBob(request(app).get('/api/tasks')).expect(200);
    assert.equal(list.body.data.length, 0);
  });

  test('id sai định dạng trả 400', async () => {
    await asAlice(request(app).get('/api/tasks/123')).expect(400);
  });

  test('xoá task: 204, sau đó 404', async () => {
    await asAlice(request(app).delete(`/api/tasks/${taskId}`)).expect(204);
    await asAlice(request(app).get(`/api/tasks/${taskId}`)).expect(404);
  });
});
