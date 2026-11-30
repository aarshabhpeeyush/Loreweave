import { expect, test, type Page } from '@playwright/test';

async function newWorld(page: Page, name: string) {
  await page.goto('/');
  await page.getByLabel('World name').fill(name);
  await page.getByTestId('create-world').click();
  await expect(page.getByTestId('board')).toBeVisible({ timeout: 30_000 });
}

async function dragLine(page: Page, fromNode: string, toNode: string) {
  const from = page.locator(`.react-flow__node[data-id="${fromNode}"]`);
  const to = page.locator(`.react-flow__node[data-id="${toNode}"]`);
  await from.hover();
  const handle = from.locator('.react-flow__handle-right');
  const hb = (await handle.boundingBox())!;
  const tb = (await to.boundingBox())!;
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2, { steps: 12 });
  await page.mouse.up();
}

test('connect by dropping on a node body, then pick a fitting relationship', async ({ page }) => {
  const now = Date.now();
  const ms = (id: string, name: string) => ({
    id, name, type: 'magicSystem', tagline: '', tags: [], imageId: null, body: '', customFields: [], expanded: false,
    createdAt: now, updatedAt: now, source: '', cost: '', limits: '', practitioners: [],
  });
  const bundle = {
    format: 'loreweave-world', version: 1, exportedAt: now, assets: [],
    world: {
      id: `rel-${now}`, name: 'Relations', description: '', schemaVersion: 1, createdAt: now, updatedAt: now, viewport: null, edges: [],
      nodes: [
        { id: 'magA', type: 'magicSystem', position: { x: 0, y: 0 }, data: ms('magA', 'Hisuium') },
        { id: 'magB', type: 'magicSystem', position: { x: 600, y: 0 }, data: ms('magB', 'Old Hisuium') },
      ],
    },
  };
  await page.goto('/');
  await page.getByTestId('import-input').setInputFiles({ name: 'w.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bundle)) });
  await expect(page.locator('.react-flow__node')).toHaveCount(2, { timeout: 30_000 });
  await dragLine(page, 'magA', 'magB');
  const picker = page.getByTestId('relation-picker');
  await expect(picker).toBeVisible();
  await expect(picker.getByTestId('rel-ally')).toHaveCount(0);
  await picker.getByTestId('rel-derivedFrom').click();
  await expect(page.getByTestId('edge-label')).toHaveText('derived from');
});

test('family board: time skip to a far descendant shows a labelled gap', async ({ page }) => {
  await newWorld(page, 'Kaneko');
  await page.getByTestId('palette-familyTree').click();
  await page.getByRole('button', { name: 'Open board' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Add person' }).click();
  await dialog.locator('#fm-era').fill('Heian era');
  await dialog.getByRole('button', { name: 'Child' }).click();
  await dialog.getByRole('button', { name: 'Time skip' }).click();
  await dialog.locator('#fm-era').fill('Modern day');
  await dialog.getByRole('button', { name: 'Pet' }).click();
  await expect(dialog.getByTestId('family-member')).toHaveCount(4);
  await expect(dialog.getByText('⋯ time skip ⋯')).toBeVisible();
  await expect(dialog.getByText('Heian era').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('node-familyTree')).toContainText('time skip');
});

test('sub-locations nest in the sidebar and on the card', async ({ page }) => {
  await newWorld(page, 'Places');
  await page.getByTestId('palette-location').click();
  await page.locator('#f-name').fill('Veridia');
  await page.getByTestId('add-sub-location').click();
  await page.locator('#f-name').fill('Eastmarch');
  await expect(page.getByTestId('node-location').filter({ hasText: 'in Veridia' })).toHaveCount(1);
  await expect(page.getByTestId('sub-locations')).toContainText('Eastmarch');
  await expect(page.getByTestId('sidebar-entity')).toHaveText(['Veridia', '└Eastmarch']);
});

test('board style presets change the backdrop and persist', async ({ page }) => {
  await newWorld(page, 'Styled');
  await page.getByTestId('open-style').click();
  await page.getByTestId('preset-Old parchment').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('board')).toHaveAttribute('style', /220, 198, 154/);
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved', { timeout: 2_000 });
  await page.reload();
  await expect(page.getByTestId('board')).toHaveAttribute('style', /220, 198, 154/, { timeout: 30_000 });
});
