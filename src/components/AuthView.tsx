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
import { useI18n } from '../hooks/useI18n';
import BrandLogo from './BrandLogo';
import PreferenceControls from './PreferenceControls';

export default function AuthView() {
  const { isSupabaseConfigured, signIn, signUp, enterDemoMode } = useAuth();
  const { t } = useI18n();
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
      setErrorMessage(t.auth.emailRequired);
      return;
    }
    if (password.length < 6) {
      setErrorMessage(t.auth.passwordMinLength);
      return;
    }

    setSubmitting(true);
    try {
      if (authTab === 'signin') {
        await signIn(email, password);
      } else {
        const res = await signUp(email, password);
        if (res.needsEmailConfirmation) {
          setConfirmationNotice(t.auth.accountCreatedNotice);
        }
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : t.auth.authFailed,
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-6 sm:px-6 lg:py-10">
        <div className="flex justify-end">
          <PreferenceControls />
        </div>

        <div className="my-auto grid gap-10 py-6 lg:grid-cols-12 lg:items-center">
          {/* Brand & Feature Story */}
          <div className="lg:col-span-6">
            <div className="flex items-center gap-3">
              <BrandLogo className="h-12 w-12 shrink-0 rounded-2xl shadow-xs" />
              <div>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                  Ricette
                </h1>
                <p className="text-xs font-medium text-muted">
                  {t.auth.tagline}
                </p>
              </div>
            </div>

            <p className="mt-5 font-serif text-xl leading-snug text-ink sm:text-2xl">
              {t.auth.headline}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {t.auth.subhead}
            </p>

            <ul className="mt-7 space-y-3.5 text-sm">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sand text-terracotta-accent">
                  <Search className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold text-ink">
                    {t.auth.features[0].title}
                  </p>
                  <p className="text-muted">{t.auth.features[0].description}</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sand text-terracotta-accent">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold text-ink">
                    {t.auth.features[1].title}
                  </p>
                  <p className="text-muted">{t.auth.features[1].description}</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sand text-terracotta-accent">
                  <Cloud className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold text-ink">
                    {t.auth.features[2].title}
                  </p>
                  <p className="text-muted">{t.auth.features[2].description}</p>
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
                    {t.auth.signInTab}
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
                    {t.auth.createAccountTab}
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="auth-email-input"
                      className="block text-xs font-semibold tracking-wide text-muted uppercase"
                    >
                      {t.auth.emailLabel}
                    </label>
                    <input
                      id="auth-email-input"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.auth.emailPlaceholder}
                      required
                      className="mt-1.5 w-full rounded-xl border border-border-warm bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/60 focus:border-terracotta focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password-input"
                      className="block text-xs font-semibold tracking-wide text-muted uppercase"
                    >
                      {t.auth.passwordLabel}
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
                      placeholder={t.auth.passwordPlaceholder}
                      required
                      minLength={6}
                      className="mt-1.5 w-full rounded-xl border border-border-warm bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/60 focus:border-terracotta focus:outline-none"
                    />
                  </div>

                  {errorMessage && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-danger-border bg-danger-bg px-3.5 py-2.5 text-xs text-danger-text"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger-accent" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {confirmationNotice && (
                    <div className="flex items-start gap-2 rounded-xl border border-olive/30 bg-olive/10 px-3.5 py-2.5 text-xs text-olive-accent">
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
                        ? t.auth.pleaseWait
                        : authTab === 'signin'
                          ? t.auth.signInCta
                          : t.auth.createAccountCta}
                    </span>
                  </button>
                </form>

                <p className="mt-4 text-xs leading-relaxed text-muted">
                  {t.auth.authHint}
                </p>

                <div className="mt-5 border-t border-border-warm pt-4 text-center">
                  <button
                    id="enter-demo-mode-btn"
                    type="button"
                    onClick={enterDemoMode}
                    className="cursor-pointer text-xs font-semibold text-terracotta-accent hover:underline"
                  >
                    {t.auth.exploreDemoLink}
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-border-warm bg-surface p-6 shadow-xs sm:p-8">
                <div className="inline-flex items-center gap-2 rounded-full border border-border-warm bg-sand px-3 py-1 text-xs font-medium text-muted">
                  <Database className="h-3.5 w-3.5 text-terracotta-accent" />
                  <span>{t.auth.envNotConfigured}</span>
                </div>

                <h2 className="mt-4 font-serif text-2xl font-semibold text-ink">
                  {t.auth.connectOrTryTitle}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {t.auth.tryDemoBefore}{' '}
                  <strong className="text-ink">{t.auth.tryDemoStrong}</strong>{' '}
                  {t.auth.tryDemoAfter}
                </p>

                <button
                  id="enter-demo-mode-btn"
                  type="button"
                  onClick={enterDemoMode}
                  className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-terracotta px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-terracotta-dark"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>{t.auth.tryDemoCta}</span>
                </button>

                <div className="mt-6 rounded-xl border border-border-warm bg-paper p-4 text-xs text-muted">
                  <p className="font-semibold text-ink">{t.auth.setupTitle}</p>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4">
                    <li>{t.auth.setupStep1}</li>
                    <li>{t.auth.setupStep2}</li>
                    <li>{t.auth.setupStep3}</li>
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
