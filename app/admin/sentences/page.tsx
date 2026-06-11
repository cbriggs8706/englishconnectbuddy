"use client";

import { AdminGate } from "@/components/app/admin-gate";
import { AdminShell } from "@/components/app/admin-shell";
import { useCurriculum } from "@/components/app/use-curriculum";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { lessonLabel } from "@/lib/content";
import { languageNames, t } from "@/lib/i18n";
import { createClient, supabaseConfigured } from "@/lib/supabase/client";
import { LessonPattern } from "@/lib/types";
import Image from "next/image";
import { FormEvent, useEffect, useMemo, useState } from "react";

type PatternMap = Record<string, LessonPattern>;
type TranslationFieldKey = "spa" | "por" | "swa" | "chk" | "zhs";
type SentenceTranslations = Record<TranslationFieldKey, string>;

type PlainPhraseRow = {
  id: string;
  course: string;
  lesson: number;
  eng: string;
  spa: string;
  por: string;
  swa: string;
  chk: string;
  zhs: string;
  eng_audio: string | null;
  conversation_points: number;
  created_at: string;
  updated_at: string;
};

const ENGLISH_PATTERN_FIELDS = [
  { key: "en_pattern_1_question_image_url", label: "Pattern 1 Question" },
  { key: "en_pattern_1_answer_image_url", label: "Pattern 1 Answer" },
  { key: "en_pattern_2_question_image_url", label: "Pattern 2 Question" },
  { key: "en_pattern_2_answer_image_url", label: "Pattern 2 Answer" },
] as const;

const TRANSLATION_FIELDS: Array<{
  key: TranslationFieldKey;
  languageCode: "es" | "pt" | "sw" | "chk" | "zh";
  emptyLabel: string;
  panelClassName: string;
}> = [
  { key: "spa", languageCode: "es", emptyLabel: "No Spanish translation", panelClassName: "bg-sky-50" },
  { key: "por", languageCode: "pt", emptyLabel: "No Portuguese translation", panelClassName: "bg-emerald-50" },
  { key: "swa", languageCode: "sw", emptyLabel: "No Swahili translation", panelClassName: "bg-fuchsia-50" },
  { key: "chk", languageCode: "chk", emptyLabel: "No Chuukese translation", panelClassName: "bg-amber-50" },
  { key: "zhs", languageCode: "zh", emptyLabel: "No Simplified Chinese translation", panelClassName: "bg-rose-50" },
];

const EMPTY_TRANSLATIONS: SentenceTranslations = {
  spa: "",
  por: "",
  swa: "",
  chk: "",
  zhs: "",
};

const ROW_ACTION_LABELS: Record<TranslationFieldKey, keyof TranslationResponse> = {
  spa: "spanish",
  por: "portuguese",
  swa: "swahili",
  chk: "chuukese",
  zhs: "simplifiedChinese",
};

type TranslationResponse = {
  spanish: string;
  portuguese: string;
  swahili: string;
  chuukese: string;
  simplifiedChinese: string;
};

function extractErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
    return error.message;
  }
  return fallback;
}

function lessonLookupKey(course: string, lessonNumber: number) {
  return `${course.trim().toUpperCase()}::${lessonNumber}`;
}

function sortPhrases(rows: PlainPhraseRow[]) {
  return [...rows].sort((left, right) => {
    const lessonCompare = lessonLookupKey(left.course, left.lesson).localeCompare(lessonLookupKey(right.course, right.lesson));
    if (lessonCompare !== 0) return lessonCompare;
    return new Date(left.created_at).getTime() - new Date(right.created_at).getTime();
  });
}

function hasMissingTranslations(sentence: PlainPhraseRow) {
  return TRANSLATION_FIELDS.some((field) => !sentence[field.key].trim());
}

function phraseTranslations(phrase: PlainPhraseRow): SentenceTranslations {
  return {
    spa: phrase.spa,
    por: phrase.por,
    swa: phrase.swa,
    chk: phrase.chk,
    zhs: phrase.zhs,
  };
}

