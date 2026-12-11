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
      // Trilha um pouco mais baixa que os efeitos, para não incomodar.
      const music = ctx.createGain();
      music.gain.value = 0.7;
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

  // ── Trilha: hip-hop lento com melodia dark/inspiradora ────────────────────
  // Laço de 8 compassos (≈24s) em 80 BPM com swing de boom-bap: bumbo e
  // caixa marcando devagar, colcheias balançando, baixo rodando e um gancho
  // melódico em lá menor que sobe até o E5 — escuro e tenso, porém esperançoso
  // e viciante. Tudo sintetizado ao vivo: 100% original, sem royalties.
  const startMusic = useCallback(async () => {
    if (startedRef.current) return;
    const ctx = await getCtx();
    const music = musicRef.current;
    if (!ctx || !music || startedRef.current) return;
    startedRef.current = true;

    const BPM = 80;
    const S16 = 60 / BPM / 4; // semi-colcheia
    const LOOP = 128; // 8 compassos × 16 semi-colcheias
    const SWING = 0.35 * S16; // atraso da 2ª metade de cada tempo → swing ~60%

    // Eco curto: espaço sem melancolia.
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.3;
    const fb = ctx.createGain(); fb.gain.value = 0.22;
    const dFlt = ctx.createBiquadFilter(); dFlt.type = 'lowpass'; dFlt.frequency.value = 1800;
    const dOut = ctx.createGain(); dOut.gain.value = 0.4;
    delay.connect(dFlt); dFlt.connect(fb); fb.connect(delay); dFlt.connect(dOut); dOut.connect(music);

    // Bus dos acordes: filtro escuro com deriva lenta.
    const padBus = ctx.createBiquadFilter();
    padBus.type = 'lowpass'; padBus.frequency.value = 750; padBus.Q.value = 1.1;
    const padLfo = ctx.createOscillator(); padLfo.type = 'sine'; padLfo.frequency.value = 0.07;
    const padLfoG = ctx.createGain(); padLfoG.gain.value = 110;
    padLfo.connect(padLfoG); padLfoG.connect(padBus.frequency);
    padBus.connect(music); padBus.connect(delay);
    padLfo.start(); oscilsRef.current.push(padLfo);

    // Progressão: Am7 → Fmaj7 → Cmaj7 → E7. O G# do E7 puxa a escuridão de
    // volta ao fim de cada frase — tensão e esperança ao mesmo tempo.
    const CHORDS = [
      { root: 45, voices: [57, 60, 64, 67] }, // Am7
      { root: 41, voices: [53, 57, 60, 64] }, // Fmaj7
      { root: 36, voices: [55, 60, 64, 71] }, // Cmaj7
      { root: 40, voices: [52, 56, 59, 62] }, // E7
    ];

    // Gancho melódico (semi-colcheias dentro da frase de 4 compassos).
    const HOOK = [
      { s: 0, m: 69, len: 3 }, { s: 4, m: 72, len: 3 }, { s: 8, m: 76, len: 6 },
      { s: 14, m: 72, len: 2 }, { s: 16, m: 74, len: 3 }, { s: 20, m: 72, len: 3 },
      { s: 24, m: 69, len: 7 }, { s: 32, m: 67, len: 3 }, { s: 36, m: 71, len: 3 },
      { s: 40, m: 72, len: 6 }, { s: 46, m: 71, len: 2 }, { s: 48, m: 68, len: 3 },
      { s: 52, m: 71, len: 3 }, { s: 56, m: 64, len: 7 },
    ];
    // Repetição com variação: respira mais e resolve em lá.
    const HOOK_B = [
      { s: 0, m: 69, len: 3 }, { s: 4, m: 72, len: 3 }, { s: 8, m: 76, len: 6 },
      { s: 16, m: 74, len: 3 }, { s: 20, m: 72, len: 3 }, { s: 24, m: 69, len: 7 },
      { s: 32, m: 67, len: 3 }, { s: 36, m: 71, len: 3 }, { s: 40, m: 72, len: 5 },
      { s: 46, m: 74, len: 2 }, { s: 48, m: 76, len: 3 }, { s: 52, m: 74, len: 3 },
      { s: 56, m: 69, len: 7 },
    ];

    const padNote = (m: number, t: number, dur: number) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(m); o.detune.value = -6;
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = midiHz(m); o2.detune.value = 6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.04);
      g.gain.setValueAtTime(0.05, t + Math.max(0.1, dur - 0.3));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g); o2.connect(g); g.connect(padBus);
      o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
      o.onended = () => { o.disconnect(); o2.disconnect(); g.disconnect(); };
    };

    /** Golpe de acorde sincopado, no "e" do terceiro tempo. */
    const stabNote = (m: number, t: number) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(m); o.detune.value = -4;
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = midiHz(m); o2.detune.value = 4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      o.connect(g); o2.connect(g); g.connect(padBus);
      o.start(t); o2.start(t); o.stop(t + 0.5); o2.stop(t + 0.5);
      o.onended = () => { o.disconnect(); o2.disconnect(); g.disconnect(); };
    };

    const bassNote = (m: number, t: number, dur: number) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = midiHz(m);
      const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = midiHz(m - 12);
      const sg = ctx.createGain(); sg.gain.value = 0.55;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); sub.connect(sg); sg.connect(f); f.connect(g); g.connect(music);
      o.start(t); sub.start(t); o.stop(t + dur + 0.05); sub.stop(t + dur + 0.05);
      o.onended = () => { o.disconnect(); sub.disconnect(); sg.disconnect(); f.disconnect(); g.disconnect(); };
    };

    /** Gancho: serra com vibrato e um brilho na oitava acima. */
    const leadNote = (m: number, t: number, dur: number) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(m);
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = midiHz(m + 12);
      const g2 = ctx.createGain(); g2.gain.value = 0.28;
      const vib = ctx.createOscillator(); vib.type = 'sine'; vib.frequency.value = 5.2;
      const vibG = ctx.createGain(); vibG.gain.value = 6;
      vib.connect(vibG); vibG.connect(o.detune);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.1, t + 0.025);
      g.gain.setValueAtTime(0.1, t + Math.max(0.05, dur - 0.12));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g);
      g.connect(music); g.connect(delay);
      o.start(t); o2.start(t); vib.start(t);
      o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
      o.onended = () => { o.disconnect(); o2.disconnect(); g2.disconnect(); vib.disconnect(); vibG.disconnect(); f.disconnect(); g.disconnect(); };
    };

    let step = 0;
    let nextTime = ctx.currentTime + 0.1;

    const scheduleStep = (s: number, rawTime: number) => {
      // Swing: a segunda metade de cada tempo chega um pouco depois.
      const t = rawTime + (s % 4 >= 2 ? SWING : 0);
      const inBar = s % 16;
      const bar = Math.floor(s / 16);
      const chord = CHORDS[bar % 4];

      // Bateria boom-bap lenta.
      if (inBar === 0 || inBar === 6 || inBar === 10) {
        tone(ctx, music, t, { freq: 130, freqEnd: 48, dur: 0.17, peak: inBar === 0 ? 0.32 : 0.28 });
        if (inBar === 0) noise(ctx, music, t, { dur: 0.016, peak: 0.1, filter: 'highpass', freq: 2600 });
      }
      if (inBar === 4 || inBar === 12) {
        noise(ctx, music, t, { dur: 0.12, peak: 0.15, freq: 1700, q: 0.9 });
        tone(ctx, music, t, { freq: 195, freqEnd: 170, dur: 0.09, peak: 0.08 });
      }
      if (inBar === 15 && bar % 2 === 1) noise(ctx, music, t, { dur: 0.06, peak: 0.045, freq: 1900, q: 1 });
      if (inBar % 2 === 0) {
        const open = inBar === 14 && bar % 2 === 1;
        noise(ctx, music, t, {
          dur: open ? 0.14 : 0.028, peak: open ? 0.055 : (inBar % 4 === 0 ? 0.06 : 0.04),
          filter: 'highpass', freq: open ? 6200 : 7000,
        });
      }

      // Acordes: pad por compasso + golpe sincopado no "e" do 3º tempo.
      if (inBar === 0) chord.voices.forEach(v => padNote(v, t, S16 * 15));
      if (inBar === 10) chord.voices.forEach(v => stabNote(v, t));

      // Baixo rodando: raiz, raiz, oitava e uma quinta de aproximação.
      if (inBar === 0) bassNote(chord.root, t, S16 * 3.5);
      if (inBar === 6) bassNote(chord.root, t, S16 * 1.5);
      if (inBar === 10) bassNote(chord.root + 12, t, S16 * 2);
      if (inBar === 14) bassNote(chord.root + 7, t, S16 * 1.2);

      // Gancho melódico (com variação na segunda metade do laço).
      const hook = s < 64 ? HOOK : HOOK_B;
      const hs = s < 64 ? s : s - 64;
      const note = hook.find(h => h.s === hs);
      if (note) leadNote(note.m, t, S16 * note.len);
    };

    intvsRef.current.push(window.setInterval(() => {
      while (nextTime < ctx.currentTime + 0.8) {
        scheduleStep(step, nextTime);
        step = (step + 1) % LOOP;
        nextTime += S16;
      }
    }, 180));
  }, [getCtx]);

  return { playStep, playChestOpen, playWindowClose, playClick, startMusic };
}
