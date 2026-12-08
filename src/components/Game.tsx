import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import RPGCanvas from './RPGCanvas';
import type { Direction } from './RPGCanvas';
import DPad from './DPad';
import HUD, { AudioControls } from './HUD';
import DialogBox from './DialogBox';
import TerminalDialog from './TerminalDialog';
import EndScreen from './EndScreen';
import { ArrowIcon, MapIcon, PixelMark } from './Icons';
import { MAP_TILES, MAP_COLS, MAP_ROWS, INITIAL_CHESTS } from '../data/mapData';
import type { ChestData } from '../data/mapData';
import { useGameAudio } from '../hooks/useGameAudio';
import { guideTo } from '../utils/guide';

// Computadores do meio de cada mesa: col 8 e col 21, linhas 8 / 17 / 25.
// O jogador interage estando na linha do desk ou imediatamente abaixo.
const TERMINAL_DESKS: { col: number; row: number }[] = [
  { col: 8, row: 8 }, { col: 21, row: 8 },
  { col: 8, row: 17 }, { col: 21, row: 17 },
  { col: 8, row: 25 }, { col: 21, row: 25 },
];

function isNearTerminal(player: Player): boolean {
  return TERMINAL_DESKS.some(d =>
    d.col === player.col && (d.row === player.row || d.row === player.row - 1),
  );
}

type Screen = 'title' | 'game' | 'end';

type Player = {
  col: number;
  row: number;
  dir: Direction;
  frame: number;
  moving: boolean;
};

const INITIAL_PLAYER: Player = { col: 7, row: 27, dir: 'up', frame: 0, moving: false };

function isTileWalkable(col: number, row: number): boolean {
  if (col < 0 || row < 0 || col >= MAP_COLS || row >= MAP_ROWS) return false;
  const t = MAP_TILES[row][col];
  return t === 0 || t === 6 || t === 7 || t === 8;
}

function isChestAt(col: number, row: number, chests: ChestData[]): ChestData | undefined {
  return chests.find(c => c.col === col && c.row === row);
}

function isAdjacentToChest(player: Player, chests: ChestData[]): ChestData | undefined {
  const adj = [
    { col: player.col, row: player.row - 1 },
    { col: player.col, row: player.row + 1 },
    { col: player.col - 1, row: player.row },
    { col: player.col + 1, row: player.row },
    { col: player.col, row: player.row },
  ];
  for (const a of adj) {
    const ch = chests.find(c => c.col === a.col && c.row === a.row);
    if (ch) return ch;
  }
  return undefined;
}

