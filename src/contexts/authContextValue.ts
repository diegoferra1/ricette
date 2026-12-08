import { createContext } from 'react';
import type { User } from '@supabase/supabase-js';

export type AuthMode = 'loading' | 'unauthenticated' | 'supabase' | 'demo';

export interface OfflineSessionUser {
  id: string;
  email: string | null;
}

export interface AuthContextValue {
  mode: AuthMode;
  user: User | null;
  offlineSession: OfflineSessionUser | null;
  isSupabaseConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
  ) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
