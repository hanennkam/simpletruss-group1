import { expectError, expectStatus, otherCategory, type Ticket } from '../../support/api.ts';
import { expect, test } from '../../support/fixtures.ts';

test.describe('IT Support', () => {
  test('sees every ticket, and can pick out the ones assigned to them', async ({ api }) => {
    const [liam, priya, manager, aisyah, daniel] = await Promise.all([
      api.login('staff'), api.login('staff2'), api.login('manager'), api.login('agent'), api.login('agent2'),
    ]);
    const mine = await api.createTicket(liam, 'Assigned to Aisyah');
    const others = await api.createTicket(priya, 'Assigned to Daniel');
    const waiting = await api.createTicket(priya, 'Not assigned');
    await api.assign(manager, mine.id, aisyah);
    await api.assign(manager, others.id, daniel);

    const all = await aisyah.tickets();
    expect(all.map((t) => t.id)).toEqual(expect.arrayContaining([mine.id, others.id, waiting.id])); // all tickets

    const assignedToMe = all.filter((t) => t.assignee?.id === aisyah.user.id); // "my assigned" list
    expect(assignedToMe.map((t) => t.id)).toContain(mine.id);
    expect(assignedToMe.map((t) => t.id)).not.toContain(others.id);
    expect(assignedToMe.map((t) => t.id)).not.toContain(waiting.id);
  });

  test('starts an assigned ticket: OPEN -> IN_PROGRESS', async ({ api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.createTicket(staff);
    await api.assign(manager, ticket.id, agent);

    const updated = await api.setStatus(agent, ticket.id, 'IN_PROGRESS');
    expect(updated.status).toBe('IN_PROGRESS');
    expect(updated.assignee?.id).toBe(agent.user.id);
    expect(updated.statusChangedAt >= ticket.statusChangedAt).toBe(true);
  });

  test('adds a progress reply on an assigned ticket', async ({ api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.ticketIn('IN_PROGRESS', staff, manager, agent);

    const res = await agent.post(`/tickets/${ticket.id}/replies`, { message: 'Replaced the cable, testing now.' });
    await expectStatus(res, 201);
    const updated = (await res.json()) as Ticket;
    expect(updated.replies).toHaveLength(1);
    expect(updated.replies[0]).toMatchObject({ message: 'Replaced the cable, testing now.', author: { id: agent.user.id, role: 'AGENT' } });

    // The reporter sees the same conversation.
    expect((await staff.ticket(ticket.id)).replies.map((r) => r.message)).toEqual(['Replaced the cable, testing now.']);
  });

  test('completes an assigned IN_PROGRESS ticket', async ({ api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.ticketIn('IN_PROGRESS', staff, manager, agent);

    const done = await api.setStatus(agent, ticket.id, 'COMPLETED');
    expect(done.status).toBe('COMPLETED');
    expect(done.assignee?.id).toBe(agent.user.id); // the assignee is kept for the record
  });

  test('a COMPLETED ticket is read-only for everyone', async ({ api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.ticketIn('COMPLETED', staff, manager, agent);

    await expectError(await agent.post(`/tickets/${ticket.id}/replies`, { message: 'late note' }), 400);
    await expectError(await staff.post(`/tickets/${ticket.id}/replies`, { message: 'late note' }), 400);
    await expectError(await manager.patch(`/tickets/${ticket.id}`, { category: otherCategory(ticket.category) }), 400);
    await expectError(await manager.patch(`/tickets/${ticket.id}`, { assigneeId: null }), 400);
    for (const status of ['OPEN', 'IN_PROGRESS', 'COMPLETED']) {
      await expectError(await agent.patch(`/tickets/${ticket.id}`, { status }), 400, 'INVALID_TRANSITION');
    }

    const after = await agent.ticket(ticket.id);
    expect(after).toMatchObject({ status: 'COMPLETED', category: ticket.category });
    expect(after.replies).toEqual([]);
    expect(after.assignee?.id).toBe(agent.user.id);
  });

  test.describe('a different IT Support member', () => {
    test('cannot change the status or reply on a ticket assigned to someone else', async ({ api }) => {
      const [staff, manager, agent, other] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent'), api.login('agent2')]);
      const ticket = await api.ticketIn('IN_PROGRESS', staff, manager, agent);

      await expectError(await other.patch(`/tickets/${ticket.id}`, { status: 'COMPLETED' }), 403, 'FORBIDDEN');
      await expectError(await other.post(`/tickets/${ticket.id}/replies`, { message: 'Not mine' }), 403, 'FORBIDDEN');

      const after = await agent.ticket(ticket.id);
      expect(after.status).toBe('IN_PROGRESS');
      expect(after.replies).toEqual([]);
      await expectStatus(await other.get(`/tickets/${ticket.id}`), 200); // but can still read it
    });

    test('cannot work on an unassigned ticket either', async ({ api }) => {
      const [staff, agent] = await Promise.all([api.login('staff'), api.login('agent')]);
      const ticket = await api.createTicket(staff);
      await expectError(await agent.patch(`/tickets/${ticket.id}`, { status: 'IN_PROGRESS' }), 403);
      await expectError(await agent.post(`/tickets/${ticket.id}/replies`, { message: 'hello' }), 403);
    });
  });

  test.describe('status transitions', () => {
    test('rejects a skipped step: OPEN -> COMPLETED', async ({ api }) => {
      const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
      const ticket = await api.createTicket(staff);
      await api.assign(manager, ticket.id, agent);

      await expectError(await agent.patch(`/tickets/${ticket.id}`, { status: 'COMPLETED' }), 400, 'INVALID_TRANSITION');
      expect((await agent.ticket(ticket.id)).status).toBe('OPEN');
    });

    test('rejects a repeated status: OPEN -> OPEN', async ({ api }) => {
      const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
      const ticket = await api.createTicket(staff);
      await api.assign(manager, ticket.id, agent);

      await expectError(await agent.patch(`/tickets/${ticket.id}`, { status: 'OPEN' }), 400, 'INVALID_TRANSITION');
    });

    test('rejects a repeated status: IN_PROGRESS -> IN_PROGRESS', async ({ api }) => {
      const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
      const ticket = await api.ticketIn('IN_PROGRESS', staff, manager, agent);

      await expectError(await agent.patch(`/tickets/${ticket.id}`, { status: 'IN_PROGRESS' }), 400, 'INVALID_TRANSITION');
    });

    test('rejects a backward step: IN_PROGRESS -> OPEN', async ({ api }) => {
      const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
      const ticket = await api.ticketIn('IN_PROGRESS', staff, manager, agent);

      await expectError(await agent.patch(`/tickets/${ticket.id}`, { status: 'OPEN' }), 400, 'INVALID_TRANSITION');
      expect((await agent.ticket(ticket.id)).status).toBe('IN_PROGRESS');
    });

    test('rejects a backward step: COMPLETED -> IN_PROGRESS', async ({ api }) => {
      const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
      const ticket = await api.ticketIn('COMPLETED', staff, manager, agent);

      await expectError(await agent.patch(`/tickets/${ticket.id}`, { status: 'IN_PROGRESS' }), 400, 'INVALID_TRANSITION');
      expect((await agent.ticket(ticket.id)).status).toBe('COMPLETED');
    });

    for (const bad of ['DONE', 'open', '', null, 3]) {
      test(`rejects the unknown status ${JSON.stringify(bad)}`, async ({ api }) => {
        const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
        const ticket = await api.createTicket(staff);
        await api.assign(manager, ticket.id, agent);
        await expectError(await agent.patch(`/tickets/${ticket.id}`, { status: bad }), 400, 'VALIDATION_ERROR');
      });
    }
  });

  test('cannot create tickets', async ({ api }) => {
    const agent = await api.login('agent');
    await expectError(await agent.post('/tickets', { title: 'x', description: 'y' }), 403);
  });
});
