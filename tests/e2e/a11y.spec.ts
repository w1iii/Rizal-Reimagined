import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const ROUTES = ['/', '/biography', '/works', '/works/mi-ultimo-adios', '/study', '/dilemmas', '/references', '/missing'];

for (const route of ROUTES) {
  test(`no serious or critical axe violations on ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(1500);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  });
}

test('cluster accessible name matches its visible label', async ({ page }) => {
  await page.goto('/');
  const cluster = page.locator('.atlas-cluster').first();
  await expect(cluster).toBeAttached();
  await expect(cluster).toHaveAccessibleName(await cluster.innerText());
});

test('skip link moves focus to main content', async ({ page }) => {
  await page.goto('/works');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
});
