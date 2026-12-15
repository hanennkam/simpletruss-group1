import { unique } from '../../support/api.ts';
import { expect, test } from '../../support/fixtures.ts';
import { loginViaForm, logOut } from '../../support/ui.ts';

// One ticket through the whole process, in the browser, with a separate browser context (a separate
// signed-in person) for each role, the way the demo would be done on one screen after another.
test('workflow: staff creates -> manager confirms + assigns -> IT Support starts, replies -> staff replies -> IT Support completes -> staff views', async ({ people, api }) => {
  const [staffApi, managerApi, agentApi] = await Promise.all([api.login('staff'), api.login('manager'), api.login('agent')]);
  const title = unique('Workflow VPN');
  const supportNote = unique('Support note');
  const staffNote = unique('Staff answer');

  const staffPage = await people('staff');
  const managerPage = await people('manager');
  const agentPage = await people('agent');

  // 1. Staff creates the ticket.
  await loginViaForm(staffPage, 'staff');
  await staffPage.getByRole('link', { name: 'Submit ticket' }).first().click();
  await staffPage.getByLabel('Title').fill(title);
  await staffPage.getByLabel('Description').fill('The VPN keeps failing every 15 minutes and shows an error.');
  await staffPage.getByRole('button', { name: 'Submit ticket' }).click();
  const banner = staffPage.getByText(/Ticket T-\d+ created/);
  await expect(banner).toBeVisible();
  const id = /T-\d+/.exec((await banner.textContent()) ?? '')![0];
  expect(await staffApi.ticket(id)).toMatchObject({ status: 'OPEN', assignee: null });

  // 2. Manager confirms the category and assigns IT Support.
  await loginViaForm(managerPage, 'manager');
  await managerPage.goto(`/tickets/${id}`);
  await expect(managerPage.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await managerPage.getByRole('button', { name: /^Confirm / }).click();
  await expect(managerPage.getByText('Category confirmed')).toBeVisible();
  await managerPage.getByLabel('IT Support member').selectOption(agentApi.user.id);
  await managerPage.getByRole('button', { name: 'Assign', exact: true }).click();
  await expect(managerPage.getByText(`Assigned to ${agentApi.user.name}`, { exact: true })).toBeVisible();

  // 3. The assigned IT Support member starts work and 4. replies.
  await loginViaForm(agentPage, 'agent');
  await agentPage.goto(`/tickets/${id}`);
  await agentPage.getByRole('button', { name: 'Start work' }).click();
  await expect(agentPage.getByText('Moved to In Progress')).toBeVisible();
  await agentPage.getByLabel('Progress update').fill(supportNote);
  await agentPage.getByRole('button', { name: 'Send reply' }).click();
  await expect(agentPage.getByText(supportNote)).toBeVisible();

  // 5. Staff sees the support reply and answers.
  await staffPage.goto(`/tickets/${id}`);
  await expect(staffPage.getByText(supportNote)).toBeVisible();
  await expect(staffPage.locator('.ticket-meta')).toContainText('In Progress');
  await staffPage.getByLabel('Reply to IT Support').fill(staffNote);
  await staffPage.getByRole('button', { name: 'Send reply' }).click();
  await expect(staffPage.getByText('Reply sent')).toBeVisible();

  // 6. IT Support sees the staff answer and completes the ticket.
  await agentPage.reload();
  await expect(agentPage.getByText(staffNote)).toBeVisible();
  await agentPage.getByRole('button', { name: 'Mark completed' }).click();
  await expect(agentPage.getByText('Ticket completed')).toBeVisible();
  await expect(agentPage.getByText('Completed · locked')).toBeVisible();

  // 7. Staff views the completed ticket: full history, read-only.
  await staffPage.reload();
  await expect(staffPage.locator('.ticket-meta')).toContainText('Completed');
  await expect(staffPage.getByText(supportNote)).toBeVisible();
  await expect(staffPage.getByText(staffNote)).toBeVisible();
  await expect(staffPage.getByRole('button', { name: 'Send reply' })).toHaveCount(0);

  // The backend holds the same story.
  const final = await staffApi.ticket(id);
  expect(final.status).toBe('COMPLETED');
  expect(final.categoryConfirmedBy?.id).toBe(managerApi.user.id);
  expect(final.assignee?.id).toBe(agentApi.user.id);
  expect(final.replies.map((r) => r.message)).toEqual([supportNote, staffNote]);

  await logOut(staffPage, staffApi.user.name);
  await expect(staffPage).toHaveURL(/\/login$/);
});
