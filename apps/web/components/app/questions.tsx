"use client";

import { useCourseProgress } from "@/components/app/use-course-progress";
import { useCurriculum } from "@/components/app/use-curriculum";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { lessonLabel } from "@/lib/content";
import { cn } from "@/lib/utils";
import { CheckCircle2, Circle, MessageCircleQuestion, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";

type ValidationResult = {
  isCorrect: boolean;
  bestMatch: string | null;
  issues: string[];
};

type WeeklyTodo = {
  id: string;
  lessonId: string;
  question: string;
  answer: string;
  checked: boolean;
};

const PROMPT_ROW_COUNT = 4;
const STORAGE_KEY = "ecb-questions-weekly";
const NAME_SLOT = "__name__";
const NON_NAME_CAPITALIZED_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "can",
  "do",
  "does",
  "he",
  "her",
  "his",
  "how",
  "i",
  "if",
  "in",
  "is",
  "it",
  "my",
  "our",
  "she",
  "the",
  "their",
  "they",
  "this",
  "we",
  "what",
  "when",
  "where",
  "who",
  "why",
  "you",
  "your",
]);

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(value: string) {
  return normalizeText(value).split(" ").filter(Boolean);
}

function rawTokens(value: string) {
  return value.match(/[A-Za-z0-9']+/g) ?? [];
}

function isFlexibleNameToken(token: string) {
  const cleaned = token.replace(/[^A-Za-z']/g, "");
  if (!cleaned) return false;
  if (cleaned.toUpperCase() === cleaned) return false;
  const startsWithUppercase = /^[A-Z]/.test(cleaned);
  if (!startsWithUppercase) return false;

  return !NON_NAME_CAPITALIZED_WORDS.has(cleaned.toLowerCase());
}

function normalizedPatternTokens(value: string) {
  const originalTokens = rawTokens(value);
  const normalizedTokens = tokenize(value);

  return normalizedTokens.map((token, index) => (isFlexibleNameToken(originalTokens[index] ?? "") ? NAME_SLOT : token));
}

function matchesPattern(input: string, phrase: string) {
  const inputTokens = tokenize(input);
  const patternTokens = normalizedPatternTokens(phrase);

  if (inputTokens.length !== patternTokens.length) return false;

  return patternTokens.every((token, index) => token === NAME_SLOT || token === inputTokens[index]);
}

function levenshteinDistance(a: string, b: string) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const rows = b.length + 1;
  const cols = a.length + 1;
  const matrix = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => (row === 0 ? col : col === 0 ? row : 0))
  );

  for (let row = 1; row < rows; row += 1) {
    for (let col = 1; col < cols; col += 1) {
      const cost = a[col - 1] === b[row - 1] ? 0 : 1;
      matrix[row][col] = Math.min(
        matrix[row - 1][col] + 1,
        matrix[row][col - 1] + 1,
        matrix[row - 1][col - 1] + cost
      );
    }
  }

  return matrix[rows - 1][cols - 1];
}

function getWeekKey(date = new Date()) {
  const local = new Date(date);
  const day = local.getDay();
  const distanceFromMonday = (day + 6) % 7;
  local.setHours(0, 0, 0, 0);
  local.setDate(local.getDate() - distanceFromMonday);
  return local.toISOString().slice(0, 10);
}

function bestMatchForInput(input: string, phrases: string[]) {
  const normalizedInput = normalizeText(input);
  if (!normalizedInput) return null;
  const inputTokens = tokenize(input);

  let best: { phrase: string; score: number } | null = null;

  for (const phrase of phrases) {
    const patternTokens = normalizedPatternTokens(phrase);
    const comparisonPhrase = patternTokens.map((token, index) => (token === NAME_SLOT ? inputTokens[index] ?? token : token)).join(" ");
    const distance = levenshteinDistance(normalizedInput, comparisonPhrase);
    const maxLength = Math.max(normalizedInput.length, comparisonPhrase.length, 1);
    const normalizedDistance = distance / maxLength;
    const tokenDistance = levenshteinDistance(inputTokens.join(" "), comparisonPhrase);
    const score = normalizedDistance + tokenDistance / 100;

    if (!best || score < best.score) {
      best = { phrase, score };
    }
  }

  return best?.phrase ?? null;
}

function uniqueWords(values: string[]) {
  return Array.from(new Set(values));
}

function buildIssues(input: string, match: string) {
  const inputTokens = tokenize(input);
  const matchTokens = tokenize(match);
  const patternTokens = normalizedPatternTokens(match);
  const issues: string[] = [];

  const fixedMatchTokens = matchTokens.filter((_, index) => patternTokens[index] !== NAME_SLOT);
  const missingWords = uniqueWords(fixedMatchTokens.filter((token) => !inputTokens.includes(token)));
  const extraWords = uniqueWords(
    inputTokens.filter((token, index) => {
      if (patternTokens[index] === NAME_SLOT) return false;
      return !fixedMatchTokens.includes(token);
    })
  );

  if (missingWords.length > 0) {
    issues.push(`Missing word${missingWords.length === 1 ? "" : "s"}: ${missingWords.join(", ")}`);
  }

  if (extraWords.length > 0) {
    issues.push(`Extra word${extraWords.length === 1 ? "" : "s"}: ${extraWords.join(", ")}`);
  }

  if (inputTokens.length === matchTokens.length && !matchesPattern(input, match)) {
    const sameWords = inputTokens.every((token, index) => {
      if (patternTokens[index] === NAME_SLOT) return true;
      return fixedMatchTokens.includes(token);
    });
    if (sameWords) {
      issues.push("The words are close, but the word order does not match yet.");
    }
  }

  const misspelledWords = uniqueWords(
    inputTokens.filter((token, index) => {
      if (patternTokens[index] === NAME_SLOT) return false;
      if (fixedMatchTokens.includes(token)) return false;
      return fixedMatchTokens.some((candidate) => {
        const distance = levenshteinDistance(token, candidate);
        return distance > 0 && distance <= 2;
      });
    })
  );

  if (misspelledWords.length > 0) {
    issues.push(`Possible misspelling${misspelledWords.length === 1 ? "" : "s"}: ${misspelledWords.join(", ")}`);
  }

  if (issues.length === 0) {
    issues.push("The sentence pattern is close, but it does not match one of this lesson's phrases yet.");
  }

  return issues;
}

function validateSentence(input: string, phrases: string[]): ValidationResult {
  const normalizedInput = normalizeText(input);
  if (!normalizedInput) {
    return {
      isCorrect: false,
      bestMatch: null,
      issues: ["Type a sentence first."],
    };
  }

  for (const phrase of phrases) {
    if (matchesPattern(input, phrase)) {
      return {
        isCorrect: true,
        bestMatch: phrase,
        issues: [],
      };
    }
  }

  const bestMatch = bestMatchForInput(input, phrases);
  return {
    isCorrect: false,
    bestMatch,
    issues: bestMatch ? buildIssues(input, bestMatch) : ["No matching phrase was found for this lesson yet."],
  };
}

function storageScope(userId: string | null, lessonId: string) {
  return `${getWeekKey()}::${userId ?? "guest"}::${lessonId}`;
}

function readTodos(storageKey: string) {
  if (typeof window === "undefined" || !storageKey) return [];

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw) as Record<string, WeeklyTodo[]>;
    return parsed[storageKey] ?? [];
  } catch {
    return [];
  }
}

