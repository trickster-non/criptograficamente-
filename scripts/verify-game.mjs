import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import ts from 'typescript';
import { chromium } from 'playwright';

const baseURL = process.env.TEST_URL || 'http://localhost:5173';
const [VIEW_W, VIEW_H] = (process.env.VIEWPORT || '1440x900').split('x').map(Number);
const tag = `${VIEW_W}x${VIEW_H}`;
const artifacts = '.artifacts';
await mkdir(artifacts, { recursive: true });

async function loadModule(path) {
  const source = await readFile(path, 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}
const { MAP_TILES, INITIAL_CHESTS, MAP_COLS, MAP_ROWS } = await loadModule('src/data/mapData.ts');
const { articleData } = await loadModule('src/data/article.ts');

const browser = await chromium.launch({ headless: true });
const errors = [];
const results = [];
const report = (test, details = {}) => { results.push({ test, passed: true, ...details }); console.log(`PASS ${test}`, JSON.stringify(details)); };

function captureErrors(page) {
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', message => {
    const url = message.location()?.url ?? '';
    // Falhas do CDN de fontes são de rede, não do app (verificado à parte).
    if (message.type() === 'error' && !message.text().includes('fonts.googleapis') && !url.includes('fonts.g')) errors.push(message.text());
  });
}

const position = page => page.getByTestId('game-canvas').evaluate(c => ({ col: Number(c.dataset.playerCol), row: Number(c.dataset.playerRow) }));

function route(start, goal) {
  const queue = [{ ...start, steps: [] }];
  const visited = new Set([`${start.col},${start.row}`]);
  const deltas = [[0, -1, 'ArrowUp'], [0, 1, 'ArrowDown'], [-1, 0, 'ArrowLeft'], [1, 0, 'ArrowRight']];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    if (goal(current)) return current.steps;
    for (const [dc, dr, key] of deltas) {
      const col = current.col + dc;
      const row = current.row + dr;
      const id = `${col},${row}`;
      if (col < 0 || row < 0 || col >= MAP_COLS || row >= MAP_ROWS || visited.has(id)) continue;
      if (![0, 6, 7, 8].includes(MAP_TILES[row][col]) || INITIAL_CHESTS.some(c => c.col === col && c.row === row)) continue;
      visited.add(id);
      queue.push({ col, row, steps: [...current.steps, { key, col, row }] });
    }
  }
  throw new Error('No valid path in the map');
}

let totalSteps = 0;
async function walk(page, goal) {
  const steps = route(await position(page), goal);
  await page.getByTestId('game-canvas').focus();
  for (const step of steps) {
    await page.keyboard.press(step.key);
    await page.waitForTimeout(142);
    assert.deepEqual(await position(page), { col: step.col, row: step.row });
    totalSteps++;
  }
}

async function verifyVisiblePlayer(page) {
  await page.waitForTimeout(350);
  const pixels = await page.getByTestId('game-canvas').evaluate(c => {
    const x = Number(c.dataset.playerScreenX);
    const y = Number(c.dataset.playerScreenY);
    const dpr = c.width / c.getBoundingClientRect().width;
    const data = c.getContext('2d').getImageData(Math.round((x - 20) * dpr), Math.round((y - 48) * dpr), Math.round(40 * dpr), Math.round(74 * dpr)).data;
    let brightPixels = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] > 75 && data[i + 1] > 80 && data[i + 2] < data[i + 1]) brightPixels++;
    return { visible: c.dataset.playerVisible, x, y, brightPixels };
  });
  assert.equal(pixels.visible, 'true');
  assert.ok(pixels.brightPixels > 50, `Sprite pixels missing: ${JSON.stringify(pixels)}`);
  return pixels;
}

// Lê a cor do centro da seta guia desenhada no canvas.
async function guideArrowPixel(page) {
  await page.waitForTimeout(250);
  return page.getByTestId('game-canvas').evaluate(c => {
    if (c.dataset.guideVisible !== 'true') return { visible: false };
    const dpr = c.width / c.getBoundingClientRect().width;
    const x = Number(c.dataset.guideScreenX);
    const y = Number(c.dataset.guideScreenY);
    const [r, g, b] = c.getContext('2d').getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data;
    return { visible: true, x, y, r, g, b };
  });
}

const lineText = line => (line.startsWith('# ') ? line.slice(2) : line);
const nextLabel = chest => (chest.id === INITIAL_CHESTS.length - 1 ? 'Portal de saída' : `Baú ${chest.id + 2}`);

