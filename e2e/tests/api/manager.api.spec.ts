import { expectError, expectStatus, otherCategory, type Ticket } from '../../support/api.ts';
import { expect, test } from '../../support/fixtures.ts';

test.describe('manager', () => {
  test('sees tickets from every staff member', async ({ api }) => {
    const [liam, priya, manager] = await Promise.all([api.login('staff'), api.login('staff2'), api.login('manager')]);
    const a = await api.createTicket(liam, 'From Liam');
    const b = await api.createTicket(priya, 'From Priya');

    const ids = (await manager.tickets()).map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining([a.id, b.id]));
    expect((await manager.ticket(a.id)).reporter.id).toBe(liam.user.id);
  });

  test('lists only IT Support members as assignable', async ({ api }) => {
    const manager = await api.login('manager');
    const agent = await api.login('agent');
    const res = await manager.get('/users');
    await expectStatus(res, 200);
    const team = (await res.json()) as { id: string; role: string }[];
    expect(team.length).toBeGreaterThan(0);
    expect(team.every((u) => u.role === 'AGENT')).toBe(true);
    expect(team.map((u) => u.id)).toContain(agent.user.id);
  });

  test.describe('category', () => {
    test('confirms the AI category while OPEN', async ({ api }) => {
      const [staff, manager] = await Promise.all([api.login('staff'), api.login('manager')]);
      const ticket = await api.createTicket(staff);
      expect(ticket.category, 'the AI should have classified this ticket').not.toBe('UNCATEGORIZED');
      const category = ticket.category;

      const res = await manager.patch(`/tickets/${ticket.id}`, { category });
      await expectStatus(res, 200);
      const updated = (await res.json()) as Ticket;
      expect(updated.category).toBe(ticket.category);
      expect(updated.categoryConfirmedBy).toMatchObject({ id: manager.user.id });
      expect(updated.aiResult).toEqual(ticket.aiResult);
    });

    test('changes the category while OPEN, and the AI result is kept', async ({ api }) => {
      const [staff, manager] = await Promise.all([api.login('staff'), api.login('manager')]);
      const ticket = await api.createTicket(staff);
      const next = otherCategory(ticket.category);

      const res = await manager.patch(`/tickets/${ticket.id}`, { category: next });
      await expectStatus(res, 200);
      const updated = (await res.json()) as Ticket;
      expect(updated.category).toBe(next);
      expect(updated.categoryConfirmedBy).toMatchObject({ id: manager.user.id });
      expect(updated.aiResult).toEqual(ticket.aiResult);
      expect(updated.status).toBe('OPEN');
    });

    test('rejects a category change while IN_PROGRESS', async ({ api }) => {
      const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
      const ticket = await api.ticketIn('IN_PROGRESS', staff, manager, agent);

      await expectError(await manager.patch(`/tickets/${ticket.id}`, { category: otherCategory(ticket.category) }), 400, 'VALIDATION_ERROR');
      expect((await manager.ticket(ticket.id)).category).toBe(ticket.category);
    });

    test('rejects a category change while COMPLETED', async ({ api }) => {
      const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
      const ticket = await api.ticketIn('COMPLETED', staff, manager, agent);

      await expectError(await manager.patch(`/tickets/${ticket.id}`, { category: otherCategory(ticket.category) }), 400, 'VALIDATION_ERROR');
      expect((await manager.ticket(ticket.id)).category).toBe(ticket.category);
    });

    for (const bad of ['UNCATEGORIZED', 'NOPE', '', 7]) {
      test(`rejects the invalid category ${JSON.stringify(bad)}`, async ({ api }) => {
        const [staff, manager] = await Promise.all([api.login('staff'), api.login('manager')]);
        const ticket = await api.createTicket(staff);
        await expectError(await manager.patch(`/tickets/${ticket.id}`, { category: bad }), 400, 'VALIDATION_ERROR');
      });
    }
  });

  test.describe('assignment (current behaviour)', () => {
    test('assigns an IT Support member; the ticket stays OPEN', async ({ api }) => {
      const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
      const ticket = await api.createTicket(staff);

      const updated = await api.assign(manager, ticket.id, agent);
      expect(updated.assignee).toMatchObject({ id: agent.user.id, role: 'AGENT' });
      expect(updated.status).toBe('OPEN');
    });

    test('reassigns an OPEN ticket to another IT Support member', async ({ api }) => {
      const [staff, manager, agent, agent2] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent'), api.login('agent2')]);
      const ticket = await api.createTicket(staff);
      await api.assign(manager, ticket.id, agent);

      const updated = await api.assign(manager, ticket.id, agent2);
      expect(updated.assignee?.id).toBe(agent2.user.id);
    });

    test('reassigns a ticket that is IN_PROGRESS; the status is kept', async ({ api }) => {
      const [staff, manager, agent, agent2] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent'), api.login('agent2')]);
      const ticket = await api.ticketIn('IN_PROGRESS', staff, manager, agent);

      const updated = await api.assign(manager, ticket.id, agent2);
      expect(updated).toMatchObject({ status: 'IN_PROGRESS', assignee: { id: agent2.user.id } });

      // The previous assignee loses the right to work on it, the new one gains it.
      await expectError(await agent.patch(`/tickets/${ticket.id}`, { status: 'COMPLETED' }), 403);
      await expectStatus(await agent2.patch(`/tickets/${ticket.id}`, { status: 'COMPLETED' }), 200);
    });

    test('unassigns with assigneeId: null', async ({ api }) => {
      const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
      const ticket = await api.createTicket(staff);
      await api.assign(manager, ticket.id, agent);

      const res = await manager.patch(`/tickets/${ticket.id}`, { assigneeId: null });
      await expectStatus(res, 200);
      expect(((await res.json()) as Ticket).assignee).toBeNull();

      // Without an assignee nobody in IT Support can work on it.
      await expectError(await agent.patch(`/tickets/${ticket.id}`, { status: 'IN_PROGRESS' }), 403);
    });

    test('a COMPLETED ticket cannot be assigned, reassigned or unassigned', async ({ api }) => {
      const [staff, manager, agent, agent2] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent'), api.login('agent2')]);
      const ticket = await api.ticketIn('COMPLETED', staff, manager, agent);

      await expectError(await manager.patch(`/tickets/${ticket.id}`, { assigneeId: agent2.user.id }), 400);
      await expectError(await manager.patch(`/tickets/${ticket.id}`, { assigneeId: null }), 400);
      expect((await manager.ticket(ticket.id)).assignee?.id).toBe(agent.user.id);
    });

    test('rejects an assignee who is not IT Support, or who does not exist', async ({ api }) => {
      const [staff, manager] = await Promise.all([api.login('staff'), api.login('manager')]);
      const ticket = await api.createTicket(staff);

      await expectError(await manager.patch(`/tickets/${ticket.id}`, { assigneeId: staff.user.id }), 400, 'VALIDATION_ERROR');
      await expectError(await manager.patch(`/tickets/${ticket.id}`, { assigneeId: manager.user.id }), 400, 'VALIDATION_ERROR');
      await expectError(await manager.patch(`/tickets/${ticket.id}`, { assigneeId: 'no-such-user' }), 400, 'VALIDATION_ERROR');
      await expectError(await manager.patch(`/tickets/${ticket.id}`, { assigneeId: 42 }), 400, 'VALIDATION_ERROR');
      expect((await manager.ticket(ticket.id)).assignee).toBeNull();
    });
  });

  test.describe('what a manager cannot do', () => {
    test('cannot change the status or reply', async ({ api }) => {
      const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
      const ticket = await api.createTicket(staff);
      await api.assign(manager, ticket.id, agent);

      await expectError(await manager.patch(`/tickets/${ticket.id}`, { status: 'IN_PROGRESS' }), 403);
      await expectError(await manager.post(`/tickets/${ticket.id}/replies`, { message: 'Hi' }), 403);
    });

    test('cannot create tickets', async ({ api }) => {
      const manager = await api.login('manager');
      await expectError(await manager.post('/tickets', { title: 'x', description: 'y' }), 403);
    });

    test('an empty PATCH is rejected', async ({ api }) => {
      const [staff, manager] = await Promise.all([api.login('staff'), api.login('manager')]);
      const ticket = await api.createTicket(staff);
      await expectError(await manager.patch(`/tickets/${ticket.id}`, {}), 400, 'VALIDATION_ERROR');
    });

    test('one forbidden field in a PATCH means nothing is changed', async ({ api }) => {
      const [staff, manager] = await Promise.all([api.login('staff'), api.login('manager')]);
      const ticket = await api.createTicket(staff);
      await expectError(await manager.patch(`/tickets/${ticket.id}`, { category: otherCategory(ticket.category), status: 'IN_PROGRESS' }), 403);
      expect((await manager.ticket(ticket.id)).category).toBe(ticket.category);
    });
  });

  test('IT Support cannot assign or change the category', async ({ api }) => {
    const [staff, manager, agent, agent2] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent'), api.login('agent2')]);
    const ticket = await api.createTicket(staff);
    await api.assign(manager, ticket.id, agent);

    await expectError(await agent.patch(`/tickets/${ticket.id}`, { assigneeId: agent2.user.id }), 403);
    await expectError(await agent.patch(`/tickets/${ticket.id}`, { category: otherCategory(ticket.category) }), 403);
    expect((await manager.ticket(ticket.id)).assignee?.id).toBe(agent.user.id);
  });
});
