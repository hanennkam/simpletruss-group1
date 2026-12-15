import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.ts';

const app = createApp();

describe('API smoke tests', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /api/users returns the mock user list', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0]).toHaveProperty('department');
  });

  it('unknown route returns 404 in the contract error shape', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  // TODO (Tester / Backend A): add ticket tests, e.g.
  //  - POST /api/tickets without title -> 400 VALIDATION_ERROR
  //  - PATCH status OPEN -> COMPLETED -> 400 INVALID_TRANSITION
  //  - AI failure still creates the ticket with aiResult.source = 'fallback'
});
