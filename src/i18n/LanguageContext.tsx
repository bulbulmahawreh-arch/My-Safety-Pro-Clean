"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { ar, Dictionary } from "./ar";
import { en } from "./en";

export type Locale = "ar" | "en";

interface LanguageContextType {
  locale: Locale;
  dir: "rtl" | "ltr";
  t: Dictionary;
  setLocale: (lang: Locale) => void;
  toggleLocale: () => void;
  dict: Dictionary;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ar");

  useEffect(() => {
    const saved = localStorage.getItem("msp_locale") as Locale | null;
    if (saved === "ar" || saved === "en") {
      setLocaleState(saved);
    }
  }, []);

  useEffect(() => {
    const dir = locale === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    localStorage.setItem("msp_locale", locale);
  }, [locale]);

  const applyLocale = (next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem("msp_locale", next);
      document.documentElement.lang = next;
      document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
    } catch {}
  };
  const setLocale = (lang: Locale) => applyLocale(lang);
  const toggleLocale = () => applyLocale(locale === "ar" ? "en" : "ar");

  const value: LanguageContextType = {
    locale,
    dir: locale === "ar" ? "rtl" : "ltr",
    t: locale === "ar" ? ar : en,
    dict: locale === "ar" ? ar : en,
    setLocale,
    toggleLocale,
  };

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
