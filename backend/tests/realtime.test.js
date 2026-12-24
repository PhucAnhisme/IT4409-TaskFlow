// Kiểm thử realtime (Socket.IO): xác thực handshake, phân quyền vào room, nhận sự kiện.
import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, test } from 'node:test';
import mongoose from 'mongoose';
import { io as connect } from 'socket.io-client';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET ??= 'test-secret';
process.env.MONGO_URI ??= 'mongodb://localhost:27017/taskflow_test';

const { app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { closeRealtime, initRealtime } = await import('../src/realtime/index.js');

let server;
let url;
const token = {};
const id = {};
let projectId;
const sockets = [];

function open(auth) {
  const socket = connect(url, { auth, transports: ['websocket'], reconnection: false, forceNew: true });
  sockets.push(socket);
  return socket;
}

const once = (socket, event, ms = 3000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Không nhận được "${event}" sau ${ms}ms`)), ms);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });

const joined = (socket, pid) => new Promise((resolve) => socket.emit('project:join', pid, resolve));

before(async () => {
  await connectDB(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  server = http.createServer(app);
  initRealtime(server);
  await new Promise((resolve) => server.listen(0, resolve));
  url = `http://127.0.0.1:${server.address().port}`;

  for (const who of ['alice', 'bob', 'eve']) {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: who, email: `${who}@rt.example.com`, password: 'password123' })
      .expect(201);
    token[who] = res.body.data.accessToken;
    id[who] = res.body.data.user.id;
  }
  const p = await request(app).post('/api/projects').set('Authorization', `Bearer ${token.alice}`).send({ name: 'Realtime' });
  projectId = p.body.data.id;
});

after(async () => {
  for (const s of sockets) s.disconnect();
  await closeRealtime();
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

describe('Realtime – Socket.IO', () => {
  test('không có / sai token => bị từ chối khi bắt tay', async () => {
    const err = await once(open({}), 'connect_error');
    assert.equal(err.message, 'UNAUTHORIZED');
    const err2 = await once(open({ token: 'fake.jwt.token' }), 'connect_error');
    assert.equal(err2.message, 'UNAUTHORIZED');
  });

  test('người ngoài không vào được room dự án', async () => {
    const eve = open({ token: token.eve });
    await once(eve, 'connect');
    assert.deepEqual(await joined(eve, projectId), { ok: false });
    assert.deepEqual(await joined(eve, 'không-phải-id'), { ok: false });
  });

  test('thêm thành viên => người đó nhận thông báo realtime; tạo task => cả room nhận task:upsert', async () => {
    const alice = open({ token: token.alice });
    const bob = open({ token: token.bob });
    await Promise.all([once(alice, 'connect'), once(bob, 'connect')]);
    assert.deepEqual(await joined(alice, projectId), { ok: true, online: [id.alice] });

    const notified = once(bob, 'notification:new');
    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${token.alice}`)
      .send({ email: 'bob@rt.example.com' })
      .expect(201);
    const noti = await notified;
    assert.equal(noti.type, 'member.added');
    assert.equal(noti.actor.name, 'alice');

    const ack = await joined(bob, projectId);
    assert.equal(ack.ok, true);
    assert.deepEqual([...ack.online].sort(), [id.alice, id.bob].sort());
    const [onAlice, onBob, activity] = [once(alice, 'task:upsert'), once(bob, 'task:upsert'), once(alice, 'activity:new')];
    await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${token.bob}`)
      .send({ title: 'Viết báo cáo' })
      .expect(201);
    assert.equal((await onAlice).title, 'Viết báo cáo');
    assert.equal((await onBob).createdBy.name, 'bob');
    assert.equal((await activity).type, 'task.created');
  });

  test('presence: ai vào / rời bảng thì cả room nhận danh sách người đang xem', async () => {
    const alice = open({ token: token.alice });
    await once(alice, 'connect');
    await joined(alice, projectId);

    const bob = open({ token: token.bob });
    await once(bob, 'connect');
    const seen = once(alice, 'presence:update');
    await joined(bob, projectId);
    const p1 = await seen;
    assert.equal(p1.projectId, projectId);
    assert.ok(p1.online.includes(id.bob));

    // Bob rời trang (ngắt kết nối) => danh sách không còn Bob (trừ socket Bob ở test trước vẫn mở).
    const left = once(alice, 'presence:update');
    bob.emit('project:leave', projectId);
    const p2 = await left;
    assert.ok(p2.online.includes(id.alice));
    // Kẻ ngoài gửi leave cho room mình không ở => không phát sự kiện thừa.
    const eve = open({ token: token.eve });
    await once(eve, 'connect');
    let extra = false;
    alice.once('presence:update', () => (extra = true));
    eve.emit('project:leave', projectId);
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(extra, false);
  });

  test('bị xoá khỏi dự án => nhận project:removed và không còn nhận sự kiện của dự án', async () => {
    const bob = open({ token: token.bob });
    await once(bob, 'connect');
    await joined(bob, projectId);

    const removed = once(bob, 'project:removed');
    await request(app)
      .delete(`/api/projects/${projectId}/members/${id.bob}`)
      .set('Authorization', `Bearer ${token.alice}`)
      .expect(204);
    assert.equal((await removed).projectId, projectId);

    let leaked = false;
    bob.on('task:upsert', () => {
      leaked = true;
    });
    await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${token.alice}`)
      .send({ title: 'Bob không được thấy' })
      .expect(201);
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(leaked, false);
  });
});
