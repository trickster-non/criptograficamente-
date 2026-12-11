import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import ts from 'typescript';
import { chromium } from 'playwright';
await mkdir('.artifacts', { recursive: true });

async function loadModule(path) {
  const source = await readFile(path, 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}
const { MAP_TILES, INITIAL_CHESTS, MAP_COLS, MAP_ROWS } = await loadModule('src/data/mapData.ts');

function bfsRoute(start, goalFn) {
  const q = [{ ...start, steps: [] }];
  const v = new Set([`${start.col},${start.row}`]);
  for (const [dc, dr, key] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) {
    void dc, dr, key;
  }
  const D = [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']];
  for (let i = 0; i < q.length; i++) {
    const cur = q[i];
    if (goalFn(cur)) return cur.steps;
    for (const [dc, dr, key] of D) {
      const col = cur.col + dc, row = cur.row + dr;
      const id = `${col},${row}`;
      if (col < 0 || row < 0 || col >= MAP_COLS || row >= MAP_ROWS || v.has(id)) continue;
      if (![0,6,7,8].includes(MAP_TILES[row][col]) || INITIAL_CHESTS.some(c => c.col === col && c.row === row)) continue;
      v.add(id);
      q.push({ col, row, steps: [...cur.steps, { key, col, row }] });
    }
  }
  throw new Error('No path');
}

// Target: col=8, row=9 is adjacent to desk(8,8), no chests nearby.
const TARGET = { col: 8, row: 9 };
const getPos = page => page.getByTestId('game-canvas').evaluate(c => ({ col: Number(c.dataset.playerCol), row: Number(c.dataset.playerRow) }));
const pass = t => console.log('PASS', t);
// A digitação (efeito de terminal) precisa terminar antes de interagir/conferir.
const typedDone = (page, i) => page.locator(`[data-testid="article-block"][data-block-index="${i}"][data-typing="done"]`).waitFor({ timeout: 20000 });

async function walkTo(page, goalFn) {
  const pos = await getPos(page);
  const steps = bfsRoute(pos, goalFn);
  await page.getByTestId('game-canvas').focus();
  for (const step of steps) {
    await page.keyboard.press(step.key);
    await page.waitForTimeout(143);
  }
}

const b = await chromium.launch({ headless: true });
const errors = [];
try {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const page = await b.newPage({ viewport: { width: w, height: h } });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {
      const url = m.location()?.url ?? '';
      // Falhas do CDN de fontes são de rede, não do app (verificado à parte).
      if (m.type() === 'error' && !url.includes('fonts.g')) errors.push(m.text());
    });
    await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '[ INICIAR ]', exact: true }).click();
    await page.getByTestId('game-canvas').waitFor();

    // Walk to the tile south of the first middle-desk (col=8, row=9), clear of chests.
    await walkTo(page, p => p.col === TARGET.col && p.row === TARGET.row);
    const pos = await getPos(page);
    assert.deepEqual(pos, TARGET, `Did not reach ${JSON.stringify(TARGET)}: got ${JSON.stringify(pos)}`);
    pass(`${w}x${h}: reached desk adjacency col=${pos.col} row=${pos.row}`);

    // HUD hint must appear.
    await page.getByTestId('terminal-hint').waitFor({ timeout: 3000 });
    pass(`${w}x${h}: terminal hint shown`);

    // Open terminal via keyboard.
    await page.getByTestId('game-canvas').focus();
    await page.keyboard.press('e');
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    await typedDone(page, 0);
    assert.ok((await dialog.innerText()).includes('DNS'));
    const box = await dialog.boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= h, `${w}x${h} dialog out of viewport: ${JSON.stringify(box)}`);
    await page.screenshot({ path: `.artifacts/terminal-${w}x${h}-open.png` });
    pass(`${w}x${h}: dialog opened, fits viewport`);

    // Movement locked.
    const beforeMove = await getPos(page);
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(160);
    assert.deepEqual(await getPos(page), beforeMove);
    pass(`${w}x${h}: movement locked while terminal open`);

    // Q&A flow.
    await dialog.getByRole('button', { name: 'Responder', exact: true }).click();
    await dialog.getByRole('textbox').fill('sim, cansei de propaganda em jogos');
    await dialog.getByRole('button', { name: 'ENVIAR', exact: true }).click();
    await typedDone(page, 1);
    assert.ok((await dialog.innerText()).includes('lista telefônica'));
    await page.screenshot({ path: `.artifacts/terminal-${w}x${h}-dns.png` });
    pass(`${w}x${h}: DNS explanation shown`);

    await dialog.getByRole('button', { name: 'Quero aprender →', exact: true }).click();
    await dialog.getByRole('textbox').waitFor();
    await typedDone(page, 2);

    // Android.
    await dialog.getByRole('textbox').fill('Android');
    await dialog.getByRole('button', { name: 'ENVIAR', exact: true }).click();
    await typedDone(page, 3);
    assert.ok((await dialog.innerText()).includes('dns.adguard-dns.com'));
    await page.screenshot({ path: `.artifacts/terminal-${w}x${h}-android.png` });
    pass(`${w}x${h}: Android instructions shown`);

    // iOS.
    await dialog.getByRole('button', { name: '← Outro dispositivo', exact: true }).click();
    await dialog.getByRole('textbox').waitFor();
    await typedDone(page, 2);
    await dialog.getByRole('textbox').fill('iPhone');
    await dialog.getByRole('button', { name: 'ENVIAR', exact: true }).click();
    await typedDone(page, 3);
    assert.ok((await dialog.innerText()).includes('94.140.14.14'));
    pass(`${w}x${h}: iOS instructions shown`);

    // Windows.
    await dialog.getByRole('button', { name: '← Outro dispositivo', exact: true }).click();
    await dialog.getByRole('textbox').waitFor();
    await typedDone(page, 2);
    await dialog.getByRole('textbox').fill('Windows PC');
    await dialog.getByRole('button', { name: 'ENVIAR', exact: true }).click();
    await typedDone(page, 3);
    assert.ok((await dialog.innerText()).includes('Painel de Controle'));
    await page.screenshot({ path: `.artifacts/terminal-${w}x${h}-windows.png` });
    pass(`${w}x${h}: Windows instructions shown`);

    // Unknown device.
    await dialog.getByRole('button', { name: '← Outro dispositivo', exact: true }).click();
    await dialog.getByRole('textbox').waitFor();
    await typedDone(page, 2);
    await dialog.getByRole('textbox').fill('PlayStation 9000');
    await dialog.getByRole('button', { name: 'ENVIAR', exact: true }).click();
    await page.waitForTimeout(200);
    assert.ok((await dialog.innerText()).includes('Não reconheci'));
    pass(`${w}x${h}: unknown device error shown`);

    // Close via button.
    await dialog.getByRole('textbox').fill('Android');
    await dialog.getByRole('button', { name: 'ENVIAR', exact: true }).click();
    await typedDone(page, 3);
    await dialog.getByRole('button', { name: 'Entendido ✓', exact: true }).click();
    assert.equal(await page.getByRole('dialog').count(), 0);
    pass(`${w}x${h}: closed via button`);

    // Movement restored.
    await page.getByTestId('game-canvas').focus();
    const start = await getPos(page);
    await page.keyboard.press('a'); await page.waitForTimeout(160);
    const after = await getPos(page);
    assert.ok(after.col < start.col, `Movement not restored: ${JSON.stringify(after)}`);
    pass(`${w}x${h}: movement restored after close`);

    // ESC closes.
    await page.keyboard.press('d'); await page.waitForTimeout(145);
    await page.keyboard.press('e');
    await page.getByRole('dialog').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(), 0);
    pass(`${w}x${h}: ESC closes terminal`);

    console.log(`\n=== ${w}x${h} ALL TERMINAL TESTS PASSED ===\n`);
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('No console errors. Terminal feature complete.');
} finally {
  await b.close();
}
