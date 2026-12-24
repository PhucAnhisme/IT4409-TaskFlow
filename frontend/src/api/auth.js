import { api } from './client.js';

export async function register(payload) {
  const res = await api.post('/auth/register', payload);
  return res.data.data; // { user, accessToken }
}

export async function login(payload) {
  const res = await api.post('/auth/login', payload);
  return res.data.data;
}

export async function logout() {
  await api.post('/auth/logout');
}
