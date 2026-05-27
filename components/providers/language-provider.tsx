"use client";

import { useAuth } from "@/components/providers/auth-provider";
import { createClient, supabaseConfigured } from "@/lib/supabase/client";
import { Language } from "@/lib/types";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";

type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
};

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);
const LOCAL_STORAGE_KEY = "ecb-language";
const defaultLanguage: Language = "es";
const localLanguageListeners = new Set<() => void>();

function isLanguage(value: string | null): value is Language {
  return value === "en" || value === "es" || value === "pt" || value === "sw" || value === "chk" || value === "zh";
}

function readStoredLanguage() {
  if (typeof window === "undefined") return defaultLanguage;
  const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
  return isLanguage(stored) ? stored : defaultLanguage;
}

function subscribeToStoredLanguage(listener: () => void) {
  localLanguageListeners.add(listener);

  if (typeof window === "undefined") {
    return () => {
      localLanguageListeners.delete(listener);
    };
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === LOCAL_STORAGE_KEY) {
      listener();
    }
  };

  window.addEventListener("storage", onStorage);
  return () => {
    localLanguageListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function writeStoredLanguage(language: Language) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LOCAL_STORAGE_KEY, language);
  for (const listener of localLanguageListeners) {
    listener();
  }
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const storedLanguage = useSyncExternalStore(subscribeToStoredLanguage, readStoredLanguage, () => defaultLanguage);
  const [optimisticLanguage, setOptimisticLanguage] = useState<Language | null>(null);

  const persistLanguage = useCallback(
    async (nextLanguage: Language) => {
      if (!user || !supabaseConfigured()) return;
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ native_language: nextLanguage })
        .eq("id", user.id);
      if (error) {
        console.error("Failed to save language preference", error.message);
      }
    },
    [user]
  );

  useEffect(() => {
    if (!profile || !user) return;
    const nativeLanguage = profile.native_language;
    if (!isLanguage(nativeLanguage)) {
      void persistLanguage(optimisticLanguage ?? storedLanguage);
    }
  }, [optimisticLanguage, persistLanguage, profile, storedLanguage, user]);

  const profileNativeLanguage = profile?.native_language ?? null;
  const profileLanguage = isLanguage(profileNativeLanguage) ? profileNativeLanguage : null;
  const language = optimisticLanguage ?? profileLanguage ?? storedLanguage;

  const value = useMemo(
    () => ({
      language,
      setLanguage: (nextLanguage: Language) => {
        setOptimisticLanguage(nextLanguage);
        writeStoredLanguage(nextLanguage);
        void persistLanguage(nextLanguage);
      },
    }),
    [language, persistLanguage]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return context;
}
