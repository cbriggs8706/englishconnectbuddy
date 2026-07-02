import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { mergeCurriculumVocabulary } from "@englishconnectbuddy/core/curriculum";
import { fetchAllPhrases, fetchAllVocabulary, fetchAllWords } from "@englishconnectbuddy/db/curriculum";
import type { Lesson, VocabularyItem } from "@englishconnectbuddy/types";
import { demoLessons, demoVocabulary } from "./demo-data";
import { getSupabaseClient, supabaseConfigured } from "./supabase";

type CurriculumContextValue = {
  lessons: Lesson[];
  vocabulary: VocabularyItem[];
  loading: boolean;
  source: "demo" | "supabase";
  error: string | null;
  refresh: () => Promise<void>;
};

const CurriculumContext = createContext<CurriculumContextValue | undefined>(undefined);

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function MobileCurriculumProvider({ children }: { children: ReactNode }) {
  const [lessons, setLessons] = useState<Lesson[]>(demoLessons);
  const [vocabulary, setVocabulary] = useState<VocabularyItem[]>(demoVocabulary);
  const [loading, setLoading] = useState(supabaseConfigured());
  const [source, setSource] = useState<"demo" | "supabase">("demo");
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    if (!supabaseConfigured()) {
      setLoading(false);
      setSource("demo");
      setError("Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to load live lessons.");
      return;
    }

    setLoading(true);
    setError(null);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoading(false);
      setSource("demo");
      setError("Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to load live lessons.");
      return;
    }

    const [lessonsRes, wordsRes, phrasesRes, legacyVocabRes] = await Promise.all([
      supabase
        .from("lessons")
        .select("*")
        .order("course", { ascending: true })
        .order("sequence_number", { ascending: true }),
      fetchAllWords(supabase),
      fetchAllPhrases(supabase),
      fetchAllVocabulary(supabase),
    ]);

    if (lessonsRes.error) {
      setError(lessonsRes.error.message);
      setSource("demo");
      setLoading(false);
      return;
    }

    const nextLessons = (lessonsRes.data as Lesson[] | null) ?? [];
    const lessonsForLookup = nextLessons.length > 0 ? nextLessons : demoLessons;
    const mergedRows = mergeCurriculumVocabulary({
      words: !wordsRes.error && wordsRes.data ? wordsRes.data : [],
      phrases: !phrasesRes.error && phrasesRes.data ? phrasesRes.data : [],
      lessons: lessonsForLookup,
    });

    const nextVocabulary =
      mergedRows.length > 0
        ? mergedRows
        : !legacyVocabRes.error && legacyVocabRes.data && legacyVocabRes.data.length > 0
          ? legacyVocabRes.data
          : demoVocabulary;

    setLessons(lessonsForLookup);
    setVocabulary(nextVocabulary);
    setSource(nextLessons.length > 0 || nextVocabulary !== demoVocabulary ? "supabase" : "demo");

    const loaderError = wordsRes.error || phrasesRes.error || legacyVocabRes.error;
    setError(loaderError ? errorMessage(loaderError, "Some lesson content could not be loaded.") : null);
    setLoading(false);
  }

  useEffect(() => {
    void refresh();
  }, []);

  const value = useMemo(
    () => ({
      lessons,
      vocabulary,
      loading,
      source,
      error,
      refresh,
    }),
    [error, lessons, loading, source, vocabulary],
  );

  return <CurriculumContext.Provider value={value}>{children}</CurriculumContext.Provider>;
}

export function useMobileCurriculum() {
  const context = useContext(CurriculumContext);
  if (!context) {
    throw new Error("useMobileCurriculum must be used within MobileCurriculumProvider");
  }
  return context;
}
