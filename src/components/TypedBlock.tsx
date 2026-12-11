import React, { useEffect, useMemo, useRef, useState } from 'react';

// Bloco de texto digitado como num terminal, compartilhado pelo diálogo dos
// baús e pelo terminal DNS: mesmo ritmo (~75 chars/s, teto ~6s por bloco),
// mesmo cursor verde e os mesmos estilos de linha.
//
// Marcadores de linha: "# " vira subtítulo; a linha inteira entre crases vira
// linha de código. Marcadores inline: **negrito**, _ênfase_, `código`.

type Seg = { text: string; strong?: boolean; em?: boolean; code?: boolean; start: number };
type Line = { kind: 'p' | 'h' | 'code'; segs: Seg[]; start: number; end: number };

const INLINE_RE = /\*\*(.+?)\*\*|_(.+?)_|`(.+?)`/gs;

function parseSegs(body: string, offset: number): { segs: Seg[]; end: number } {
  const segs: Seg[] = [];
  let pos = offset;
  let last = 0;
  let m: RegExpExecArray | null;
  INLINE_RE.lastIndex = 0;
  while ((m = INLINE_RE.exec(body))) {
    if (m.index > last) {
      segs.push({ text: body.slice(last, m.index), start: pos });
      pos += m.index - last;
    }
    const [full, strong, em, code] = m;
    const text = strong ?? em ?? code ?? '';
    segs.push({ text, start: pos, strong: strong !== undefined, em: em !== undefined, code: code !== undefined });
    pos += text.length;
    last = m.index + full.length;
  }
  if (last < body.length) {
    segs.push({ text: body.slice(last), start: pos });
    pos += body.length - last;
  }
  return { segs, end: pos };
}

function parseLines(text: string): { lines: Line[]; total: number } {
  let offset = 0;
  const lines = text.split('\n').map(raw => {
    let kind: Line['kind'] = 'p';
    let body = raw;
    if (body.startsWith('# ')) {
      kind = 'h';
      body = body.slice(2);
    } else if (body.length >= 2 && body.startsWith('`') && body.endsWith('`')) {
      kind = 'code';
      body = body.slice(1, -1);
    }
    const start = offset;
    const { segs, end } = parseSegs(body, start);
    offset = end + 1; // a quebra de linha não conta na digitação
    return { kind, segs, start, end };
  });
  return { lines, total: Math.max(0, offset - 1) };
}

interface Props {
  text: string;
  blockIndex: number;
  /** Recebe a função que completa a digitação na hora (pulo do clique/tecla). */
  skipRef: React.MutableRefObject<() => void>;
}

export default function TypedBlock({ text, blockIndex, skipRef }: Props) {
  const { lines, total } = useMemo(() => parseLines(text), [text]);
  const [typed, setTyped] = useState(0);
  const [typing, setTyping] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (total <= 0) { setTyping(false); return; }
    // Ritmo calmo, de acompanhar frase por frase: blocos curtos num pulso
    // natural; os longos nunca passam de ~10s.
    const charsPerSecond = Math.max(45, total / 10);
    const startedAt = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      const chars = Math.min(total, Math.floor(((now - startedAt) / 1000) * charsPerSecond));
      setTyped(chars);
      if (chars < total) raf = requestAnimationFrame(tick);
      else setTyping(false);
    });
    const skip = () => { cancelAnimationFrame(raf); setTyped(total); setTyping(false); };
    skipRef.current = skip;
    return () => { cancelAnimationFrame(raf); skipRef.current = () => {}; };
  }, [total, skipRef]);

  // Acompanha a linha enquanto ela é digitada.
  useEffect(() => {
    if (!typing) return;
    const scroll = containerRef.current?.closest('.dialog-scroll, .terminal-scroll') as HTMLElement | null;
    if (scroll) scroll.scrollTop = scroll.scrollHeight;
  });

  return (
    <div
      ref={containerRef}
      className="dialog-paragraph"
      data-testid="article-block"
      data-block-index={blockIndex}
      data-typing={typing ? 'running' : 'done'}
    >
      {lines.map((line, i) => {
        // Cursor piscando na linha que está sendo digitada (ou no fim, pronto).
        const active = typing ? typed >= line.start && typed < line.end + 1 : i === lines.length - 1;
        const body = (
          <>
            {line.segs.map((seg, j) => {
              const visible = seg.text.slice(0, Math.max(0, Math.min(seg.text.length, typed - seg.start)));
              if (seg.strong) return <strong key={j} className="seg-strong">{visible}</strong>;
              if (seg.em) return <em key={j} className="seg-em">{visible}</em>;
              if (seg.code) return <code key={j} className="seg-code">{visible}</code>;
              return <React.Fragment key={j}>{visible}</React.Fragment>;
            })}
            {active && <span className="term-cursor" aria-hidden="true" />}
          </>
        );
        if (line.kind === 'h') return <h3 key={i} className="dialog-subheading">{body}</h3>;
        if (line.kind === 'code') return <code key={i} className="dialog-code">{body}</code>;
        return <p key={i} className="dialog-line">{body}</p>;
      })}
    </div>
  );
}