export function Questions() {
  const { lessons, vocab } = useCurriculum();
  const { user, profile } = useAuth();
  const selectedCourse = profile?.selected_course ?? null;
  const { defaultLessonId } = useCourseProgress({
    lessons,
    vocab,
    user,
    selectedCourse,
  });

  const [selectedLesson, setSelectedLesson] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [questionFeedback, setQuestionFeedback] = useState<ValidationResult | null>(null);
  const [answerFeedback, setAnswerFeedback] = useState<ValidationResult | null>(null);
  const [storageVersion, setStorageVersion] = useState(0);

  const visibleLessons = useMemo(
    () =>
      lessons
        .filter((lesson) => !selectedCourse || lesson.course === selectedCourse)
        .sort((a, b) => (a.sequence_number || a.lesson_number) - (b.sequence_number || b.lesson_number)),
    [lessons, selectedCourse]
  );

  const activeLesson = selectedLesson || defaultLessonId || visibleLessons[0]?.id || "";

  const lessonPhrases = useMemo(() => {
    if (!activeLesson) return [];

    return vocab
      .filter((item) => item.lesson_id === activeLesson && (item.item_type ?? "").trim().toLowerCase() === "phrase")
      .map((item) => item.english_text.trim())
      .filter(Boolean);
  }, [activeLesson, vocab]);

  const questionPhrases = useMemo(
    () => lessonPhrases.filter((phrase) => phrase.includes("?")),
    [lessonPhrases]
  );

  const answerPhrases = useMemo(
    () => lessonPhrases.filter((phrase) => !phrase.includes("?")),
    [lessonPhrases]
  );

  const todoStorageKey = useMemo(() => storageScope(user?.id ?? null, activeLesson), [activeLesson, user?.id]);
  const todos = useMemo(() => {
    void storageVersion;
    return readTodos(todoStorageKey);
  }, [storageVersion, todoStorageKey]);

  function persistTodos(nextTodos: WeeklyTodo[]) {
    if (typeof window === "undefined") return;

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as Record<string, WeeklyTodo[]>) : {};
      parsed[todoStorageKey] = nextTodos;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      setStorageVersion((current) => current + 1);
    } catch {
      // Ignore storage errors so the activity still works for the learner.
    }
  }

  function addTodo(question: string, answer: string) {
    const normalizedQuestion = normalizeText(question);
    if (!normalizedQuestion) return;

    const exists = todos.some((todo) => normalizeText(todo.question) === normalizedQuestion);
    if (exists) return;

    persistTodos([
      ...todos,
      {
        id: `${activeLesson}:${normalizedQuestion}`,
        lessonId: activeLesson,
        question: question.trim(),
        answer: answer.trim(),
        checked: false,
      },
    ]);
  }

  function validateCurrentPair() {
    const nextQuestion = validateSentence(question, questionPhrases);
    const nextAnswer = validateSentence(answer, answerPhrases);

    setQuestionFeedback(nextQuestion);
    setAnswerFeedback(nextAnswer);

    if (nextQuestion.isCorrect && nextAnswer.isCorrect) {
      addTodo(nextQuestion.bestMatch ?? question, nextAnswer.bestMatch ?? answer);
      setQuestion("");
      setAnswer("");
      setQuestionFeedback(null);
      setAnswerFeedback(null);
    }
  }

  function toggleTodo(id: string) {
    persistTodos(todos.map((todo) => (todo.id === id ? { ...todo, checked: !todo.checked } : todo)));
  }

  const completedTodos = todos.filter((todo) => todo.checked).length;
  const createdCount = todos.length;
  const questionNumber = Math.min(createdCount + 1, PROMPT_ROW_COUNT);
  const targetMet = createdCount >= PROMPT_ROW_COUNT;

  return (
    <section className="space-y-5">
      <Card className="border-0 bg-gradient-to-br from-emerald-500 via-green-500 to-teal-500 text-white shadow-xl shadow-emerald-500/30">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <MessageCircleQuestion className="h-6 w-6" />
              <CardTitle className="text-3xl font-black text-white">Questions</CardTitle>
            </div>
            <p className="text-lg font-semibold text-emerald-50">
              Write at least 4 questions you can ask someone based on the patterns from this week. Write an answer to each question.
            </p>
          </div>
          <Badge className="rounded-full bg-white text-emerald-700">
            {questionNumber} of 4 questions made
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div className="space-y-2">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-emerald-100">Lesson</p>
            <Select value={activeLesson} onValueChange={setSelectedLesson}>
              <SelectTrigger className="w-full border-white/50 bg-white text-slate-900">
                <SelectValue placeholder="Select lesson" />
              </SelectTrigger>
              <SelectContent>
                {visibleLessons.map((lesson) => (
                  <SelectItem key={lesson.id} value={lesson.id}>
                    {lessonLabel(lesson, "en")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-2xl bg-white/15 px-4 py-3 text-base font-semibold text-white">
            {questionPhrases.length} question patterns and {answerPhrases.length} answer patterns ready
          </div>
        </div>
      </CardContent>
      </Card>

      <div className="rounded-3xl bg-white p-5 text-slate-900 shadow-lg">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-lg font-bold text-emerald-700">
            <Sparkles className="h-5 w-5" />
            <span>{targetMet ? "Keep adding more if you want" : `Question ${questionNumber} of 4`}</span>
          </div>
          <Badge className="rounded-full bg-emerald-100 text-emerald-900">
            {createdCount} saved
          </Badge>
        </div>

        <div className="mt-4 space-y-4 rounded-2xl border-2 border-emerald-100 bg-emerald-50/70 p-4">
          <div className="space-y-2">
            <p className="text-base font-bold text-slate-800">Question</p>
            <Textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Example: What do you do every day?"
              className="min-h-20 text-lg"
            />
            {questionFeedback ? (
              <div className={cn("rounded-2xl p-3 text-base", questionFeedback.isCorrect ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-950")}>
                {questionFeedback.isCorrect ? (
                  <p className="font-semibold">Good job. That question matches this lesson.</p>
                ) : (
                  <div className="space-y-2">
                    <p className="font-semibold">Closest question match: {questionFeedback.bestMatch ?? "None yet"}</p>
                    {questionFeedback.issues.map((issue) => (
                      <p key={issue}>{issue}</p>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <p className="text-base font-bold text-slate-800">Answer</p>
            <Textarea
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder="Example: I work at a school."
              className="min-h-20 text-lg"
            />
            {answerFeedback ? (
              <div className={cn("rounded-2xl p-3 text-base", answerFeedback.isCorrect ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-950")}>
                {answerFeedback.isCorrect ? (
                  <p className="font-semibold">Good job. That answer matches this lesson.</p>
                ) : (
                  <div className="space-y-2">
                    <p className="font-semibold">Closest answer match: {answerFeedback.bestMatch ?? "None yet"}</p>
                    {answerFeedback.issues.map((issue) => (
                      <p key={issue}>{issue}</p>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <Button
            type="button"
            onClick={validateCurrentPair}
            className="w-full rounded-2xl bg-emerald-600 text-white hover:bg-emerald-700"
          >
            Check question and answer
          </Button>
        </div>
      </div>

      <div className="rounded-3xl bg-white p-5 text-slate-900 shadow-lg">
        <div className="flex items-center justify-between gap-3">
          <p className="text-2xl font-black">Weekly real-life practice</p>
          <Badge className="rounded-full bg-sky-600 text-white">
            {completedTodos}/{todos.length} asked
          </Badge>
        </div>

        {todos.length === 0 ? (
          <p className="mt-3 text-lg font-semibold text-slate-600">
            When a question and answer both match this lesson, they will appear here as a checklist for the week.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {todos.map((todo) => (
              <button
                key={todo.id}
                type="button"
                onClick={() => toggleTodo(todo.id)}
                className={cn(
                  "flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition",
                  todo.checked
                    ? "border-emerald-300 bg-emerald-50"
                    : "border-slate-200 bg-white hover:border-sky-300 hover:bg-sky-50/50"
                )}
              >
                <span className="pt-0.5">
                  {todo.checked ? (
                    <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                  ) : (
                    <Circle className="h-7 w-7 text-slate-500" />
                  )}
                </span>
                <span className="space-y-1">
                  <span className={cn("block text-lg font-black", todo.checked ? "text-emerald-800 line-through" : "text-slate-900")}>
                    {todo.question}
                  </span>
                  <span className="block text-base font-semibold text-slate-600">{todo.answer}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