// Lê todos os blocos de um baú, conferindo cada linha do texto e a seta de continuação.
async function readSection(page, chest) {
  const section = articleData[chest.sectionIndex];
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  await page.waitForTimeout(250);
  const title = await page.locator('#chest-dialog-title').innerText();
  assert.equal(title, `Baú número ${chest.id + 1}`, `Header ${title}`);
  const viewportHeight = page.viewportSize().height;
  for (let i = 0; i < section.paragraphs.length; i++) {
    // A digitação (efeito de terminal) precisa terminar antes de conferir o texto.
    await page.locator(`[data-testid="article-block"][data-block-index="${i}"][data-typing="done"]`).waitFor({ timeout: 20000 });
    const block = section.paragraphs[i];
    const text = await dialog.innerText();
    for (const line of block.split('\n')) {
      assert.ok(text.includes(lineText(line)), `${chest.label} bloco ${i + 1} sem a linha: ${line}`);
    }
    assert.ok(text.includes(`BLOCO ${i + 1} / ${section.paragraphs.length}`));
    assert.ok(text.includes(`PARTE ${chest.id + 1} DE ${INITIAL_CHESTS.length}`));
    if (chest.id > 0 && i === 0) {
      assert.ok((await page.getByTestId('dialog-continued').innerText()).includes(`Continuação do Baú ${chest.id}`));
    } else {
      assert.equal(await page.getByTestId('dialog-continued').count(), 0);
    }
    const next = page.getByTestId('dialog-next');
    assert.equal(await next.getAttribute('data-target'), nextLabel(chest));
    assert.ok((await next.innerText()).includes(nextLabel(chest)));
    const box = await dialog.boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= viewportHeight, `Dialog fora da tela em ${chest.label} bloco ${i + 1}: ${JSON.stringify(box)}`);
    if ((chest.id === 1 && i === 0) || (chest.id === 7 && i === 2) || (chest.id === 9 && i >= 3)) {
      await page.screenshot({ path: `${artifacts}/read-${tag}-chest${chest.id + 1}-block${i + 1}.png` });
    }
    const last = i === section.paragraphs.length - 1;
    await page.getByRole('button', { name: last ? '[ ENTENDIDO ▶ ]' : '[ PRÓXIMO ▶ ]', exact: true }).click();
  }
  await page.getByText('O que você quer fazer?', { exact: true }).waitFor();
}

async function doubts(page, chest) {
  const section = articleData[chest.sectionIndex];
  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: 'TENHO DÚVIDAS', exact: true }).click();
  const preset = section.questions[1];
  await page.getByRole('button', { name: `▸ ${preset.question}`, exact: true }).click();
  assert.ok((await dialog.innerText()).includes(preset.answer));
  await page.getByRole('button', { name: '← OUTRA DÚVIDA', exact: true }).click();
  const keyword = Object.keys(section.keywords)[0];
  await page.getByRole('textbox').fill(`pergunta com espaços sobre ${keyword}`);
  assert.equal(await page.getByRole('textbox').inputValue(), `pergunta com espaços sobre ${keyword}`);
  await page.getByRole('button', { name: 'ENVIAR', exact: true }).click();
  assert.ok((await dialog.innerText()).includes(section.keywords[keyword]));
  await page.getByRole('button', { name: '← OUTRA DÚVIDA', exact: true }).click();
  await page.getByRole('textbox').fill('assunto que o texto nunca menciona');
  await page.getByRole('textbox').press('Enter');
  await page.getByText('Essa informação não está explicada no texto que estamos estudando.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'FECHAR', exact: true }).click();
}

