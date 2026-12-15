import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { as, EMAIL, login } from './helpers.ts';

const app = createApp();

describe('API smoke tests', () => {
  it('GET /api/health is public and returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /api/users returns only the IT support team, without passwords', async () => {
    const res = await as(app, await login(app, EMAIL.agent)).get('/api/users');
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(4);
    for (const u of res.body) {
      expect(u.role).toBe('AGENT');
      expect(u).not.toHaveProperty('passwordHash');
    }
  });

  it('GET /api/users is forbidden for staff', async () => {
    const res = await as(app, await login(app, EMAIL.staff)).get('/api/users');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('unknown route returns 404 in the contract error shape', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
