"use client";

import { demoLessons, demoVocabulary } from "@/lib/demo-data";
import { createClient, supabaseConfigured } from "@/lib/supabase/client";
import { Lesson, VocabularyItem } from "@/lib/types";
import { mergeCurriculumVocabulary } from "@englishconnectbuddy/core/curriculum";
import { fetchAllPhrases, fetchAllVocabulary, fetchAllWords } from "@englishconnectbuddy/db/curriculum";
import { useEffect, useState } from "react";

export function useCurriculum() {
  const [lessons, setLessons] = useState<Lesson[]>(demoLessons);
  const [vocab, setVocab] = useState<VocabularyItem[]>(demoVocabulary);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!supabaseConfigured()) {
        setLoading(false);
        return;
      }

      const supabase = createClient();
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

      const lessonRows = lessonsRes.data as Lesson[] | null;
      if (!lessonsRes.error && lessonRows && lessonRows.length > 0) {
        setLessons(lessonRows);
      }

      const lessonsForLookup = lessonRows && lessonRows.length > 0 ? lessonRows : demoLessons;
      const mergedRows = mergeCurriculumVocabulary({
        words: !wordsRes.error && wordsRes.data ? wordsRes.data : [],
        phrases: !phrasesRes.error && phrasesRes.data ? phrasesRes.data : [],
        lessons: lessonsForLookup,
      });

      if (mergedRows.length > 0) {
        setVocab(mergedRows);
      } else if (!legacyVocabRes.error && legacyVocabRes.data && legacyVocabRes.data.length > 0) {
        setVocab(legacyVocabRes.data as VocabularyItem[]);
      }

      setLoading(false);
    }

    void load();
  }, []);

  return { lessons, vocab, loading };
}
