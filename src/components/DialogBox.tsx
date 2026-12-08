import React, { useEffect, useRef, useState } from 'react';
import { articleData } from '../data/article';
import { ArrowIcon, ChestIcon } from './Icons';
import type { GuideTarget } from '../utils/guide';

interface Props {
  sectionIndex: number;
  chestLabel: string;
  onClose: () => void;
  /** Posição desta parte no texto (1 a N). */
  partNumber?: number;
  totalParts?: number;
  /** Baú anterior, de onde a leitura continua. */
  previousLabel?: string | null;
  /** Próximo destino da leitura: próximo baú ou o portal de saída. */
  next?: GuideTarget | null;
}

type DialogPhase = 'reading' | 'choice' | 'questions' | 'answer';

// Cada linha do bloco é um parágrafo; linhas iniciadas por "# " são subtítulos.
function ArticleBlock({ text }: { text: string }) {
  return (
    <div className="dialog-paragraph" data-testid="article-block">
      {text.split('\n').map((line, i) =>
        line.startsWith('# ')
          ? <h3 key={i} className="dialog-subheading">{line.slice(2)}</h3>
          : <p key={i} className="dialog-line">{line}</p>,
      )}
    </div>
  );
}

export default function DialogBox({
  sectionIndex, chestLabel, onClose, partNumber, totalParts, previousLabel, next,
}: Props) {
  const section = articleData[sectionIndex];
  const [phase, setPhase] = useState<DialogPhase>('reading');
  const [paraIdx, setParaIdx] = useState(0);
  const [answer, setAnswer] = useState<{ q: string; a: string } | null>(null);
  const [customQ, setCustomQ] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // O foco vai para o próprio diálogo (não para um botão), para que a tecla
  // usada para abrir o baú nunca acione "X" ou "PRÓXIMO" sem querer.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });
    return () => previous?.focus?.({ preventScroll: true });
  }, []);

  // Cada novo bloco começa lido do topo.
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [paraIdx, phase]);

  const totalParas = section?.paragraphs.length ?? 0;
  const isLastPara = paraIdx >= totalParas - 1;

  const handleNextPara = () => {
    if (isLastPara) setPhase('choice');
    else setParaIdx(i => i + 1);
  };

  const handleSelectQ = (q: string, a: string) => {
    setAnswer({ q, a });
    setPhase('answer');
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQ.trim() || !section) return;
    const low = customQ.toLowerCase();
    let found = 'Essa informação não está explicada no texto que estamos estudando.';
    for (const [kw, a] of Object.entries(section.keywords)) {
      if (low.includes(kw)) { found = a; break; }
    }
    setAnswer({ q: customQ, a: found });
    setCustomQ('');
    setPhase('answer');
  };

  return (
    <div className="dialog-positioner">
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="thought-bubble chest-dialog animate-slide-up"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chest-dialog-title"
        onKeyDown={e => {
          if (e.key !== 'Tab') return;
          const elements = dialogRef.current?.querySelectorAll<HTMLElement>('button, input, [tabindex="0"]');
          if (!elements?.length) return;
          const first = elements[0];
          const last = elements[elements.length - 1];
          const active = document.activeElement;
          if (e.shiftKey && (active === first || active === dialogRef.current)) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
        }}
      >
        <div className="dialog-header">
          <ChestIcon size={23} />
          <span id="chest-dialog-title" className="dialog-heading">
            {chestLabel} <span className="dialog-heading-divider">/</span> {section ? section.title.toUpperCase() : 'ARTIGO PENDENTE'}
          </span>
          <button type="button" onClick={onClose} className="dialog-close" aria-label="Fechar diálogo">X</button>
        </div>

        {!section ? (
          <div className="dialog-body missing-content">
            <p className="dialog-kicker">CONTEÚDO NÃO ENCONTRADO</p>
            <p>Não há texto cadastrado para este baú em:</p>
            <code>src/data/article.ts</code>
            <div className="dialog-footer">
              <span className="dialog-escape"><kbd>ESC</kbd> fechar</span>
              <button type="button" onClick={onClose} className="dialog-button primary">[ CONTINUAR ▶ ]</button>
            </div>
          </div>
        ) : (
          <>
            <div ref={scrollRef} className="dialog-scroll custom-scrollbar">
              {phase === 'reading' && (
                <div className="dialog-body">
                  {previousLabel && paraIdx === 0 && (
                    <div className="dialog-continued" data-testid="dialog-continued">
                      <span aria-hidden="true">←</span>
                      <span>Continuação do <strong>{previousLabel}</strong>: siga a leitura de onde parou.</span>
                    </div>
                  )}
                  <div className="dialog-kicker dialog-kicker-row">
                    <span>BLOCO {paraIdx + 1} / {totalParas}</span>
                    {partNumber && totalParts ? <span>PARTE {partNumber} DE {totalParts}</span> : null}
                  </div>
                  <ArticleBlock text={section.paragraphs[paraIdx]} />
                </div>
              )}

              {phase === 'choice' && (
                <div className="dialog-body space-y-4">
                  <p className="text-sm text-cyan-200 font-bold">O que você quer fazer?</p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button type="button" onClick={() => setPhase('questions')} className="dialog-button flex-1">TENHO DÚVIDAS</button>
                    <button type="button" onClick={onClose} className="dialog-button primary flex-1">JÁ ENTENDI</button>
                  </div>
                </div>
              )}

              {phase === 'questions' && (
                <div className="dialog-body space-y-4">
                  <p className="dialog-kicker">ESCOLHA SUA DÚVIDA:</p>
                  <div className="space-y-2">
                    {section.questions.map((q, i) => (
                      <button type="button" key={i} onClick={() => handleSelectQ(q.question, q.answer)} className="question-button">
                        ▸ {q.question}
                      </button>
                    ))}
                  </div>
                  <div className="question-form-wrapper">
                    <form onSubmit={handleCustomSubmit} className="flex gap-2">
                      <input
                        type="text" value={customQ} onChange={e => setCustomQ(e.target.value)}
                        placeholder="Escreva sua dúvida..." aria-label="Escreva sua dúvida"
                        className="question-input"
                      />
                      <button type="submit" className="dialog-button">ENVIAR</button>
                    </form>
                  </div>
                  <button type="button" onClick={() => setPhase('choice')} className="dialog-back">← voltar</button>
                </div>
              )}

              {phase === 'answer' && answer && (
                <div className="dialog-body space-y-4">
                  <div className="question-summary">
                    <p className="dialog-kicker">PERGUNTA:</p>
                    <p className="text-xs sm:text-sm italic text-cyan-200">{answer.q}</p>
                  </div>
                  <div className="answer-summary">
                    <p className="dialog-kicker">RESPOSTA:</p>
                    <p className="text-xs sm:text-sm leading-relaxed text-cyan-50">{answer.a}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { setAnswer(null); setPhase('questions'); }} className="dialog-button flex-1">← OUTRA DÚVIDA</button>
                    <button type="button" onClick={onClose} className="dialog-button primary flex-1">FECHAR</button>
                  </div>
                </div>
              )}
            </div>

            {phase === 'reading' && (
              <div className="dialog-actions">
                <span className="dialog-escape"><kbd>ESC</kbd> fechar</span>
                <button type="button" onClick={handleNextPara} className="dialog-button primary">
                  {isLastPara ? '[ ENTENDIDO ▶ ]' : '[ PRÓXIMO ▶ ]'}
                </button>
              </div>
            )}

            {next && (
              <div
                className="dialog-next"
                data-testid="dialog-next"
                data-target={next.label}
                aria-label={`${next.isExit ? 'Fim do texto. Siga para o' : 'A leitura continua no'} ${next.label}, ${next.direction}`}
              >
                <span className="dialog-next-arrow" aria-hidden="true">
                  <span style={{ display: 'inline-flex', transform: `rotate(${next.angle}deg)` }}>
                    <ArrowIcon size={20} />
                  </span>
                </span>
                <span className="dialog-next-text">
                  {next.isExit ? 'Fim do texto. Siga para o ' : 'Continua no '}
                  <strong>{next.label}</strong>
                  <em> · {next.direction}</em>
                </span>
                {partNumber && totalParts ? <span className="dialog-next-part">{partNumber}/{totalParts}</span> : null}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
