import { expect, test } from '@playwright/test';

test.describe('modules', () => {
  test('works: five works and a three-language poem reader', async ({ page }) => {
    await page.goto('/works');
    await expect(page.getByRole('heading', { level: 2 })).toHaveCount(5);
    await page.getByRole('link', { name: 'Mi último adiós' }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: 'Mi último adiós' })).toBeFocused();
    await page.getByRole('tab', { name: 'Tagalog' }).click();
    await expect(page.locator('#poem-panel [lang="tl"]')).toContainText('Pinipintuho kong Bayan');
    await page.getByRole('tab', { name: 'English' }).click();
    await page.getByLabel('Show beside the Spanish original').check();
    await expect(page.locator('#poem-panel [lang="es"]')).toContainText('Adios, Patria adorada');
    await expect(page.locator('#poem-panel [lang="en"]')).toContainText('Farewell, dear Fatherland');
  });

  test('works: chapter guide slides through every chapter', async ({ page }) => {
    await page.goto('/works/noli-me-tangere');
    const status = page.getByText(/^Chapter 1(–2)? of 64$/);
    await expect(status).toBeVisible();
    const prev = page.getByRole('button', { name: 'Previous chapters' });
    const next = page.getByRole('button', { name: 'Next chapters' });
    await expect(prev).toBeDisabled();
    await next.click();
    await expect(page.getByText(/^Chapter 3–4 of 64$/)).toBeVisible();
    await expect(prev).toBeEnabled();
    await page.getByLabel('Go to').selectOption({ label: 'Epilogue' });
    await expect(page.getByText(/Epilogue of 64$/)).toBeVisible();
    await expect(next).toBeDisabled();
    await expect(page.getByRole('listitem', { name: 'Epilogue: Epilogue' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test('study: authoritative scoring, explanations, and persistence across reloads', async ({ page }) => {
    await page.goto('/study');
    await page.getByRole('button', { name: /^Life and travels · \d+$/ }).click();
    await page.getByRole('radio', { name: '19 June 1861' }).check();
    const q1 = page.getByRole('listitem').filter({ hasText: 'On what date was José Rizal born' });
    await q1.getByRole('button', { name: 'Check answer' }).click();
    await expect(q1.getByRole('status')).toContainText('Correct.');
    const passport = page.getByRole('listitem').filter({ hasText: 'Under what name' });
    await passport.getByRole('textbox').fill('  jose  mercado ');
    await page.reload();
    await page.getByRole('button', { name: /^Life and travels · \d+$/ }).click();
    await expect(page.getByRole('radio', { name: '19 June 1861' })).toBeChecked();
    await expect(page.getByRole('listitem').filter({ hasText: 'Under what name' }).getByRole('textbox')).toHaveValue('  jose  mercado ');
    await page.getByRole('button', { name: 'Submit the whole quiz' }).click();
    await expect(page.getByRole('heading', { name: /2\s*\/\s*9/ })).toBeVisible();
  });

  test('dilemmas: branch to an outcome, see sourced history, restart', async ({ page }) => {
    await page.goto('/dilemmas');
    await page.getByRole('button', { name: /The harbour at Singapore/ }).click();
    await expect(page.getByText(/hypothetical and written for reflection/)).toBeVisible();
    await page.getByRole('button', { name: 'Remain on the ship' }).click();
    await expect(page.getByRole('heading', { name: 'Stay aboard' })).toBeFocused();
    await expect(page.getByRole('heading', { name: 'What actually happened' })).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: /The harbour at Singapore/ }).click();
    await expect(page.getByRole('heading', { name: 'Stay aboard' })).toBeVisible();
    await page.getByRole('button', { name: 'Restart scenario' }).click();
    await expect(page.getByRole('heading', { name: 'In the harbour' })).toBeVisible();
  });

  test('references: search, filter, citation anchors and empty-state recovery', async ({ page }) => {
    await page.goto('/references');
    await page.getByRole('searchbox').fill('Derbyshire');
    await expect(page.getByText(/^\d+ sources?$/)).toHaveText(/[1-9]/);
    await page.getByRole('searchbox').fill('zzzz-no-match');
    await expect(page.getByRole('heading', { name: 'No sources match' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(page.getByRole('heading', { name: /Lineage, Life and Labors/ })).toBeVisible();
    await page.goto('/references#ref-natural-earth');
    await expect(page.locator('#ref-natural-earth')).toBeFocused();
  });

  test('biography deep link opens the event on the map', async ({ page }) => {
    await page.goto('/biography');
    await page.getByRole('button', { name: /Quarantine at San Francisco/ }).click();
    await page.getByRole('link', { name: 'Show on the journey map' }).click();
    await expect(page).toHaveURL(/event=san-francisco-1888/);
    await expect(page.locator('aside:visible #dispatch-title')).toHaveText('Quarantine at San Francisco');
  });

  test('themed 404 with recovery', async ({ page }) => {
    await page.goto('/no/such/page');
    await expect(page.getByRole('heading', { name: 'This page is not on the map' })).toBeVisible();
    await page.getByRole('link', { name: 'Return to the journey' }).click();
    await expect(page.getByRole('heading', { name: 'A Life Beyond Borders' })).toBeVisible();
  });
});
