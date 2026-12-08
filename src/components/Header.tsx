import { useEffect, useRef, useState } from 'react';
import {
  Download,
  LogOut,
  Menu,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Upload,
  User as UserIcon,
  WifiOff,
  X,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { useTheme } from '../hooks/useTheme';
import BrandLogo from './BrandLogo';
import PreferenceControls from './PreferenceControls';

interface HeaderProps {
  modeLabel: string;
  isDemo: boolean;
  recipeCount: number;
  isOnline: boolean;
  usingOfflineCache: boolean;
  readOnlyOffline: boolean;
  onGoHome: () => void;
  onOpenAiImport: () => void;
  onNewRecipe: () => void;
  onExportJson: () => void;
  onRestoreJson: () => void;
  onSignOut: () => void;
}

export default function Header({
  modeLabel,
  isDemo,
  recipeCount,
  isOnline,
  usingOfflineCache,
  readOnlyOffline,
  onGoHome,
  onOpenAiImport,
  onNewRecipe,
  onExportJson,
  onRestoreJson,
  onSignOut,
}: HeaderProps) {
  const { locale, setLocale, t } = useI18n();
  const { isDark, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const signOutLabel = isDemo ? t.header.exitDemo : t.header.signOut;
  const exportLabel = t.header.exportTitle(recipeCount);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-border-warm bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:flex-wrap sm:gap-3 sm:px-6 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            id="brand-home-btn"
            type="button"
            onClick={onGoHome}
            className="flex cursor-pointer items-center gap-2 text-left transition hover:opacity-85 sm:gap-3"
          >
            <BrandLogo className="h-8 w-8 shrink-0 rounded-xl shadow-xs sm:h-9 sm:w-9" />
            <h1 className="font-serif text-lg font-semibold tracking-tight text-ink sm:text-2xl">
              Ricette
            </h1>
          </button>

          <span
            id="auth-mode-badge"
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium md:inline-flex ${
              isDemo
                ? 'border-terracotta/25 bg-terracotta/10 text-terracotta-accent'
                : 'border-olive/25 bg-olive/10 text-olive-accent'
            }`}
          >
            <UserIcon className="h-3 w-3 shrink-0" />
            <span className="max-w-44 truncate">{modeLabel}</span>
          </span>

          {(!isOnline || usingOfflineCache) && (
            <span
              id="offline-status-pill"
              title={t.header.offline}
              aria-label={t.header.offline}
              className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-warning-bg px-2 py-0.5 text-[11px] font-semibold text-warning-text sm:px-2.5 sm:py-1 sm:text-xs"
            >
              <WifiOff className="h-3 w-3 shrink-0 text-warning-accent" />
              <span className="hidden sm:inline">{t.header.offline}</span>
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:flex-wrap sm:gap-2">
          <div className="hidden sm:inline-flex">
            <PreferenceControls />
          </div>

          <button
            id="header-import-ai-btn"
            type="button"
            disabled={readOnlyOffline}
            onClick={onOpenAiImport}
            aria-label={
              readOnlyOffline ? t.header.offlineTooltip : t.header.importAiTitle
            }
            title={
              readOnlyOffline ? t.header.offlineTooltip : t.header.importAiTitle
            }
            className={`inline-flex h-8 items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-2.5 text-xs font-semibold text-ink transition sm:h-auto sm:px-3 sm:py-2 sm:text-sm ${
              readOnlyOffline
                ? 'cursor-not-allowed opacity-50'
                : 'cursor-pointer hover:bg-sand'
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0 text-terracotta-accent" />
            <span className="sm:hidden">AI</span>
            <span className="hidden sm:inline">{t.header.importAi}</span>
          </button>

          <button
            id="header-new-recipe-btn"
            type="button"
            disabled={readOnlyOffline}
            onClick={onNewRecipe}
            aria-label={
              readOnlyOffline ? t.header.offlineTooltip : t.header.newRecipeTitle
            }
            title={
              readOnlyOffline ? t.header.offlineTooltip : t.header.newRecipeTitle
            }
            className={`inline-flex h-8 items-center gap-1.5 rounded-xl bg-terracotta px-2.5 text-xs font-semibold text-white shadow-xs transition sm:h-auto sm:px-3.5 sm:py-2 sm:text-sm ${
              readOnlyOffline
                ? 'cursor-not-allowed opacity-50'
                : 'cursor-pointer hover:bg-terracotta-dark'
            }`}
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="sm:hidden">{t.header.newRecipeShort}</span>
            <span className="hidden sm:inline">{t.header.newRecipe}</span>
          </button>

          <button
            id="header-restore-json-btn"
            type="button"
            disabled={readOnlyOffline}
            onClick={onRestoreJson}
            title={
              readOnlyOffline ? t.header.offlineTooltip : t.header.restoreTitle
            }
            aria-label={t.header.restoreAria}
            className={`hidden items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3 py-2 text-xs font-medium text-ink transition sm:inline-flex sm:text-sm ${
              readOnlyOffline
                ? 'cursor-not-allowed opacity-50'
                : 'cursor-pointer hover:bg-sand'
            }`}
          >
            <Upload className="h-4 w-4 text-muted" />
            <span className="hidden sm:inline">{t.header.restore}</span>
          </button>

          <button
            id="header-export-json-btn"
            type="button"
            onClick={onExportJson}
            title={exportLabel}
            aria-label={exportLabel}
            className="hidden cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3 py-2 text-xs font-medium text-ink transition hover:bg-sand sm:inline-flex sm:text-sm"
          >
            <Download className="h-4 w-4 text-muted" />
            <span className="hidden sm:inline">{t.header.exportJson}</span>
          </button>

          <button
            id="header-signout-btn"
            type="button"
            onClick={onSignOut}
            title={signOutLabel}
            aria-label={signOutLabel}
            className="hidden cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3 py-2 text-xs font-medium text-muted transition hover:bg-sand hover:text-ink sm:inline-flex sm:text-sm"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">{signOutLabel}</span>
          </button>

          {/* Mobile overflow menu */}
          <div ref={menuRef} className="relative sm:hidden">
            <button
              id="header-mobile-menu-btn"
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-haspopup="menu"
              aria-label={
                mobileMenuOpen ? t.header.closeMenuAria : t.header.menuAria
              }
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-warm bg-surface text-ink transition hover:bg-sand"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>

            {mobileMenuOpen && (
              <div
                id="header-mobile-menu"
                role="menu"
                className="absolute right-0 top-full z-40 mt-2 w-60 rounded-2xl border border-border-warm bg-surface p-2 shadow-xl"
              >
                <div
                  className={`mb-1.5 flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-medium ${
                    isDemo
                      ? 'border-terracotta/25 bg-terracotta/10 text-terracotta-accent'
                      : 'border-olive/25 bg-olive/10 text-olive-accent'
                  }`}
                >
                  <UserIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{modeLabel}</span>
                </div>

                <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-border-warm pb-2">
                  <div
                    role="group"
                    aria-label={t.common.languageToggleAria}
                    className="inline-flex items-center rounded-xl border border-border-warm bg-paper p-0.5 text-[11px] font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => setLocale('it')}
                      aria-pressed={locale === 'it'}
                      className={`cursor-pointer rounded-lg px-2 py-1 transition ${
                        locale === 'it'
                          ? 'bg-ink text-paper shadow-2xs'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      IT
                    </button>
                    <button
                      type="button"
                      onClick={() => setLocale('en')}
                      aria-pressed={locale === 'en'}
                      className={`cursor-pointer rounded-lg px-2 py-1 transition ${
                        locale === 'en'
                          ? 'bg-ink text-paper shadow-2xs'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      EN
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label={
                      isDark ? t.common.switchToLight : t.common.switchToDark
                    }
                    title={
                      isDark ? t.common.switchToLight : t.common.switchToDark
                    }
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-border-warm bg-paper text-ink transition hover:bg-sand"
                  >
                    {isDark ? (
                      <Sun className="h-4 w-4 text-favorite" />
                    ) : (
                      <Moon className="h-4 w-4 text-muted" />
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  disabled={readOnlyOffline}
                  title={
                    readOnlyOffline
                      ? t.header.offlineTooltip
                      : t.header.restoreTitle
                  }
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onRestoreJson();
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-ink transition ${
                    readOnlyOffline
                      ? 'cursor-not-allowed opacity-50'
                      : 'cursor-pointer hover:bg-sand'
                  }`}
                >
                  <Upload className="h-4 w-4 shrink-0 text-muted" />
                  <span>{t.header.restore}</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  title={exportLabel}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onExportJson();
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-ink transition hover:bg-sand"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Download className="h-4 w-4 shrink-0 text-muted" />
                    <span>{t.header.exportJson}</span>
                  </span>
                  <span className="rounded-full bg-sand px-2 py-0.5 font-mono text-[11px] font-semibold text-muted">
                    {recipeCount}
                  </span>
                </button>

                <div className="my-1 border-t border-border-warm" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onSignOut();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-muted transition hover:bg-sand hover:text-ink"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  <span>{signOutLabel}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
