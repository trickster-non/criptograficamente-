import { ArrowIcon, ChestIcon, PixelMark, SpeakerIcon } from './Icons';
import type { GuideTarget } from '../utils/guide';

interface Props {
  chestsOpened: number;
  totalChests: number;
  isMuted: boolean;
  onToggleMute: () => void;
  volume: number;
  onVolumeChange: (v: number) => void;
  nearChest: boolean;
  nearExit: boolean;
  nearTerminal?: boolean;
  /** Seta que aponta para o próximo baú (ou para o portal, no fim). */
  guide?: GuideTarget | null;
}

export function AudioControls({ isMuted, onToggleMute, volume, onVolumeChange, showLabel = false }: {
  isMuted: boolean;
  onToggleMute: () => void;
  volume: number;
  onVolumeChange: (v: number) => void;
  showLabel?: boolean;
}) {
  return (
    <div className="audio-controls">
      <button
        type="button"
        onClick={onToggleMute}
        className="audio-toggle"
        aria-label={isMuted ? 'Ativar som' : 'Silenciar som'}
        aria-pressed={isMuted}
        title={isMuted ? 'Ativar som' : 'Silenciar som'}
      >
        <SpeakerIcon muted={isMuted || volume === 0} />
        {showLabel && <span>SOM {isMuted || volume === 0 ? 'DESATIVADO' : 'ATIVADO'}</span>}
      </button>
      <input
        type="range" min={0} max={100} value={volume}
        onChange={e => onVolumeChange(Number(e.target.value))}
        className="volume-slider"
        aria-label="Volume"
        style={{ background: `linear-gradient(to right, #7eac98 ${volume}%, #243936 ${volume}%)` }}
      />
    </div>
  );
}

export default function HUD({
  chestsOpened, totalChests, isMuted, onToggleMute, volume, onVolumeChange, nearChest, nearExit, nearTerminal, guide,
}: Props) {
  return (
    <>
      <header className="game-hud">
        <div className="brand-lockup">
          <PixelMark size={25} />
          <span>CRIPTOGRAFICAMENTE!</span>
        </div>

        <div className="chest-progress" role="status" aria-label={`Baús abertos: ${chestsOpened} de ${totalChests}`}>
          <ChestIcon size={18} />
          <span className="progress-label">BAÚS</span>
          <div className="progress-segments" aria-hidden="true">
            {Array.from({ length: totalChests }).map((_, i) => (
              <div key={i} className={i < chestsOpened ? 'progress-segment is-opened' : 'progress-segment'} />
            ))}
          </div>
          <span className="progress-count" data-testid="chest-count">{chestsOpened}<span>/{totalChests}</span></span>
        </div>

        <AudioControls isMuted={isMuted} onToggleMute={onToggleMute} volume={volume} onVolumeChange={onVolumeChange} />
      </header>

      {nearChest && (
        <div className="world-hint" role="status">
          <ChestIcon size={17} />
          <span>Pressione <strong>AÇÃO</strong> para abrir o baú</span>
          <kbd>E</kbd>
        </div>
      )}
      {nearExit && (
        <div className="world-hint exit-hint" role="status">
          <span>Pressione <strong>AÇÃO</strong> para sair - Missão completa!</span>
          <kbd>E</kbd>
        </div>
      )}
      {nearTerminal && !nearChest && !nearExit && (
        <div className="world-hint terminal-hint" role="status" data-testid="terminal-hint">
          <span aria-hidden="true">💻</span>
          <span>Pressione <strong>AÇÃO</strong> para usar o computador</span>
          <kbd>E</kbd>
        </div>
      )}
      {guide && !nearChest && !nearExit && (
        <div
          className={guide.isExit ? 'world-hint guide-hint exit-hint' : 'world-hint guide-hint'}
          role="status"
          data-testid="next-guide"
          data-target={guide.label}
        >
          <span className="guide-arrow" aria-hidden="true" style={{ transform: `rotate(${guide.angle}deg)` }}>
            <ArrowIcon size={20} />
          </span>
          <span>
            {guide.isExit ? 'Texto completo! Siga para o ' : 'Continue a leitura no '}
            <strong>{guide.label}</strong>
            <em> · {guide.direction}</em>
          </span>
        </div>
      )}
    </>
  );
}
