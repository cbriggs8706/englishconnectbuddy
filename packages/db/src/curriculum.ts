import { sortWordRows, type PhraseRow, type WordRow } from "@englishconnectbuddy/core/curriculum";
import type { LessonPattern, VocabularyItem } from "@englishconnectbuddy/types";
import { fetchAllPages, type FetchAllPagesOptions, type PaginatedQueryResult } from "./pagination";

type QueryOrderOptions = {
  ascending: boolean;
};

type QueryFilter<Row> = {
  is(column: string, value: null): QueryFilter<Row>;
  order(column: string, options: QueryOrderOptions): QueryFilter<Row>;
};

type SupabaseLike = {
  from(table: string): {
    select(columns: string): QueryFilter<unknown>;
  };
};

export async function fetchAllVocabulary(
  supabase: SupabaseLike,
  options?: FetchAllPagesOptions,
): Promise<PaginatedQueryResult<VocabularyItem>> {
  return fetchAllPages<VocabularyItem>(
    () =>
      supabase
        .from("vocabulary")
        .select("*")
        .order("created_at", { ascending: true }) as never,
    {
      missingDataMessage: "No vocabulary data returned",
      ...options,
    },
  );
}

export async function fetchAllWords(
  supabase: SupabaseLike,
  options?: FetchAllPagesOptions,
): Promise<PaginatedQueryResult<WordRow>> {
  const result = await fetchAllPages<WordRow>(
    () =>
      supabase
        .from("words")
        .select("*")
        .order("course", { ascending: true })
        .order("lesson", { ascending: true })
        .order("created_at", { ascending: true }) as never,
    {
      missingDataMessage: "No words data returned",
      ...options,
    },
  );

  if (result.data === null) {
    return result;
  }

  return {
    ...result,
    data: sortWordRows(result.data),
  };
}

export async function fetchAllPhrases(
  supabase: SupabaseLike,
  options?: FetchAllPagesOptions,
): Promise<PaginatedQueryResult<PhraseRow>> {
  return fetchAllPages<PhraseRow>(
    () =>
      supabase
        .from("phrases")
        .select("*")
        .is("pattern_slot", null)
        .is("kind", null)
        .order("course", { ascending: true })
        .order("lesson", { ascending: true })
        .order("eng", { ascending: true }) as never,
    {
      missingDataMessage: "No phrases data returned",
      ...options,
    },
  );
}

export async function fetchAllLessonPatterns(
  supabase: SupabaseLike,
  options?: FetchAllPagesOptions,
): Promise<PaginatedQueryResult<LessonPattern>> {
  return fetchAllPages<LessonPattern>(
    () =>
      supabase
        .from("lesson_patterns")
        .select("*")
        .order("created_at", { ascending: true }) as never,
    {
      missingDataMessage: "No lesson pattern data returned",
      ...options,
    },
  );
}
