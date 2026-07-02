"use client";

import { AppShell } from "@/components/app/app-shell";
import { useCurriculum } from "@/components/app/use-curriculum";
import { useAuth } from "@/components/providers/auth-provider";
import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { lessonLabel } from "@/lib/content";
import { Language } from "@/lib/types";
import { CheckCircle2, MessageCircle, Repeat2, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const WEEKLY_GOAL_POINTS = 50;

const conversationCopyByLanguage: Record<
  Language,
  {
    title: string;
    subtitle: string;
    weeklyGoal: string;
    pointsSince: (weekStart: string) => string;
    goalComplete: string;
    toGo: (points: number) => string;
    signInTitle: string;
    signInBody: string;
    chooseLesson: string;
    loadingLessons: string;
    selectLesson: string;
    loadingPoints: string;
    noPointPhrasesTitle: string;
    noPointPhrasesBody: string;
    pointsBadge: (points: number) => string;
    phraseProgress: (count: number, points: number) => string;
    saving: string;
    repeatAgain: string;
    saidIt: string;
    saveSignInRequired: string;
    loadError: string;
    saveError: string;
  }
> = {
  en: {
    title: "Conversations",
    subtitle: "Repeat lesson phrases and build 50 points each week.",
    weeklyGoal: "Weekly Goal",
    pointsSince: (weekStart) => `points since ${weekStart}`,
    goalComplete: "Goal complete",
    toGo: (points) => `${points} to go`,
    signInTitle: "Sign in to save points",
    signInBody: "Conversations needs your account so weekly points can be saved.",
    chooseLesson: "Choose a lesson",
    loadingLessons: "Loading lessons...",
    selectLesson: "Select a lesson",
    loadingPoints: "Loading your weekly points...",
    noPointPhrasesTitle: "No point phrases yet",
    noPointPhrasesBody: "Ask an admin to assign conversation points to this lesson's phrases.",
    pointsBadge: (points) => `${points} pts`,
    phraseProgress: (count, points) => `${count} time${count === 1 ? "" : "s"} · ${points} points`,
    saving: "Saving...",
    repeatAgain: "Repeat again",
    saidIt: "I said it",
    saveSignInRequired: "Sign in to save your weekly conversation points.",
    loadError: "Could not load conversation points.",
    saveError: "Could not save conversation points.",
  },
  es: {
    title: "Conversaciones",
    subtitle: "Repite frases de la lección y suma 50 puntos cada semana.",
    weeklyGoal: "Meta semanal",
    pointsSince: (weekStart) => `puntos desde ${weekStart}`,
    goalComplete: "Meta completa",
    toGo: (points) => `faltan ${points}`,
    signInTitle: "Inicia sesión para guardar puntos",
    signInBody: "Conversaciones necesita tu cuenta para guardar tus puntos semanales.",
    chooseLesson: "Elige una lección",
    loadingLessons: "Cargando lecciones...",
    selectLesson: "Selecciona una lección",
    loadingPoints: "Cargando tus puntos semanales...",
    noPointPhrasesTitle: "Todavía no hay frases con puntos",
    noPointPhrasesBody: "Pide a un administrador que asigne puntos de conversación a las frases de esta lección.",
    pointsBadge: (points) => `${points} pts`,
    phraseProgress: (count, points) => `${count} vez${count === 1 ? "" : "es"} · ${points} puntos`,
    saving: "Guardando...",
    repeatAgain: "Repetir otra vez",
    saidIt: "Ya lo dije",
    saveSignInRequired: "Inicia sesión para guardar tus puntos semanales de conversación.",
    loadError: "No se pudieron cargar los puntos de conversación.",
    saveError: "No se pudieron guardar los puntos de conversación.",
  },
  pt: {
    title: "Conversas",
    subtitle: "Repita frases da lição e junte 50 pontos por semana.",
    weeklyGoal: "Meta semanal",
    pointsSince: (weekStart) => `pontos desde ${weekStart}`,
    goalComplete: "Meta completa",
    toGo: (points) => `faltam ${points}`,
    signInTitle: "Entre para salvar pontos",
    signInBody: "Conversas precisa da sua conta para salvar seus pontos semanais.",
    chooseLesson: "Escolha uma lição",
    loadingLessons: "Carregando lições...",
    selectLesson: "Selecione uma lição",
    loadingPoints: "Carregando seus pontos semanais...",
    noPointPhrasesTitle: "Ainda não há frases com pontos",
    noPointPhrasesBody: "Peça a um administrador para atribuir pontos de conversa às frases desta lição.",
    pointsBadge: (points) => `${points} pts`,
    phraseProgress: (count, points) => `${count} vez${count === 1 ? "" : "es"} · ${points} pontos`,
    saving: "Salvando...",
    repeatAgain: "Repetir de novo",
    saidIt: "Eu falei",
    saveSignInRequired: "Entre para salvar seus pontos semanais de conversa.",
    loadError: "Não foi possível carregar os pontos de conversa.",
    saveError: "Não foi possível salvar os pontos de conversa.",
  },
  sw: {
    title: "Mazungumzo",
    subtitle: "Rudia vishazi vya somo na upate pointi 50 kila wiki.",
    weeklyGoal: "Lengo la wiki",
    pointsSince: (weekStart) => `pointi tangu ${weekStart}`,
    goalComplete: "Lengo limekamilika",
    toGo: (points) => `${points} zimebaki`,
    signInTitle: "Ingia ili kuhifadhi pointi",
    signInBody: "Mazungumzo yanahitaji akaunti yako ili kuhifadhi pointi za kila wiki.",
    chooseLesson: "Chagua somo",
    loadingLessons: "Inapakia masomo...",
    selectLesson: "Chagua somo",
    loadingPoints: "Inapakia pointi zako za wiki...",
    noPointPhrasesTitle: "Hakuna vishazi vyenye pointi bado",
    noPointPhrasesBody: "Mwombe msimamizi aweke pointi za mazungumzo kwa vishazi vya somo hili.",
    pointsBadge: (points) => `${points} pts`,
    phraseProgress: (count, points) => `mara ${count} · pointi ${points}`,
    saving: "Inahifadhi...",
    repeatAgain: "Rudia tena",
    saidIt: "Nimesema",
    saveSignInRequired: "Ingia ili kuhifadhi pointi zako za mazungumzo za kila wiki.",
    loadError: "Haikuweza kupakia pointi za mazungumzo.",
    saveError: "Haikuweza kuhifadhi pointi za mazungumzo.",
  },
  chk: {
    title: "Conversations",
    subtitle: "Repeat lesson phrases and build 50 points each week.",
    weeklyGoal: "Weekly Goal",
    pointsSince: (weekStart) => `points since ${weekStart}`,
    goalComplete: "Goal complete",
    toGo: (points) => `${points} to go`,
    signInTitle: "Sign in to save points",
    signInBody: "Conversations needs your account so weekly points can be saved.",
    chooseLesson: "Choose a lesson",
    loadingLessons: "Loading lessons...",
    selectLesson: "Select a lesson",
    loadingPoints: "Loading your weekly points...",
    noPointPhrasesTitle: "No point phrases yet",
    noPointPhrasesBody: "Ask an admin to assign conversation points to this lesson's phrases.",
    pointsBadge: (points) => `${points} pts`,
    phraseProgress: (count, points) => `${count} time${count === 1 ? "" : "s"} · ${points} points`,
    saving: "Saving...",
    repeatAgain: "Repeat again",
    saidIt: "I said it",
    saveSignInRequired: "Sign in to save your weekly conversation points.",
    loadError: "Could not load conversation points.",
    saveError: "Could not save conversation points.",
  },
  zh: {
    title: "对话",
    subtitle: "重复练习课程短语，每周获得 50 分。",
    weeklyGoal: "每周目标",
    pointsSince: (weekStart) => `自 ${weekStart} 起的分数`,
    goalComplete: "目标完成",
    toGo: (points) => `还差 ${points} 分`,
    signInTitle: "登录以保存分数",
    signInBody: "对话活动需要你的账号来保存每周分数。",
    chooseLesson: "选择课程",
    loadingLessons: "正在加载课程...",
    selectLesson: "选择一节课程",
    loadingPoints: "正在加载你的每周分数...",
    noPointPhrasesTitle: "还没有带分数的短语",
    noPointPhrasesBody: "请管理员为这节课程的短语分配对话分数。",
    pointsBadge: (points) => `${points} 分`,
    phraseProgress: (count, points) => `${count} 次 · ${points} 分`,
    saving: "正在保存...",
    repeatAgain: "再重复一次",
    saidIt: "我说了",
    saveSignInRequired: "请登录以保存你的每周对话分数。",
    loadError: "无法加载对话分数。",
    saveError: "无法保存对话分数。",
  },
};

type ConversationLog = {
  id: string;
  user_id: string;
  phrase_id: string;
  lesson_id: string;
  week_start_date: string;
  points_awarded: number;
  created_at: string;
};

type ConversationPhrase = {
  id: string;
  lessonId: string;
  english: string;
  translation: string;
  points: number;
};

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function currentWeekStartDate() {
  const date = new Date();
  const day = date.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + mondayOffset);
  date.setHours(0, 0, 0, 0);
  return localDateString(date);
}

