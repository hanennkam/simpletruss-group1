import { expectError, expectStatus, type User } from '../../support/api.ts';
import { EMAIL, PASSWORD, type Who } from '../../support/env.ts';
import { expect, test } from '../../support/fixtures.ts';

const ROLES: { who: Who; role: User['role'] }[] = [
  { who: 'staff', role: 'STAFF' },
  { who: 'manager', role: 'MANAGER' },
  { who: 'agent', role: 'AGENT' },
];

test.describe('authentication', () => {
  for (const { who, role } of ROLES) {
    test(`login succeeds for ${role}`, async ({ api }) => {
      const res = await api.loginAs(EMAIL[who], PASSWORD);
      await expectStatus(res, 200);
      const body = await res.json();

      expect(body.token).toEqual(expect.any(String));
      expect(body.token.length).toBeGreaterThan(20);
      expect(body.user).toMatchObject({ email: EMAIL[who], role });
      expect(JSON.stringify(body)).not.toMatch(/password/i); // never returned, hash included

      // The token identifies the same user.
      const session = await api.login(who);
      const me = await session.get('/auth/me');
      await expectStatus(me, 200);
      expect(await me.json()).toMatchObject({ id: session.user.id, role });
    });
  }

  test('login is not case sensitive for the email address', async ({ api }) => {
    await expectStatus(await api.loginAs(EMAIL.staff.toUpperCase(), PASSWORD), 200);
  });

  test('wrong password is rejected', async ({ api }) => {
    await expectError(await api.loginAs(EMAIL.staff, `${PASSWORD}-wrong`), 401, 'INVALID_CREDENTIALS');
  });

  test('unknown email is rejected with the same error', async ({ api }) => {
    await expectError(await api.loginAs('nobody@smartdesk.test', PASSWORD), 401, 'INVALID_CREDENTIALS');
  });

  test('blank credentials are a validation error', async ({ api }) => {
    await expectError(await api.loginAs('', ''), 400);
    await expectError(await api.loginAs(EMAIL.staff, ''), 400);
  });

  test.describe('protected endpoints without login', () => {
    const PROTECTED: [string, string][] = [
      ['GET', '/auth/me'],
      ['POST', '/auth/logout'],
      ['GET', '/users'],
      ['GET', '/tickets'],
      ['POST', '/tickets'],
      ['POST', '/tickets/classify'],
      ['GET', '/tickets/T-1001'],
      ['PATCH', '/tickets/T-1001'],
      ['POST', '/tickets/T-1001/replies'],
    ];
    for (const [method, path] of PROTECTED) {
      test(`${method} ${path} -> 401`, async ({ playwright, baseURL }) => {
        const ctx = await playwright.request.newContext({ baseURL });
        const res = await ctx.fetch(`/api${path}`, { method, data: {} });
        await expectError(res, 401, 'UNAUTHORIZED');
        await ctx.dispose();
      });
    }

    test('a made-up token is rejected', async ({ playwright, baseURL }) => {
      const ctx = await playwright.request.newContext({ baseURL });
      const res = await ctx.get('/api/tickets', { headers: { Authorization: 'Bearer not-a-real-token' } });
      await expectError(res, 401, 'UNAUTHORIZED');
      await ctx.dispose();
    });

    test('the health check stays public', async ({ api }) => {
      await expectStatus(await api.anonymous.get('/health'), 200);
    });
  });

  test('logout invalidates the token', async ({ api }) => {
    const session = await api.login('staff');
    await expectStatus(await session.get('/tickets'), 200);

    await expectStatus(await session.post('/auth/logout'), 204);

    await expectError(await session.get('/auth/me'), 401, 'UNAUTHORIZED');
    await expectError(await session.get('/tickets'), 401, 'UNAUTHORIZED');
    await expectError(await session.post('/auth/logout'), 401); // already gone
  });

  test('logging out one session leaves the same user\'s other session working', async ({ api }) => {
    const first = await api.login('staff');
    const second = await api.login('staff');
    await first.post('/auth/logout');
    await expectStatus(await second.get('/auth/me'), 200);
  });
});
