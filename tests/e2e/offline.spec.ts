import { expect, test } from '@playwright/test';
import { openJourney } from './helpers';

test.describe('API unavailable (cold start or outage)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:8787/**', (route) => route.abort('connectionrefused'));
  });

  test('journey and modules keep working from the published snapshot', async ({ page }) => {
    await openJourney(page);
    await page.goto('/works/noli-me-tangere');
    await expect(page.getByText('Showing the published archive copy')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Chapter guide' })).toBeVisible();
  });

  test('quiz answers are preserved and scoring is honestly unavailable', async ({ page }) => {
    await page.goto('/study');
    await page.getByRole('button', { name: /^Life and travels · \d+$/ }).click();
    await page.getByRole('radio', { name: '19 June 1861' }).check();
    await page.getByRole('listitem').filter({ hasText: 'On what date was José Rizal born' }).getByRole('button', { name: 'Check answer' }).click();
    await expect(page.getByRole('alert')).toContainText('Your answers are saved');
    await expect(page.getByRole('radio', { name: '19 June 1861' })).toBeChecked();
    await expect(page.getByText('Correct.')).toHaveCount(0);
  });
});
