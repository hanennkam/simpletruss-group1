import { beforeEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '../src/app.ts';
import { FailingClassifier, RuleBasedClassifier } from '../src/ai/index.ts';
import { as, EMAIL, login } from './helpers.ts';

// Test IDs (A1..A9, P1..) match docs/test-cases.md
let app: Express;
let agent: ReturnType<typeof as>;
let staff: ReturnType<typeof as>;
let staff2: ReturnType<typeof as>;

beforeEach(async () => {
  app = createApp({ classifier: new RuleBasedClassifier() });
  agent = as(app, await login(app, EMAIL.agent));
  staff = as(app, await login(app, EMAIL.staff));
  staff2 = as(app, await login(app, EMAIL.staff2));
});

const validTicket = { title: 'Cannot connect to Wi-Fi', description: 'Since this morning my laptop is not working on office Wi-Fi' };

describe('Tickets API', () => {
  it('A1: staff creates a ticket as OPEN, with AI result and themselves as reporter', async () => {
    const res = await staff.post('/api/tickets', validTicket);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      id: expect.stringMatching(/^T-\d+$/),
      title: validTicket.title,
      status: 'OPEN',
      reporter: { id: 's1', name: 'Liam', role: 'STAFF' },
      assignee: null,
      aiResult: { type: 'BUG', source: 'ai' },
    });
  });

  it('A1b: IT support can create and assign in one step (e.g. a walk-in request)', async () => {
    const res = await agent.post('/api/tickets', { ...validTicket, assigneeId: 'u2' });
    expect(res.status).toBe(201);
    expect(res.body.assignee).toMatchObject({ id: 'u2', name: 'Daniel' });
    expect(res.body.reporter.name).toBe('Aisyah');
  });

  it.each([
    ['missing title', { description: 'x' }],
    ['blank title', { title: '   ', description: 'x' }],
    ['missing description', { title: 'x' }],
    ['title too long', { title: 'a'.repeat(101), description: 'x' }],
  ])('A2: rejects %s with 400 VALIDATION_ERROR', async (_name, body) => {
    const res = await staff.post('/api/tickets', body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('A2b: rejects malformed JSON with 400', async () => {
    const token = await login(app, EMAIL.staff);
    const { default: request } = await import('supertest');
    const res = await request(app).post('/api/tickets').set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json').send('{bad json');
    expect(res.status).toBe(400);
  });

  it('A3: IT support lists all tickets, newest first', async () => {
    expect((await agent.get('/api/tickets')).body).toEqual([]);
    const first = await staff.post('/api/tickets', validTicket);
    const second = await staff2.post('/api/tickets', { title: 'Install Figma', description: 'Please install Figma' });
    const res = await agent.get('/api/tickets');
    expect(res.body.map((t: { id: string }) => t.id)).toEqual([second.body.id, first.body.id]);
  });

  it('A4: allows OPEN -> IN_PROGRESS -> COMPLETED', async () => {
    const { body: t } = await staff.post('/api/tickets', validTicket);
    const r1 = await agent.patch(`/api/tickets/${t.id}`, { status: 'IN_PROGRESS' });
    expect(r1.status).toBe(200);
    expect(r1.body.status).toBe('IN_PROGRESS');
    expect((await agent.patch(`/api/tickets/${t.id}`, { status: 'COMPLETED' })).body.status).toBe('COMPLETED');
  });

  it('A5: rejects OPEN -> COMPLETED with 400 INVALID_TRANSITION', async () => {
    const { body: t } = await staff.post('/api/tickets', validTicket);
    const res = await agent.patch(`/api/tickets/${t.id}`, { status: 'COMPLETED' });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ code: 'INVALID_TRANSITION', message: 'Cannot move ticket from OPEN to COMPLETED' });
  });

  it('A6: COMPLETED is final', async () => {
    const { body: t } = await staff.post('/api/tickets', validTicket);
    await agent.patch(`/api/tickets/${t.id}`, { status: 'IN_PROGRESS' });
    await agent.patch(`/api/tickets/${t.id}`, { status: 'COMPLETED' });
    const res = await agent.patch(`/api/tickets/${t.id}`, { status: 'OPEN' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_TRANSITION');
  });

  it('A6b: rejects an unknown status value', async () => {
    const { body: t } = await staff.post('/api/tickets', validTicket);
    const res = await agent.patch(`/api/tickets/${t.id}`, { status: 'DONE' });
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('A7: assigns and unassigns an IT support member', async () => {
    const { body: t } = await staff.post('/api/tickets', validTicket);
    const assigned = await agent.patch(`/api/tickets/${t.id}`, { assigneeId: 'u2' });
    expect(assigned.status).toBe(200);
    expect(assigned.body.assignee).toMatchObject({ id: 'u2', name: 'Daniel' });
    expect((await agent.patch(`/api/tickets/${t.id}`, { assigneeId: null })).body.assignee).toBeNull();
  });

  it.each([
    ['an unknown user', 'nobody'],
    ['a staff member', 's2'],
  ])('A7b: cannot assign to %s', async (_n, assigneeId) => {
    const { body: t } = await staff.post('/api/tickets', validTicket);
    const res = await agent.patch(`/api/tickets/${t.id}`, { assigneeId });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('A7c: rejects an empty PATCH body', async () => {
    const { body: t } = await staff.post('/api/tickets', validTicket);
    expect((await agent.patch(`/api/tickets/${t.id}`, {})).status).toBe(400);
  });

  it('A8: returns 404 for an unknown ticket', async () => {
    const get = await agent.get('/api/tickets/T-9999');
    expect(get.status).toBe(404);
    expect(get.body.error.code).toBe('NOT_FOUND');
    expect((await agent.patch('/api/tickets/T-9999', { status: 'IN_PROGRESS' })).status).toBe(404);
  });

  it('A9: still creates the ticket when the AI fails', async () => {
    const failingApp = createApp({ classifier: new FailingClassifier() });
    const res = await as(failingApp, await login(failingApp, EMAIL.staff)).post('/api/tickets', validTicket);
    expect(res.status).toBe(201);
    expect(res.body.aiResult).toEqual({ type: 'UNCATEGORIZED', source: 'fallback' });
  });
});

describe('Ticket permissions', () => {
  it('P1: staff see only the tickets they reported', async () => {
    await staff.post('/api/tickets', validTicket);
    await staff2.post('/api/tickets', { title: 'Printer jam', description: 'Printer is stuck' });
    const mine = await staff.get('/api/tickets');
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0].reporter.name).toBe('Liam');
  });

  it("P2: staff cannot open someone else's ticket (403)", async () => {
    const { body: t } = await staff2.post('/api/tickets', validTicket);
    const res = await staff.get(`/api/tickets/${t.id}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('P3: staff can open their own ticket', async () => {
    const { body: t } = await staff.post('/api/tickets', validTicket);
    expect((await staff.get(`/api/tickets/${t.id}`)).status).toBe(200);
  });

  it.each([
    ['change status', { status: 'IN_PROGRESS' }],
    ['assign', { assigneeId: 'u1' }],
  ])('P4: staff cannot %s, even on their own ticket (403)', async (_n, body) => {
    const { body: t } = await staff.post('/api/tickets', validTicket);
    const res = await staff.patch(`/api/tickets/${t.id}`, body);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('P5: staff cannot assign while creating', async () => {
    const res = await staff.post('/api/tickets', { ...validTicket, assigneeId: 'u1' });
    expect(res.status).toBe(403);
  });

  it('P6: admin can see and manage every ticket', async () => {
    const admin = as(app, await login(app, EMAIL.admin));
    const { body: t } = await staff.post('/api/tickets', validTicket);
    expect((await admin.get('/api/tickets')).body).toHaveLength(1);
    const res = await admin.patch(`/api/tickets/${t.id}`, { status: 'IN_PROGRESS', assigneeId: 'u3' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'IN_PROGRESS', assignee: { name: 'Mei Ling' } });
  });
});
