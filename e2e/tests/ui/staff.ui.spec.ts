import { unique } from '../../support/api.ts';
import { expect, test } from '../../support/fixtures.ts';
import { loginViaForm, openTicket, signedIn } from '../../support/ui.ts';

test.describe('staff (browser)', () => {
  test('creates a ticket: OPEN, reported by them, not assigned', async ({ page, api }) => {
    await loginViaForm(page, 'staff');
    const staff = await api.login('staff');
    const title = unique('Meeting room camera');

    await page.getByRole('link', { name: 'Submit ticket' }).first().click();
    await page.getByLabel('Title').fill(title);
    await page.getByLabel('Description').fill('The camera in room 4B is broken and shows an error.');
    await page.getByRole('button', { name: 'Submit ticket' }).click();

    const banner = page.getByText(/Ticket T-\d+ created/);
    await expect(banner).toBeVisible();
    const id = /T-\d+/.exec((await banner.textContent()) ?? '')![0]; // the id the backend gave it

    await page.getByRole('link', { name: 'View ticket' }).click();
    await expect(page).toHaveURL(new RegExp(`/tickets/${id}$`));
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.locator('.ticket-meta')).toContainText('Open');
    await expect(page.getByText(`Reported by ${staff.user.name}`)).toBeVisible();
    await expect(page.getByText('Not assigned yet.')).toBeVisible();

    // And the backend agrees with what the page shows.
    expect(await staff.ticket(id)).toMatchObject({ title, status: 'OPEN', assignee: null, reporter: { id: staff.user.id } });
  });

  test('blank required fields are rejected and nothing is created', async ({ page, api }) => {
    const staff = await api.registerStaff('Blank form'); // its own account: the ticket count is exact
    await signedIn(page, staff);

    await page.goto('/tickets/new');
    await page.getByRole('button', { name: 'Submit ticket' }).click();

    await expect(page.getByText('Please enter a title before submitting.')).toBeVisible();
    await expect(page.getByText('Please describe the problem.')).toBeVisible();
    await expect(page.getByLabel('Title')).toHaveAttribute('aria-invalid', 'true');
    await expect(page).toHaveURL(/\/tickets\/new$/);
    expect(await staff.tickets()).toEqual([]);
  });

  test('a title without a description is rejected', async ({ page, api }) => {
    await signedIn(page, await api.login('staff'));
    await page.goto('/tickets/new');
    await page.getByLabel('Title').fill(unique('Only a title'));
    await page.getByRole('button', { name: 'Submit ticket' }).click();

    await expect(page.getByText('Please describe the problem.')).toBeVisible();
    await expect(page.getByText('Please enter a title before submitting.')).toHaveCount(0);
  });

  test('sees only their own tickets', async ({ page, api }) => {
    const [liam, priya] = await Promise.all([api.login('staff'), api.login('staff2')]);
    const mine = await api.createTicket(liam, 'Mine');
    const theirs = await api.createTicket(priya, 'Priyas');
    await signedIn(page, liam);

    await page.goto(`/?q=${encodeURIComponent(mine.title)}`);
    await expect(page.getByRole('link', { name: mine.title })).toBeVisible();

    await page.goto(`/?q=${encodeURIComponent(theirs.title)}`);
    await expect(page.getByText('No tickets match your search.')).toBeVisible();
    await expect(page.getByRole('link', { name: theirs.title })).toHaveCount(0);
  });

  test('replies to their own ticket', async ({ page, api }) => {
    const staff = await api.login('staff');
    const ticket = await api.createTicket(staff, 'Reply');
    await signedIn(page, staff);
    await openTicket(page, ticket.id, ticket.title);

    const message = unique('Extra detail');
    await page.getByLabel('Reply to IT Support').fill(message);
    await page.getByRole('button', { name: 'Send reply' }).click();

    await expect(page.getByText('Reply sent')).toBeVisible();
    await expect(page.getByText(message)).toBeVisible();
    await expect(page.getByLabel('Reply to IT Support')).toHaveValue('');
    expect((await staff.ticket(ticket.id)).replies.map((r) => r.message)).toEqual([message]);
  });

  test('cannot send an empty reply', async ({ page, api }) => {
    const staff = await api.login('staff');
    const ticket = await api.createTicket(staff, 'Empty reply');
    await signedIn(page, staff);
    await openTicket(page, ticket.id, ticket.title);

    await page.getByRole('button', { name: 'Send reply' }).click();
    await expect(page.getByRole('alert')).toHaveText(/Write a message first\./);
    expect((await staff.ticket(ticket.id)).replies).toEqual([]);
  });

  test('another staff member\'s ticket is refused', async ({ page, api }) => {
    const [liam, priya] = await Promise.all([api.login('staff'), api.login('staff2')]);
    const theirs = await api.createTicket(priya, 'Not yours');
    await signedIn(page, liam);

    await page.goto(`/tickets/${theirs.id}`);
    await expect(page.getByRole('alert')).toContainText('You can only view tickets you reported');
    await expect(page.getByRole('heading', { level: 1, name: theirs.title })).toHaveCount(0);
    await expect(page.getByLabel('Reply to IT Support')).toHaveCount(0);
  });

  test('a completed ticket is read-only: no reply box', async ({ page, api }) => {
    const [staff, manager, agent] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
    const ticket = await api.ticketIn('COMPLETED', staff, manager, agent, 'Finished');
    await signedIn(page, staff);
    await openTicket(page, ticket.id, ticket.title);

    await expect(page.locator('.ticket-meta')).toContainText('Completed');
    await expect(page.getByRole('heading', { name: 'Reply to IT Support' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Send reply' })).toHaveCount(0);
  });

  test('staff have no triage or status controls', async ({ page, api }) => {
    const staff = await api.login('staff');
    const ticket = await api.createTicket(staff, 'No controls');
    await signedIn(page, staff);
    await openTicket(page, ticket.id, ticket.title);

    await expect(page.getByRole('group', { name: 'Change category' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Assign', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Start work' })).toHaveCount(0);
  });
});
