import { useCallback, useEffect, useRef } from 'react';

// ─── Motor de áudio do jogo ─────────────────────────────────────────────────
// Tudo é sintetizado em tempo real com a Web Audio API: nenhum arquivo de
// áudio externo, então não há royalties nem direitos autorais envolvidos.
//
// O volume FINAL fica no controle de volume do próprio aparelho do jogador
// (as teclas de volume do celular/fone). Por isso não existe ícone nem slider
// de volume na tela: o ganho interno é fixo e alto, e quem manda no som é o
// dispositivo.
//
// Não há trilha sonora: apenas efeitos sonoros.

type Disposables = { disconnect: () => void };

/** Toca um oscilador com envelope e se desconecta sozinho ao terminar. */
function tone(
  ctx: AudioContext, out: AudioNode, t: number,
  { type = 'sine', freq, freqEnd, dur, peak, attack = 0.006, filter }: {
    type?: OscillatorType; freq: number; freqEnd?: number;
    dur: number; peak: number; attack?: number; filter?: BiquadFilterType;
  },
) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const parts: Disposables[] = [o, g];
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = o;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = filter; f.frequency.value = Math.max(freq, 320);
    node.connect(f); node = f; parts.push(f);
  }
  node.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.05);
  o.onended = () => parts.forEach(p => { try { p.disconnect(); } catch { /* já desconectado */ } });
}

/** Toca um estouro de ruído curto (passos, cliques de madeira). */
function noise(
  ctx: AudioContext, out: AudioNode, t: number,
  { dur, peak, filter = 'bandpass' as BiquadFilterType, freq = 800, q = 1 }: {
    dur: number; peak: number; filter?: BiquadFilterType; freq?: number; q?: number;
  },
) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = filter; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(peak, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(out);
  src.start(t);
  src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
}

export function useGameAudio() {
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const sfxRef = useRef<GainNode | null>(null);
  const stepAltRef = useRef(false);

  const getCtx = useCallback(async () => {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!ctxRef.current || ctxRef.current.state === 'closed') {
      const ctx = new Ctor();
      // Ganho fixo e alto: quem regula o volume é o aparelho (teclas de volume).
      const master = ctx.createGain();
      master.gain.value = 0.85;
      master.connect(ctx.destination);
      const sfx = ctx.createGain();
      sfx.gain.value = 1.0;
      sfx.connect(master);
      ctxRef.current = ctx;
      masterRef.current = master;
      sfxRef.current = sfx;
    }
    if (ctxRef.current.state === 'suspended') await ctxRef.current.resume();
    return ctxRef.current;
  }, []);

  useEffect(() => () => {
    if (ctxRef.current && ctxRef.current.state !== 'closed') {
      void ctxRef.current.close().catch(() => undefined);
    }
  }, []);

  const playStep = useCallback(async () => {
    const ctx = await getCtx();
    const m = sfxRef.current;
    if (!ctx || !m) return;
    stepAltRef.current = !stepAltRef.current;
    const alt = stepAltRef.current ? 1 : -1;
    const t = ctx.currentTime;

    noise(ctx, m, t, { dur: 0.09, peak: 0.5, freq: 520 + alt * 90 + Math.random() * 60, q: 1.1 });
    tone(ctx, m, t, { freq: 132 + alt * 12, freqEnd: 55, dur: 0.1, peak: 0.34 });
  }, [getCtx]);

  /** Som de caixa de madeira abrindo: trinco, rangido de tampa e um brilho. */
  const playChestOpen = useCallback(async () => {
    const ctx = await getCtx();
    const m = sfxRef.current;
    if (!ctx || !m) return;
    const t0 = ctx.currentTime;

    // Trinco da fechadura.
    tone(ctx, m, t0, { type: 'square', freq: 1400, freqEnd: 700, dur: 0.07, peak: 0.28 });

    // Rangido da tampa de madeira subindo.
    tone(ctx, m, t0 + 0.08, { type: 'sawtooth', freq: 140, freqEnd: 260, dur: 0.55, peak: 0.17, attack: 0.12, filter: 'lowpass' });
    tone(ctx, m, t0 + 0.2, { type: 'sawtooth', freq: 190, freqEnd: 132, dur: 0.42, peak: 0.11, attack: 0.1, filter: 'lowpass' });

    // A tampa bate no fundo.
    tone(ctx, m, t0 + 0.5, { freq: 180, freqEnd: 70, dur: 0.14, peak: 0.32 });

    // Brilho de "tesouro" — arpejo curto e aveludado.
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      tone(ctx, m, t0 + 0.55 + i * 0.09, { type: 'triangle', freq: f, dur: 0.38, peak: 0.16, attack: 0.03 });
    });
  }, [getCtx]);

  /** Fechamento de janela estilo pixel-art: blip duplo descendente. */
  const playWindowClose = useCallback(async () => {
    const ctx = await getCtx();
    const m = sfxRef.current;
    if (!ctx || !m) return;
    const t0 = ctx.currentTime;

    noise(ctx, m, t0, { dur: 0.014, peak: 0.16, filter: 'highpass', freq: 3200 });
    tone(ctx, m, t0 + 0.005, { type: 'square', freq: 740, dur: 0.05, peak: 0.26, attack: 0.003 });
    tone(ctx, m, t0 + 0.06, { type: 'square', freq: 554, freqEnd: 523, dur: 0.075, peak: 0.26, attack: 0.003 });
    tone(ctx, m, t0 + 0.062, { freq: 220, freqEnd: 110, dur: 0.09, peak: 0.12 });
  }, [getCtx]);

  const playClick = useCallback(async () => {
    const ctx = await getCtx();
    const m = sfxRef.current;
    if (!ctx || !m) return;
    tone(ctx, m, ctx.currentTime, { type: 'square', freq: 520, dur: 0.07, peak: 0.1, attack: 0.004 });
  }, [getCtx]);

  return { playStep, playChestOpen, playWindowClose, playClick };
}
