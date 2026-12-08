import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  clearOfflineCacheForUser,
  hasOfflineSnapshot,
} from '../lib/offlineCache';
import { clearSignedPhotoUrlCache } from '../lib/photoStorage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  AuthContext,
  type AuthMode,
  type OfflineSessionUser,
} from './authContextValue';

const DEMO_SESSION_KEY = 'ricette_demo_session';
const LAST_USER_STORAGE_KEY = 'ricette_last_user_v1';

function readDemoSessionFlag(): boolean {
  try {
    return sessionStorage.getItem(DEMO_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDemoSessionFlag(active: boolean): void {
  try {
    if (active) {
      sessionStorage.setItem(DEMO_SESSION_KEY, '1');
    } else {
      sessionStorage.removeItem(DEMO_SESSION_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

function readLastUser(): OfflineSessionUser | null {
  try {
    const raw = localStorage.getItem(LAST_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof (parsed as { id?: unknown }).id !== 'string'
    ) {
      return null;
    }
    const id = (parsed as { id: string }).id.trim();
    if (!id) return null;
    const email =
      typeof (parsed as { email?: unknown }).email === 'string'
        ? (parsed as { email: string }).email
        : null;
    return { id, email };
  } catch {
    return null;
  }
}

function writeLastUser(lastUser: OfflineSessionUser | null): void {
  try {
    if (lastUser) {
      localStorage.setItem(LAST_USER_STORAGE_KEY, JSON.stringify(lastUser));
    } else {
      localStorage.removeItem(LAST_USER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [offlineSession, setOfflineSession] =
    useState<OfflineSessionUser | null>(null);
  const [demoActive, setDemoActive] = useState<boolean>(() =>
    readDemoSessionFlag(),
  );
  const [loading, setLoading] = useState<boolean>(() =>
    Boolean(supabase) && !readDemoSessionFlag(),
  );

  const activeUserIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeUserIdRef.current = user?.id ?? offlineSession?.id ?? null;
  }, [user, offlineSession]);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let cancelled = false;

    async function fallbackToOfflineIfCached(): Promise<void> {
      if (!isBrowserOffline()) {
        if (!cancelled) {
          setOfflineSession(null);
          setUser(null);
          setLoading(false);
        }
        return;
      }

      const lastUser = readLastUser();
      if (lastUser && (await hasOfflineSnapshot(lastUser.id))) {
        if (!cancelled) {
          setOfflineSession(lastUser);
          setUser(null);
          setLoading(false);
        }
        return;
      }

      if (!cancelled) {
        setOfflineSession(null);
        setUser(null);
        setLoading(false);
      }
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        const sessionUser = data.session?.user ?? null;
        if (sessionUser) {
          writeLastUser({
            id: sessionUser.id,
            email: sessionUser.email ?? null,
          });
          setOfflineSession(null);
          setUser(sessionUser);
          setLoading(false);
          return;
        }
        void fallbackToOfflineIfCached();
      })
      .catch(() => {
        if (cancelled) return;
        void fallbackToOfflineIfCached();
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const sessionUser = session?.user ?? null;
      if (sessionUser) {
        writeLastUser({
          id: sessionUser.id,
          email: sessionUser.email ?? null,
        });
        setOfflineSession(null);
        setUser(sessionUser);
        setLoading(false);
        return;
      }

      if (event === 'SIGNED_OUT') {
        clearSignedPhotoUrlCache();
        if (!isBrowserOffline()) {
          const prevUserId = activeUserIdRef.current ?? readLastUser()?.id;
          writeLastUser(null);
          setOfflineSession(null);
          if (prevUserId) {
            void clearOfflineCacheForUser(prevUserId);
          }
          setUser(null);
          setLoading(false);
        } else {
          void fallbackToOfflineIfCached();
        }
        return;
      }

      setUser(null);
      setLoading(false);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !offlineSession || typeof window === 'undefined') {
      return;
    }

    const client = supabase;
    let cancelled = false;

    async function tryUpgradeSession() {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      try {
        const { data } = await client.auth.getSession();
        if (cancelled) return;
        const sessionUser = data.session?.user ?? null;
        if (sessionUser) {
          writeLastUser({
            id: sessionUser.id,
            email: sessionUser.email ?? null,
          });
          setOfflineSession(null);
          setUser(sessionUser);
        } else {
          writeLastUser(null);
          setOfflineSession(null);
          setUser(null);
        }
      } catch {
        // Stay in offline cached view if network check fails
      }
    }

    window.addEventListener('online', tryUpgradeSession);
    return () => {
      cancelled = true;
      window.removeEventListener('online', tryUpgradeSession);
    };
  }, [offlineSession]);

  const mode: AuthMode = loading
    ? 'loading'
    : user || offlineSession
      ? 'supabase'
      : demoActive
        ? 'demo'
        : 'unauthenticated';

  async function signIn(email: string, password: string): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw new Error(error.message);
    }
    if (data.user) {
      writeLastUser({
        id: data.user.id,
        email: data.user.email ?? null,
      });
    }
    setOfflineSession(null);
    writeDemoSessionFlag(false);
    setDemoActive(false);
  }

  async function signUp(
    email: string,
    password: string,
  ): Promise<{ needsEmailConfirmation: boolean }> {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }
    const emailRedirectTo =
      typeof window !== 'undefined'
        ? new URL(import.meta.env.BASE_URL, window.location.origin).href
        : undefined;
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      ...(emailRedirectTo ? { options: { emailRedirectTo } } : {}),
    });
    if (error) {
      throw new Error(error.message);
    }
    if (data.session?.user) {
      writeLastUser({
        id: data.session.user.id,
        email: data.session.user.email ?? null,
      });
    }
    setOfflineSession(null);
    writeDemoSessionFlag(false);
    setDemoActive(false);
    return {
      needsEmailConfirmation: !data.session,
    };
  }

  async function signOut(): Promise<void> {
    const uid =
      user?.id ?? offlineSession?.id ?? readLastUser()?.id ?? null;
    clearSignedPhotoUrlCache();
    writeDemoSessionFlag(false);
    writeLastUser(null);
    setDemoActive(false);
    setOfflineSession(null);
    setUser(null);
    if (uid) {
      void clearOfflineCacheForUser(uid);
    }
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore network errors while signing out offline
      }
    }
  }

  function enterDemoMode(): void {
    writeDemoSessionFlag(true);
    setDemoActive(true);
  }

  function exitDemoMode(): void {
    writeDemoSessionFlag(false);
    setDemoActive(false);
  }

  return (
    <AuthContext.Provider
      value={{
        mode,
        user,
        offlineSession,
        isSupabaseConfigured,
        signIn,
        signUp,
        signOut,
        enterDemoMode,
        exitDemoMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
