import { test as base, type BrowserContext, type Page } from '@playwright/test';
import { Api } from './api.ts';
import { API_ORIGIN } from './env.ts';

type OpenPage = (name: string) => Promise<Page>;

// `api` is available in every test, UI tests included, for setting data up through the real backend.
// `people` opens one more signed-out browser (its own cookies and storage) per person, so one test can
// be Staff, Manager and IT Support at the same time. Playwright traces these contexts too (see the
// config); on failure the fixture also attaches a screenshot of each person's page.
export const test = base.extend<{ api: Api; people: OpenPage }>({
  api: async ({ playwright }, use) => {
    const ctx = await playwright.request.newContext({ baseURL: API_ORIGIN });
    await use(new Api(ctx));
    await ctx.dispose();
  },

  people: async ({ browser, baseURL }, use, testInfo) => {
    const opened: { name: string; context: BrowserContext; page: Page }[] = [];
    await use(async (name) => {
      const context = await browser.newContext({ baseURL });
      const page = await context.newPage();
      opened.push({ name, context, page });
      return page;
    });

    const failed = testInfo.status !== testInfo.expectedStatus;
    for (const { name, context, page } of opened) {
      if (failed) {
        await testInfo.attach(`${name}-screenshot`, { body: await page.screenshot(), contentType: 'image/png' });
      }
      await context.close();
    }
  },
});

export { expect } from '@playwright/test';