export default function Game() {
  const [screen, setScreen] = useState<Screen>('title');
  const [player, setPlayer] = useState<Player>(INITIAL_PLAYER);
  const [chests, setChests] = useState<ChestData[]>(INITIAL_CHESTS.map(c => ({ ...c })));
  const [openChest, setOpenChest] = useState<ChestData | null>(null);
  const [openTerminal, setOpenTerminal] = useState(false);
  const [nearChest, setNearChest] = useState(false);
  const [nearExit, setNearExit] = useState(false);
  const [nearTerminal, setNearTerminal] = useState(false);
  const openTerminalRef = useRef(openTerminal);
  useEffect(() => { openTerminalRef.current = openTerminal; }, [openTerminal]);

  const moveQueueRef = useRef<Direction[]>([]);
  const movingRef = useRef(false);
  const playerRef = useRef(player);
  const chestsRef = useRef(chests);
  const openChestRef = useRef(openChest);
  const screenRef = useRef(screen);
  useEffect(() => { playerRef.current = player; }, [player]);
  useEffect(() => { chestsRef.current = chests; }, [chests]);
  useEffect(() => { openChestRef.current = openChest; }, [openChest]);
  useEffect(() => { screenRef.current = screen; }, [screen]);

  const chestsOpened = chests.filter(c => c.opened).length;
  const allOpened = chestsOpened === chests.length;

  // Seta do HUD: aponta do jogador para o próximo baú (ou para o portal, no fim).
  const guide = useMemo(
    () => (openChest ? null : guideTo(player.col, player.row, chests.find(c => !c.opened))),
    [player.col, player.row, chests, openChest],
  );
  // Seta do diálogo: aponta do baú aberto para o baú onde a leitura continua.
  const dialogGuide = useMemo(
    () => (openChest ? guideTo(openChest.col, openChest.row, INITIAL_CHESTS.find(c => c.id === openChest.id + 1)) : null),
    [openChest],
  );
  const { isMuted, setIsMuted, volume, setVolume, playStep, playChestOpen, playChestClose, playClick, startAmbient } = useGameAudio();

  const moveTimeoutRef = useRef<number | null>(null);
  const queueTimeoutRef = useRef<number | null>(null);

  const processMove = useCallback((dir: Direction) => {
    if (openChestRef.current || openTerminalRef.current || screenRef.current !== 'game') return;
    const prev = playerRef.current;
    let nextCol = prev.col;
    let nextRow = prev.row;
    if (dir === 'up') nextRow -= 1;
    if (dir === 'down') nextRow += 1;
    if (dir === 'left') nextCol -= 1;
    if (dir === 'right') nextCol += 1;
    const chestBlocking = isChestAt(nextCol, nextRow, chestsRef.current);
    const canWalk = isTileWalkable(nextCol, nextRow) && !chestBlocking;
    const next: Player = canWalk
      ? { ...prev, col: nextCol, row: nextRow, dir, frame: (prev.frame + 1) % 4, moving: true }
      : { ...prev, dir, moving: false };
    const didStep = next.col !== prev.col || next.row !== prev.row;
    playerRef.current = next;
    setPlayer(next);
    if (didStep) void playStep();

    if (moveTimeoutRef.current !== null) clearTimeout(moveTimeoutRef.current);
    moveTimeoutRef.current = window.setTimeout(() => {
      playerRef.current = { ...playerRef.current, moving: false };
      setPlayer(playerRef.current);
    }, 200);
  }, [playStep]);

  const handleMove = useCallback((dir: Direction) => {
    if (openChestRef.current || openTerminalRef.current || screenRef.current !== 'game') return;
    if (movingRef.current) { moveQueueRef.current = [dir]; return; }
    movingRef.current = true;
    processMove(dir);
    queueTimeoutRef.current = window.setTimeout(() => {
      movingRef.current = false;
      const next = moveQueueRef.current.shift();
      if (next) handleMove(next);
    }, 135);
  }, [processMove]);

  useEffect(() => () => {
    if (moveTimeoutRef.current !== null) clearTimeout(moveTimeoutRef.current);
    if (queueTimeoutRef.current !== null) clearTimeout(queueTimeoutRef.current);
  }, []);

  useEffect(() => {
    if (openChest || openTerminal) { setNearChest(false); setNearExit(false); setNearTerminal(false); return; }
    const adj = isAdjacentToChest(player, chests);
    const firstClosed = chests.findIndex(c => !c.opened);
    setNearChest(!!adj && !adj.opened && adj.id === (firstClosed >= 0 ? chests[firstClosed].id : -1));
    const tile = MAP_TILES[player.row]?.[player.col];
    setNearExit(tile === 7 && allOpened);
    setNearTerminal(isNearTerminal(player));
  }, [player, chests, openChest, openTerminal, allOpened]);

  const handleAction = useCallback(() => {
    if (openChestRef.current || openTerminalRef.current || screenRef.current !== 'game') return;
    // Terminal: interagir com o computador do meio de qualquer mesa.
    if (isNearTerminal(playerRef.current)) {
      moveQueueRef.current = [];
      setOpenTerminal(true);
      return;
    }
    const tile = MAP_TILES[playerRef.current.row]?.[playerRef.current.col];
    if (tile === 7 && chestsRef.current.every(c => c.opened)) {
      moveQueueRef.current = [];
      screenRef.current = 'end';
      setScreen('end');
      return;
    }
    const adj = isAdjacentToChest(playerRef.current, chestsRef.current);
    if (!adj || adj.opened) return;
    const firstClosedIdx = chestsRef.current.findIndex(c => !c.opened);
    if (firstClosedIdx < 0 || adj.id !== chestsRef.current[firstClosedIdx].id) { playClick(); return; }

    void playChestOpen();
    moveQueueRef.current = [];
    chestsRef.current = chestsRef.current.map(c => c.id === adj.id ? { ...c, opened: true } : c);
    setChests(chestsRef.current);
    openChestRef.current = adj;
    setOpenChest(adj);
    setNearChest(false);
  }, [playChestOpen, playClick]);

  const handleCloseDialog = useCallback(() => {
    void playChestClose();
    openChestRef.current = null;
    setOpenChest(null);
  }, [playChestClose]);

  const handleStart = useCallback(() => {
    screenRef.current = 'game';
    setScreen('game');
    void startAmbient().catch(() => undefined);
  }, [startAmbient]);

  useEffect(() => {
    if (screen !== 'title') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !(e.target instanceof HTMLElement && e.target.closest('button, input'))) {
        e.preventDefault(); handleStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, handleStart]);

  useEffect(() => {
    if (screen !== 'game') return;
    const keyMap: Record<string, Direction> = {
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      w: 'up', s: 'down', a: 'left', d: 'right',
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openTerminalRef.current) { e.preventDefault(); setOpenTerminal(false); return; }
      if (e.key === 'Escape' && openChestRef.current) { e.preventDefault(); handleCloseDialog(); return; }
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (openChestRef.current) return;
      // Espaço e Enter já acionam o botão focado; as demais teclas continuam valendo.
      const onButton = !!target?.closest('button');
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (keyMap[key]) { e.preventDefault(); handleMove(keyMap[key]); }
      if (key === 'e' || ((key === ' ' || key === 'Enter') && !onButton)) { e.preventDefault(); if (!e.repeat) handleAction(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, handleMove, handleAction, handleCloseDialog]);

  const handleRestart = () => {
    if (moveTimeoutRef.current !== null) clearTimeout(moveTimeoutRef.current);
    if (queueTimeoutRef.current !== null) clearTimeout(queueTimeoutRef.current);
    moveQueueRef.current = [];
    movingRef.current = false;
    playerRef.current = INITIAL_PLAYER;
    chestsRef.current = INITIAL_CHESTS.map(c => ({ ...c }));
    openChestRef.current = null;
    openTerminalRef.current = false;
    screenRef.current = 'title';
    setPlayer(INITIAL_PLAYER);
    setChests(chestsRef.current);
    setOpenChest(null);
    setOpenTerminal(false);
    setNearChest(false);
    setNearExit(false);
    setNearTerminal(false);
    setScreen('title');
  };

  if (screen === 'title') {
    return (
      <div className="title-screen" data-screen="title">
        <div className="title-world" aria-hidden="true">
          <RPGCanvas player={player} chests={chests} onAction={handleAction} openChestId={null} preview />
        </div>
        <div className="title-veil" />
        <div className="screen-texture" />
        <div className="title-stars" aria-hidden="true">
          {Array.from({ length: 50 }).map((_, i) => (
            <div key={i} style={{
              left: `${(i * 137.5) % 100}%`, top: `${(i * 97.3) % 90}%`,
              animation: `star-pulse ${2.5 + (i % 4) * 0.8}s ${(i * 0.3) % 2}s ease-in-out infinite`,
            }} />
          ))}
        </div>

        <header className="title-header">
          <div className="brand-lockup"><PixelMark /><span>CRIPTOGRAFICAMENTE!</span></div>
          <AudioControls isMuted={isMuted} onToggleMute={() => setIsMuted(m => !m)} volume={volume} onVolumeChange={setVolume} showLabel />
        </header>

        <main className="title-content">
          <div className="title-map-icon"><MapIcon size={42} /><span /></div>
          <h1 aria-label="CRIPTOGRAFICAMENTE!"><span>CRIPTOGRAFICA</span><span>MENTE<span className="title-exclamation">!</span></span></h1>
          <p className="title-description">Explore o mapa, encontre os <strong>10 baús</strong> e descubra os segredos da <span>internet morta.</span></p>
          <div className="start-group">
            <button type="button" onClick={handleStart} className="start-button"><span>[ INICIAR ]</span><ArrowIcon size={21} /></button>
            <span className="start-key"><kbd>↵</kbd> ENTER</span>
          </div>
        </main>

        <footer className="title-footer">
          <div className="keyboard-instructions">
            <div className="instruction-group"><div className="wasd-keys"><kbd>W</kbd><div><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div></div><span className="instruction-or">/</span><div className="arrow-keys"><kbd>↑</kbd><div><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd></div></div><span className="instruction-label">mover</span></div>
            <span className="instruction-divider" />
            <div className="instruction-group"><kbd className="space-key">ESPAÇO</kbd><span className="instruction-or">/</span><kbd className="e-key">E</kbd><span className="instruction-label">interagir</span></div>
          </div>
          <span className="footer-pixel-line" aria-hidden="true"><i /><i /><i /><i /><i /></span>
        </footer>
        <div className="screen-corner top-left" /><div className="screen-corner top-right" />
        <div className="screen-corner bottom-left" /><div className="screen-corner bottom-right" />
      </div>
    );
  }

  if (screen === 'end') return <EndScreen onRestart={handleRestart} />;

  return (
    <div className="game-screen" data-screen="game">
      <RPGCanvas player={player} chests={chests} onAction={handleAction}
        openChestId={openChest?.id ?? (openTerminal ? -999 : null)} />
      <div className="screen-texture game-texture" />
      <HUD chestsOpened={chestsOpened} totalChests={chests.length} nearChest={nearChest} nearExit={nearExit}
        nearTerminal={nearTerminal} guide={guide}
        isMuted={isMuted} volume={volume} onToggleMute={() => setIsMuted(m => !m)} onVolumeChange={setVolume} />
      <DPad onMove={handleMove} onAction={handleAction} disabled={!!openChest || openTerminal} />
      {openTerminal && <TerminalDialog onClose={() => setOpenTerminal(false)} />}
      {openChest && (
        <DialogBox
          key={openChest.id}
          sectionIndex={openChest.sectionIndex}
          chestLabel={openChest.label}
          partNumber={openChest.sectionIndex + 1}
          totalParts={chests.length}
          previousLabel={INITIAL_CHESTS.find(c => c.id === openChest.id - 1)?.label ?? null}
          next={dialogGuide}
          onClose={handleCloseDialog}
        />
      )}
    </div>
  );
}