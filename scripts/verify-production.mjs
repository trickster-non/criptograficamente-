import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

await mkdir('.artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true });
const errors = [];
const results = [];
try {
  for (const [width, height] of [[1440, 900], [1366, 620], [768, 1024], [390, 844], [320, 568], [844, 390]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {
      const url = m.location()?.url ?? '';
      // Falhas do CDN de fontes são de rede, não do app (verificado à parte).
      if (m.type() === 'error' && !url.includes('fonts.g')) errors.push(m.text());
    });
    await page.goto('http://localhost:4173', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1100);
    const composition = await page.evaluate(() => {
      const button = document.querySelector('.start-button').getBoundingClientRect();
      const content = document.querySelector('.title-content').getBoundingClientRect();
      const header = document.querySelector('.title-header').getBoundingClientRect();
      return { noOverflow: document.documentElement.scrollWidth <= innerWidth, buttonBottom: button.bottom, viewportHeight: innerHeight, contentTop: content.top, headerBottom: header.bottom };
    });
    assert.ok(composition.noOverflow, `Horizontal overflow at ${width}x${height}`);
    assert.ok(composition.buttonBottom < composition.viewportHeight, `CTA fora da dobra em ${width}x${height}: ${JSON.stringify(composition)}`);
    assert.ok(composition.contentTop >= composition.headerBottom, `Heading overlaps header at ${width}x${height}: ${JSON.stringify(composition)}`);
    await page.getByRole('button', { name: '[ INICIAR ]', exact: true }).click();
    const canvas = page.getByTestId('game-canvas');
    await canvas.waitFor();
    await page.waitForTimeout(500);
    assert.equal(await canvas.getAttribute('data-player-visible'), 'true');
    assert.equal(await canvas.getAttribute('data-player-col'), '7');
    assert.equal(await canvas.getAttribute('data-player-row'), '27');
    await page.getByRole('button', { name: 'Ação: interagir' }).click();
    await page.getByRole('dialog').waitFor();
    await page.locator('[data-testid="article-block"][data-block-index="0"][data-typing="done"]').waitFor({ timeout: 20000 });
    const dialog = await page.getByRole('dialog').boundingBox();
    assert.ok(dialog.y >= 0 && dialog.y + dialog.height < height, `Dialogue outside viewport at ${width}x${height}`);
    assert.equal(await page.getByTestId('chest-count').innerText(), '1/10');
    await page.screenshot({ path: `.artifacts/production-${width}x${height}.png` });
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(), 0);
    await canvas.focus();
    await page.keyboard.press('a');
    await page.waitForTimeout(160);
    assert.equal(await canvas.getAttribute('data-player-col'), '6');
    results.push({ width, height, passed: true });
    console.log(`PASS production ${width}x${height}: composition, visible sprite, chest, dialog, keyboard`);
    await page.close();
  }
  assert.deepEqual(errors, []);
  await writeFile('.artifacts/production-verification.json', JSON.stringify({ results, errors }, null, 2));
} finally {
  await browser.close();
}