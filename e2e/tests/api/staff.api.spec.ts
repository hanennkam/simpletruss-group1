import { expectError, expectStatus, unique, type Ticket } from '../../support/api.ts';
import { expect, test } from '../../support/fixtures.ts';

test.describe('staff', () => {
  test('creates a valid ticket: creator, OPEN, no assignee', async ({ api }) => {
    const staff = await api.login('staff');
    const title = unique('Printer jam');

    const res = await staff.post('/tickets', { title: `  ${title}  `, description: 'The 4th floor printer is stuck.' });
    await expectStatus(res, 201);
    const ticket = (await res.json()) as Ticket;

    expect(ticket.id).toMatch(/^T-\d+$/);
    expect(ticket.title).toBe(title); // trimmed
    expect(ticket.status).toBe('OPEN');
    expect(ticket.assignee).toBeNull();
    expect(ticket.reporter.id).toBe(staff.user.id);
    expect(ticket.reporter.role).toBe('STAFF');
    expect(ticket.categoryConfirmedBy).toBeNull();
    expect(ticket.replies).toEqual([]);
    expect(ticket.aiResult.type).toEqual(expect.stringMatching(/^(BUG|FEATURE|QUESTION|UNCATEGORIZED)$/));
    expect(ticket.category).toBe(ticket.aiResult.type); // starts as the AI result

    // It can be read back by the returned id.
    expect(await staff.ticket(ticket.id)).toMatchObject({ id: ticket.id, title, status: 'OPEN' });
  });

  test('every new ticket gets its own id', async ({ api }) => {
    const staff = await api.login('staff');
    const a = await api.createTicket(staff);
    const b = await api.createTicket(staff);
    expect(a.id).not.toBe(b.id);
  });

  test.describe('required fields', () => {
    const CASES: [string, Record<string, unknown>][] = [
      ['blank title', { title: '', description: 'Something broke' }],
      ['whitespace title', { title: '   ', description: 'Something broke' }],
      ['missing title', { description: 'Something broke' }],
      ['blank description', { title: 'A title', description: '' }],
      ['whitespace description', { title: 'A title', description: '   ' }],
      ['missing description', { title: 'A title' }],
      ['both blank', { title: '', description: '' }],
      ['title over 100 characters', { title: 'x'.repeat(101), description: 'Something broke' }],
    ];
    for (const [name, body] of CASES) {
      test(`rejects ${name}`, async ({ api }) => {
        const staff = await api.registerStaff('Blank fields'); // its own account: the ticket count is exact
        await expectError(await staff.post('/tickets', body), 400, 'VALIDATION_ERROR');
        expect(await staff.tickets()).toEqual([]); // nothing was saved
      });
    }
  });

  test('cannot create a ticket that is already assigned', async ({ api }) => {
    const staff = await api.login('staff');
    const agent = await api.login('agent');
    const res = await staff.post('/tickets', { title: unique('Sneaky'), description: 'd', assigneeId: agent.user.id });
    await expectError(res, 403);
  });

  test('sees only their own tickets', async ({ api }) => {
    const liam = await api.login('staff');
    const priya = await api.login('staff2');
    const mine = await api.createTicket(liam, 'Mine');
    const theirs = await api.createTicket(priya, 'Theirs');

    const list = await liam.tickets();
    expect(list.map((t) => t.id)).toContain(mine.id);
    expect(list.map((t) => t.id)).not.toContain(theirs.id);
    expect(list.every((t) => t.reporter.id === liam.user.id)).toBe(true);
  });

  test('replies to their own OPEN ticket, even before it is assigned', async ({ api }) => {
    const staff = await api.login('staff');
    const ticket = await api.createTicket(staff);

    const res = await staff.post(`/tickets/${ticket.id}/replies`, { message: '  More detail: it started today.  ' });
    await expectStatus(res, 201);
    const updated = (await res.json()) as Ticket;

    expect(updated.replies).toHaveLength(1);
    expect(updated.replies[0]).toMatchObject({ message: 'More detail: it started today.', author: { id: staff.user.id, role: 'STAFF' } });
    expect(updated.status).toBe('OPEN');
  });

  test('replies to their own IN_PROGRESS ticket', async ({ api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.ticketIn('IN_PROGRESS', staff, manager, agent);

    await expectStatus(await staff.post(`/tickets/${ticket.id}/replies`, { message: 'Still broken.' }), 201);
    expect((await staff.ticket(ticket.id)).replies.map((r) => r.message)).toEqual(['Still broken.']);
  });

  test('cannot send a blank or oversized reply', async ({ api }) => {
    const staff = await api.login('staff');
    const ticket = await api.createTicket(staff);
    await expectError(await staff.post(`/tickets/${ticket.id}/replies`, { message: '   ' }), 400, 'VALIDATION_ERROR');
    await expectError(await staff.post(`/tickets/${ticket.id}/replies`, { message: 'x'.repeat(2001) }), 400, 'VALIDATION_ERROR');
    expect((await staff.ticket(ticket.id)).replies).toEqual([]);
  });

  test('cannot reply once the ticket is COMPLETED (read-only)', async ({ api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.ticketIn('COMPLETED', staff, manager, agent);

    await expectError(await staff.post(`/tickets/${ticket.id}/replies`, { message: 'One more thing' }), 400);
    expect((await staff.ticket(ticket.id)).replies).toEqual([]);
  });

  test('cannot see, reply to or change another staff member\'s ticket', async ({ api }) => {
    const liam = await api.login('staff');
    const priya = await api.login('staff2');
    const theirs = await api.createTicket(priya, 'Private');

    await expectError(await liam.get(`/tickets/${theirs.id}`), 403, 'FORBIDDEN');
    await expectError(await liam.post(`/tickets/${theirs.id}/replies`, { message: 'Hello' }), 403, 'FORBIDDEN');
    await expectError(await liam.patch(`/tickets/${theirs.id}`, { status: 'IN_PROGRESS' }), 403, 'FORBIDDEN');

    const untouched = await priya.ticket(theirs.id);
    expect(untouched.replies).toEqual([]);
    expect(untouched.status).toBe('OPEN');
  });

  test('a ticket that does not exist is 404', async ({ api }) => {
    const staff = await api.login('staff');
    await expectError(await staff.get('/tickets/T-999999'), 404, 'NOT_FOUND');
  });

  test('cannot change category, assignee or status, even on their own ticket', async ({ api }) => {
    const staff = await api.login('staff');
    const agent = await api.login('agent');
    const ticket = await api.createTicket(staff);

    await expectError(await staff.patch(`/tickets/${ticket.id}`, { category: 'BUG' }), 403);
    await expectError(await staff.patch(`/tickets/${ticket.id}`, { assigneeId: agent.user.id }), 403);
    await expectError(await staff.patch(`/tickets/${ticket.id}`, { status: 'IN_PROGRESS' }), 403);

    const after = await staff.ticket(ticket.id);
    expect(after).toMatchObject({ status: 'OPEN', assignee: null, category: ticket.category, categoryConfirmedBy: null });
  });

  test('cannot list the IT Support team', async ({ api }) => {
    const staff = await api.login('staff');
    await expectError(await staff.get('/users'), 403);
  });
});
