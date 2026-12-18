#!/usr/bin/env node
/**
 * FARRACH PERFORMANCE · Generador de audio ORIGINAL
 *
 * Sintetiza desde cero (sin muestras ni melodías de terceros) las pistas
 * provisionales de la app y los avisos del cronómetro:
 *   - preparacion.wav     · concentración y anticipación (80 BPM)
 *   - entrenamiento.wav   · beat hip-hop cinematográfico (96 BPM)
 *   - finalizacion.wav    · cierre épico orquestal sintetizado (72 BPM)
 *   - aviso-corto.wav, aviso-largo.wav, aviso-fin.wav
 *
 * Son marcadores temporales de calidad básica, libres de derechos de
 * terceros. Sustitúyelos por las composiciones originales definitivas
 * (mismos nombres de archivo) cuando estén producidas y licenciadas.
 *
 * Uso: node tools/generate-audio.mjs <carpeta-destino>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SR = 22050;
const out = process.argv[2] ?? 'assets/audio';
mkdirSync(out, { recursive: true });

// Generador pseudoaleatorio determinista (archivos reproducibles)
let seed = 20261218;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const buf = (sec) => new Float32Array(Math.ceil(sec * SR));

function add(b, startS, fn, durS) {
  const s0 = Math.floor(startS * SR);
  const n = Math.floor(durS * SR);
  for (let i = 0; i < n && s0 + i < b.length; i++) b[s0 + i] += fn(i / SR, i);
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
const adsr = (t, dur, a, r) => Math.min(1, t / a) * Math.min(1, Math.max(0, (dur - t) / r));
const saw = (ph) => 2 * (ph - Math.floor(ph + 0.5));
const tri = (ph) => 1 - 4 * Math.abs(ph - Math.floor(ph + 0.5));

// ---- Instrumentos ---------------------------------------------------
function kick(b, at, gain = 1) {
  let ph = 0;
  add(b, at, (t) => {
    const f = 45 + 110 * Math.exp(-t * 30);
    ph += f / SR;
    return Math.sin(2 * Math.PI * ph) * env(t, 0.002, 0.22) * 0.95 * gain;
  }, 0.5);
}
function snare(b, at, gain = 1) {
  let lp = 0;
  add(b, at, (t) => {
    const n = rnd();
    lp += 0.45 * (n - lp);
    const body = Math.sin(2 * Math.PI * 190 * t) * env(t, 0.001, 0.06);
    return (lp * 0.55 * env(t, 0.001, 0.13) + body * 0.4) * gain;
  }, 0.35);
}
function hat(b, at, gain = 0.18, open = false) {
  let prev = 0;
  add(b, at, (t) => {
    const n = rnd();
    const hp = n - prev; prev = n; // paso alto simple
    return hp * env(t, 0.0005, open ? 0.09 : 0.025) * gain;
  }, open ? 0.3 : 0.08);
}
function boom(b, at, gain = 1) { // timbal cinematográfico
  let ph = 0; let lp = 0;
  add(b, at, (t) => {
    ph += (55 + 40 * Math.exp(-t * 8)) / SR;
    lp += 0.08 * (rnd() - lp);
    return (Math.sin(2 * Math.PI * ph) * 0.9 + lp * 0.5) * env(t, 0.003, 0.7) * gain;
  }, 2.2);
}
function bass(b, at, note, dur, gain = 0.5) {
  const f = midi(note); let lp = 0;
  add(b, at, (t) => {
    const x = saw(f * t) * 0.6 + Math.sin(2 * Math.PI * f * t) * 0.8;
    lp += 0.12 * (x - lp);
    return lp * adsr(t, dur, 0.01, 0.06) * gain;
  }, dur);
}
function pad(b, at, notes, dur, gain = 0.12, attack = 0.8) { // cuerdas sintéticas
  const voices = notes.flatMap((n) => [midi(n) * 0.997, midi(n) * 1.003]);
  let lp = 0;
  add(b, at, (t) => {
    let x = 0;
    for (const f of voices) x += saw(f * t + f * 0.01);
    lp += 0.06 * (x / voices.length - lp);
    const vib = 1 + 0.15 * Math.sin(2 * Math.PI * 5 * t);
    return lp * adsr(t, dur, attack, 0.6) * gain * 3 * vib;
  }, dur);
}
function brass(b, at, notes, dur, gain = 0.16) { // metales: diente de sierra con filtro que se abre
  let lp = 0;
  add(b, at, (t) => {
    let x = 0;
    for (const n of notes) x += saw(midi(n) * t);
    const cut = 0.05 + 0.35 * Math.min(1, t / 0.08);
    lp += cut * (x / notes.length - lp);
    return lp * adsr(t, dur, 0.03, 0.12) * gain * 2.2;
  }, dur);
}
function lead(b, at, note, dur, gain = 0.12) {
  const f = midi(note);
  add(b, at, (t) => tri(f * t * (1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t))) * adsr(t, dur, 0.04, 0.15) * gain, dur);
}

// ---- Mezcla y exportación ------------------------------------------
function master(b, fadeIn = 0.05, fadeOut = 0.05) {
  let peak = 0;
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * 1.2); // saturación suave
  for (const v of b) peak = Math.max(peak, Math.abs(v));
  const g = 0.89 / (peak || 1);
  const fi = fadeIn * SR, fo = fadeOut * SR;
  for (let i = 0; i < b.length; i++) {
    const a = Math.min(1, i / fi, (b.length - 1 - i) / fo);
    b[i] *= g * a;
  }
  return b;
}
function wav(name, b) {
  const data = Buffer.alloc(b.length * 2);
  for (let i = 0; i < b.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, b[i])) * 32767), i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  writeFileSync(join(out, name), Buffer.concat([h, data]));
  console.log(`  ${name}  ${(b.length / SR).toFixed(1)} s`);
}

// Progresión original en La menor: Am – F – C – G (I–VI–III–VII)
const PROG = [
  { root: 45, chord: [57, 60, 64] }, // Am
  { root: 41, chord: [53, 57, 60] }, // F
  { root: 48, chord: [55, 60, 64] }, // C
  { root: 43, chord: [55, 59, 62] }, // G
];

// 1) PREPARACIÓN — 80 BPM, 8 compases
{
  const bpm = 80, beat = 60 / bpm, bars = 8;
  const b = buf(bars * 4 * beat + 0.5);
  for (let bar = 0; bar < bars; bar++) {
    const p = PROG[bar % 4];
    const t0 = bar * 4 * beat;
    pad(b, t0, p.chord.map((n) => n - 12), 4 * beat + 0.4, 0.1, 1.5);
    bass(b, t0, p.root - 12, 4 * beat, 0.35);
    // latido
    kick(b, t0, 0.55); kick(b, t0 + beat * 0.5, 0.35);
    kick(b, t0 + 2 * beat, 0.55); kick(b, t0 + 2.5 * beat, 0.35);
    for (let i = 0; i < 8; i++) hat(b, t0 + i * beat / 2, i % 2 ? 0.06 : 0.1);
    if (bar >= 4) for (let i = 0; i < 4; i++) lead(b, t0 + i * beat, [69, 72, 71, 67][(bar + i) % 4], beat * 0.9, 0.05);
  }
  wav('preparacion.wav', master(b, 0.8, 0.3));
}

// 2) ENTRENAMIENTO — 96 BPM, 8 compases, boom-bap cinematográfico
{
  const bpm = 96, beat = 60 / bpm, bars = 8;
  const b = buf(bars * 4 * beat + 0.3);
  const bassline = [0, 0, 12, 0, 7, 0, 10, 12]; // patrón en semicorcheas agrupadas
  for (let bar = 0; bar < bars; bar++) {
    const p = PROG[bar % 4];
    const t0 = bar * 4 * beat;
    kick(b, t0); kick(b, t0 + 1.5 * beat, 0.8); kick(b, t0 + 2.5 * beat, 0.9);
    if (bar % 2 === 1) kick(b, t0 + 3.75 * beat, 0.6);
    snare(b, t0 + beat); snare(b, t0 + 3 * beat);
    for (let i = 0; i < 8; i++) hat(b, t0 + i * beat / 2 + (i % 2 ? 0.02 : 0), i % 2 ? 0.1 : 0.16, i === 7);
    for (let i = 0; i < 8; i++) bass(b, t0 + i * beat / 2, p.root - 12 + bassline[i], beat / 2 * 0.9, 0.42);
    brass(b, t0, p.chord, beat * 0.45, 0.2);
    brass(b, t0 + 2.75 * beat, p.chord, beat * 0.25, 0.12);
    pad(b, t0, p.chord, 4 * beat, 0.05, 0.3);
    if (bar === 3 || bar === 7) { boom(b, t0 + 3 * beat, 0.6); }
  }
  wav('entrenamiento.wav', master(b, 0.02, 0.02));
}

// 3) FINALIZACIÓN — 72 BPM, 6 compases, crescendo y acorde final mayor
{
  const bpm = 72, beat = 60 / bpm;
  const prog = [PROG[0], PROG[1], PROG[2], PROG[3], PROG[1], { root: 48, chord: [60, 64, 67, 72] }];
  const b = buf(prog.length * 4 * beat + 3);
  const melody = [64, 67, 69, 71, 72, 74, 76, 79];
  prog.forEach((p, bar) => {
    const t0 = bar * 4 * beat;
    const last = bar === prog.length - 1;
    boom(b, t0, 0.9); if (!last) boom(b, t0 + 2 * beat, 0.6);
    pad(b, t0, p.chord, (last ? 7 : 4) * beat, 0.1 + bar * 0.015, 0.4);
    bass(b, t0, p.root - 12, (last ? 6 : 4) * beat, 0.4);
    brass(b, t0, p.chord.map((n) => n + 12), last ? 5 * beat : beat * 1.5, 0.14 + bar * 0.01);
    if (!last) {
      lead(b, t0 + beat * 2, melody[bar], beat, 0.1);
      lead(b, t0 + beat * 3, melody[bar + 1], beat, 0.1);
      for (let i = 0; i < 4; i++) snare(b, t0 + 3 * beat + i * beat / 4, 0.25 + i * 0.1);
    } else {
      lead(b, t0, 79, 5 * beat, 0.12);
    }
  });
  wav('finalizacion.wav', master(b, 0.05, 1.5));
}

// 4) AVISOS DEL CRONÓMETRO — tonos limpios que destacan sobre la música
function beep(name, freqs, dur, gap = 0.08) {
  const b = buf(freqs.length * (dur + gap) + 0.05);
  freqs.forEach((f, i) => add(b, i * (dur + gap), (t) =>
    (Math.sin(2 * Math.PI * f * t) * 0.8 + Math.sin(4 * Math.PI * f * t) * 0.15) * adsr(t, dur, 0.004, 0.04), dur));
  wav(name, master(b, 0.002, 0.01));
}
beep('aviso-corto.wav', [880], 0.14);
beep('aviso-largo.wav', [1318.5], 0.55);
beep('aviso-fin.wav', [880, 1108.7, 1318.5], 0.22, 0.05);
