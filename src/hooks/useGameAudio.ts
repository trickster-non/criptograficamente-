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
      // Trilha bem discreta: existe como fundo, nunca compete com os efeitos.
      const music = ctx.createGain();
      music.gain.value = 0.22;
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

  // ── Trilha: orquestra inspiradora de aventura futurista, em dó menor ──────
  // Sem bateria: o movimento vem das cordas em ostinato (spiccato), com
  // metais quentes, violinos na melodia e um brilho sci-fi por cima.
  // Laço de 8 compassos (≈27s) em 72 BPM — épico, porém bem discreto em
  // volume, sempre como fundo. 100% original, sem royalties.
  const startMusic = useCallback(async () => {
    if (startedRef.current) return;
    const ctx = await getCtx();
    const music = musicRef.current;
    if (!ctx || !music || startedRef.current) return;
    startedRef.current = true;

    const BPM = 72;
    const STEP = 60 / BPM / 2; // colcheia
    const LOOP = 64; // 8 compassos × 8 colcheias

    // Espaço de palco: eco curto para a melodia e o ostinato.
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.25;
    const dFlt = ctx.createBiquadFilter(); dFlt.type = 'lowpass'; dFlt.frequency.value = 2400;
    const dOut = ctx.createGain(); dOut.gain.value = 0.45;
    delay.connect(dFlt); dFlt.connect(fb); fb.connect(delay); dFlt.connect(dOut); dOut.connect(music);

    /** Ostinato de cordas: notas curtas e marcadas (spiccato). */
    const ostinatoNote = (m: number, t: number, vel: number) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = midiHz(m); o.detune.value = -4;
      const o2 = ctx.createOscillator();
      o2.type = 'sawtooth'; o2.frequency.value = midiHz(m); o2.detune.value = 4;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055 * vel, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(f); o2.connect(f); f.connect(g);
      g.connect(music); g.connect(delay);
      o.start(t); o2.start(t); o.stop(t + 0.24); o2.stop(t + 0.24);
      o.onended = () => { o.disconnect(); o2.disconnect(); f.disconnect(); g.disconnect(); };
      // Ruído de arco.
      noise(ctx, music, t, { dur: 0.01, peak: 0.05 * vel, filter: 'highpass', freq: 2200 });
    };

    /** Melodia: violinos (serras com vibrato) reforçados por metais. */
    const melodyNote = (m: number, t: number, dur: number) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(m); o.detune.value = -6;
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = midiHz(m); o2.detune.value = 6;
      const o3 = ctx.createOscillator(); o3.type = 'triangle'; o3.frequency.value = midiHz(m - 12);
      const g3 = ctx.createGain(); g3.gain.value = 0.45;
      const vib = ctx.createOscillator(); vib.type = 'sine'; vib.frequency.value = 5;
      const vibG = ctx.createGain(); vibG.gain.value = 5;
      vib.connect(vibG); vibG.connect(o.detune); vibG.connect(o2.detune);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1700;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.09);
      g.gain.setValueAtTime(0.11, t + Math.max(0.12, dur - 0.22));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(f); o2.connect(f); o3.connect(g3); g3.connect(f); f.connect(g);
      g.connect(music); g.connect(delay);
      o.start(t); o2.start(t); o3.start(t); vib.start(t);
      o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05); o3.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
      o.onended = () => { o.disconnect(); o2.disconnect(); o3.disconnect(); g3.disconnect(); vib.disconnect(); vibG.disconnect(); f.disconnect(); g.disconnect(); };
    };

    /** Metais: chifres quentes, entrada lenta (a alma da orquestra). */
    const brassNote = (m: number, t: number, dur: number) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(m); o.detune.value = -5;
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = midiHz(m); o2.detune.value = 5;
      const o3 = ctx.createOscillator(); o3.type = 'square'; o3.frequency.value = midiHz(m - 12);
      const g3 = ctx.createGain(); g3.gain.value = 0.22;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 820;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.03, t + 0.55);
      g.gain.setValueAtTime(0.03, t + Math.max(0.65, dur - 0.8));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(f); o2.connect(f); o3.connect(g3); g3.connect(f); f.connect(g);
      g.connect(music);
      o.start(t); o2.start(t); o3.start(t);
      o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1); o3.stop(t + dur + 0.1);
      o.onended = () => { o.disconnect(); o2.disconnect(); o3.disconnect(); g3.disconnect(); f.disconnect(); g.disconnect(); };
    };

    /** Cordas de apoio: tríades sustentadas. */
    const chordNote = (m: number, t: number, dur: number) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(m); o.detune.value = -7;
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = midiHz(m); o2.detune.value = 7;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1150;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.028, t + 0.85);
      g.gain.setValueAtTime(0.028, t + Math.max(1, dur - 0.9));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(music);
      o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
      o.onended = () => { o.disconnect(); o2.disconnect(); f.disconnect(); g.disconnect(); };
    };

    /** Baixos: violoncelos sustentados. */
    const bassNote = (m: number, t: number, dur: number) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(m); o.detune.value = -6;
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = midiHz(m); o2.detune.value = 6;
      const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = midiHz(m - 12);
      const sg = ctx.createGain(); sg.gain.value = 0.5;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.5);
      g.gain.setValueAtTime(0.055, t + Math.max(0.6, dur - 0.7));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(f); o2.connect(f); sub.connect(sg); sg.connect(f); f.connect(g); g.connect(music);
      o.start(t); o2.start(t); sub.start(t);
      o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1); sub.stop(t + dur + 0.1);
      o.onended = () => { o.disconnect(); o2.disconnect(); sub.disconnect(); sg.disconnect(); f.disconnect(); g.disconnect(); };
    };

    /** Brilho sci-fi: um halo agudo que respira no início das frases. */
    const shimmerNote = (m: number, t: number, dur: number) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = midiHz(m);
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = midiHz(m + 7); o2.detune.value = 6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.016, t + 1.6);
      g.gain.setValueAtTime(0.016, t + Math.max(1.8, dur - 1.4));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g); o2.connect(g); g.connect(music); g.connect(delay);
      o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
      o.onended = () => { o.disconnect(); o2.disconnect(); g.disconnect(); };
    };

    // Cifra em dó menor com cadença dramática:
    // Cm | Ab | Eb | Bb | Cm | Ab | Fm | G(o Si natural puxa de volta).
    const CHORDS = [
      { bass: 36, brass: [48, 55], chord: [60, 63, 67], ost: [60, 63, 67, 63] },
      { bass: 44, brass: [44, 51], chord: [56, 60, 63], ost: [56, 60, 63, 60] },
      { bass: 39, brass: [51, 58], chord: [58, 63, 67], ost: [58, 63, 67, 63] },
      { bass: 46, brass: [46, 53], chord: [58, 62, 65], ost: [58, 62, 65, 62] },
      { bass: 36, brass: [48, 55], chord: [60, 63, 67], ost: [60, 63, 67, 63] },
      { bass: 44, brass: [44, 51], chord: [56, 60, 63], ost: [56, 60, 63, 60] },
      { bass: 41, brass: [53, 60], chord: [60, 65, 68], ost: [60, 65, 68, 65] },
      { bass: 43, brass: [55, 62], chord: [59, 62, 67], ost: [59, 62, 67, 62] },
    ];

    // Melodia (colcheias dentro do laço): sobe, brilha e volta — aventura.
    const MELODY = [
      { s: 0, m: 67, d: 3 }, { s: 3, m: 70, d: 1 }, { s: 4, m: 72, d: 4 },
      { s: 8, m: 75, d: 4 }, { s: 12, m: 72, d: 2 }, { s: 14, m: 70, d: 2 },
      { s: 16, m: 74, d: 3 }, { s: 19, m: 72, d: 1 }, { s: 20, m: 70, d: 4 },
      { s: 24, m: 67, d: 4 }, { s: 28, m: 70, d: 2 }, { s: 30, m: 72, d: 2 },
      { s: 32, m: 75, d: 4 }, { s: 36, m: 74, d: 2 }, { s: 38, m: 72, d: 2 },
      { s: 40, m: 77, d: 4 }, { s: 44, m: 75, d: 2 }, { s: 46, m: 72, d: 2 },
      { s: 48, m: 72, d: 4 }, { s: 52, m: 70, d: 2 }, { s: 54, m: 68, d: 2 },
      { s: 56, m: 71, d: 4 }, { s: 60, m: 74, d: 4 },
    ];

    const OstinatoVel = [1, 0.55, 0.8, 0.55, 0.95, 0.55, 0.85, 0];

    let step = 0;
    let nextTime = ctx.currentTime + 0.1;

    const scheduleStep = (s: number, t: number) => {
      const bar = Math.floor(s / 8);
      const inBar = s % 8;
      const ch = CHORDS[bar];

      if (inBar === 0) {
        ch.chord.forEach(v => chordNote(v, t, STEP * 7.6));
        ch.brass.forEach(v => brassNote(v, t, STEP * 7.6));
        bassNote(ch.bass, t, STEP * 7.6);
      }
      if (inBar === 0 && (bar === 0 || bar === 4)) shimmerNote(79, t, STEP * 14);

      const vel = OstinatoVel[inBar];
      if (vel > 0) ostinatoNote(ch.ost[inBar % 4], t, vel);

      const note = MELODY.find(n => n.s === s);
      if (note) melodyNote(note.m, t, STEP * note.d);
    };

    intvsRef.current.push(window.setInterval(() => {
      while (nextTime < ctx.currentTime + 0.8) {
        scheduleStep(step, nextTime);
        step = (step + 1) % LOOP;
        nextTime += STEP;
      }
    }, 180));
  }, [getCtx]);

  return { playStep, playChestOpen, playWindowClose, playClick, startMusic };
}
