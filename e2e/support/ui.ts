import { expect, type Page } from '@playwright/test';
import type { Session } from './api.ts';
import { EMAIL, PASSWORD, type Who } from './env.ts';

/** The heading each role lands on after login (frontend/src/App.tsx NAV). */
export const HOME_HEADING: Record<'staff' | 'manager' | 'agent', string> = {
  staff: 'My tickets',
  manager: 'All tickets',
  agent: 'My assigned tickets',
};

/** Real login through the sign-in form. */
export async function loginViaForm(page: Page, who: Who): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(EMAIL[who]);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  // The main navigation only exists once the login has completed (the button reads "Signing in…" before that).
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
}

/**
 * Starts the page already signed in, using a token from the real login endpoint (the same one the app
 * keeps in localStorage). Used where the sign-in form is not what is being tested.
 */
export async function signedIn(page: Page, session: Session): Promise<void> {
  await page.addInitScript((token) => localStorage.setItem('smartdesk.token', token), session.token);
}

export async function openTicket(page: Page, id: string, title: string): Promise<void> {
  await page.goto(`/tickets/${id}`);
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

/** Opens the top-right user menu and logs out. */
export async function logOut(page: Page, name: string): Promise<void> {
  await page.locator('summary', { hasText: name }).click();
  await page.getByRole('button', { name: 'Log out' }).click();
}
