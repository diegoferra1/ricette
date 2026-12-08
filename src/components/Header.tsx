import {
  Download,
  LogOut,
  Plus,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import BrandLogo from './BrandLogo';

interface HeaderProps {
  modeLabel: string;
  isDemo: boolean;
  recipeCount: number;
  onGoHome: () => void;
  onOpenAiImport: () => void;
  onNewRecipe: () => void;
  onExportJson: () => void;
  onSignOut: () => void;
}

export default function Header({
  modeLabel,
  isDemo,
  recipeCount,
  onGoHome,
  onOpenAiImport,
  onNewRecipe,
  onExportJson,
  onSignOut,
}: HeaderProps) {
  const signOutLabel = isDemo ? 'Exit Demo' : 'Sign out';
  const exportLabel = `Export all ${recipeCount} recipes to JSON`;

  return (
    <header className="sticky top-0 z-30 border-b border-border-warm bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            id="brand-home-btn"
            type="button"
            onClick={onGoHome}
            className="flex cursor-pointer items-center gap-3 text-left transition hover:opacity-85"
          >
            <BrandLogo className="h-9 w-9 shrink-0 rounded-xl shadow-xs" />
            <div>
              <h1 className="font-serif text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                Ricette
              </h1>
              <p className="hidden text-[11px] text-muted sm:block">
                Personal &amp; Friends Kitchen Journal
              </p>
            </div>
          </button>

          <span
            id="auth-mode-badge"
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium md:inline-flex ${
              isDemo
                ? 'border-terracotta/25 bg-terracotta/10 text-terracotta-dark'
                : 'border-olive/25 bg-olive/10 text-olive'
            }`}
          >
            <UserIcon className="h-3 w-3 shrink-0" />
            <span className="max-w-44 truncate">{modeLabel}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id="header-import-ai-btn"
            type="button"
            onClick={onOpenAiImport}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-3 py-2 text-xs font-semibold text-ink transition hover:bg-sand sm:text-sm"
          >
            <Sparkles className="h-4 w-4 text-terracotta" />
            <span>Import AI</span>
          </button>

          <button
            id="header-new-recipe-btn"
            type="button"
            onClick={onNewRecipe}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-terracotta px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-terracotta-dark sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>New Recipe</span>
          </button>

          <button
            id="header-export-json-btn"
            type="button"
            onClick={onExportJson}
            title={exportLabel}
            aria-label={exportLabel}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3 py-2 text-xs font-medium text-ink transition hover:bg-sand sm:text-sm"
          >
            <Download className="h-4 w-4 text-muted" />
            <span className="hidden sm:inline">Export JSON</span>
          </button>

          <button
            id="header-signout-btn"
            type="button"
            onClick={onSignOut}
            title={signOutLabel}
            aria-label={signOutLabel}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3 py-2 text-xs font-medium text-muted transition hover:bg-sand hover:text-ink sm:text-sm"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">{signOutLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
