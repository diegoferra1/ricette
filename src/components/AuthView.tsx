import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Cloud,
  Database,
  Lock,
  Search,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import BrandLogo from './BrandLogo';

export default function AuthView() {
  const { isSupabaseConfigured, signIn, signUp, enterDemoMode } = useAuth();
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationNotice, setConfirmationNotice] = useState<string | null>(
    null,
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setConfirmationNotice(null);

    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (authTab === 'signin') {
        await signIn(email, password);
      } else {
        const res = await signUp(email, password);
        if (res.needsEmailConfirmation) {
          setConfirmationNotice(
            'Account created! Check your inbox for the confirmation link before signing in.',
          );
        }
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Authentication failed.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-4 py-10 sm:px-6 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          {/* Brand & Feature Story */}
          <div className="lg:col-span-6">
            <div className="flex items-center gap-3">
              <BrandLogo className="h-12 w-12 shrink-0 rounded-2xl shadow-xs" />
              <div>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                  Ricette
                </h1>
                <p className="text-xs font-medium text-muted">
                  Personal &amp; Friends Recipe Journal
                </p>
              </div>
            </div>

            <p className="mt-5 font-serif text-xl leading-snug text-ink sm:text-2xl">
              Your kitchen notebook — synced everywhere, searchable by what is
              in your fridge.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Collect family recipes, cookbook scans, and saved social clips in
              one calm, ad-free PWA backed by your own Supabase database.
            </p>

            <ul className="mt-7 space-y-3.5 text-sm">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sand text-terracotta">
                  <Search className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold text-ink">
                    Structured ingredients &amp; fridge search
                  </p>
                  <p className="text-muted">
                    Filter by one or more ingredients, collections, or recipe
                    keywords.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sand text-terracotta">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold text-ink">
                    Zero-cost BYO-LLM import
                  </p>
                  <p className="text-muted">
                    Copy our bilingual IT/EN prompt into ChatGPT, Gemini, or
                    Claude and paste back JSON.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sand text-terracotta">
                  <Cloud className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold text-ink">
                    Private cloud sync &amp; compressed WebP photos
                  </p>
                  <p className="text-muted">
                    Strict Row Level Security per account plus client-side
                    ~150 KB photo compression.
                  </p>
                </div>
              </li>
            </ul>
          </div>

          {/* Auth Card or Setup + Local Demo */}
          <div className="lg:col-span-6">
            {isSupabaseConfigured ? (
              <div className="rounded-2xl border border-border-warm bg-surface p-6 shadow-xs sm:p-8">
                <div className="flex rounded-xl border border-border-warm bg-paper p-1">
                  <button
                    id="auth-tab-signin"
                    type="button"
                    onClick={() => {
                      setAuthTab('signin');
                      setErrorMessage(null);
                      setConfirmationNotice(null);
                    }}
                    className={`flex-1 cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold transition ${
                      authTab === 'signin'
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    Sign in
                  </button>
                  <button
                    id="auth-tab-signup"
                    type="button"
                    onClick={() => {
                      setAuthTab('signup');
                      setErrorMessage(null);
                      setConfirmationNotice(null);
                    }}
                    className={`flex-1 cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold transition ${
                      authTab === 'signup'
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    Create account
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="auth-email-input"
                      className="block text-xs font-semibold tracking-wide text-muted uppercase"
                    >
                      Email
                    </label>
                    <input
                      id="auth-email-input"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                      className="mt-1.5 w-full rounded-xl border border-border-warm bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/60 focus:border-terracotta focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password-input"
                      className="block text-xs font-semibold tracking-wide text-muted uppercase"
                    >
                      Password
                    </label>
                    <input
                      id="auth-password-input"
                      type="password"
                      autoComplete={
                        authTab === 'signin'
                          ? 'current-password'
                          : 'new-password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      required
                      minLength={6}
                      className="mt-1.5 w-full rounded-xl border border-border-warm bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/60 focus:border-terracotta focus:outline-none"
                    />
                  </div>

                  {errorMessage && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {confirmationNotice && (
                    <div className="flex items-start gap-2 rounded-xl border border-olive/30 bg-olive/10 px-3.5 py-2.5 text-xs text-olive">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{confirmationNotice}</span>
                    </div>
                  )}

                  <button
                    id="auth-submit-btn"
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-terracotta px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-terracotta-dark disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Lock className="h-4 w-4" />
                    <span>
                      {submitting
                        ? 'Please wait...'
                        : authTab === 'signin'
                          ? 'Sign in to my recipes'
                          : 'Create account'}
                    </span>
                  </button>
                </form>

                <p className="mt-4 text-xs leading-relaxed text-muted">
                  Email/password auth is active. Google or Magic Link providers
                  can be enabled in your Supabase Auth settings at any time.
                </p>

                <div className="mt-5 border-t border-border-warm pt-4 text-center">
                  <button
                    id="enter-demo-mode-btn"
                    type="button"
                    onClick={enterDemoMode}
                    className="cursor-pointer text-xs font-semibold text-terracotta hover:underline"
                  >
                    Or explore Local Demo Mode without signing in
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-border-warm bg-surface p-6 shadow-xs sm:p-8">
                <div className="inline-flex items-center gap-2 rounded-full border border-border-warm bg-sand px-3 py-1 text-xs font-medium text-muted">
                  <Database className="h-3.5 w-3.5 text-terracotta" />
                  <span>Supabase env vars not configured yet</span>
                </div>

                <h2 className="mt-4 font-serif text-2xl font-semibold text-ink">
                  Connect Supabase or try locally
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  You can test every Phase 2 feature right now in{' '}
                  <strong className="text-ink">Local Demo Mode</strong>{' '}
                  (stored in your browser with sample IT/EN recipes, fridge
                  search, AI import, WebP photo compression, and JSON export).
                </p>

                <button
                  id="enter-demo-mode-btn"
                  type="button"
                  onClick={enterDemoMode}
                  className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-terracotta px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-terracotta-dark"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Try Local Demo Mode</span>
                </button>

                <div className="mt-6 rounded-xl border border-border-warm bg-paper p-4 text-xs text-muted">
                  <p className="font-semibold text-ink">
                    Ready to enable multi-device cloud sync?
                  </p>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4">
                    <li>
                      Run <code className="font-mono">supabase/schema.sql</code>{' '}
                      in your Supabase SQL Editor.
                    </li>
                    <li>
                      Copy <code className="font-mono">.env.example</code> to{' '}
                      <code className="font-mono">.env.local</code> and add{' '}
                      <code className="font-mono">VITE_SUPABASE_URL</code> +{' '}
                      <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>.
                    </li>
                    <li>Restart the dev server to sign in with your account.</li>
                  </ol>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
