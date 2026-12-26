import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/${test.info().project.name}-${name}.png`, fullPage: true });
const open = async (page: Page) => { const wrong: string[] = []; page.on('pageerror', error => wrong.push(error.message)); await page.goto('./'); await page.waitForSelector('[data-sung]', { timeout: 60_000 }); return wrong; };
const sungAgain = async (page: Page, change: () => Promise<unknown>) => { const was = await page.locator('html').getAttribute('data-sung'); await change(); await expect.poll(() => page.locator('html').getAttribute('data-sung'), { timeout: 60_000 }).not.toBe(was); };
const loudness = (file: Buffer) => { let sum = 0; for (let at = 44; at + 1 < file.length; at += 2) sum += (file.readInt16LE(at) / 32768) ** 2; return Math.sqrt(sum / ((file.length - 44) / 2)); };

test('it sings the words it is given, and the mouth moves', async ({ page }) => {
  const wrong = await open(page); await expect(page.getByRole('button', { name: 'Sing It' })).toBeEnabled(); await shot(page, 'first');
  const face = page.getByRole('img', { name: /inside of the singer/ }), look = () => face.evaluate(canvas => (canvas as HTMLCanvasElement).toDataURL()), still = await look();
  await page.getByRole('button', { name: 'Sing It' }).click(); await expect(page.locator('.notes .now')).toHaveCount(1, { timeout: 10_000 }); await expect.poll(look).not.toBe(still); await page.waitForTimeout(900); await shot(page, 'singing');
  await page.getByRole('button', { name: 'Stop' }).click(); await expect(page.locator('.notes .now')).toHaveCount(0);
  await sungAgain(page, () => page.getByLabel('Words', { exact: true }).fill('hello strawberry moon')); await expect(page.locator('[data-note]')).toHaveCount(6); await expect(page.locator('[data-note]').first()).toHaveText(/^h/);
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save the Singing' }).click()]); expect(file.suggestedFilename()).toBe('hello strawberry moon.wav'); expect(loudness(await readFile(await file.path()))).toBeGreaterThan(0.02);
  expect(wrong).toEqual([]);
});

test('notes are moved and held, undone, kept, and taken to Discobot', async ({ page }) => {
  const wrong = await open(page); const first = page.locator('[data-note="0"]'), name = () => first.getAttribute('aria-label'), was = await name();
  await first.focus(); await page.keyboard.press('ArrowUp'); await expect.poll(name).not.toBe(was); const higher = await name(); await page.keyboard.press('ArrowRight'); await expect.poll(name).not.toBe(higher);
  await page.getByRole('button', { name: 'Undo' }).click(); await expect.poll(name).toBe(higher); await page.getByRole('button', { name: 'Undo' }).click(); await expect.poll(name).toBe(was);
  await first.scrollIntoViewIfNeeded(); const box = (await first.boundingBox())!; await page.mouse.move(box.x + 6, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + 6, box.y + box.height / 2 - 40, { steps: 4 }); await page.mouse.up(); await expect.poll(name).not.toBe(was);
  await sungAgain(page, () => page.getByRole('button', { name: 'Linen' }).click()); await sungAgain(page, () => page.getByRole('button', { name: 'In Three' }).click()); await shot(page, 'three');
  await page.waitForTimeout(400); const now = await name(); await page.reload(); await page.waitForSelector('[data-sung]', { timeout: 60_000 }); expect(await name()).toBe(now); await expect(page.getByRole('button', { name: 'Linen' })).toHaveAttribute('aria-pressed', 'true');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as a Discobot Project' }).click()]), project = JSON.parse(await readFile(await file.path(), 'utf8'));
  expect(project.format).toBe('discobot-project'); expect(project.project.audioTracks[0].clips).toHaveLength(4); expect(project.samples).toHaveLength(4); expect(project.project.scenes).toHaveLength(4); expect(wrong).toEqual([]);
});