export default function ConversationsPage() {
  const { language } = useLanguage();
  const copy = conversationCopyByLanguage[language];
  const { lessons, vocab, loading: curriculumLoading } = useCurriculum();
  const { user, profile, loading: authLoading } = useAuth();
  const selectedCourse = profile?.selected_course ?? null;
  const weekStart = useMemo(() => currentWeekStartDate(), []);

  const [selectedLessonId, setSelectedLessonId] = useState("");
  const [logs, setLogs] = useState<ConversationLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [busyPhraseId, setBusyPhraseId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const phrases = useMemo<ConversationPhrase[]>(() => {
    return vocab
      .filter((item) => item.item_type?.toLowerCase() === "phrase")
      .filter((item) => (item.conversation_points ?? 0) > 0)
      .filter((item) => {
        if (!selectedCourse) return true;
        const lesson = lessons.find((entry) => entry.id === item.lesson_id);
        return lesson?.course === selectedCourse;
      })
      .map((item) => ({
        id: item.id,
        lessonId: item.lesson_id,
        english: item.english_text,
        translation:
          language === "es"
            ? item.spanish_text
            : language === "pt"
              ? item.portuguese_text
              : language === "sw"
                ? item.swahili_text || item.english_text
                : language === "chk"
                  ? item.chuukese_text || item.english_text
                  : language === "zh"
                    ? item.chinese_text || item.english_text
                    : item.english_text,
        points: item.conversation_points ?? 0,
      }))
      .filter((item) => item.english.trim().split(/\s+/).length > 1);
  }, [language, lessons, selectedCourse, vocab]);

  const visibleLessons = useMemo(
    () =>
      lessons
        .filter((lesson) => !selectedCourse || lesson.course === selectedCourse)
        .filter((lesson) => phrases.some((phrase) => phrase.lessonId === lesson.id)),
    [lessons, phrases, selectedCourse],
  );

  useEffect(() => {
    if (visibleLessons.length === 0) {
      setSelectedLessonId("");
      return;
    }

    if (!selectedLessonId || !visibleLessons.some((lesson) => lesson.id === selectedLessonId)) {
      setSelectedLessonId(visibleLessons[0].id);
    }
  }, [selectedLessonId, visibleLessons]);

  const lessonPhrases = useMemo(
    () => phrases.filter((phrase) => phrase.lessonId === selectedLessonId),
    [phrases, selectedLessonId],
  );

  const weeklyTotal = useMemo(
    () => logs.reduce((total, log) => total + log.points_awarded, 0),
    [logs],
  );
  const progressValue = Math.min(100, (weeklyTotal / WEEKLY_GOAL_POINTS) * 100);

  const countsByPhrase = useMemo(() => {
    const counts = new Map<string, { count: number; points: number }>();
    for (const log of logs) {
      const current = counts.get(log.phrase_id) ?? { count: 0, points: 0 };
      counts.set(log.phrase_id, {
        count: current.count + 1,
        points: current.points + log.points_awarded,
      });
    }
    return counts;
  }, [logs]);

  useEffect(() => {
    async function loadLogs() {
      if (!user) {
        setLogs([]);
        return;
      }

      setLoadingLogs(true);
      setMessage(null);
      try {
        const response = await fetch(`/api/conversations?weekStart=${encodeURIComponent(weekStart)}`, {
          method: "GET",
          cache: "no-store",
        });
        const result = (await response.json().catch(() => null)) as
          | { logs?: ConversationLog[]; error?: string }
          | null;

        if (!response.ok) {
          throw new Error(result?.error ?? copy.loadError);
        }

        setLogs(result?.logs ?? []);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : copy.loadError;
        setMessage(errorMessage);
      } finally {
        setLoadingLogs(false);
      }
    }

    void loadLogs();
  }, [copy.loadError, user, weekStart]);

  async function recordPhrase(phrase: ConversationPhrase) {
    if (!user) {
      setMessage(copy.saveSignInRequired);
      return;
    }

    setBusyPhraseId(phrase.id);
    setMessage(null);
    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify({
          phrase_id: phrase.id,
          lesson_id: phrase.lessonId,
          week_start_date: weekStart,
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | { log?: ConversationLog; error?: string }
        | null;

      if (!response.ok || !result?.log) {
        throw new Error(result?.error ?? copy.saveError);
      }

      setLogs((current) => [result.log as ConversationLog, ...current]);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : copy.saveError;
      setMessage(errorMessage);
    } finally {
      setBusyPhraseId(null);
    }
  }

  return (
    <AppShell title={copy.title} subtitle={copy.subtitle}>
      <div className="space-y-5">
        <Card className="border-0 bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-500 text-white shadow-xl shadow-teal-500/30">
          <CardContent className="space-y-5 p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Trophy className="h-8 w-8" />
                  <p className="text-lg font-black">{copy.weeklyGoal}</p>
                </div>
                <p className="text-5xl font-black leading-none">{weeklyTotal}/{WEEKLY_GOAL_POINTS}</p>
                <p className="text-lg font-semibold text-white/90">{copy.pointsSince(weekStart)}</p>
              </div>
              <Badge className="bg-white px-4 py-2 text-base font-black text-teal-700">
                {weeklyTotal >= WEEKLY_GOAL_POINTS ? copy.goalComplete : copy.toGo(Math.max(0, WEEKLY_GOAL_POINTS - weeklyTotal))}
              </Badge>
            </div>
            <Progress value={progressValue} className="h-4 bg-white/30 [&_[data-slot=progress-indicator]]:bg-amber-300" />
          </CardContent>
        </Card>

        {!user && !authLoading ? (
          <Card className="border-0 bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500 text-white">
            <CardContent className="p-5">
              <p className="text-2xl font-black">{copy.signInTitle}</p>
              <p className="mt-2 text-lg font-semibold text-white/95">{copy.signInBody}</p>
            </CardContent>
          </Card>
        ) : null}

        <Card className="border-0 bg-white shadow-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-3xl font-black text-slate-950">
              <MessageCircle className="h-8 w-8 text-teal-600" />
              {copy.chooseLesson}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select value={selectedLessonId} onValueChange={setSelectedLessonId} disabled={visibleLessons.length === 0}>
              <SelectTrigger className="h-14 w-full rounded-2xl border-2 text-lg font-bold">
                <SelectValue placeholder={curriculumLoading ? copy.loadingLessons : copy.selectLesson} />
              </SelectTrigger>
              <SelectContent>
                {visibleLessons.map((lesson) => (
                  <SelectItem key={lesson.id} value={lesson.id}>
                    {lessonLabel(lesson, language)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {message ? (
              <p className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-4 text-base font-bold text-amber-800">{message}</p>
            ) : null}

            {loadingLogs ? (
              <p className="rounded-2xl bg-slate-100 p-4 text-lg font-bold text-slate-700">{copy.loadingPoints}</p>
            ) : null}
          </CardContent>
        </Card>

        {lessonPhrases.length === 0 ? (
          <Card className="border-0 bg-gradient-to-r from-slate-700 to-slate-900 text-white">
            <CardContent className="p-5">
              <p className="text-2xl font-black">{copy.noPointPhrasesTitle}</p>
              <p className="mt-2 text-lg font-semibold text-white/90">
                {copy.noPointPhrasesBody}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {lessonPhrases.map((phrase) => {
              const completed = countsByPhrase.get(phrase.id) ?? { count: 0, points: 0 };
              return (
                <Card key={phrase.id} className="border-2 border-teal-100 bg-white shadow-lg">
                  <CardContent className="space-y-4 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-2">
                        <p className="text-2xl font-black leading-tight text-slate-950">{phrase.english}</p>
                        <p className="text-lg font-semibold text-slate-700">{phrase.translation}</p>
                      </div>
                      <Badge className="bg-teal-100 px-4 py-2 text-base font-black text-teal-800">
                        {copy.pointsBadge(phrase.points)}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3">
                      <div className="flex items-center gap-2 text-slate-800">
                        {completed.count > 0 ? (
                          <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                        ) : (
                          <Repeat2 className="h-6 w-6 text-slate-500" />
                        )}
                        <p className="text-base font-black">
                          {copy.phraseProgress(completed.count, completed.points)}
                        </p>
                      </div>
                      <Button
                        type="button"
                        onClick={() => void recordPhrase(phrase)}
                        disabled={!user || busyPhraseId === phrase.id}
                        className="h-12 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 text-base font-black text-white hover:from-emerald-500/90 hover:to-teal-500/90 disabled:opacity-60"
                      >
                        {busyPhraseId === phrase.id ? copy.saving : completed.count > 0 ? copy.repeatAgain : copy.saidIt}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
