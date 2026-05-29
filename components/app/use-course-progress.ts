"use client";

import {
  buildCourseStats,
  buildGuestMasteredMap,
  buildLessonStats,
  defaultLessonAfterLargestCompleted,
} from "@/lib/course-progress";
import { useAuth } from "@/components/providers/auth-provider";
import { supabaseConfigured } from "@/lib/supabase/client";
import { FlashcardProgress, Lesson, VocabularyItem } from "@/lib/types";
import { useEffect, useMemo, useState } from "react";

type AppAuthUser = NonNullable<ReturnType<typeof useAuth>["user"]>;

export function useCourseProgress({
  lessons,
  vocab,
  user,
  selectedCourse,
}: {
  lessons: Lesson[];
  vocab: VocabularyItem[];
  user: AppAuthUser | null;
  selectedCourse?: string | null;
}) {
  const [masteredMap, setMasteredMap] = useState<Record<string, true>>(() =>
    user ? {} : buildGuestMasteredMap()
  );
  const [loading, setLoading] = useState<boolean>(Boolean(user && supabaseConfigured()));

  useEffect(() => {
    let cancelled = false;

    async function loadSignedInProgress() {
      if (!user || !supabaseConfigured()) return;

      setLoading(true);
      const response = await fetch("/api/flashcard-progress?mastered=true", {
        method: "GET",
        cache: "no-store",
      });

      if (cancelled) return;

      if (!response.ok) {
        setMasteredMap({});
        setLoading(false);
        return;
      }

      const result = (await response.json()) as {
        progress?: FlashcardProgress[];
      };
      const data = result.progress ?? [];

      const nextMap: Record<string, true> = {};
      for (const row of data) {
        nextMap[row.vocab_id] = true;
      }
      setMasteredMap(nextMap);
      setLoading(false);
    }

    function loadGuest() {
      setMasteredMap(buildGuestMasteredMap());
      setLoading(false);
    }

    if (!user || !supabaseConfigured()) {
      loadGuest();
      return () => {
        cancelled = true;
      };
    }

    void loadSignedInProgress();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const lessonStats = useMemo(
    () => buildLessonStats(lessons, vocab, masteredMap),
    [lessons, vocab, masteredMap]
  );

  const defaultLessonId = useMemo(
    () => defaultLessonAfterLargestCompleted(lessons, lessonStats, selectedCourse ?? undefined),
    [lessons, lessonStats, selectedCourse]
  );

  const courseStats = useMemo(
    () => buildCourseStats(lessons, lessonStats),
    [lessons, lessonStats]
  );

  return {
    loading,
    masteredMap,
    lessonStats,
    defaultLessonId,
    courseStats,
  };
}