function parseBulkSentences(rawValue: string) {
  return rawValue
    .split(/\r?\n|\t/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

async function fetchAllPlainPhrases() {
  const supabase = createClient();
  const rows: PlainPhraseRow[] = [];
  let from = 0;
  const pageSize = 1000;

  while (true) {
    const to = from + pageSize - 1;
    const { data, error } = await supabase
      .from("phrases")
      .select("id, course, lesson, eng, spa, por, swa, chk, zhs, eng_audio, conversation_points, created_at, updated_at")
      .is("pattern_slot", null)
      .is("kind", null)
      .order("course", { ascending: true })
      .order("lesson", { ascending: true })
      .order("created_at", { ascending: true })
      .range(from, to);

    if (error) {
      const legacy = await supabase
        .from("phrases")
        .select("id, course, lesson, eng, spa, por, eng_audio, created_at, updated_at")
        .is("pattern_slot", null)
        .is("kind", null)
        .order("course", { ascending: true })
        .order("lesson", { ascending: true })
        .order("created_at", { ascending: true })
        .range(from, to);

      if (legacy.error) throw legacy.error;

      const legacyBatch = (legacy.data ?? []).map((row) => ({
        ...row,
        swa: "",
        chk: "",
        zhs: "",
        conversation_points: 0,
      })) as PlainPhraseRow[];

      rows.push(...legacyBatch);
      if (legacyBatch.length < pageSize) break;
      from += pageSize;
      continue;
    }

    const batch = (data ?? []) as PlainPhraseRow[];
    rows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return rows;
}

export default function AdminSentencePage() {
  const { language } = useLanguage();
  const copy = t(language);
  const { lessons } = useCurriculum();
  const [lessonId, setLessonId] = useState<string>("");
  const [englishSentence, setEnglishSentence] = useState("");
  const [bulkEnglishSentences, setBulkEnglishSentences] = useState("");
  const [translations, setTranslations] = useState<SentenceTranslations>(EMPTY_TRANSLATIONS);
  const [message, setMessage] = useState<string | null>(null);
  const [isAutofilling, setIsAutofilling] = useState(false);
  const [editingSentenceId, setEditingSentenceId] = useState<string | null>(null);
  const [isSavingSentence, setIsSavingSentence] = useState(false);
  const [isBulkSaving, setIsBulkSaving] = useState(false);
  const [isBulkBackfilling, setIsBulkBackfilling] = useState(false);
  const [busySentenceId, setBusySentenceId] = useState<string | null>(null);
  const [bulkProgress, setBulkProgress] = useState<{ completed: number; total: number; current: string | null }>({
    completed: 0,
    total: 0,
    current: null,
  });
  const [patternsByLesson, setPatternsByLesson] = useState<PatternMap>({});
  const [phrases, setPhrases] = useState<PlainPhraseRow[]>([]);

  const activeLessonId = lessonId || lessons[0]?.id || "";
  const activeLesson = lessons.find((lesson) => lesson.id === activeLessonId) ?? null;
  const activePattern = activeLessonId ? patternsByLesson[activeLessonId] : undefined;

  const lessonSentences = useMemo(() => {
    if (!activeLesson) return [];

    const lookupKey = lessonLookupKey(activeLesson.course, activeLesson.sequence_number);
    return phrases.filter((phrase) => lessonLookupKey(phrase.course, phrase.lesson) === lookupKey);
  }, [activeLesson, phrases]);

  const missingTranslationCount = useMemo(
    () => lessonSentences.filter(hasMissingTranslations).length,
    [lessonSentences],
  );
  const parsedBulkSentences = useMemo(() => parseBulkSentences(bulkEnglishSentences), [bulkEnglishSentences]);

  function getChosenLesson() {
    return lessons.find((lesson) => lesson.id === (lessonId || lessons[0]?.id)) ?? null;
  }

  useEffect(() => {
    if (!supabaseConfigured()) return;

    async function loadPatterns() {
      const supabase = createClient();
      const { data, error } = await supabase.from("lesson_patterns").select("*");
      if (error) throw error;

      const nextMap: PatternMap = {};
      for (const row of data ?? []) {
        const pattern = row as LessonPattern;
        nextMap[pattern.lesson_id] = pattern;
      }
      setPatternsByLesson(nextMap);
    }

    async function loadPhrases() {
      setPhrases(await fetchAllPlainPhrases());
    }

    void Promise.all([loadPatterns(), loadPhrases()]).catch((error: unknown) => {
      setMessage(extractErrorMessage(error, "Could not load lesson sentences."));
    });
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();

    if (!supabaseConfigured()) {
      setMessage(copy.supabaseMissing);
      return;
    }

    const chosenLesson = getChosenLesson();
    if (!chosenLesson) {
      setMessage(copy.createLessonFirst);
      return;
    }

    setIsSavingSentence(true);
    setMessage(null);
    try {
      await createSentence({
        course: chosenLesson.course.trim(),
        lesson: chosenLesson.sequence_number,
        eng: englishSentence.trim(),
        spa: translations.spa.trim(),
        por: translations.por.trim(),
        swa: translations.swa.trim(),
        chk: translations.chk.trim(),
        zhs: translations.zhs.trim(),
        sentenceId: editingSentenceId,
      });
      setMessage(editingSentenceId ? "Sentence updated." : copy.sentenceAdded);
      resetForm();
    } catch (error) {
      setMessage(extractErrorMessage(error, "Could not save sentence."));
    } finally {
      setIsSavingSentence(false);
    }
  }

  async function createSentence(input: {
    course: string;
    lesson: number;
    eng: string;
    spa: string;
    por: string;
    swa: string;
    chk: string;
    zhs: string;
    sentenceId?: string | null;
  }) {
    const supabase = createClient();
    const payload = {
      course: input.course,
      lesson: input.lesson,
      eng: input.eng,
      spa: input.spa,
      por: input.por,
      swa: input.swa,
      chk: input.chk,
      zhs: input.zhs,
      eng_audio: null,
      updated_at: new Date().toISOString(),
    };

    if (input.sentenceId) {
      const { data, error } = await supabase
        .from("phrases")
        .update(payload)
        .eq("id", input.sentenceId)
        .select("*")
        .single();
      if (error) throw error;

      const saved = data as PlainPhraseRow;
      setPhrases((current) => sortPhrases(current.map((phrase) => (phrase.id === saved.id ? saved : phrase))));
      return saved;
    }

    const { data, error } = await supabase
      .from("phrases")
      .insert({
        ...payload,
        conversation_points: 0,
      })
      .select("*")
      .single();
    if (error) throw error;

    const saved = data as PlainPhraseRow;
    setPhrases((current) => sortPhrases([...current, saved]));
    return saved;
  }

  async function requestTranslations(sentence: string) {
    const trimmedSentence = sentence.trim();
    if (!trimmedSentence) {
      throw new Error(copy.aiTranslationsRequireEnglish);
    }

    const response = await fetch("/api/admin/sentence-translations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ englishSentence: trimmedSentence }),
    });

    const result = (await response.json().catch(() => null)) as
      | (Partial<TranslationResponse> & { error?: string })
      | null;

    if (!response.ok) {
      throw new Error(result?.error || copy.aiTranslationsFailed);
    }

    return {
      spanish: result?.spanish?.trim() ?? "",
      portuguese: result?.portuguese?.trim() ?? "",
      swahili: result?.swahili?.trim() ?? "",
      chuukese: result?.chuukese?.trim() ?? "",
      simplifiedChinese: result?.simplifiedChinese?.trim() ?? "",
    } satisfies TranslationResponse;
  }

  function mergeMissingTranslations(
    current: SentenceTranslations,
    generated: TranslationResponse,
    fillAll = false,
  ): SentenceTranslations {
    const next = { ...current };
    for (const field of TRANSLATION_FIELDS) {
      const responseKey = ROW_ACTION_LABELS[field.key];
      if (fillAll || !current[field.key].trim()) {
        next[field.key] = generated[responseKey];
      }
    }
    return next;
  }

  async function autofillTranslations() {
    const sentence = englishSentence.trim();
    if (!sentence) {
      setMessage(copy.aiTranslationsRequireEnglish);
      return;
    }

    setIsAutofilling(true);
    setMessage(null);

    try {
      const generated = await requestTranslations(sentence);
      setTranslations(mergeMissingTranslations(EMPTY_TRANSLATIONS, generated, true));
      setMessage(copy.aiTranslationsReady);
    } catch (error) {
      const rawMessage = extractErrorMessage(error, copy.aiTranslationsFailed);
      const errorMessage = rawMessage.includes("OPENAI_API_KEY")
        ? copy.aiTranslationsConfigMissing
        : rawMessage;
      setMessage(errorMessage);
    } finally {
      setIsAutofilling(false);
    }
  }

  function updateTranslation(key: TranslationFieldKey, value: string) {
    setTranslations((current) => ({ ...current, [key]: value }));
  }

  function resetForm() {
    setEditingSentenceId(null);
    setEnglishSentence("");
    setTranslations(EMPTY_TRANSLATIONS);
  }

  function beginEdit(sentence: PlainPhraseRow) {
    if (!activeLesson || lessonLookupKey(sentence.course, sentence.lesson) !== lessonLookupKey(activeLesson.course, activeLesson.sequence_number)) {
      const matchingLesson = lessons.find(
        (lesson) => lessonLookupKey(lesson.course, lesson.sequence_number) === lessonLookupKey(sentence.course, sentence.lesson),
      );
      if (matchingLesson) {
        setLessonId(matchingLesson.id);
      }
    }

    setEditingSentenceId(sentence.id);
    setEnglishSentence(sentence.eng);
    setTranslations(phraseTranslations(sentence));
    setMessage(`Editing sentence ${sentence.eng}`);
  }

  async function savePhraseUpdate(sentenceId: string, nextTranslations: SentenceTranslations, nextEnglish: string) {
    if (!supabaseConfigured()) {
      throw new Error(copy.supabaseMissing);
    }

    const supabase = createClient();
    const { data, error } = await supabase
      .from("phrases")
      .update({
        eng: nextEnglish.trim(),
        spa: nextTranslations.spa.trim(),
        por: nextTranslations.por.trim(),
        swa: nextTranslations.swa.trim(),
        chk: nextTranslations.chk.trim(),
        zhs: nextTranslations.zhs.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", sentenceId)
      .select("*")
      .single();

    if (error) throw error;

    const saved = data as PlainPhraseRow;
    setPhrases((current) => sortPhrases(current.map((phrase) => (phrase.id === saved.id ? saved : phrase))));
    if (editingSentenceId === sentenceId) {
      setTranslations(phraseTranslations(saved));
      setEnglishSentence(saved.eng);
    }
  }

  async function createBulkSentence(
    lesson: NonNullable<ReturnType<typeof getChosenLesson>>,
    english: string,
  ) {
    const saved = await createSentence({
      course: lesson.course.trim(),
      lesson: lesson.sequence_number,
      eng: english,
      spa: "",
      por: "",
      swa: "",
      chk: "",
      zhs: "",
    });

    try {
      const generated = await requestTranslations(english);
      const merged = mergeMissingTranslations(phraseTranslations(saved), generated);
      await savePhraseUpdate(saved.id, merged, english);
      return { saved: true, translated: true as const, errorMessage: null };
    } catch (error) {
      const rawMessage = extractErrorMessage(error, copy.aiTranslationsFailed);
      return {
        saved: true,
        translated: false as const,
        errorMessage: rawMessage.includes("OPENAI_API_KEY") ? copy.aiTranslationsConfigMissing : rawMessage,
      };
    }
  }

  async function saveBulkSentences() {
    if (!supabaseConfigured()) {
      setMessage(copy.supabaseMissing);
      return;
    }

    const chosenLesson = getChosenLesson();
    if (!chosenLesson) {
      setMessage(copy.createLessonFirst);
      return;
    }

    if (parsedBulkSentences.length === 0) {
      setMessage("Paste one or more sentences first.");
      return;
    }

    setIsBulkSaving(true);
    setMessage(null);
    setBulkProgress({ completed: 0, total: parsedBulkSentences.length, current: parsedBulkSentences[0] ?? null });

    let savedCount = 0;
    let translatedCount = 0;
    const failures: string[] = [];

    try {
      for (const [index, sentence] of parsedBulkSentences.entries()) {
        setBulkProgress({
          completed: index,
          total: parsedBulkSentences.length,
          current: sentence,
        });

        try {
          const result = await createBulkSentence(chosenLesson, sentence);
          savedCount += 1;
          if (result.translated) {
            translatedCount += 1;
          } else if (result.errorMessage) {
            failures.push(`${sentence}: ${result.errorMessage}`);
          }
        } catch (error) {
          const rawMessage = extractErrorMessage(error, copy.aiTranslationsFailed);
          failures.push(`${sentence}: ${rawMessage}`);
        }

        setBulkProgress({
          completed: index + 1,
          total: parsedBulkSentences.length,
          current: sentence,
        });
      }

      if (failures.length === 0) {
        setMessage(`Saved and translated ${translatedCount} sentence${translatedCount === 1 ? "" : "s"}.`);
        setBulkEnglishSentences("");
      } else if (savedCount > 0) {
        setMessage(
          `Saved ${savedCount} sentence${savedCount === 1 ? "" : "s"} and translated ${translatedCount}, but ${failures.length} translation request${failures.length === 1 ? "" : "s"} failed. First issue: ${failures[0]}`,
        );
      } else {
        setMessage(`No sentences were imported. First issue: ${failures[0]}`);
      }
    } finally {
      setIsBulkSaving(false);
      setBulkProgress((current) => ({ ...current, current: null }));
    }
  }

  async function backfillSentence(sentence: PlainPhraseRow) {
    if (!hasMissingTranslations(sentence)) {
      setMessage("This sentence already has all translations.");
      return;
    }

    setBusySentenceId(sentence.id);
    setMessage(null);
    try {
      const generated = await requestTranslations(sentence.eng);
      const merged = mergeMissingTranslations(phraseTranslations(sentence), generated);
      await savePhraseUpdate(sentence.id, merged, sentence.eng);
      setMessage("Missing translations filled.");
    } catch (error) {
      const rawMessage = extractErrorMessage(error, copy.aiTranslationsFailed);
      setMessage(rawMessage.includes("OPENAI_API_KEY") ? copy.aiTranslationsConfigMissing : rawMessage);
    } finally {
      setBusySentenceId(null);
    }
  }

  async function backfillLesson() {
    const targets = lessonSentences.filter(hasMissingTranslations);
    if (targets.length === 0) {
      setMessage("Every sentence in this lesson already has all translations.");
      return;
    }

    setIsBulkBackfilling(true);
    setMessage(null);
    try {
      for (const sentence of targets) {
        const generated = await requestTranslations(sentence.eng);
        const merged = mergeMissingTranslations(phraseTranslations(sentence), generated);
        await savePhraseUpdate(sentence.id, merged, sentence.eng);
      }
      setMessage(`Filled missing translations for ${targets.length} sentence${targets.length === 1 ? "" : "s"}.`);
    } catch (error) {
      const rawMessage = extractErrorMessage(error, copy.aiTranslationsFailed);
      setMessage(rawMessage.includes("OPENAI_API_KEY") ? copy.aiTranslationsConfigMissing : rawMessage);
    } finally {
      setIsBulkBackfilling(false);
    }
  }

  async function deleteSentence(sentence: PlainPhraseRow) {
    if (!supabaseConfigured()) {
      setMessage(copy.supabaseMissing);
      return;
    }

    if (typeof window !== "undefined" && !window.confirm(`Delete this sentence?\n\n${sentence.eng}`)) {
      return;
    }

    setBusySentenceId(sentence.id);
    setMessage(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("phrases").delete().eq("id", sentence.id);
      if (error) throw error;

      setPhrases((current) => current.filter((phrase) => phrase.id !== sentence.id));
      if (editingSentenceId === sentence.id) {
        resetForm();
      }
      setMessage("Sentence deleted.");
    } catch (error) {
      setMessage(extractErrorMessage(error, "Could not delete sentence."));
    } finally {
      setBusySentenceId(null);
    }
  }

  async function saveConversationPoints(sentence: PlainPhraseRow, rawValue: string) {
    if (!supabaseConfigured()) {
      setMessage(copy.supabaseMissing);
      return;
    }

    const nextPoints = Math.max(0, Number.parseInt(rawValue, 10) || 0);
    setBusySentenceId(sentence.id);
    setMessage(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("phrases")
        .update({
          conversation_points: nextPoints,
          updated_at: new Date().toISOString(),
        })
        .eq("id", sentence.id)
        .select("*")
        .single();

      if (error) throw error;

      const saved = data as PlainPhraseRow;
      setPhrases((current) => sortPhrases(current.map((phrase) => (phrase.id === saved.id ? saved : phrase))));
      setMessage(nextPoints > 0 ? "Conversation points saved. This sentence will appear in Conversations." : "Conversation points cleared.");
    } catch (error) {
      setMessage(extractErrorMessage(error, "Could not save conversation points."));
    } finally {
      setBusySentenceId(null);
    }
  }

  return (
    <AdminShell title={copy.addSentence}>
      <AdminGate>
        <Card className="border-0 bg-gradient-to-br from-slate-950 via-slate-900 to-sky-900 text-white shadow-2xl shadow-sky-950/30">
          <CardContent className="p-5">
            <form className="space-y-5" onSubmit={onSubmit}>
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-base text-white">{copy.lesson}</Label>
                    <Select value={lessonId} onValueChange={setLessonId}>
                      <SelectTrigger className="border-white/25 bg-white text-slate-950">
                        <SelectValue placeholder={copy.selectLesson} />
                      </SelectTrigger>
                      <SelectContent>
                        {lessons.map((lesson) => (
                          <SelectItem key={lesson.id} value={lesson.id}>
                            {lessonLabel(lesson, language)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-base text-white">{copy.englishSentenceLabel}</Label>
                    <Input
                      className="border-white/25 bg-white text-slate-950"
                      value={englishSentence}
                      onChange={(event) => setEnglishSentence(event.target.value)}
                      required
                    />
                  </div>
                  <Button
                    type="button"
                    onClick={autofillTranslations}
                    disabled={isAutofilling}
                    className="h-12 w-full bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:bg-cyan-200"
                  >
                    {isAutofilling ? copy.aiFillingTranslations : copy.aiFillTranslations}
                  </Button>
                  {TRANSLATION_FIELDS.map((field) => {
                    const label =
                      field.key === "spa"
                        ? copy.spanishTranslation
                        : field.key === "por"
                          ? copy.portugueseTranslation
                          : `${languageNames[field.languageCode]} Translation`;

                    return (
                      <div key={field.key} className="space-y-2">
                        <Label className="text-base text-white">{label}</Label>
                        <Input
                          className="border-white/25 bg-white text-slate-950"
                          value={translations[field.key]}
                          onChange={(event) => updateTranslation(field.key, event.target.value)}
                          required
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-3 rounded-3xl bg-white/10 p-4">
                  <p className="text-lg font-extrabold text-white">Current Pattern Images</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {ENGLISH_PATTERN_FIELDS.map((field) => {
                      const url = activePattern?.[field.key];
                      return (
                        <div key={field.key} className="rounded-2xl bg-white p-3 text-slate-950">
                          <p className="text-sm font-extrabold">{field.label}</p>
                          {url ? (
                            <Image
                              src={url}
                              alt={field.label}
                              width={480}
                              height={320}
                              className="mt-3 h-36 w-full rounded-xl bg-slate-100 object-contain"
                            />
                          ) : (
                            <div className="mt-3 flex h-36 items-center justify-center rounded-xl bg-slate-100 px-3 text-center text-sm font-bold text-slate-500">
                              No image for this slot yet
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  type="submit"
                  disabled={isSavingSentence}
                  className="h-12 flex-1 bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:bg-amber-200"
                >
                  {isSavingSentence ? "Saving..." : editingSentenceId ? "Save Sentence" : copy.addSentenceButton}
                </Button>
                {editingSentenceId ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={resetForm}
                    className="h-12 rounded-2xl bg-white text-slate-950 hover:bg-slate-100"
                  >
                    Cancel Edit
                  </Button>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="border-0 bg-white">
          <CardContent className="space-y-5 p-5">
            <div className="space-y-2">
              <p className="text-3xl font-black text-slate-950">Bulk Paste Sentences</p>
              <p className="text-lg font-semibold text-slate-700">
                Paste a spreadsheet column here. Each pasted cell becomes its own sentence in the selected lesson and gets AI translations automatically.
              </p>
            </div>

            <div className="space-y-2">
              <Label className="text-base text-slate-950">Pasted sentences</Label>
              <Textarea
                className="min-h-56 border-sky-200 bg-white text-lg font-semibold text-slate-950"
                value={bulkEnglishSentences}
                onChange={(event) => setBulkEnglishSentences(event.target.value)}
                placeholder={"I am learning English.\nShe is my teacher.\nWe will practice together."}
              />
              <p className="text-base font-bold text-slate-700">
                {parsedBulkSentences.length} sentence{parsedBulkSentences.length === 1 ? "" : "s"} ready to import
              </p>
            </div>

            {isBulkSaving ? (
              <div className="space-y-3 rounded-3xl bg-linear-to-r from-cyan-500 to-blue-600 p-4 text-white">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-lg font-extrabold">
                    Saving {bulkProgress.completed} of {bulkProgress.total}
                  </p>
                  <p className="max-w-2xl truncate text-base font-semibold text-white/90">
                    {bulkProgress.current ? bulkProgress.current : "Preparing import..."}
                  </p>
                </div>
                <Progress
                  value={bulkProgress.total > 0 ? (bulkProgress.completed / bulkProgress.total) * 100 : 0}
                  className="h-4 bg-white/30 [&_[data-slot=progress-indicator]]:bg-amber-300"
                />
              </div>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                onClick={() => void saveBulkSentences()}
                disabled={isBulkSaving || parsedBulkSentences.length === 0}
                className="h-12 flex-1 bg-linear-to-r from-rose-500 via-orange-500 to-amber-400 text-white hover:from-rose-500/90 hover:via-orange-500/90 hover:to-amber-400/90 disabled:opacity-60"
              >
                {isBulkSaving
                  ? "Saving Sentences..."
                  : parsedBulkSentences.length > 0
                    ? `Save ${parsedBulkSentences.length} Sentences with AI`
                    : "Paste Sentences to Import"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setBulkEnglishSentences("")}
                disabled={isBulkSaving || !bulkEnglishSentences}
                className="h-12 rounded-2xl bg-slate-100 text-slate-950 hover:bg-slate-200"
              >
                Clear Paste
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 bg-white">
          <CardContent className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-2xl font-extrabold text-slate-950">Current Lesson Sentences</p>
                <p className="text-base font-semibold text-slate-600">
                  {lessonSentences.length} sentence{lessonSentences.length === 1 ? "" : "s"} in this lesson
                </p>
              </div>
              <Button
                type="button"
                onClick={backfillLesson}
                disabled={isBulkBackfilling || missingTranslationCount === 0}
                className="h-12 rounded-2xl bg-linear-to-r from-cyan-500 to-blue-500 px-5 text-white hover:from-cyan-500/90 hover:to-blue-500/90 disabled:opacity-60"
              >
                {isBulkBackfilling
                  ? "Filling Missing..."
                  : missingTranslationCount > 0
                    ? `AI Fill ${missingTranslationCount} Missing`
                    : "All Translations Present"}
              </Button>
            </div>

            {lessonSentences.length > 0 ? (
              <div className="space-y-3">
                {lessonSentences.map((sentence, index) => (
                  <div
                    key={sentence.id}
                    className="rounded-3xl border-0 bg-gradient-to-r from-rose-500 via-orange-500 to-amber-400 p-[2px]"
                  >
                    <div className="rounded-[calc(1.5rem-2px)] bg-white p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-extrabold uppercase tracking-[0.18em] text-slate-500">
                            Sentence {index + 1}
                          </p>
                          {hasMissingTranslations(sentence) ? (
                            <p className="mt-1 text-sm font-bold text-amber-700">Missing one or more translations</p>
                          ) : (
                            <p className="mt-1 text-sm font-bold text-emerald-700">All translations filled</p>
                          )}
                        </div>
                        <div className="flex items-end gap-2">
                          <div className="space-y-1">
                            <Label htmlFor={`conversation-points-${sentence.id}`} className="text-sm font-extrabold text-slate-700">
                              Conversation points
                            </Label>
                            <Input
                              id={`conversation-points-${sentence.id}`}
                              type="number"
                              min={0}
                              inputMode="numeric"
                              defaultValue={sentence.conversation_points}
                              disabled={busySentenceId === sentence.id}
                              className="h-11 w-28 rounded-2xl border-2 border-emerald-200 bg-white text-lg font-black text-slate-950"
                              onBlur={(event) => {
                                if (Number.parseInt(event.currentTarget.value, 10) !== sentence.conversation_points) {
                                  void saveConversationPoints(sentence, event.currentTarget.value);
                                }
                              }}
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => beginEdit(sentence)}
                            disabled={busySentenceId === sentence.id}
                            className="rounded-2xl bg-slate-100 text-slate-950 hover:bg-slate-200"
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            onClick={() => void backfillSentence(sentence)}
                            disabled={busySentenceId === sentence.id || !hasMissingTranslations(sentence)}
                            className="rounded-2xl bg-cyan-500 text-white hover:bg-cyan-400 disabled:opacity-60"
                          >
                            {busySentenceId === sentence.id ? "Working..." : "AI Fill Missing"}
                          </Button>
                          <Button
                            type="button"
                            onClick={() => void deleteSentence(sentence)}
                            disabled={busySentenceId === sentence.id}
                            className="rounded-2xl bg-rose-500 text-white hover:bg-rose-400 disabled:opacity-60"
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                      <p className="mt-2 text-xl font-extrabold text-slate-950">{sentence.eng}</p>
                      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {TRANSLATION_FIELDS.map((field) => (
                          <div key={field.key} className={`rounded-2xl p-3 ${field.panelClassName}`}>
                            <p className="text-sm font-extrabold text-slate-900">{languageNames[field.languageCode]} Translation</p>
                            <p className="mt-1 text-base font-semibold text-slate-800">
                              {sentence[field.key].trim() || field.emptyLabel}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-3xl bg-slate-100 p-6 text-center text-base font-bold text-slate-600">
                No sentences saved for this lesson yet.
              </div>
            )}
          </CardContent>
        </Card>
        {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
      </AdminGate>
    </AdminShell>
  );
}
