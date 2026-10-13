import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('create a world, add a card, autosave, reload, export and re-import', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('World name').fill('E2E Realm');
  await page.getByTestId('create-world').click();
  await expect(page.getByTestId('board')).toBeVisible({ timeout: 30_000 });

  // add a character from the palette (click = add at viewport centre)
  await page.getByTestId('palette-character').click();
  await expect(page.getByTestId('card-character')).toHaveCount(1);

  // rename it in the inspector
  const name = page.locator('#f-name');
  await name.fill('Aria Stormborn');
  await expect(page.getByTestId('card-character')).toContainText('Aria Stormborn');

  // expand / collapse the card
  await page.getByRole('button', { name: 'Expand card' }).click();
  await expect(page.getByRole('button', { name: 'Collapse card' })).toBeVisible();

  // add a location and confirm sidebar grouping + fuzzy search
  await page.getByTestId('palette-location').click();
  await page.getByLabel('Search entities').fill('stormbrn');
  await expect(page.getByTestId('sidebar-entity')).toHaveText(['Aria Stormborn']);
  await page.getByLabel('Search entities').fill('');

  // autosave lands within 2s of the last edit
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved', { timeout: 2_000 });

  // reload restores everything
  await page.reload();
  await expect(page.getByTestId('card-character')).toContainText('Aria Stormborn', { timeout: 30_000 });
  await expect(page.getByTestId('node-location')).toHaveCount(1);

  // export JSON
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  await page.getByRole('menuitem', { name: 'World file (.json)' }).click();
  const file = await (await download).path();
  const bundle = JSON.parse(readFileSync(file!, 'utf8'));
  expect(bundle.format).toBe('loreweave-world');
  expect(bundle.world.nodes).toHaveLength(2);

  // re-import from the home page
  await page.goto('/');
  await page.getByTestId('import-input').setInputFiles(file!);
  await expect(page.getByTestId('card-character')).toContainText('Aria Stormborn', { timeout: 30_000 });
});

test('delete asks for confirmation and undo restores', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('World name').fill('Delete test');
  await page.getByTestId('create-world').click();
  await expect(page.getByTestId('board')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('palette-event').click();
  await expect(page.getByTestId('card-event')).toHaveCount(1);
  await page.getByRole('button', { name: /Delete event/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByTestId('confirm-delete').click();
  await expect(page.getByTestId('card-event')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('card-event')).toHaveCount(1);
});

test.describe('tablet', () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true });

  test('canvas is usable with touch: tap to add, inspector as bottom sheet', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('World name').fill('Tablet');
    await page.getByTestId('create-world').click();
    await expect(page.getByTestId('board')).toBeVisible({ timeout: 30_000 });
    await page.getByTestId('palette-magicSystem').tap();
    await expect(page.getByTestId('card-magicSystem')).toHaveCount(1);
    // newly added node is selected -> a single inspector shows as a bottom sheet
    await expect(page.getByTestId('inspector')).toHaveCount(1);
    const box = await page.getByTestId('inspector').boundingBox();
    expect(box!.y).toBeGreaterThan(500);
    await page.locator('#f-name').fill('Runecraft');
    await expect(page.getByTestId('card-magicSystem')).toContainText('Runecraft');
  });
});
