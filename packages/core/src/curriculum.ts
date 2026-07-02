import type { Lesson, VocabularyItem } from "@englishconnectbuddy/types";

export type WordRow = {
  id: string;
  course: string;
  lesson: number;
  sort_order: number | null;
  eng: string;
  spa: string;
  por: string;
  swa: string | null;
  chk: string | null;
  zhs: string | null;
  spa_transliteration: string | null;
  por_transliteration: string | null;
  ipa: string | null;
  part_of_speech: string | null;
  definition: string | null;
  image: string | null;
  eng_audio: string | null;
  created_at: string;
};

export type PhraseRow = {
  id: string;
  course: string;
  lesson: number;
  pattern_slot: number | null;
  kind: "question" | "answer" | null;
  eng: string;
  spa: string;
  por: string;
  eng_audio: string | null;
  conversation_points: number | null;
};

export function lessonLookupKey(course: string, lessonNumber: number) {
  return `${course.trim().toUpperCase()}::${lessonNumber}`;
}

export function buildLessonLookup(lessons: Lesson[]) {
  const lessonLookup: Record<string, string> = {};
  for (const lesson of lessons) {
    lessonLookup[lessonLookupKey(lesson.course, lesson.sequence_number)] = lesson.id;
  }
  return lessonLookup;
}

export function sortWordRows(rows: WordRow[]) {
  return [...rows].sort((a, b) => {
    const courseCompare = a.course.localeCompare(b.course);
    if (courseCompare !== 0) return courseCompare;

    if (a.lesson !== b.lesson) return a.lesson - b.lesson;

    const aSort = a.sort_order ?? Number.MAX_SAFE_INTEGER;
    const bSort = b.sort_order ?? Number.MAX_SAFE_INTEGER;
    if (aSort !== bSort) return aSort - bSort;

    const createdAtCompare = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    if (createdAtCompare !== 0) return createdAtCompare;

    return a.eng.localeCompare(b.eng);
  });
}

export function mapWordRowToVocabulary(
  word: WordRow,
  lessonLookup: Record<string, string>
): VocabularyItem | null {
  const lessonId = lessonLookup[lessonLookupKey(word.course, word.lesson)];
  if (!lessonId) return null;

  return {
    id: word.id,
    lesson_id: lessonId,
    source_row_id: null,
    item_type: "word",
    sort_order: word.sort_order,
    english_text: word.eng,
    english_sentence: null,
    spanish_text: word.spa,
    portuguese_text: word.por,
    swahili_text: word.swa,
    chuukese_text: word.chk,
    chinese_text: word.zhs,
    conversation_points: 0,
    spanish_transliteration: word.spa_transliteration,
    portuguese_transliteration: word.por_transliteration,
    ipa: word.ipa,
    part_of_speech: word.part_of_speech,
    definition: word.definition,
    image_url: word.image,
    audio_url: word.eng_audio,
    difficulty_level: 1,
  };
}

export function mapPhraseRowToVocabulary(
  phrase: PhraseRow,
  lessonLookup: Record<string, string>
): VocabularyItem | null {
  const lessonId = lessonLookup[lessonLookupKey(phrase.course, phrase.lesson)];
  if (!lessonId) return null;

  return {
    id: phrase.id,
    lesson_id: lessonId,
    source_row_id: null,
    item_type: "phrase",
    sort_order: null,
    english_text: phrase.eng,
    english_sentence: null,
    spanish_text: phrase.spa,
    portuguese_text: phrase.por,
    swahili_text: null,
    chuukese_text: null,
    chinese_text: null,
    conversation_points: phrase.conversation_points ?? 0,
    spanish_transliteration: null,
    portuguese_transliteration: null,
    ipa: null,
    part_of_speech: null,
    definition: null,
    image_url: null,
    audio_url: phrase.eng_audio,
    difficulty_level: 1,
  };
}

export function mergeCurriculumVocabulary({
  words,
  phrases,
  lessons,
}: {
  words: WordRow[];
  phrases: PhraseRow[];
  lessons: Lesson[];
}) {
  const lessonLookup = buildLessonLookup(lessons);
  const mergedRows: VocabularyItem[] = [];

  for (const word of words) {
    const item = mapWordRowToVocabulary(word, lessonLookup);
    if (item) mergedRows.push(item);
  }

  for (const phrase of phrases) {
    const item = mapPhraseRowToVocabulary(phrase, lessonLookup);
    if (item) mergedRows.push(item);
  }

  return mergedRows;
}
