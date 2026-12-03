import { expect, type Page } from '@playwright/test';

export async function openJourney(page: Page, search = '') {
  await page.goto(`/${search}`);
  await expect(page.getByRole('heading', { level: 1, name: 'A Life Beyond Borders' })).toBeVisible();
  // Real MapLibre rendering: canvas plus accessible place markers.
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await expect(page.locator('.atlas-marker, .atlas-cluster').first()).toBeAttached({ timeout: 30_000 });
}

export const dispatchTitle = (page: Page) => page.locator('aside:visible #dispatch-title');
