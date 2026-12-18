import { useCallback, useEffect, useRef, useState } from 'react';
import type { FarrachClient } from './supabase';
import { humanError } from './supabase';

/** Carga asíncrona con estado de carga, error y recarga (pull-to-refresh). */
export function useLoader<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);

  const run = useCallback(async (mode: 'load' | 'refresh' | 'silent') => {
    const id = ++seq.current;
    if (mode === 'load') setLoading(true);
    if (mode === 'refresh') setRefreshing(true);
    try {
      const r = await fnRef.current();
      if (id === seq.current) { setData(r); setError(null); }
    } catch (e) {
      if (id === seq.current) setError(humanError(e));
    } finally {
      if (id === seq.current) { setLoading(false); setRefreshing(false); }
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void run('load'); }, deps);

  return {
    data, error, loading, refreshing, setData,
    refresh: useCallback(() => run('refresh'), [run]),
    reload: useCallback(() => run('silent'), [run]),
  };
}

/**
 * Sincronización en tiempo real: cuando cambian las tablas indicadas
 * (p. ej. el entrenador asigna una rutina) se ejecuta `onChange`.
 * RLS se aplica también a los eventos de Realtime.
 */
export function useRealtime(
  client: FarrachClient | null,
  channel: string,
  tables: { table: string; filter?: string }[],
  onChange: () => void,
  enabled = true,
) {
  const cb = useRef(onChange);
  cb.current = onChange;
  const key = tables.map((t) => `${t.table}:${t.filter ?? ''}`).join('|');
  useEffect(() => {
    if (!client || !enabled) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const debounced = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => cb.current(), 400);
    };
    const ch = client.channel(`${channel}-${Math.random().toString(36).slice(2, 8)}`);
    for (const t of tables) {
      ch.on('postgres_changes' as never, { event: '*', schema: 'public', table: t.table, filter: t.filter } as never, debounced);
    }
    ch.subscribe();
    return () => {
      if (timer) clearTimeout(timer);
      void client.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, channel, key, enabled]);
}