try {
  // ── O artigo está completo e na ordem ────────────────────────
  assert.equal(articleData.length, INITIAL_CHESTS.length);
  const whole = articleData.flatMap(s => s.paragraphs).join('\n');
  const anchors = [
    'A TEORIA DA INTERNET MORTA', 'IlluminatiPirate', 'Guerra Fria', 'GPS’s', 'orgânico', 'fazenda digital',
    'morreu de morte matada', 'Em 2025, como uma pessoa faz isso?', 'machine learning', 'terra arrasada',
    'esse texto foi feito por IA?!', 'A ÚNICA SOLUÇÃO!', 'Fiatjaf', 'Notes and Other Stuff Transmitted by Relays',
    'Á prova de algoritmos inúteis.', 'npub', 'Bitwarden', 'Primal:', 'Amethyst:', 'Damus:', 'Snort.social:',
    'murro em ponta de faca', 'Esse texto fica por aqui. ✅', 'https://forum.agoraroad.com/', 'https://nostr.com/',
    'pro "mainstream"?', 'só viria depois de 2030.',
  ];
  let cursor = -1;
  for (const anchor of anchors) {
    const at = whole.indexOf(anchor, cursor + 1);
    assert.ok(at > cursor, `Trecho ausente ou fora de ordem: ${anchor}`);
    cursor = at;
  }
  assert.ok(articleData.every(s => s.paragraphs.length > 0 && s.questions.length > 0));
  report('Artigo completo: 10 partes, 27 trechos-chave presentes e em ordem', { blocks: articleData.flatMap(s => s.paragraphs).length });

  const page = await browser.newPage({ viewport: { width: VIEW_W, height: VIEW_H }, deviceScaleFactor: 1 });
  captureErrors(page);
  await page.addInitScript(() => {
    const Native = window.AudioContext;
    window.__audioContexts = [];
    if (!Native) return;
    window.AudioContext = new Proxy(Native, {
      construct(Target, args) {
        const ctx = new Target(...args);
        const state = { ctx, oscillators: 0, buffers: 0, gains: [] };
        const createOscillator = ctx.createOscillator.bind(ctx);
        const createBufferSource = ctx.createBufferSource.bind(ctx);
        const createGain = ctx.createGain.bind(ctx);
        ctx.createOscillator = () => { state.oscillators++; return createOscillator(); };
        ctx.createBufferSource = () => { state.buffers++; return createBufferSource(); };
        ctx.createGain = () => { const g = createGain(); state.gains.push(g); return g; };
        window.__audioContexts.push(state);
        return ctx;
      },
    });
  });
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1800);
  assert.equal(await page.title(), 'CRIPTOGRAFICAMENTE!');
  assert.ok(await page.getByRole('heading', { name: 'CRIPTOGRAFICAMENTE' }).isVisible());
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.screenshot({ path: `${artifacts}/title-desktop.png` });
  report('Desktop title, fonts, and responsive composition');

  await page.getByRole('button', { name: 'Silenciar som' }).click();
  assert.equal(await page.getByRole('button', { name: 'Ativar som' }).getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: 'Ativar som' }).click();
  await page.getByRole('button', { name: '[ INICIAR ]', exact: true }).click();
  await page.getByTestId('game-canvas').waitFor();
  assert.deepEqual(await position(page), { col: 7, row: 27 });
  report('Player visibly rendered at original spawn', await verifyVisiblePlayer(page));
  await page.screenshot({ path: `${artifacts}/game-desktop.png` });

  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(150);
  assert.deepEqual(await position(page), { col: 7, row: 27 });
  report('Chest collision prevents movement through the first chest');

  // ── Baú 1: leitura completa, travas e seta ───────────────────
  const canvas = page.getByTestId('game-canvas');
  assert.equal(await canvas.getAttribute('data-guide-visible'), 'false');
  await page.getByRole('button', { name: 'Ação: interagir' }).click();
  await page.getByRole('dialog').waitFor();
  assert.equal(await page.getByTestId('chest-count').innerText(), '1/10');
  assert.equal(await page.getByRole('dialog').evaluate(el => document.activeElement === el), true);
  await page.keyboard.press('d');
  await page.waitForTimeout(150);
  assert.deepEqual(await position(page), { col: 7, row: 27 });
  await page.waitForTimeout(150);
  assert.equal(await canvas.getAttribute('data-guide-visible'), 'false');
  await readSection(page, INITIAL_CHESTS[0]);
  await page.screenshot({ path: `${artifacts}/dialog-chest-1-choice.png` });
  await page.getByRole('button', { name: 'JÁ ENTENDI', exact: true }).click();
  assert.equal(await page.getByRole('dialog').count(), 0);
  await page.keyboard.press('e');
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal(await page.getByTestId('chest-count').innerText(), '1/10');
  report('Chest 1 reads every block, locks movement, and cannot reopen');

  const guideHud = page.getByTestId('next-guide');
  await guideHud.waitFor();
  assert.equal(await guideHud.getAttribute('data-target'), 'Baú 2');
  const arrow = await guideArrowPixel(page);
  assert.ok(arrow.visible && arrow.g > 170 && arrow.r > 120 && arrow.b < arrow.g, `Seta guia não encontrada: ${JSON.stringify(arrow)}`);
  await page.screenshot({ path: `${artifacts}/game-guide-arrow.png` });
  report('Guide arrow points to chest 2 in the HUD and on the canvas', arrow);

  // ── Ordem, portal e colisões ─────────────────────────────────
  const wrong = INITIAL_CHESTS[2];
  await walk(page, p => Math.abs(p.col - wrong.col) + Math.abs(p.row - wrong.row) === 1);
  await page.keyboard.press('e');
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal(await page.getByTestId('chest-count').innerText(), '1/10');
  report('Sequential chest order rejects out-of-order interaction');

  await walk(page, p => p.col === 14 && p.row === 1);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('[data-screen="end"]').count(), 0);
  report('Exit portal remains locked before all ten chests are opened');

  const obstacles = [
    { type: 'wall', col: 14, row: 1, key: 'ArrowUp' },
    { type: 'window', col: 12, row: 1, key: 'ArrowLeft' },
    { type: 'plant', col: 13, row: 10, key: 'ArrowRight' },
    { type: 'desk', col: 6, row: 8, key: 'ArrowRight' },
    { type: 'shelf', col: 1, row: 5, key: 'ArrowRight' },
  ];
  for (const obstacle of obstacles) {
    await walk(page, p => p.col === obstacle.col && p.row === obstacle.row);
    await page.keyboard.press(obstacle.key);
    await page.waitForTimeout(150);
    assert.deepEqual(await position(page), { col: obstacle.col, row: obstacle.row });
  }
  report('Wall, window, plant, desk, and shelf collisions');

  // ── Baús 2 a 10: leitura integral, dúvidas e continuação ────
  for (const chest of INITIAL_CHESTS.slice(1)) {
    await walk(page, p => Math.abs(p.col - chest.col) + Math.abs(p.row - chest.row) === 1);
    await page.keyboard.press(chest.id % 2 ? 'e' : 'Space');
    await readSection(page, chest);
    assert.equal(await page.getByTestId('chest-count').innerText(), `${chest.id + 1}/10`);
    if (chest.id === 1) {
      await page.screenshot({ path: `${artifacts}/dialog-chest-2-choice.png` });
      await doubts(page, chest);
    } else if (chest.id === 4) {
      await page.keyboard.press('Escape');
    } else {
      await page.getByRole('button', { name: 'JÁ ENTENDI', exact: true }).click();
    }
    assert.equal(await page.getByRole('dialog').count(), 0, `${chest.label} não fechou`);
    if (chest.id < INITIAL_CHESTS.length - 1) {
      assert.equal(await page.getByTestId('next-guide').getAttribute('data-target'), `Baú ${chest.id + 2}`);
    }
  }
  report('All ten chests read in order, every line shown, with continuation and next-chest arrows', { walkingSteps: totalSteps });
  report('Doubts flow: preset question, free text with spaces, keyword lookup, fallback, close');

  // Fim do texto: a seta passa a apontar para o portal.
  await page.getByTestId('next-guide').waitFor();
  assert.equal(await page.getByTestId('next-guide').getAttribute('data-target'), 'Portal de saída');
  const exitArrow = await guideArrowPixel(page);
  assert.ok(exitArrow.visible && exitArrow.g > 150, `Seta do portal ausente: ${JSON.stringify(exitArrow)}`);
  report('After chest 10, the arrow points to the exit portal', exitArrow);

  const slider = page.getByRole('slider', { name: 'Volume' });
  await slider.focus();
  await page.keyboard.press('Home');
  await page.waitForTimeout(900);
  assert.equal(await slider.inputValue(), '0');
  let gain = await page.evaluate(() => window.__audioContexts[0].gains[0].gain.value);
  assert.ok(gain < 0.001, `Zero-volume gain: ${gain}`);
  await page.keyboard.press('End');
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'Silenciar som' }).click();
  await page.waitForTimeout(800);
  gain = await page.evaluate(() => window.__audioContexts[0].gains[0].gain.value);
  assert.ok(gain < 0.001, `Muted gain: ${gain}`);
  await page.getByRole('button', { name: 'Ativar som' }).click();
  await page.waitForTimeout(650);
  const audio = await page.evaluate(() => window.__audioContexts.map(a => ({ state: a.ctx.state, oscillators: a.oscillators, noiseSources: a.buffers, gain: a.gains[0].gain.value })));
  assert.equal(audio[0].state, 'running');
  assert.ok(audio[0].oscillators > 100 && audio[0].noiseSources > 100 && audio[0].gain > 0.1);
  report('Real Web Audio ambient, footsteps, chest sounds, mute, and volume', { audio });

  // Teclado continua funcionando depois de usar um botão (mudo/volume).
  await page.getByRole('button', { name: 'Silenciar som' }).focus();
  const beforeKeys = await position(page);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(150);
  assert.notDeepEqual(await position(page), beforeKeys);
  await page.getByRole('button', { name: 'Silenciar som' }).blur();
  report('Keyboard movement still works while a HUD button has focus');

  await walk(page, p => p.col === 14 && p.row === 1);
  await page.getByText('Pressione', { exact: false }).last().waitFor();
  await verifyVisiblePlayer(page);
  await page.keyboard.press('Enter');
  await page.getByText('MISSÃO CONCLUÍDA', { exact: true }).waitFor();
  await page.waitForTimeout(550);
  assert.equal(await page.getByText('pendente de restauração', { exact: false }).count(), 0);
  await page.screenshot({ path: `${artifacts}/end-desktop.png` });
  report('Unlocked portal, explicit exit action, and end screen');

  await page.getByRole('button', { name: '[ JOGAR NOVAMENTE ]', exact: true }).click();
  await page.keyboard.press('Enter');
  await page.getByTestId('game-canvas').waitFor();
  assert.deepEqual(await position(page), { col: 7, row: 27 });
  assert.equal(await page.getByTestId('chest-count').innerText(), '0/10');
  const left = page.getByRole('button', { name: 'Mover para a esquerda', exact: true });
  const box = await left.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(660);
  await page.mouse.up();
  await page.waitForTimeout(220);
  const released = await position(page);
  assert.ok(released.col < 6);
  await page.waitForTimeout(450);
  assert.deepEqual(await position(page), released);
  await page.getByRole('button', { name: 'Mover para a direita', exact: true }).focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(160);
  assert.equal((await position(page)).col, released.col + 1);
  const wasdStart = await position(page);
  await page.getByTestId('game-canvas').focus();
  for (const key of ['w', 'd', 'S', 'a']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(145);
  }
  assert.deepEqual(await position(page), wasdStart);
  report('Restart resets state, Enter starts, held controls repeat and stop, keyboard-accessible DPad');

  // ── Celular ──────────────────────────────────────────────────
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const touch = await mobile.newPage();
  captureErrors(touch);
  await touch.goto(baseURL, { waitUntil: 'networkidle' });
  await touch.waitForTimeout(1500);
  assert.equal(await touch.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await touch.screenshot({ path: `${artifacts}/title-mobile.png` });
  await touch.getByRole('button', { name: '[ INICIAR ]', exact: true }).tap();
  report('Mobile player visibly rendered', await verifyVisiblePlayer(touch));
  await touch.screenshot({ path: `${artifacts}/game-mobile.png` });
  await touch.getByRole('button', { name: 'Ação: interagir' }).tap();
  await touch.getByRole('dialog').waitFor();
  await touch.locator('[data-testid="article-block"][data-block-index="0"][data-typing="done"]').waitFor({ timeout: 20000 });
  const dialogBox = await touch.getByRole('dialog').boundingBox();
  assert.ok(dialogBox.y >= 0 && dialogBox.y + dialogBox.height <= 844 && dialogBox.x >= 0 && dialogBox.x + dialogBox.width <= 390, JSON.stringify(dialogBox));
  await touch.screenshot({ path: `${artifacts}/dialog-mobile.png` });
  await touch.getByRole('button', { name: '[ PRÓXIMO ▶ ]', exact: true }).tap();
  await touch.locator('[data-testid="article-block"][data-block-index="1"][data-typing="done"]').waitFor({ timeout: 20000 });
  await touch.screenshot({ path: `${artifacts}/dialog-mobile-block-2.png` });
  await touch.getByRole('button', { name: 'Fechar diálogo' }).tap();
  const touchLeft = await touch.getByRole('button', { name: 'Mover para a esquerda', exact: true }).boundingBox();
  const cdp = await mobile.newCDPSession(touch);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: touchLeft.x + touchLeft.width / 2, y: touchLeft.y + touchLeft.height / 2 }] });
  await touch.waitForTimeout(660);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touch.waitForTimeout(250);
  const touchReleased = await position(touch);
  assert.ok(touchReleased.col < 6);
  await touch.waitForTimeout(450);
  assert.deepEqual(await position(touch), touchReleased);
  await touch.getByTestId('next-guide').waitFor();
  await touch.screenshot({ path: `${artifacts}/game-mobile-guide.png` });
  report('Real touch action, paged dialog fits the phone, held directional input, and next-chest guide');

  await touch.setViewportSize({ width: 320, height: 568 });
  await touch.reload({ waitUntil: 'networkidle' });
  await touch.waitForTimeout(1000);
  assert.equal(await touch.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await touch.screenshot({ path: `${artifacts}/title-small-mobile.png` });
  report('Small mobile viewport has no horizontal overflow');

  assert.deepEqual(errors, []);
  await writeFile(`${artifacts}/verification.json`, JSON.stringify({ results, errors, totalWalkingSteps: totalSteps }, null, 2));
  console.log(`\n${results.length} checks passed.`);
} finally {
  await browser.close();
}
