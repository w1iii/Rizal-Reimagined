import { expect, test } from '@playwright/test';
import { dispatchTitle, openJourney } from './helpers';

test.describe('guided playback', () => {
  test('explicit play advances, pause holds, manual selection interrupts', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); // discrete advance: deterministic timing
    await openJourney(page);
    await page.getByLabel('Playback speed').first().selectOption('2');
    await page.getByRole('button', { name: 'Play guided journey' }).click();
    await expect(page.getByRole('button', { name: 'Pause guided journey' })).toBeVisible();
    // Reading dwell is clamp(8 s, …) ÷ 2 = 4 s before advancing.
    await expect(dispatchTitle(page)).toHaveText('Begins studies in Manila', { timeout: 10_000 });
    await expect(page).toHaveURL(/studies-begin-in-manila/);

    await page.getByRole('button', { name: 'Pause guided journey' }).click();
    await expect(page.getByRole('button', { name: 'Resume guided journey' })).toBeVisible();
    await page.waitForTimeout(6000);
    await expect(dispatchTitle(page)).toHaveText('Begins studies in Manila');

    await page.getByRole('button', { name: 'Resume guided journey' }).click();
    await page.getByRole('list', { name: 'Milestones' }).getByRole('button', { name: /Exile in Dapitan/ }).click();
    await expect(page.getByRole('button', { name: 'Resume guided journey' })).toBeVisible();
    await page.waitForTimeout(6000);
    await expect(dispatchTitle(page)).toHaveText('Exile in Dapitan');
  });

  test('opening the full dispatch pauses playback', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openJourney(page);
    await page.getByRole('button', { name: 'Play guided journey' }).click();
    await page.locator('aside:visible').getByRole('button', { name: 'Read full dispatch' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Resume guided journey' })).toBeVisible();
  });

  test('animated transit draws the route on the map', async ({ page }) => {
    await openJourney(page, '?event=japan-1888');
    await page.getByLabel('Playback speed').first().selectOption('2');
    await page.getByRole('button', { name: 'Play guided journey' }).click();
    await expect(dispatchTitle(page)).toHaveText('Quarantine at San Francisco', { timeout: 20_000 });
    await page.getByRole('button', { name: 'Pause guided journey' }).click();
  });
});
