import { unique } from '../../support/api.ts';
import { expect, test } from '../../support/fixtures.ts';
import { HOME_HEADING, openTicket, signedIn } from '../../support/ui.ts';

test.describe('IT Support (browser)', () => {
  test('"My assigned tickets" shows only their tickets; "All tickets" shows everything', async ({ page, api }) => {
    const [staff, manager, aisyah, daniel] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent'), api.login('agent2')]);
    const mine = await api.createTicket(staff, 'Mine');
    const theirs = await api.createTicket(staff, 'Daniels');
    await api.assign(manager, mine.id, aisyah);
    await api.assign(manager, theirs.id, daniel);
    await signedIn(page, aisyah);

    await page.goto(`/?q=${encodeURIComponent(mine.title)}`);
    await expect(page.getByRole('heading', { level: 1, name: HOME_HEADING.agent })).toBeVisible();
    await expect(page.getByRole('link', { name: mine.title })).toBeVisible();

    await page.goto(`/?q=${encodeURIComponent(theirs.title)}`);
    await expect(page.getByText('No tickets match your search.')).toBeVisible();

    await page.goto(`/all?q=${encodeURIComponent(theirs.title)}`);
    await expect(page.getByRole('heading', { level: 1, name: 'All tickets' })).toBeVisible();
    await expect(page.getByRole('link', { name: theirs.title })).toBeVisible();
  });

  test('starts work, adds a progress reply, and completes the ticket', async ({ page, api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.createTicket(staff, 'Work');
    await api.assign(manager, ticket.id, agent);
    await signedIn(page, agent);
    await openTicket(page, ticket.id, ticket.title);

    // Completing is not possible before work has started.
    await expect(page.getByRole('button', { name: 'Mark completed' })).toBeDisabled();

    await page.getByRole('button', { name: 'Start work' }).click();
    await expect(page.getByText('Moved to In Progress')).toBeVisible();
    await expect(page.locator('.ticket-meta')).toContainText('In Progress');

    const update = unique('Progress');
    await page.getByLabel('Progress update').fill(update);
    await page.getByRole('button', { name: 'Send reply' }).click();
    await expect(page.getByText('Reply sent')).toBeVisible();
    await expect(page.getByText(update)).toBeVisible();

    await page.getByRole('button', { name: 'Mark completed' }).click();
    await expect(page.getByText('Ticket completed')).toBeVisible();
    await expect(page.locator('.ticket-meta')).toContainText('Completed');
    await expect(page.getByText('Completed · locked')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send reply' })).toHaveCount(0);

    const final = await agent.ticket(ticket.id);
    expect(final.status).toBe('COMPLETED');
    expect(final.replies.map((r) => r.message)).toEqual([update]);
  });

  test('another IT Support member can read the ticket but not change it', async ({ page, api }) => {
    const [staff, manager, agent, other] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent'), api.login('agent2')]);
    const ticket = await api.ticketIn('IN_PROGRESS', staff, manager, agent, 'Not yours');
    await signedIn(page, other);
    await openTicket(page, ticket.id, ticket.title);

    await expect(page.getByText(`Only ${agent.user.name} can change the status of this ticket.`)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mark completed' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Start work' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Send reply' })).toHaveCount(0);
  });

  test('an unassigned ticket cannot be worked on', async ({ page, api }) => {
    const [staff, agent] = await Promise.all([api.login('staff'), api.login('agent')]);
    const ticket = await api.createTicket(staff, 'Unassigned');
    await signedIn(page, agent);
    await openTicket(page, ticket.id, ticket.title);

    await expect(page.getByText('Waiting for the manager to assign IT Support.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start work' })).toHaveCount(0);
  });

  test('IT Support have no category or assignment controls', async ({ page, api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.createTicket(staff, 'No triage');
    await api.assign(manager, ticket.id, agent);
    await signedIn(page, agent);
    await openTicket(page, ticket.id, ticket.title);

    await expect(page.getByRole('group', { name: 'Change category' })).toHaveCount(0);
    await expect(page.getByLabel('IT Support member')).toHaveCount(0);
  });

  test('a completed ticket is locked', async ({ page, api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.ticketIn('COMPLETED', staff, manager, agent, 'Done');
    await signedIn(page, agent);
    await openTicket(page, ticket.id, ticket.title);

    await expect(page.getByText('Completed · locked')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mark completed' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Send reply' })).toHaveCount(0);
  });

  // Backward steps must be rejected. The API test covers the endpoint; this is the screen.
  test('the screen does not offer a way back to Open once work has started', async ({ page, api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.ticketIn('IN_PROGRESS', staff, manager, agent, 'No way back');
    await signedIn(page, agent);
    await openTicket(page, ticket.id, ticket.title);

    await expect(page.getByRole('button', { name: 'Move back to Open' })).toHaveCount(0);
  });
});
