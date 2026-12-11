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
      // Trilha só de fundo: audível, mas bem abaixo dos efeitos.
      const music = ctx.createGain();
      music.gain.value = 0.4;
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

  // ── Trilha: piano, pads e strings em dó menor — retrô futurista ───────────
  // Sem bateria, sem baixo, sem outros instrumentais: apenas os três timbres.
  // Laço de 8 compassos (≈30s) em 64 BPM: um piano em arpejo contínuo com eco
  // de fita, pads quentes com deriva lenta e strings em crescendo — fundo
  // sonoro discreto, misterioso e inspirador. 100% original, sem royalties.
  const startMusic = useCallback(async () => {
    if (startedRef.current) return;
    const ctx = await getCtx();
    const music = musicRef.current;
    if (!ctx || !music || startedRef.current) return;
    startedRef.current = true;

    const BPM = 64;
    const STEP = 60 / BPM / 2; // colcheia
    const LOOP = 64; // 8 compassos × 8 colcheias

    // Eco de fita: o toque retrô-futurista do piano.
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.47;
    const fb = ctx.createGain(); fb.gain.value = 0.3;
    const dFlt = ctx.createBiquadFilter(); dFlt.type = 'lowpass'; dFlt.frequency.value = 2100;
    const dOut = ctx.createGain(); dOut.gain.value = 0.5;
    delay.connect(dFlt); dFlt.connect(fb); fb.connect(delay); dFlt.connect(dOut); dOut.connect(music);

    // Bus dos pads com deriva lenta de filtro.
    const padBus = ctx.createBiquadFilter();
    padBus.type = 'lowpass'; padBus.frequency.value = 520; padBus.Q.value = 0.7;
    const padLfo = ctx.createOscillator(); padLfo.type = 'sine'; padLfo.frequency.value = 0.06;
    const padLfoG = ctx.createGain(); padLfoG.gain.value = 85;
    padLfo.connect(padLfoG); padLfoG.connect(padBus.frequency);
    padBus.connect(music); padBus.connect(delay);
    padLfo.start(); oscilsRef.current.push(padLfo);

    // Piano: parciais com decaimento e um clique de martelo.
    const pianoNote = (m: number, t: number, vel: number) => {
      const f = midiHz(m);
      const dur = 2.4;
      const out = ctx.createGain();
      out.gain.setValueAtTime(vel, t);
      out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      ([[1, 1], [2, 0.32], [3, 0.12], [4.16, 0.05]] as [number, number][]).forEach(([mult, amp], i) => {
        const o = ctx.createOscillator();
        o.type = 'sine'; o.frequency.value = f * mult; o.detune.value = i % 2 ? 3 : -3;
        const g = ctx.createGain(); g.gain.value = amp;
        o.connect(g); g.connect(out);
        o.start(t); o.stop(t + dur + 0.05);
        o.onended = () => { o.disconnect(); g.disconnect(); };
      });
      noise(ctx, out, t, { dur: 0.012, peak: 0.22, filter: 'highpass', freq: 1200 });
      out.connect(music); out.connect(delay);
    };

    // Strings: duas serras desafinadas com vibrato lento e entrada suave.
    const stringNote = (m: number, t: number, dur: number) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(m); o.detune.value = -7;
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = midiHz(m); o2.detune.value = 7;
      const vib = ctx.createOscillator(); vib.type = 'sine'; vib.frequency.value = 4.5;
      const vibG = ctx.createGain(); vibG.gain.value = 4;
      vib.connect(vibG); vibG.connect(o.detune); vibG.connect(o2.detune);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 950;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.038, t + 1.6);
      g.gain.setValueAtTime(0.038, t + Math.max(1.8, dur - 1.4));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(f); o2.connect(f); f.connect(g);
      g.connect(music); g.connect(delay);
      o.start(t); o2.start(t); vib.start(t);
      o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1); vib.stop(t + dur + 0.1);
      o.onended = () => { o.disconnect(); o2.disconnect(); vib.disconnect(); vibG.disconnect(); f.disconnect(); g.disconnect(); };
    };

    // Pads: serra + triângulo, entrada muito lenta.
    const padNote = (m: number, t: number, dur: number) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(m); o.detune.value = -5;
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = midiHz(m); o2.detune.value = 5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.042, t + 1.9);
      g.gain.setValueAtTime(0.042, t + Math.max(2.1, dur - 1.6));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g); o2.connect(g); g.connect(padBus);
      o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
      o.onended = () => { o.disconnect(); o2.disconnect(); g.disconnect(); };
    };

    // Cifra em dó menor: Cm9 → Abmaj7 → Ebmaj7 → Bbmaj7.
    // Cada segmento tem 16 colcheias (2 compassos).
    const SEGS = [
      { bass: 36, arp: [60, 63, 67, 70, 74, 70, 67, 63], strings: [63, 67, 70], pads: [48, 55, 58] },
      { bass: 44, arp: [56, 60, 63, 67, 72, 67, 63, 60], strings: [63, 68, 72], pads: [44, 51, 60] },
      { bass: 39, arp: [63, 67, 70, 74, 75, 74, 70, 67], strings: [63, 67, 70], pads: [51, 58, 62] },
      { bass: 46, arp: [58, 62, 65, 70, 74, 70, 65, 62], strings: [62, 65, 70], pads: [46, 53, 58] },
    ];

    // Máscara de ritmo do piano (16 colcheias): toca, respira, toca, respira.
    const MASK = [1, 1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0];
    const VELS = [1, 0.6, 0.78, 0.56, 0.88, 0.58, 0, 0, 0.82, 0.54, 0.76, 0.58, 0.9, 0.6, 0, 0];

    let step = 0;
    let nextTime = ctx.currentTime + 0.1;

    const scheduleStep = (s: number, t: number) => {
      const seg = SEGS[Math.floor(s / 16) % 4];
      const inSeg = s % 16;

      if (inSeg === 0) {
        seg.strings.forEach(v => stringNote(v, t, STEP * 15.5));
        seg.pads.forEach(v => padNote(v, t, STEP * 15.5));
        padNote(seg.bass, t, STEP * 15.5);
      }

      if (MASK[inSeg]) {
        let played = 0;
        for (let i = 0; i <= inSeg; i++) played += MASK[i];
        pianoNote(seg.arp[(played - 1) % 8], t, 0.13 * VELS[inSeg]);
      }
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
