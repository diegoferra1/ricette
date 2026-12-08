import { useCallback, useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
  addEventListener?(type: 'release', listener: () => void): void;
  removeEventListener?(type: 'release', listener: () => void): void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request(type: 'screen'): Promise<WakeLockSentinelLike>;
  };
}

export interface UseWakeLockResult {
  supported: boolean;
  active: boolean;
  desired: boolean;
  error: string | null;
  toggle: () => Promise<void>;
  request: () => Promise<void>;
  release: () => Promise<void>;
}

function getWakeLockApi() {
  if (typeof navigator === 'undefined') return undefined;
  const nav = navigator as unknown as NavigatorWithWakeLock;
  return nav.wakeLock && typeof nav.wakeLock.request === 'function'
    ? nav.wakeLock
    : undefined;
}

export function useWakeLock(options?: {
  autoEnable?: boolean;
}): UseWakeLockResult {
  const autoEnable = options?.autoEnable ?? false;
  const supported = Boolean(getWakeLockApi());

  const [desired, setDesired] = useState<boolean>(autoEnable && supported);
  const [active, setActive] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const desiredRef = useRef<boolean>(desired);

  useEffect(() => {
    desiredRef.current = desired;
  }, [desired]);

  const request = useCallback(async () => {
    const api = getWakeLockApi();
    setDesired(true);
    desiredRef.current = true;
    if (!api) {
      setActive(false);
      return;
    }
    if (sentinelRef.current && !sentinelRef.current.released) {
      setActive(true);
      setError(null);
      return;
    }
    try {
      const sentinel = await api.request('screen');
      if (!desiredRef.current) {
        await sentinel.release().catch(() => undefined);
        return;
      }
      sentinel.addEventListener?.('release', () => {
        if (sentinelRef.current === sentinel) {
          sentinelRef.current = null;
        }
        setActive(false);
      });
      sentinelRef.current = sentinel;
      setActive(!sentinel.released);
      setError(null);
    } catch (err) {
      setActive(false);
      setError(
        err instanceof Error
          ? err.message
          : 'Could not keep the screen awake on this device.',
      );
    }
  }, []);

  const release = useCallback(async () => {
    setDesired(false);
    desiredRef.current = false;
    setError(null);
    const current = sentinelRef.current;
    sentinelRef.current = null;
    setActive(false);
    if (current && !current.released) {
      try {
        await current.release();
      } catch {
        // Ignore release errors when tab is inactive
      }
    }
  }, []);

  const toggle = useCallback(async () => {
    if (desiredRef.current) {
      await release();
    } else {
      await request();
    }
  }, [release, request]);

  useEffect(() => {
    if (!supported || !desired) {
      return;
    }

    const api = getWakeLockApi();
    if (!api) return;

    let cancelled = false;

    async function acquireInEffect() {
      if (!api || (sentinelRef.current && !sentinelRef.current.released)) {
        return;
      }
      try {
        const sentinel = await api.request('screen');
        if (cancelled || !desiredRef.current) {
          await sentinel.release().catch(() => undefined);
          return;
        }
        sentinel.addEventListener?.('release', () => {
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null;
          }
          setActive(false);
        });
        sentinelRef.current = sentinel;
        setActive(!sentinel.released);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setActive(false);
        setError(
          err instanceof Error
            ? err.message
            : 'Could not keep the screen awake on this device.',
        );
      }
    }

    void acquireInEffect();

    function handleVisibilityChange() {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        desiredRef.current
      ) {
        void acquireInEffect();
      }
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      cancelled = true;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      const current = sentinelRef.current;
      sentinelRef.current = null;
      if (current && !current.released) {
        void current.release().catch(() => undefined);
      }
    };
  }, [supported, desired]);

  return {
    supported,
    active,
    desired,
    error,
    toggle,
    request,
    release,
  };
}
