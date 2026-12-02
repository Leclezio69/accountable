import { execFileSync } from 'node:child_process';
import { test as base, expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { E2E_DATABASE } from '../playwright.config';

let counter = 0;

/** A name no other test uses, such as "Org 4k2x9a1". */
export function unique(prefix: string): string {
  counter += 1;
  return `${prefix} ${Date.now().toString(36)}${counter}`;
}

/** Today's local date as YYYY-MM-DD, plus or minus some days. */
export function day(offset = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

interface Record {
  id: number;
  name: string;
  [key: string]: unknown;
}

/** Makes records through the API, each with a unique name, so tests don't depend on each other. */
export class Api {
  constructor(private readonly request: APIRequestContext) {}

  private async send(method: 'post' | 'patch', path: string, data: object) {
    const response = await this.request[method](`/api${path}`, { data });
    expect(response.ok(), `${method.toUpperCase()} ${path}: ${await response.text()}`).toBeTruthy();
    return response.json();
  }

  async get(path: string) {
    const response = await this.request.get(`/api${path}`);
    expect(response.ok(), `GET ${path}`).toBeTruthy();
    return response.json();
  }

  organization(fields: object = {}): Promise<Record> {
    return this.send('post', '/organizations', { name: unique('Org'), ...fields });
  }

  contact(fields: object = {}): Promise<Record> {
    return this.send('post', '/contacts', { name: unique('Contact'), ...fields });
  }

  deal(organization_id: number, fields: object = {}): Promise<Record> {
    return this.send('post', '/deals', {
      name: unique('Deal'),
      organization_id,
      value: 10_000,
      close_date: day(30),
      ...fields,
    });
  }

  activity(fields: object): Promise<Record & { description: string }> {
    return this.send('post', '/activities', { type: 'note', description: unique('Note'), ...fields });
  }

  move(dealId: number, stage: string, beforeId: number | null = null) {
    return this.send('post', `/deals/${dealId}/move`, { stage, before_id: beforeId });
  }
}

/** Resets the e2e database to the sample data, the way `npm run seed` does. */
export function runSeed(): void {
  execFileSync('uv', ['run', 'python', '-m', 'backend.seed'], {
    env: { ...process.env, ACCOUNTABLE_DB: E2E_DATABASE },
    stdio: 'pipe',
  });
}

/**
 * Drags with real pointer moves, in steps, so dnd-kit's activation distance is passed and its collision
 * detection sees the pointer travel (Risk 5).
 */
export async function drag(
  page: Page,
  source: Locator,
  target: Locator,
  position: 'top' | 'middle' | 'bottom' = 'middle',
) {
  await source.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  const viewport = page.viewportSize();
  if (!from || !to || !viewport) throw new Error('drag: source or target is not visible');
  const startX = from.x + from.width / 2;
  const startY = from.y + Math.min(20, from.height / 2);
  const endX = to.x + to.width / 2;
  // Aim at the part of the target that's on screen. A column with many cards can run below the window, and
  // a pointer released there reaches nothing.
  const top = Math.max(to.y, 0);
  const bottom = Math.min(to.y + to.height, viewport.height);
  const endY = position === 'top' ? to.y + 4 : position === 'bottom' ? to.y + to.height - 4 : (top + bottom) / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 4, startY + 6, { steps: 4 });
  await page.mouse.move(endX, endY, { steps: 24 });
  await page.waitForTimeout(150);
  await page.mouse.move(endX, endY + 1, { steps: 2 });
  await page.mouse.up();
  // dnd-kit ignores a new press until the lifted card has finished landing.
  await expect(page.locator('[data-lifted-card]')).toHaveCount(0);
}

/**
 * Every test fails if its page logs a console error or throws. A test that causes an error on purpose, such
 * as a missing record or a save held back by the test, sets `allowedConsoleError` to a pattern for its text.
 * Failed responses are listed too, since Chrome's message doesn't say which address failed.
 */
export const test = base.extend<{ allowedConsoleError: RegExp | null; consoleGuard: void; api: Api }>({
  allowedConsoleError: [null, { option: true }],
  consoleGuard: [
    async ({ page, allowedConsoleError }, use) => {
      const problems: string[] = [];
      const failed: string[] = [];
      page.on('console', (message) => {
        if (message.type() !== 'error') return;
        const text = message.text();
        if (allowedConsoleError?.test(text)) return;
        problems.push(`console error: ${text}`);
      });
      page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
      page.on('response', (response) => {
        if (response.status() >= 400)
          failed.push(`${response.status()} ${response.request().method()} ${response.url()}`);
      });
      await use();
      expect(problems, `the page logged errors. Failed responses: ${failed.join(', ') || 'none'}`).toEqual([]);
    },
    { auto: true },
  ],
  api: async ({ request }, use) => {
    await use(new Api(request));
  },
});

export { expect };

/** The text of each body row's first cell, in order. */
export async function firstColumn(page: Page): Promise<string[]> {
  return page
    .locator('tbody tr')
    .evaluateAll((rows) => rows.map((row) => row.querySelector('td')?.textContent?.trim() ?? ''));
}

export async function search(page: Page, text: string) {
  await page.getByRole('searchbox').fill(text);
}
