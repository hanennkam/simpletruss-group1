import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app.ts';
import { DEMO_PASSWORD } from '../src/data/mockUsers.ts';
import { as, EMAIL, login } from './helpers.ts';

let app: Express;
beforeEach(() => {
  app = createApp();
});

describe('Auth API', () => {
  it('logs in with a demo account and returns token + user without password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: EMAIL.agent, password: DEMO_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.token).toMatch(/^[a-f0-9]{64}$/);
    expect(res.body.user).toEqual({ id: 'u1', name: 'Aisyah', email: EMAIL.agent, role: 'AGENT' });
  });

  it('accepts the email in any letter case', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'AISYAH@SmartDesk.test', password: DEMO_PASSWORD });
    expect(res.status).toBe(200);
  });

  it.each([
    ['wrong password', { email: EMAIL.agent, password: 'nope-nope' }],
    ['unknown email', { email: 'ghost@smartdesk.test', password: DEMO_PASSWORD }],
  ])('rejects %s with the same 401 message', async (_n, body) => {
    const res = await request(app).post('/api/auth/login').send(body);
    expect(res.status).toBe(401);
    expect(res.body.error).toEqual({ code: 'INVALID_CREDENTIALS', message: 'Wrong email or password' });
  });

  it('rejects login without fields', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
  });

  it('GET /me returns the logged-in user', async () => {
    const res = await as(app, await login(app, EMAIL.staff)).get('/api/auth/me');
    expect(res.body).toMatchObject({ name: 'Liam', role: 'STAFF' });
  });

  it.each([
    ['no token', undefined],
    ['made-up token', 'abc123'],
  ])('protected routes return 401 with %s', async (_n, token) => {
    const req = request(app).get('/api/tickets');
    const res = token ? await req.set('Authorization', `Bearer ${token}`) : await req;
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('logout invalidates the token', async () => {
    const token = await login(app, EMAIL.staff);
    const out = await as(app, token).post('/api/auth/logout');
    expect(out.status).toBe(204);
    const after = await as(app, token).get('/api/tickets');
    expect(after.status).toBe(401);
  });

  it('registers a new STAFF account and logs it in', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Nur', email: 'Nur@Company.test', password: 'longenough' });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Nur', email: 'nur@company.test', role: 'STAFF' });
    const me = await as(app, res.body.token).get('/api/auth/me');
    expect(me.body.email).toBe('nur@company.test');
    const again = await request(app).post('/api/auth/login').send({ email: 'nur@company.test', password: 'longenough' });
    expect(again.status).toBe(200);
  });

  it('ignores a role sent in registration (cannot self-register as admin)', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Eve', email: 'eve@company.test', password: 'longenough', role: 'ADMIN' });
    expect(res.body.user.role).toBe('STAFF');
  });

  it.each([
    ['missing name', { email: 'a@b.test', password: 'longenough' }],
    ['bad email', { name: 'A', email: 'not-an-email', password: 'longenough' }],
    ['short password', { name: 'A', email: 'a@b.test', password: 'short' }],
  ])('rejects registration with %s', async (_n, body) => {
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a duplicate email with 409', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'X', email: EMAIL.agent, password: 'longenough' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });
});
