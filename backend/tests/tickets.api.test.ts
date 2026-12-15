import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app.ts';
import { FailingClassifier, RuleBasedClassifier } from '../src/ai/index.ts';

// Test IDs (A1..A9) match docs/test-cases.md
let app: Express;
beforeEach(() => {
  app = createApp({ classifier: new RuleBasedClassifier() });
});

const create = (body: object) => request(app).post('/api/tickets').send(body);
const patch = (id: string, body: object) => request(app).patch(`/api/tickets/${id}`).send(body);
const validTicket = { title: 'Cannot connect to Wi-Fi', description: 'Since this morning my laptop is not working on office Wi-Fi' };

describe('Tickets API', () => {
  it('A1: creates a ticket as OPEN with an AI result', async () => {
    const res = await create(validTicket);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      id: expect.stringMatching(/^T-\d+$/),
      title: validTicket.title,
      status: 'OPEN',
      assignee: null,
      aiResult: { type: 'BUG', source: 'ai' },
    });
  });

  it('A1b: creates with an assignee', async () => {
    const res = await create({ ...validTicket, assigneeId: 'u1' });
    expect(res.status).toBe(201);
    expect(res.body.assignee).toEqual({ id: 'u1', name: 'Aisyah' });
  });

  it.each([
    ['missing title', { description: 'x' }],
    ['blank title', { title: '   ', description: 'x' }],
    ['missing description', { title: 'x' }],
    ['title too long', { title: 'a'.repeat(101), description: 'x' }],
    ['unknown assignee', { ...validTicket, assigneeId: 'nobody' }],
  ])('A2: rejects %s with 400 VALIDATION_ERROR', async (_name, body) => {
    const res = await create(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('A2b: rejects malformed JSON with 400', async () => {
    const res = await request(app).post('/api/tickets').set('Content-Type', 'application/json').send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('A3: lists tickets, newest first', async () => {
    const empty = await request(app).get('/api/tickets');
    expect(empty.body).toEqual([]);

    const first = await create(validTicket);
    const second = await create({ title: 'Install Figma', description: 'Please install Figma' });
    const res = await request(app).get('/api/tickets');
    expect(res.status).toBe(200);
    expect(res.body.map((t: { id: string }) => t.id)).toEqual([second.body.id, first.body.id]);
  });

  it('A4: allows OPEN -> IN_PROGRESS -> COMPLETED', async () => {
    const { body: t } = await create(validTicket);
    const r1 = await patch(t.id, { status: 'IN_PROGRESS' });
    expect(r1.status).toBe(200);
    expect(r1.body.status).toBe('IN_PROGRESS');
    const r2 = await patch(t.id, { status: 'COMPLETED' });
    expect(r2.body.status).toBe('COMPLETED');
  });

  it('A5: rejects OPEN -> COMPLETED with 400 INVALID_TRANSITION', async () => {
    const { body: t } = await create(validTicket);
    const res = await patch(t.id, { status: 'COMPLETED' });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ code: 'INVALID_TRANSITION', message: 'Cannot move ticket from OPEN to COMPLETED' });
  });

  it('A6: COMPLETED is final', async () => {
    const { body: t } = await create(validTicket);
    await patch(t.id, { status: 'IN_PROGRESS' });
    await patch(t.id, { status: 'COMPLETED' });
    const res = await patch(t.id, { status: 'OPEN' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_TRANSITION');
  });

  it('A6b: rejects an unknown status value', async () => {
    const { body: t } = await create(validTicket);
    const res = await patch(t.id, { status: 'DONE' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('A7: assigns and unassigns a user', async () => {
    const { body: t } = await create(validTicket);
    const assigned = await patch(t.id, { assigneeId: 'u2' });
    expect(assigned.status).toBe(200);
    expect(assigned.body.assignee).toEqual({ id: 'u2', name: 'Daniel' });

    const unassigned = await patch(t.id, { assigneeId: null });
    expect(unassigned.body.assignee).toBeNull();
  });

  it('A7b: rejects an empty PATCH body', async () => {
    const { body: t } = await create(validTicket);
    const res = await patch(t.id, {});
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('A8: returns 404 for an unknown ticket', async () => {
    const get = await request(app).get('/api/tickets/T-9999');
    expect(get.status).toBe(404);
    expect(get.body.error.code).toBe('NOT_FOUND');
    const upd = await patch('T-9999', { status: 'IN_PROGRESS' });
    expect(upd.status).toBe(404);
  });

  it('A9: still creates the ticket when the AI fails', async () => {
    const failingApp = createApp({ classifier: new FailingClassifier() });
    const res = await request(failingApp).post('/api/tickets').send(validTicket);
    expect(res.status).toBe(201);
    expect(res.body.aiResult).toEqual({ type: 'UNCATEGORIZED', source: 'fallback' });
  });

  it('GET /api/tickets/:id returns the ticket', async () => {
    const { body: t } = await create(validTicket);
    const res = await request(app).get(`/api/tickets/${t.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(t);
  });
});
