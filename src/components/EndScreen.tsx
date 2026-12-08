import { articleData } from '../data/article';
import { ChestIcon, PixelMark } from './Icons';

interface Props { onRestart: () => void }

export default function EndScreen({ onRestart }: Props) {
  return (
    <div className="end-screen" data-screen="end">
      <div className="screen-texture" />
      <PixelMark size={30} className="end-mark" />
      <div className="end-content animate-slide-up">
        <ChestIcon size={50} className="end-chest" />
        <p className="mission-complete">MISSÃO CONCLUÍDA</p>
        <h1>CRIPTOGRAFICAMENTE!</h1>
        <div className="end-divider" />
        <p className="end-description">Você abriu todos os baús e descobriu a teoria por trás da internet morta.</p>
        {articleData.length === 0 && <p className="restoration-note">O artigo original ainda está pendente de restauração.</p>}
        <button type="button" onClick={onRestart} className="start-button restart-button">[ JOGAR NOVAMENTE ]</button>
      </div>
    </div>
  );
}