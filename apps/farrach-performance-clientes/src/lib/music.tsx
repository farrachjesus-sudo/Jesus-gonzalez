import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

/**
 * Música cinematográfica ORIGINAL de FARRACH PERFORMANCE.
 * Las pistas actuales son provisionales (generadas por tools/generate-audio.mjs).
 * Para incorporar las composiciones definitivas, sustituye los archivos de
 * assets/audio manteniendo el nombre, o añade nuevas entradas a TRACKS.
 */
export type MusicMode = 'preparacion' | 'entrenamiento' | 'finalizacion';
export type CueKind = 'corto' | 'largo' | 'fin';

export const TRACKS = [
  { id: 'preparacion', title: 'Concentración', mode: 'preparacion' as MusicMode, source: require('../../assets/audio/preparacion.wav') },
  { id: 'entrenamiento', title: 'Golpe a golpe', mode: 'entrenamiento' as MusicMode, source: require('../../assets/audio/entrenamiento.wav') },
  { id: 'finalizacion', title: 'Último asalto', mode: 'finalizacion' as MusicMode, source: require('../../assets/audio/finalizacion.wav') },
] as const;
export type TrackId = (typeof TRACKS)[number]['id'];

const CUES: Record<CueKind, number> = {
  corto: require('../../assets/audio/aviso-corto.wav'),
  largo: require('../../assets/audio/aviso-largo.wav'),
  fin: require('../../assets/audio/aviso-fin.wav'),
};

export type MusicPrefs = {
  enabled: boolean;
  cues: boolean;
  volume: number; // 0..1
  trackFor: Record<MusicMode, TrackId>;
};
const DEFAULT_PREFS: MusicPrefs = {
  enabled: true, cues: true, volume: 0.7,
  trackFor: { preparacion: 'preparacion', entrenamiento: 'entrenamiento', finalizacion: 'finalizacion' },
};
const KEY = 'farrach.music.prefs.v1';

type MusicCtx = {
  prefs: MusicPrefs;
  setPrefs: (p: Partial<MusicPrefs>) => void;
  mode: MusicMode | null;
  playing: boolean;
  play: (mode: MusicMode) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  cue: (k: CueKind) => void;
  preview: (id: TrackId) => void;
};
const Ctx = createContext<MusicCtx | null>(null);

export function MusicProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefsState] = useState<MusicPrefs>(DEFAULT_PREFS);
  const [mode, setMode] = useState<MusicMode | null>(null);
  const [playing, setPlaying] = useState(false);
  const music = useRef<AudioPlayer | null>(null);
  const cues = useRef<Partial<Record<CueKind, AudioPlayer>>>({});
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const duckTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (!raw) return;
      try {
        const p = JSON.parse(raw) as Partial<MusicPrefs>;
        setPrefsState({ ...DEFAULT_PREFS, ...p, trackFor: { ...DEFAULT_PREFS.trackFor, ...p.trackFor } });
      } catch { /* preferencias corruptas: se usan las de fábrica */ }
    });
    // La música baja el volumen de otras apps y respeta llamadas (pérdida de foco de audio)
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers', shouldPlayInBackground: false }).catch(() => {});
    (Object.keys(CUES) as CueKind[]).forEach((k) => { cues.current[k] = createAudioPlayer(CUES[k]); });
    return () => {
      music.current?.remove();
      Object.values(cues.current).forEach((p) => p?.remove());
      if (duckTimer.current) clearTimeout(duckTimer.current);
    };
  }, []);

  const setPrefs = useCallback((p: Partial<MusicPrefs>) => {
    setPrefsState((old) => {
      const next = { ...old, ...p, trackFor: { ...old.trackFor, ...p.trackFor } };
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      if (music.current) music.current.volume = next.volume;
      if (!next.enabled && music.current) { music.current.pause(); setPlaying(false); }
      return next;
    });
  }, []);

  const load = useCallback((id: TrackId, loop: boolean) => {
    const t = TRACKS.find((x) => x.id === id) ?? TRACKS[1];
    if (!music.current) music.current = createAudioPlayer(t.source);
    else music.current.replace(t.source);
    music.current.loop = loop;
    music.current.volume = prefsRef.current.volume;
    return music.current;
  }, []);

  const play = useCallback((m: MusicMode) => {
    setMode(m);
    if (!prefsRef.current.enabled) return;
    const p = load(prefsRef.current.trackFor[m], m !== 'finalizacion');
    void p.seekTo(0);
    p.play();
    setPlaying(true);
  }, [load]);

  const pause = useCallback(() => { music.current?.pause(); setPlaying(false); }, []);
  const resume = useCallback(() => {
    if (!prefsRef.current.enabled || !music.current) return;
    music.current.play(); setPlaying(true);
  }, []);
  const stop = useCallback(() => { music.current?.pause(); setPlaying(false); setMode(null); }, []);

  /** Aviso del cronómetro: baja la música un momento para que se oiga con claridad. */
  const cue = useCallback((k: CueKind) => {
    if (!prefsRef.current.cues) return;
    const c = cues.current[k];
    if (!c) return;
    c.volume = 1;
    void c.seekTo(0);
    c.play();
    const m = music.current;
    if (m && prefsRef.current.enabled) {
      m.volume = prefsRef.current.volume * 0.3;
      if (duckTimer.current) clearTimeout(duckTimer.current);
      duckTimer.current = setTimeout(() => { if (music.current) music.current.volume = prefsRef.current.volume; }, k === 'corto' ? 450 : 1000);
    }
  }, []);

  const preview = useCallback((id: TrackId) => {
    const p = load(id, false);
    void p.seekTo(0);
    p.play();
    setPlaying(true);
    setMode(null);
  }, [load]);

  const value = useMemo(() => ({ prefs, setPrefs, mode, playing, play, pause, resume, stop, cue, preview }),
    [prefs, setPrefs, mode, playing, play, pause, resume, stop, cue, preview]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMusic() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useMusic fuera de MusicProvider');
  return v;
}
