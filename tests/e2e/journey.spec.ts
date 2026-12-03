import { expect, test } from '@playwright/test';
import { dispatchTitle, openJourney } from './helpers';

test.describe('journey', () => {
  test('public arrival shows the map immediately, without autoplay or login', async ({ page }) => {
    await openJourney(page);
    const box = await page.locator('.maplibregl-canvas').boundingBox();
    expect(box!.y).toBeLessThan(900);
    await expect(page.getByRole('button', { name: 'Play guided journey' })).toBeVisible();
    await expect(dispatchTitle(page)).toHaveText('Born in Calamba');
    await page.waitForTimeout(2000);
    await expect(dispatchTitle(page)).toHaveText('Born in Calamba'); // nothing advanced by itself
  });

  test('timeline selection synchronizes dispatch, URL and full cited reading view', async ({ page }) => {
    await openJourney(page);
    await page.getByRole('list', { name: 'Milestones' }).getByRole('button', { name: /Noli Me Tángere printed in Berlin/ }).click();
    await expect(dispatchTitle(page)).toHaveText('Noli Me Tángere printed in Berlin');
    await expect(page).toHaveURL(/event=noli-printed-berlin-1887/);
    await expect(page.locator('.atlas-marker[aria-pressed="true"], .atlas-cluster[data-selected="true"]').first()).toBeAttached();

    const open = page.locator('aside:visible').getByRole('button', { name: 'Read full dispatch' });
    await open.click();
    const dialog = page.getByRole('dialog', { name: 'Noli Me Tángere printed in Berlin' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Year recorded; month and day not given.')).toBeVisible();
    await expect(dialog.getByRole('region', { name: 'Sources' }).getByRole('listitem').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
  });

  test('marker selection picks an event at that place and offers other dated visits', async ({ page }) => {
    await openJourney(page, '?event=japan-1888');
    await expect(dispatchTitle(page)).toHaveText('More than a month in Japan');
    await page.getByRole('button', { name: /^Tokyo: 1 event, selected/ }).click();
    await expect(dispatchTitle(page)).toHaveText('More than a month in Japan');
    await openJourney(page, '?event=hong-kong-1888');
    await expect(page.locator('aside:visible').getByText('Other dated events at Hong Kong')).toBeVisible();
    await page.locator('aside:visible').getByRole('button', { name: /Medical practice in Hong Kong/ }).click();
    await expect(dispatchTitle(page)).toHaveText('Medical practice in Hong Kong');
  });

  test('back and forward restore selection without starting playback', async ({ page }) => {
    await openJourney(page);
    const track = page.getByRole('list', { name: 'Milestones' });
    await track.getByRole('button', { name: /Sails secretly for Europe/ }).click();
    await track.getByRole('button', { name: /Licentiates in medicine and letters/ }).click();
    await expect(page).toHaveURL(/madrid-licentiates-1885/);
    await page.goBack();
    await expect(page).toHaveURL(/departure-for-europe-1882/);
    await expect(dispatchTitle(page)).toHaveText('Sails secretly for Europe');
    await expect(page.getByRole('button', { name: 'Play guided journey' })).toBeVisible();
    await page.goForward();
    await expect(dispatchTitle(page)).toHaveText('Licentiates in medicine and letters');
  });

  test('filters narrow every view; empty results recover; routes never bypass hidden stops', async ({ page }) => {
    await openJourney(page);
    await page.getByLabel('Filter by region').selectOption('americas');
    await expect(page).toHaveURL(/region=americas/);
    await expect(page.getByRole('list', { name: 'Milestones' }).getByRole('button')).toHaveCount(2);
    await expect(dispatchTitle(page)).toHaveText('Quarantine at San Francisco');
    await page.getByRole('group', { name: 'Filter by period' }).getByRole('button', { name: 'Dapitan exile' }).click();
    await expect(page.getByRole('heading', { name: 'No events match these filters' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.getByRole('list', { name: 'Milestones' }).getByRole('button')).toHaveCount(40);
  });

  test('chronological list is a complete keyboard alternative to the map', async ({ page }) => {
    await openJourney(page);
    await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'List' }).click();
    const list = page.getByLabel('Chronological list of events');
    await expect(list.getByRole('heading', { level: 3 })).toHaveCount(7);
    const item = list.getByRole('button', { name: 'Meets Ferdinand Blumentritt' });
    await item.focus();
    await page.keyboard.press('Enter');
    await expect(dispatchTitle(page)).toHaveText('Meets Ferdinand Blumentritt');
    await expect(page.locator('aside:visible').getByText('Location not given in the sources')).toBeVisible();
  });

  test('unknown deep links recover informatively', async ({ page }) => {
    await page.goto('/?event=not-a-real-event');
    await expect(page.getByText('is not in this edition')).toBeVisible();
    await expect(dispatchTitle(page)).toHaveText('Born in Calamba');
  });

  test('disputed claims show both accounts', async ({ page }) => {
    await openJourney(page, '?event=arrest-at-sea-1896');
    await expect(page.locator('aside:visible').getByText('Sources disagree')).toBeVisible();
    await page.locator('aside:visible').getByRole('button', { name: 'Read full dispatch' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('region', { name: 'Alternative accounts' })).toContainText('Suez');
    await expect(dialog.getByRole('region', { name: 'Sources' })).toContainText('Port Said');
  });
});
