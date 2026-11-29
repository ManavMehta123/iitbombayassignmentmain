import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "./api";

/**
 * Fetches on mount and then every `intervalMs` while the tab is visible.
 * Results of requests that started before a newer result was applied are discarded,
 * so a slow poll can never overwrite fresher data (e.g. the response to a user's own action).
 */
export function usePolling<T>(fetcher: (signal: AbortSignal) => Promise<T>, intervalMs: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const applied = useRef(0);
  const started = useRef(0);

  const refresh = useCallback(async () => {
    const ticket = ++started.current;
    const controller = new AbortController();
    try {
      const result = await fetcherRef.current(controller.signal);
      if (ticket > applied.current) {
        applied.current = ticket;
        setData(result);
      }
      setError(null);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError(e instanceof ApiError ? e.message : "Unexpected error while loading data.");
    }
  }, []);

  const applyData = useCallback((next: T) => {
    applied.current = ++started.current;
    setData(next);
    setError(null);
  }, []);

  useEffect(() => {
    refresh();
    const tick = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = window.setInterval(tick, intervalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh, intervalMs]);

  return { data, error, refresh, applyData };
}
