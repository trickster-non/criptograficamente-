import { useCallback, useEffect, useRef, useState } from 'react';

export function useGameAudio() {
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(55);
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const sfxRef = useRef<GainNode | null>(null);
  const oscilsRef = useRef<OscillatorNode[]>([]);
  const intvsRef = useRef<number[]>([]);
  const startedRef = useRef(false);
  const stepAltRef = useRef(false);

  const isMutedRef = useRef(isMuted);
  const volRef = useRef(volume);
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted]);
  useEffect(() => { volRef.current = volume; }, [volume]);

  const targetGain = () => isMutedRef.current || volRef.current === 0
    ? 0.0001 : 0.025 + (volRef.current / 100) * 0.12;

  const getCtx = useCallback(async () => {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!ctxRef.current || ctxRef.current.state === 'closed') {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = targetGain();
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

  useEffect(() => {
    const ctx = ctxRef.current;
    const g = masterRef.current;
    if (!ctx || !g) return;
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setTargetAtTime(targetGain(), ctx.currentTime, 0.12);
  }, [isMuted, volume]);

  useEffect(() => () => {
    intvsRef.current.forEach(clearInterval);
    oscilsRef.current.forEach(o => { try { o.stop(); } catch { /* Already stopped. */ } });
    if (ctxRef.current && ctxRef.current.state !== 'closed') {
      void ctxRef.current.close().catch(() => undefined);
    }
  }, []);

  const playTone = useCallback(async (
    freq = 400, type: OscillatorType = 'sine',
    dur = 0.1, peak = 0.05, attack = 0.008,
  ) => {
    const ctx = await getCtx();
    const m = sfxRef.current;
    if (!ctx || !m) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(peak, ctx.currentTime + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g); g.connect(m);
    o.start(); o.stop(ctx.currentTime + dur + 0.05);
    o.onended = () => { o.disconnect(); g.disconnect(); };
  }, [getCtx]);

  const playStep = useCallback(async () => {
    const ctx = await getCtx();
    const m = sfxRef.current;
    if (!ctx || !m) return;
    stepAltRef.current = !stepAltRef.current;
    const alt = stepAltRef.current ? 1 : -1;
    const t = ctx.currentTime;

    const len = Math.floor(ctx.sampleRate * 0.09);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = 1 - i / len;
      data[i] = (Math.random() * 2 - 1) * env * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 500 + alt * 90 + Math.random() * 60;
    bp.Q.value = 1.1;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.22, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(bp); bp.connect(ng); ng.connect(m);
    src.start(t);
    src.onended = () => { src.disconnect(); bp.disconnect(); ng.disconnect(); };

    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(130 + alt * 12, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.08);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(g); g.connect(m);
    o.start(t); o.stop(t + 0.12);
    o.onended = () => { o.disconnect(); g.disconnect(); };
  }, [getCtx]);

  const playChestOpen = useCallback(async () => {
    const ctx = await getCtx();
    const m = sfxRef.current;
    if (!ctx || !m) return;
    const t0 = ctx.currentTime;

    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(1400, t0);
    click.frequency.exponentialRampToValueAtTime(700, t0 + 0.05);
    cg.gain.setValueAtTime(0.12, t0);
    cg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.07);
    click.connect(cg); cg.connect(m);
    click.start(t0); click.stop(t0 + 0.09);
    click.onended = () => { click.disconnect(); cg.disconnect(); };

    const creak = ctx.createOscillator();
    const creakG = ctx.createGain();
    const creakF = ctx.createBiquadFilter();
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(140, t0 + 0.08);
    creak.frequency.linearRampToValueAtTime(260, t0 + 0.45);
    creak.frequency.linearRampToValueAtTime(190, t0 + 0.6);
    creakF.type = 'lowpass';
    creakF.frequency.value = 900;
    creakG.gain.setValueAtTime(0.0001, t0 + 0.08);
    creakG.gain.linearRampToValueAtTime(0.06, t0 + 0.2);
    creakG.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.65);
    creak.connect(creakF); creakF.connect(creakG); creakG.connect(m);
    creak.start(t0 + 0.08); creak.stop(t0 + 0.7);
    creak.onended = () => { creak.disconnect(); creakF.disconnect(); creakG.disconnect(); };

    const thud = ctx.createOscillator();
    const thudG = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(180, t0 + 0.5);
    thud.frequency.exponentialRampToValueAtTime(70, t0 + 0.62);
    thudG.gain.setValueAtTime(0.14, t0 + 0.5);
    thudG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.66);
    thud.connect(thudG); thudG.connect(m);
    thud.start(t0 + 0.5); thud.stop(t0 + 0.7);
    thud.onended = () => { thud.disconnect(); thudG.disconnect(); };

    [523, 659, 784, 1046].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const tt = t0 + 0.55 + i * 0.09;
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.linearRampToValueAtTime(0.08, tt + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.35);
      o.connect(g); g.connect(m);
      o.start(tt); o.stop(tt + 0.4);
      o.onended = () => { o.disconnect(); g.disconnect(); };
    });
  }, [getCtx]);

  const playChestClose = useCallback(async () => {
    const ctx = await getCtx();
    const m = sfxRef.current;
    if (!ctx || !m) return;
    const t0 = ctx.currentTime;

    const slam = ctx.createOscillator();
    const sg = ctx.createGain();
    slam.type = 'sine';
    slam.frequency.setValueAtTime(220, t0);
    slam.frequency.exponentialRampToValueAtTime(60, t0 + 0.12);
    sg.gain.setValueAtTime(0.2, t0);
    sg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
    slam.connect(sg); sg.connect(m);
    slam.start(t0); slam.stop(t0 + 0.2);
    slam.onended = () => { slam.disconnect(); sg.disconnect(); };

    const len = Math.floor(ctx.sampleRate * 0.06);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 800;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.18, t0);
    ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.08);
    src.connect(lp); lp.connect(ng); ng.connect(m);
    src.start(t0);
    src.onended = () => { src.disconnect(); lp.disconnect(); ng.disconnect(); };

    const lock = ctx.createOscillator();
    const lg = ctx.createGain();
    const lt = t0 + 0.18;
    lock.type = 'square';
    lock.frequency.setValueAtTime(900, lt);
    lock.frequency.exponentialRampToValueAtTime(450, lt + 0.05);
    lg.gain.setValueAtTime(0.09, lt);
    lg.gain.exponentialRampToValueAtTime(0.001, lt + 0.08);
    lock.connect(lg); lg.connect(m);
    lock.start(lt); lock.stop(lt + 0.1);
    lock.onended = () => { lock.disconnect(); lg.disconnect(); };
  }, [getCtx]);

  const playClick = useCallback(() => {
    void playTone(520, 'square', 0.06, 0.035, 0.004);
  }, [playTone]);

  const startAmbient = useCallback(async () => {
    if (startedRef.current) return;
    const ctx = await getCtx();
    const m = masterRef.current;
    if (!ctx || !m || startedRef.current) return;
    startedRef.current = true;

    const dFlt = ctx.createBiquadFilter();
    dFlt.type = 'lowpass'; dFlt.frequency.value = 300; dFlt.Q.value = 0.8;
    const dGain = ctx.createGain(); dGain.gain.value = 0.25;
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    lfo.type = 'sine'; lfo.frequency.value = 0.07; lfoG.gain.value = 0.03;
    lfo.connect(lfoG); lfoG.connect(dGain.gain);
    dFlt.connect(dGain); dGain.connect(m);

    ([
      { f: 55, t: 'triangle' as OscillatorType, v: 0.04 },
      { f: 82.4, t: 'sine' as OscillatorType, v: 0.022 },
      { f: 110, t: 'sawtooth' as OscillatorType, v: 0.008 },
    ]).forEach(({ f, t, v }) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = t; o.frequency.value = f; g.gain.value = v;
      o.connect(g); g.connect(dFlt); o.start();
      oscilsRef.current.push(o);
    });
    lfo.start(); oscilsRef.current.push(lfo);

    const stinger = async () => {
      const c = await getCtx();
      const mg = masterRef.current;
      if (!c || !mg) return;
      const freqs = [196, 220, 247, 262];
      const f0 = freqs[Math.floor(Math.random() * freqs.length)];
      const o = c.createOscillator();
      const flt = c.createBiquadFilter();
      const g = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f0, c.currentTime);
      o.frequency.linearRampToValueAtTime(f0 * 1.3, c.currentTime + 2.0);
      flt.type = 'bandpass'; flt.frequency.value = 700; flt.Q.value = 3;
      g.gain.setValueAtTime(0.0001, c.currentTime);
      g.gain.linearRampToValueAtTime(0.028, c.currentTime + 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 3.0);
      o.connect(flt); flt.connect(g); g.connect(mg);
      o.start(); o.stop(c.currentTime + 3.1);
      o.onended = () => { o.disconnect(); flt.disconnect(); g.disconnect(); };
    };

    void stinger();
    intvsRef.current.push(window.setInterval(() => void stinger(), 7000));
  }, [getCtx]);

  return { isMuted, setIsMuted, volume, setVolume, playStep, playChestOpen, playChestClose, playClick, startAmbient };
}