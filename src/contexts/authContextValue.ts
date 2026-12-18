import { createContext } from 'react';
import type { User } from '@supabase/supabase-js';
import type { OAuthErrorReason, OAuthProvider } from '../lib/oauth';

export type AuthMode = 'loading' | 'unauthenticated' | 'supabase' | 'demo';

export interface OfflineSessionUser {
  id: string;
  email: string | null;
  displayName?: string | null;
}

export interface AuthContextValue {
  mode: AuthMode;
  user: User | null;
  offlineSession: OfflineSessionUser | null;
  isSupabaseConfigured: boolean;
  oauthCallbackError: OAuthErrorReason | null;
  clearOAuthCallbackError: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithOAuth: (provider: OAuthProvider) => Promise<void>;
  signUp: (
    email: string,
    password: string,
  ) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
