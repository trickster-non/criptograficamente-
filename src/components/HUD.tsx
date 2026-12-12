import { ArrowIcon, ChestIcon, PixelMark } from './Icons';
import type { GuideTarget } from '../utils/guide';

interface Props {
  chestsOpened: number;
  totalChests: number;
  nearChest: boolean;
  nearExit: boolean;
  nearTerminal?: boolean;
  /** Seta que aponta para o próximo baú (ou para o portal, no fim). */
  guide?: GuideTarget | null;
}

export default function HUD({
  chestsOpened, totalChests, nearChest, nearExit, nearTerminal, guide,
}: Props) {
  return (
    <>
      <header className="game-hud">
        <div className="brand-lockup">
          <PixelMark size={25} />
          <span>CRIPTOGRAFICAMENTE!</span>
        </div>

        <div className="chest-progress" role="status" aria-label={`Satélites acessados: ${chestsOpened} de ${totalChests}`}>
          <ChestIcon size={18} />
          <span className="progress-label">SATÉLITES</span>
          <div className="progress-segments" aria-hidden="true">
            {Array.from({ length: totalChests }).map((_, i) => (
              <div key={i} className={i < chestsOpened ? 'progress-segment is-opened' : 'progress-segment'} />
            ))}
          </div>
          <span className="progress-count" data-testid="chest-count">{chestsOpened}<span>/{totalChests}</span></span>
        </div>
      </header>

      {nearChest && (
        <div className="world-hint" role="status">
          <ChestIcon size={17} />
          <span>Pressione <strong>AÇÃO</strong> para acessar o satélite</span>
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
