import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { LanguagePreference } from "../types/vault";
import { translations, type Locale, type Translations } from "./translations";

const STORAGE_KEY = "expressnote.language";

export function detectSystemLocale(): Locale {
  if (typeof navigator !== "undefined" && navigator.language) {
    return navigator.language.toLowerCase().startsWith("es") ? "es" : "en";
  }
  return "en";
}

function readInitialPreference(): LanguagePreference {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "es" || saved === "en" || saved === "auto") {
      return saved;
    }
  } catch {
    // ignore storage access issues
  }
  return "auto";
}

export function resolveLocale(pref: LanguagePreference): Locale {
  if (pref === "es" || pref === "en") return pref;
  return detectSystemLocale();
}

interface I18nContextValue {
  preference: LanguagePreference;
  locale: Locale;
  t: Translations;
  setLanguagePreference: (pref: LanguagePreference) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [preference, setPreference] = useState<LanguagePreference>(
    readInitialPreference
  );

  const locale = useMemo(() => resolveLocale(preference), [preference]);
  const t = translations[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLanguagePreference = useCallback((pref: LanguagePreference) => {
    setPreference(pref);
    try {
      localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      // ignore storage errors
    }
  }, []);

  const value = useMemo(
    () => ({ preference, locale, t, setLanguagePreference }),
    [preference, locale, t, setLanguagePreference]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used inside I18nProvider");
  }
  return ctx;
}
