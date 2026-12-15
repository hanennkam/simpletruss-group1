import { expectStatus, type Ticket } from '../../support/api.ts';
import { expect, test } from '../../support/fixtures.ts';

// The whole life of a ticket through the real endpoints, checking the state after every step.
test('ticket workflow: staff -> manager -> IT Support -> staff -> IT Support -> staff', async ({ api }) => {
  const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);

  // 1. Staff creates the ticket.
  const created = await api.createTicket(staff, 'Workflow');
  expect(created).toMatchObject({ status: 'OPEN', assignee: null, categoryConfirmedBy: null, reporter: { id: staff.user.id } });

  // 2. Manager confirms the category and assigns IT Support.
  const confirm = await manager.patch(`/tickets/${created.id}`, { category: created.category });
  await expectStatus(confirm, 200);
  expect(((await confirm.json()) as Ticket).categoryConfirmedBy?.id).toBe(manager.user.id);
  const assigned = await api.assign(manager, created.id, agent);
  expect(assigned).toMatchObject({ status: 'OPEN', assignee: { id: agent.user.id } });

  // 3. The assigned IT Support member starts work.
  expect((await api.setStatus(agent, created.id, 'IN_PROGRESS')).status).toBe('IN_PROGRESS');

  // 4. IT Support replies.
  await expectStatus(await agent.post(`/tickets/${created.id}/replies`, { message: 'We are looking into it.' }), 201);

  // 5. Staff replies.
  await expectStatus(await staff.post(`/tickets/${created.id}/replies`, { message: 'Thanks, it is still happening.' }), 201);

  // 6. IT Support completes it.
  expect((await api.setStatus(agent, created.id, 'COMPLETED')).status).toBe('COMPLETED');

  // 7. Staff views the completed ticket: the whole history is there, and it is locked.
  const final = await staff.ticket(created.id);
  expect(final.status).toBe('COMPLETED');
  expect(final.category).toBe(created.category);
  expect(final.assignee?.id).toBe(agent.user.id);
  expect(final.replies.map((r) => [r.author.role, r.message])).toEqual([
    ['AGENT', 'We are looking into it.'],
    ['STAFF', 'Thanks, it is still happening.'],
  ]);
  expect((await staff.post(`/tickets/${created.id}/replies`, { message: 'One more thing' })).status()).toBe(400);
});
