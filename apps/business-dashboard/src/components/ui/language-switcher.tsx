'use client';

import { useState, useRef, useEffect, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { locales, localeNames, LOCALE_COOKIE_NAME, type Locale } from '@/i18n/config';

interface LanguageSwitcherProps {
  /** Additional CSS classes */
  className?: string;
  /** Variant style */
  variant?: 'dropdown' | 'inline';
  /** Size */
  size?: 'sm' | 'md';
  /** Show the current language label */
  showLabel?: boolean;
}

/**
 * Language Switcher Component
 *
 * Allows users to switch between supported languages.
 * The preference is saved in a cookie and persisted across sessions.
 */
export function LanguageSwitcher({
  className,
  variant = 'dropdown',
  size = 'md',
  showLabel = true,
}: LanguageSwitcherProps) {
  const t = useTranslations('languageSwitcher');
  const currentLocale = useLocale() as Locale;
  const [isPending, startTransition] = useTransition();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close dropdown on escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen]);

  /**
   * Handle locale change
   * Sets a cookie and reloads the page to apply the new locale
   */
  const handleLocaleChange = (newLocale: Locale) => {
    if (newLocale === currentLocale) {
      setIsOpen(false);
      return;
    }

    startTransition(() => {
      // Set the locale cookie with a 1-year expiry
      const expires = new Date();
      expires.setFullYear(expires.getFullYear() + 1);
      document.cookie = `${LOCALE_COOKIE_NAME}=${newLocale};expires=${expires.toUTCString()};path=/;SameSite=Lax`;

      // Reload to apply the new locale
      window.location.reload();
    });

    setIsOpen(false);
  };

  const sizeClasses = {
    sm: 'text-xs px-2 py-1',
    md: 'text-sm px-3 py-2',
  };

  // Inline variant: show all languages as buttons
  if (variant === 'inline') {
    return (
      <div
        className={cn(
          'flex items-center gap-1 rounded-lg bg-gray-100 dark:bg-gray-800 p-1',
          className,
        )}
        role="group"
        aria-label={t('label')}
      >
        {locales.map((locale) => (
          <button
            key={locale}
            onClick={() => handleLocaleChange(locale)}
            disabled={isPending}
            className={cn(
              'rounded-md font-medium transition-all',
              sizeClasses[size],
              locale === currentLocale
                ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100',
              isPending && 'opacity-50 cursor-not-allowed',
            )}
            aria-pressed={locale === currentLocale}
          >
            {localeNames[locale]}
          </button>
        ))}
      </div>
    );
  }

  // Dropdown variant (default)
  return (
    <div className={cn('relative', className)} ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={isPending}
        className={cn(
          'flex items-center gap-2 rounded-lg border border-gray-200 dark:border-gray-600',
          'bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700',
          'text-gray-700 dark:text-gray-200 font-medium transition-colors',
          sizeClasses[size],
          isPending && 'opacity-50 cursor-not-allowed',
        )}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={t('label')}
      >
        {/* Globe icon */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
          className={cn('text-gray-500 dark:text-gray-400', size === 'sm' ? 'w-4 h-4' : 'w-5 h-5')}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418"
          />
        </svg>

        {showLabel && <span>{localeNames[currentLocale]}</span>}

        {/* Chevron icon */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
          className={cn(
            'text-gray-400 dark:text-gray-500 transition-transform',
            size === 'sm' ? 'w-3 h-3' : 'w-4 h-4',
            isOpen && 'rotate-180',
          )}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <div
          className={cn(
            'absolute right-0 mt-1 min-w-[140px] rounded-lg',
            'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700',
            'shadow-lg z-50 overflow-hidden',
          )}
          role="listbox"
          aria-label={t('label')}
        >
          {locales.map((locale) => (
            <button
              key={locale}
              onClick={() => handleLocaleChange(locale)}
              disabled={isPending}
              className={cn(
                'w-full text-left px-4 py-2 text-sm transition-colors',
                'flex items-center justify-between gap-2',
                locale === currentLocale
                  ? 'bg-primary/10 dark:bg-primary/20 text-primary font-medium'
                  : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700',
                isPending && 'opacity-50 cursor-not-allowed',
              )}
              role="option"
              aria-selected={locale === currentLocale}
            >
              <span>{localeNames[locale]}</span>
              {locale === currentLocale && (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                  className="w-4 h-4"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Loading indicator overlay */}
      {isPending && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/50 dark:bg-gray-800/50 rounded-lg">
          <svg
            className="animate-spin h-4 w-4 text-primary"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        </div>
      )}
    </div>
  );
}

export default LanguageSwitcher;
