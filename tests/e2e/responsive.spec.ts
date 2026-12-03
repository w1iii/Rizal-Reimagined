import { expect, test } from '@playwright/test';

const ROUTES = ['/', '/biography', '/works', '/works/noli-me-tangere', '/study', '/dilemmas', '/references'];

for (const route of ROUTES) {
  test(`no horizontal page overflow on ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(1000);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('journey map is visible in the first viewport', async ({ page }) => {
  await page.goto('/');
  const canvas = page.locator('.maplibregl-canvas');
  await expect(canvas).toBeVisible({ timeout: 30_000 });
  const box = await canvas.boundingBox();
  const vh = page.viewportSize()!.height;
  expect(box!.y).toBeLessThan(vh - 120);
});

test('mobile menu is a modal dialog that returns focus', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile only');
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Menu' });
  await trigger.click();
  const menu = page.getByRole('dialog', { name: 'Site menu' });
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await menu.getByRole('link', { name: 'Biography' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Biography & milestones' })).toBeVisible();
});
