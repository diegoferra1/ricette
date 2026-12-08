import { Moon, Sun } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { useTheme } from '../hooks/useTheme';

export default function PreferenceControls() {
  const { isDark, toggleTheme } = useTheme();
  const { locale, setLocale, t } = useI18n();

  return (
    <div className="inline-flex items-center gap-1.5">
      <div
        role="group"
        aria-label={t.common.languageToggleAria}
        className="inline-flex items-center rounded-xl border border-border-warm bg-paper p-0.5 text-[11px] font-semibold"
      >
        <button
          id="locale-it-btn"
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
          id="locale-en-btn"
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
        id="theme-toggle-btn"
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? t.common.switchToLight : t.common.switchToDark}
        title={isDark ? t.common.switchToLight : t.common.switchToDark}
        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-border-warm bg-paper text-ink transition hover:bg-sand"
      >
        {isDark ? (
          <Sun className="h-4 w-4 text-favorite" />
        ) : (
          <Moon className="h-4 w-4 text-muted" />
        )}
      </button>
    </div>
  );
}
