import { useEffect, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { clearSignedPhotoUrlCache } from '../lib/photoStorage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { AuthContext, type AuthMode } from './authContextValue';

const DEMO_SESSION_KEY = 'ricette_demo_session';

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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [demoActive, setDemoActive] = useState<boolean>(() =>
    readDemoSessionFlag(),
  );
  const [loading, setLoading] = useState<boolean>(() =>
    Boolean(supabase) && !readDemoSessionFlag(),
  );

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let cancelled = false;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        setUser(data.session?.user ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setUser(null);
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        clearSignedPhotoUrlCache();
      }
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const mode: AuthMode = loading
    ? 'loading'
    : user
      ? 'supabase'
      : demoActive
        ? 'demo'
        : 'unauthenticated';

  async function signIn(email: string, password: string): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw new Error(error.message);
    }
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
    writeDemoSessionFlag(false);
    setDemoActive(false);
    return {
      needsEmailConfirmation: !data.session,
    };
  }

  async function signOut(): Promise<void> {
    clearSignedPhotoUrlCache();
    writeDemoSessionFlag(false);
    setDemoActive(false);
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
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
