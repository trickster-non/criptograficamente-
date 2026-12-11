import { useCallback, useEffect, useRef } from 'react';

// ─── Motor de áudio do jogo ─────────────────────────────────────────────────
// Tudo é sintetizado em tempo real com a Web Audio API: nenhum arquivo de
// áudio externo, então não há royalties nem direitos autorais envolvidos.
//
// O volume FINAL fica no controle de volume do próprio aparelho do jogador
// (as teclas de volume do celular/fone). Por isso não existe ícone nem slider
// de volume na tela: o ganho interno é fixo e alto, e quem manda no som é o
// dispositivo.

const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12);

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

/** Toca um estouro de ruído curto (passos, hats, cliques de madeira). */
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
  const musicRef = useRef<GainNode | null>(null);
  const oscilsRef = useRef<OscillatorNode[]>([]);
  const intvsRef = useRef<number[]>([]);
  const startedRef = useRef(false);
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
      const music = ctx.createGain();
      music.gain.value = 0.9;
      music.connect(master);
      ctxRef.current = ctx;
      masterRef.current = master;
      sfxRef.current = sfx;
      musicRef.current = music;
    }
    if (ctxRef.current.state === 'suspended') await ctxRef.current.resume();
    return ctxRef.current;
  }, []);

  useEffect(() => () => {
    intvsRef.current.forEach(clearInterval);
    oscilsRef.current.forEach(o => { try { o.stop(); } catch { /* Already stopped. */ } });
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

  // ── Trilha: vaporwave retrofuturista, inspiradora e misteriosa ────────────
  // Laço de 8 compassos (≈23s) com pads, baixo, bateria suave e um motivo
  // raro de sino. Sintetizado nota a nota — 100% original, sem royalties.
  const startMusic = useCallback(async () => {
    if (startedRef.current) return;
    const ctx = await getCtx();
    const music = musicRef.current;
    if (!ctx || !music || startedRef.current) return;
    startedRef.current = true;

    const BPM = 82;
    const STEP = 60 / BPM / 2; // colcheias
    const STEPS = 64; // 8 compassos

    // Reverberação de fita: eco suave que embrulha tudo.
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const dFlt = ctx.createBiquadFilter(); dFlt.type = 'lowpass'; dFlt.frequency.value = 1500;
    const dOut = ctx.createGain(); dOut.gain.value = 0.55;
    delay.connect(dFlt); dFlt.connect(fb); fb.connect(delay); dFlt.connect(dOut); dOut.connect(music);

    // Bus dos pads com filtro vivo (LFO lento = deriva de fita).
    const padBus = ctx.createBiquadFilter();
    padBus.type = 'lowpass'; padBus.frequency.value = 560; padBus.Q.value = 0.7;
    const padLfo = ctx.createOscillator(); padLfo.type = 'sine'; padLfo.frequency.value = 0.09;
    const padLfoG = ctx.createGain(); padLfoG.gain.value = 170;
    padLfo.connect(padLfoG); padLfoG.connect(padBus.frequency);
    padBus.connect(music); padBus.connect(delay);
    padLfo.start(); oscilsRef.current.push(padLfo);

    // Harmonia: Am9 → Fmaj7 → Cmaj9 → G6 — clara, com um pé no mistério.
    const CHORDS: { step: number; bass: number; voices: number[] }[] = [
      { step: 0, bass: 45, voices: [57, 60, 64, 67, 71] },
      { step: 16, bass: 41, voices: [53, 57, 60, 64] },
      { step: 32, bass: 48, voices: [55, 60, 64, 67, 71] },
      { step: 48, bass: 43, voices: [55, 59, 62, 64] },
    ];

    // Motivo de sino, raro, sempre no vazio dos pads.
    const LEAD: { step: number; m: number; len: number }[] = [
      { step: 8, m: 76, len: 3 }, { step: 14, m: 79, len: 2 },
      { step: 26, m: 81, len: 4 }, { step: 36, m: 79, len: 3 },
      { step: 50, m: 74, len: 3 }, { step: 58, m: 76, len: 4 },
    ];

    const padNote = (m: number, t: number, dur: number) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(m); o.detune.value = -5;
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = midiHz(m); o2.detune.value = 5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 1.1);
      g.gain.setValueAtTime(0.05, t + Math.max(1.3, dur - 1.1));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g); o2.connect(g); g.connect(padBus);
      o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
      o.onended = () => { o.disconnect(); o2.disconnect(); g.disconnect(); };
    };

    const bassNote = (m: number, t: number, dur: number) => {
      tone(ctx, music, t, { type: 'triangle', freq: midiHz(m), dur, peak: 0.13, attack: 0.03, filter: 'lowpass' });
    };

    const leadNote = (m: number, t: number, dur: number) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = midiHz(m);
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = midiHz(m + 12);
      const g2 = ctx.createGain(); g2.gain.value = 0.35;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); o2.connect(g2); g2.connect(g);
      g.connect(music); g.connect(delay);
      o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
      o.onended = () => { o.disconnect(); o2.disconnect(); g2.disconnect(); g.disconnect(); };
    };

    let step = 0;
    let nextTime = ctx.currentTime + 0.1;

    const scheduleStep = (s: number, t: number) => {
      const inBar = s % 8;
      // Bateria suave: kick nas 1 e 3½, caixa nas 2 e 4, hihat em colcheias.
      if (inBar === 0 || inBar === 5) tone(ctx, music, t, { freq: 128, freqEnd: 46, dur: 0.14, peak: 0.17 });
      if (inBar === 2 || inBar === 6) noise(ctx, music, t, { dur: 0.11, peak: 0.05, freq: 1900, q: 1.1 });
      noise(ctx, music, t, { dur: 0.03, peak: s % 2 ? 0.03 : 0.02, filter: 'highpass', freq: 6800 });

      const chord = CHORDS.find(c => c.step === s);
      if (chord) {
        chord.voices.forEach(v => padNote(v, t, STEP * 15.5));
        bassNote(chord.bass, t, STEP * 14);
      }
      const lead = LEAD.find(l => l.step === s);
      if (lead) leadNote(lead.m, t, STEP * lead.len);
    };

    intvsRef.current.push(window.setInterval(() => {
      while (nextTime < ctx.currentTime + 0.8) {
        scheduleStep(step, nextTime);
        step = (step + 1) % STEPS;
        nextTime += STEP;
      }
    }, 180));
  }, [getCtx]);

  return { playStep, playChestOpen, playWindowClose, playClick, startMusic };
}
