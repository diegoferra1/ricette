import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@supabase/supabase-js';
import {
  buildAuthRedirectUrl,
  checkSupabaseOAuthProviderEnabled,
  classifyOAuthError,
  OAuthSignInError,
  parseAuthCallbackError,
  stripAuthCallbackErrorFromUrl,
  type OAuthErrorReason,
  type OAuthProvider,
} from '../lib/oauth';
import {
  clearOfflineCacheForUser,
  hasOfflineSnapshot,
} from '../lib/offlineCache';
import { clearSignedPhotoUrlCache } from '../lib/photoStorage';
import {
  isSupabaseConfigured,
  supabase,
  supabasePublicConfig,
} from '../lib/supabase';
import {
  AuthContext,
  type AuthMode,
  type OfflineSessionUser,
} from './authContextValue';

const DEMO_SESSION_KEY = 'ricette_demo_session';
const LAST_USER_STORAGE_KEY = 'ricette_last_user_v1';

const INITIAL_OAUTH_CALLBACK_ERROR: OAuthErrorReason | null = (() => {
  if (typeof window === 'undefined') return null;
  const parsed = parseAuthCallbackError(
    window.location.search,
    window.location.hash,
  );
  return parsed ? classifyOAuthError(parsed) : null;
})();

function extractUserDisplayName(user: User): string | null {
  const metadata = user.user_metadata as Record<string, unknown> | undefined;
  if (!metadata) return null;
  const raw =
    typeof metadata.full_name === 'string'
      ? metadata.full_name
      : typeof metadata.name === 'string'
        ? metadata.name
        : null;
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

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
    const rawDisplayName = (parsed as { displayName?: unknown }).displayName;
    const displayName =
      typeof rawDisplayName === 'string' && rawDisplayName.trim().length > 0
        ? rawDisplayName.trim()
        : null;
    return { id, email, displayName };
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
  const [oauthCallbackError, setOAuthCallbackError] =
    useState<OAuthErrorReason | null>(() => INITIAL_OAUTH_CALLBACK_ERROR);
  const [loading, setLoading] = useState<boolean>(() =>
    Boolean(supabase) && !readDemoSessionFlag(),
  );

  const activeUserIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeUserIdRef.current = user?.id ?? offlineSession?.id ?? null;
  }, [user, offlineSession]);

  const clearOAuthCallbackError = useCallback(() => {
    setOAuthCallbackError(null);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const cleanedUrl = stripAuthCallbackErrorFromUrl(window.location.href);
    if (cleanedUrl !== null) {
      try {
        window.history.replaceState(window.history.state, '', cleanedUrl);
      } catch {
        // Ignore history restrictions
      }
    }
  }, []);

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
            displayName: extractUserDisplayName(sessionUser),
          });
          setOAuthCallbackError(null);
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
          displayName: extractUserDisplayName(sessionUser),
        });
        setOAuthCallbackError(null);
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
            displayName: extractUserDisplayName(sessionUser),
          });
          setOAuthCallbackError(null);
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
        displayName: extractUserDisplayName(data.user),
      });
    }
    setOAuthCallbackError(null);
    setOfflineSession(null);
    writeDemoSessionFlag(false);
    setDemoActive(false);
  }

  async function signInWithOAuth(provider: OAuthProvider): Promise<void> {
    if (!supabase) {
      throw new OAuthSignInError({
        kind: 'generic',
        message: 'Supabase is not configured.',
      });
    }
    if (isBrowserOffline()) {
      throw new OAuthSignInError({ kind: 'offline' });
    }

    setOAuthCallbackError(null);

    if (supabasePublicConfig) {
      const enabled = await checkSupabaseOAuthProviderEnabled(
        supabasePublicConfig.url,
        supabasePublicConfig.anonKey,
        provider,
      );
      if (enabled === false) {
        throw new OAuthSignInError({ kind: 'provider_disabled' });
      }
    }

    const redirectTo =
      typeof window !== 'undefined'
        ? buildAuthRedirectUrl(window.location.origin, import.meta.env.BASE_URL)
        : undefined;

    writeDemoSessionFlag(false);
    setDemoActive(false);

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        ...(redirectTo ? { redirectTo } : {}),
        ...(provider === 'google'
          ? { queryParams: { prompt: 'select_account' } }
          : {}),
      },
    });

    if (error) {
      throw new OAuthSignInError(classifyOAuthError(error.message));
    }
    if (!data?.url) {
      throw new OAuthSignInError({ kind: 'generic', message: null });
    }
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
        ? buildAuthRedirectUrl(window.location.origin, import.meta.env.BASE_URL)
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
        displayName: extractUserDisplayName(data.session.user),
      });
    }
    setOAuthCallbackError(null);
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
    setOAuthCallbackError(null);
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
        oauthCallbackError,
        clearOAuthCallbackError,
        signIn,
        signInWithOAuth,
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
