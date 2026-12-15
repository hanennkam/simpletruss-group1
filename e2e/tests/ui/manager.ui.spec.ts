import { otherCategory } from '../../support/api.ts';
import { expect, test } from '../../support/fixtures.ts';
import { openTicket, signedIn } from '../../support/ui.ts';

const LABEL = { BUG: 'Bug', FEATURE: 'Feature', QUESTION: 'Question' } as const;

test.describe('manager (browser)', () => {
  test('sees tickets from every staff member', async ({ page, api }) => {
    const [liam, priya, manager] = await Promise.all([api.login('staff'), api.login('staff2'), api.login('manager')]);
    const a = await api.createTicket(liam, 'From Liam');
    const b = await api.createTicket(priya, 'From Priya');
    await signedIn(page, manager);

    for (const ticket of [a, b]) {
      await page.goto(`/?q=${encodeURIComponent(ticket.title)}`);
      await expect(page.getByRole('heading', { level: 1, name: 'All tickets' })).toBeVisible();
      await expect(page.getByRole('link', { name: ticket.title })).toBeVisible();
    }
  });

  test('confirms the AI category on an OPEN ticket', async ({ page, api }) => {
    const [staff, manager] = await Promise.all([api.login('staff'), api.login('manager')]);
    const ticket = await api.createTicket(staff, 'Confirm');
    await signedIn(page, manager);
    await openTicket(page, ticket.id, ticket.title);

    await page.getByRole('button', { name: /^Confirm / }).click();

    await expect(page.getByText('Category confirmed')).toBeVisible();
    await expect(page.getByText(`Confirmed by ${manager.user.name}.`)).toBeVisible();
    expect((await manager.ticket(ticket.id)).categoryConfirmedBy?.id).toBe(manager.user.id);
  });

  test('changes the category on an OPEN ticket', async ({ page, api }) => {
    const [staff, manager] = await Promise.all([api.login('staff'), api.login('manager')]);
    const ticket = await api.createTicket(staff, 'Change');
    const next = otherCategory(ticket.category);
    await signedIn(page, manager);
    await openTicket(page, ticket.id, ticket.title);

    const group = page.getByRole('group', { name: 'Change category' });
    await group.getByRole('button', { name: LABEL[next] }).click();

    await expect(page.getByText(`Category set to ${LABEL[next]}`)).toBeVisible();
    await expect(group.getByRole('button', { name: LABEL[next] })).toHaveAttribute('aria-pressed', 'true');
    expect((await manager.ticket(ticket.id)).category).toBe(next);
  });

  for (const status of ['IN_PROGRESS', 'COMPLETED'] as const) {
    test(`category cannot be changed while ${status}: the controls are gone`, async ({ page, api }) => {
      const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
      const ticket = await api.ticketIn(status, staff, manager, agent, 'Locked');
      await signedIn(page, manager);
      await openTicket(page, ticket.id, ticket.title);

      await expect(page.getByRole('group', { name: 'Change category' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: /^Confirm / })).toHaveCount(0);
      await expect(page.getByText('The category is locked once work has started.')).toBeVisible();
    });
  }

  test('assigns an IT Support member', async ({ page, api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.createTicket(staff, 'Assign');
    await signedIn(page, manager);
    await openTicket(page, ticket.id, ticket.title);

    await page.getByLabel('IT Support member').selectOption(agent.user.id);
    await page.getByRole('button', { name: 'Assign', exact: true }).click();

    await expect(page.getByText(`Assigned to ${agent.user.name}`, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reassign' })).toBeVisible();
    expect((await manager.ticket(ticket.id)).assignee?.id).toBe(agent.user.id);
  });

  test('pressing Assign without choosing anyone asks for a choice', async ({ page, api }) => {
    const [staff, manager] = await Promise.all([api.login('staff'), api.login('manager')]);
    const ticket = await api.createTicket(staff, 'No choice');
    await signedIn(page, manager);
    await openTicket(page, ticket.id, ticket.title);

    await page.getByRole('button', { name: 'Assign', exact: true }).click();
    await expect(page.getByText('Choose someone to assign.')).toBeVisible();
    expect((await manager.ticket(ticket.id)).assignee).toBeNull();
  });

  test('reassigns to another IT Support member', async ({ page, api }) => {
    const [staff, manager, agent, agent2] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent'), api.login('agent2')]);
    const ticket = await api.createTicket(staff, 'Reassign');
    await api.assign(manager, ticket.id, agent);
    await signedIn(page, manager);
    await openTicket(page, ticket.id, ticket.title);

    await page.getByRole('button', { name: 'Reassign' }).click();
    await page.getByLabel('IT Support member').selectOption(agent2.user.id);
    await page.getByRole('button', { name: 'Assign', exact: true }).click();

    await expect(page.getByText(`Assigned to ${agent2.user.name}`, { exact: true })).toBeVisible();
    expect((await manager.ticket(ticket.id)).assignee?.id).toBe(agent2.user.id);
  });

  test('assigns straight from the ticket list', async ({ page, api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.createTicket(staff, 'List assign');
    await signedIn(page, manager);

    await page.goto(`/?q=${encodeURIComponent(ticket.title)}`);
    await page.getByLabel(`Assign ${ticket.id}`).selectOption(agent.user.id);

    await expect(page.getByRole('row', { name: new RegExp(ticket.title) })).toContainText(agent.user.name);
    expect((await manager.ticket(ticket.id)).assignee?.id).toBe(agent.user.id);
  });

  test('has no status or reply controls', async ({ page, api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.ticketIn('IN_PROGRESS', staff, manager, agent, 'Manager view');
    await signedIn(page, manager);
    await openTicket(page, ticket.id, ticket.title);

    await expect(page.getByRole('button', { name: 'Mark completed' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Send reply' })).toHaveCount(0);
  });
});
