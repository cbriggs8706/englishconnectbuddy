"use client";

import { AppShell } from "@/components/app/app-shell";
import { useCurriculum } from "@/components/app/use-curriculum";
import { useAuth } from "@/components/providers/auth-provider";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { activityLabel, isMasteryScore } from "@/lib/activity-mastery";
import { languageLabel, lessonLabel, promptText } from "@/lib/content";
import { createClient, supabaseConfigured } from "@/lib/supabase/client";
import { Language, VocabularyItem, WordQuizLanguage, WordQuizSession } from "@/lib/types";
import Image from "next/image";
import QRCode from "qrcode";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const selectableLanguages: WordQuizLanguage[] = ["es", "pt", "sw", "chk", "zh"];
const WORD_QUIZ_SESSION_STORAGE_KEY = "ecb-word-quiz-session";

const baseCopy = {
  title: "Word Quiz",
  subtitle: "Get a volunteer to scan your QR code, then rate each word together.",
  signInTitle: "Sign in to save your score",
  signInBody: "Word Quiz saves a final score and mastery badge to your profile, so it needs a student account.",
  signInCta: "Go to Profile",
  setupTitle: "Start a new round",
  lesson: "Lesson",
  language: "Language",
  start: "Create QR code",
  creating: "Creating...",
  waitingTitle: "Waiting for volunteer approval",
  waitingBody: "Ask a volunteer to scan this QR code from their phone before you begin.",
  volunteerLink: "Volunteer link",
  approvedTitle: "Volunteer approved",
  approvedBody: "Say the English word out loud. Then confirm with your volunteer whether to choose Mastered or Needs Practice.",
  progress: "Progress",
  mastered: "Mastered",
  needsPractice: "Needs Practice",
  saving: "Saving...",
  scoreTitle: "Round complete",
  scoreBody: "Your final score has been saved.",
  masteryEarned: "Mastery earned",
  masteryPending: "Score 80% or higher to mark this activity mastered on your profile.",
  startAnother: "Start another round",
  noWords: "This lesson does not have any words yet.",
  loadingSession: "Loading session...",
};

function copyForLanguage(language: Language) {
  if (language === "es") {
    return {
      ...baseCopy,
      subtitle: "Haz que un voluntario escanee tu codigo QR y luego califiquen cada palabra juntos.",
      signInTitle: "Inicia sesion para guardar tu puntaje",
      signInBody: "Word Quiz guarda un puntaje final y una insignia de dominio en tu perfil, por eso necesita una cuenta del estudiante.",
      signInCta: "Ir al perfil",
      setupTitle: "Comenzar una nueva ronda",
      lesson: "Leccion",
      language: "Idioma",
      start: "Crear codigo QR",
      creating: "Creando...",
      waitingTitle: "Esperando aprobacion del voluntario",
      waitingBody: "Pide a un voluntario que escanee este codigo QR desde su telefono antes de comenzar.",
      volunteerLink: "Enlace del voluntario",
      approvedTitle: "Voluntario aprobado",
      approvedBody: "Di la palabra en ingles en voz alta. Luego confirma con tu voluntario si debes elegir Dominada o Necesita practica.",
      progress: "Progreso",
      mastered: "Dominada",
      needsPractice: "Necesita practica",
      saving: "Guardando...",
      scoreTitle: "Ronda completada",
      scoreBody: "Tu puntaje final ya fue guardado.",
      masteryEarned: "Dominio logrado",
      masteryPending: "Consigue 80% o mas para marcar esta actividad como dominada en tu perfil.",
      startAnother: "Comenzar otra ronda",
      noWords: "Esta leccion todavia no tiene palabras.",
      loadingSession: "Cargando sesion...",
    };
  }

  if (language === "pt") {
    return {
      ...baseCopy,
      subtitle: "Peca para um voluntario escanear seu codigo QR e depois avaliem cada palavra juntos.",
      signInTitle: "Entre para salvar sua pontuacao",
      signInBody: "Word Quiz salva uma pontuacao final e um selo de dominio no seu perfil, entao precisa de uma conta do aluno.",
      signInCta: "Ir ao perfil",
      setupTitle: "Comecar uma nova rodada",
      lesson: "Licao",
      language: "Idioma",
      start: "Criar codigo QR",
      creating: "Criando...",
      waitingTitle: "Aguardando aprovacao do voluntario",
      waitingBody: "Peca para um voluntario escanear este codigo QR do telefone dele antes de comecar.",
      volunteerLink: "Link do voluntario",
      approvedTitle: "Voluntario aprovado",
      approvedBody: "Diga a palavra em ingles em voz alta. Depois confirme com o voluntario se deve escolher Dominada ou Precisa praticar.",
      progress: "Progresso",
      mastered: "Dominada",
      needsPractice: "Precisa praticar",
      saving: "Salvando...",
      scoreTitle: "Rodada concluida",
      scoreBody: "Sua pontuacao final foi salva.",
      masteryEarned: "Dominio conquistado",
      masteryPending: "Alcance 80% ou mais para marcar esta atividade como dominada no seu perfil.",
      startAnother: "Comecar outra rodada",
      noWords: "Esta licao ainda nao tem palavras.",
      loadingSession: "Carregando sessao...",
    };
  }

  if (language === "sw") {
    return {
      ...baseCopy,
      subtitle: "Mwombe volunteer achanganue QR code yako, halafu mpime kila neno pamoja.",
      signInTitle: "Ingia ili uhifadhi alama yako",
      signInBody: "Word Quiz huhifadhi alama ya mwisho na ishara ya umilisi kwenye wasifu wako, kwa hiyo inahitaji akaunti ya mwanafunzi.",
      signInCta: "Nenda Wasifu",
      setupTitle: "Anza mzunguko mpya",
      lesson: "Somo",
      language: "Lugha",
      start: "Tengeneza QR code",
      creating: "Inatengeneza...",
      waitingTitle: "Inasubiri ruhusa ya volunteer",
      waitingBody: "Mwombe volunteer achanganue QR code hii kutoka simu yake kabla ya kuanza.",
      volunteerLink: "Kiungo cha volunteer",
      approvedTitle: "Volunteer amekubali",
      approvedBody: "Sema neno la Kiingereza kwa sauti. Kisha thibitisha na volunteer kama uchague Mastered au Needs Practice.",
      progress: "Maendeleo",
      saving: "Inahifadhi...",
      scoreTitle: "Mzunguko umekamilika",
      scoreBody: "Alama yako ya mwisho imehifadhiwa.",
      masteryEarned: "Umilisi umefikiwa",
      masteryPending: "Pata 80% au zaidi ili shughuli hii ionekane kuwa umeimudu kwenye wasifu wako.",
      startAnother: "Anza tena",
      noWords: "Somo hili bado halina maneno.",
      loadingSession: "Inapakia kipindi...",
    };
  }

  return baseCopy;
}

function defaultWordQuizLanguage(language: Language): WordQuizLanguage {
  return language === "en" ? "es" : (language as WordQuizLanguage);
}

export default function WordQuizPage() {
  const { language } = useLanguage();
  const text = useMemo(() => copyForLanguage(language), [language]);
  const { user, profile } = useAuth();
  const { lessons, vocab, loading: curriculumLoading } = useCurriculum();

  const [selectedLessonId, setSelectedLessonId] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState<WordQuizLanguage>(defaultWordQuizLanguage(language));
  const [sessionId, setSessionId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(WORD_QUIZ_SESSION_STORAGE_KEY);
  });
  const [session, setSession] = useState<WordQuizSession | null>(null);
  const [qrData, setQrData] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [savingResponse, setSavingResponse] = useState(false);

  const selectedCourse = profile?.selected_course?.trim() || "EC1";
  const courseLessons = useMemo(
    () => lessons.filter((lesson) => (lesson.course?.trim() || "EC1") === selectedCourse),
    [lessons, selectedCourse]
  );
  const wordItems = useMemo(() => vocab.filter((item) => item.item_type === "word"), [vocab]);
  const vocabById = useMemo(() => {
    const nextMap: Record<string, VocabularyItem> = {};
    for (const item of wordItems) {
      nextMap[item.id] = item;
    }
    return nextMap;
  }, [wordItems]);
  const selectedLesson = useMemo(
    () => courseLessons.find((lesson) => lesson.id === selectedLessonId) ?? courseLessons[0] ?? null,
    [courseLessons, selectedLessonId]
  );
  const resolvedSelectedLessonId = selectedLesson?.id ?? "";
  const selectedLessonWordCount = useMemo(
    () => wordItems.filter((item) => item.lesson_id === resolvedSelectedLessonId).length,
    [resolvedSelectedLessonId, wordItems]
  );
  const volunteerUrl = useMemo(() => {
    if (!sessionId || typeof window === "undefined") return "";
    return `${window.location.origin}/word-quiz/volunteer/${sessionId}`;
  }, [sessionId]);

  const totalWords = session?.word_ids.length ?? 0;
  const currentWordId =
    session && session.current_word_index < session.word_ids.length
      ? session.word_ids[session.current_word_index]
      : null;
  const currentItem = currentWordId ? vocabById[currentWordId] ?? null : null;
  const completedWords = session?.responses.length ?? 0;
  const progressPercent = totalWords > 0 ? Math.round((completedWords / totalWords) * 100) : 0;

  useEffect(() => {
    if (!sessionId) return;

    let cancelled = false;
    async function loadSession() {
      if (!supabaseConfigured()) return;
      const supabase = createClient();
      const { data, error } = await supabase
        .from("word_quiz_sessions")
        .select("*")
        .eq("id", sessionId)
        .maybeSingle();

      if (cancelled) return;
      if (error) {
        setMessage(error.message);
        return;
      }
      const nextSession = (data as WordQuizSession | null) ?? null;
      setSession(nextSession);
      if (
        typeof window !== "undefined" &&
        nextSession &&
        nextSession.status !== "waiting_for_volunteer" &&
        nextSession.status !== "ready" &&
        nextSession.status !== "active"
      ) {
        localStorage.removeItem(WORD_QUIZ_SESSION_STORAGE_KEY);
      }
    }

    void loadSession();
    const timer = window.setInterval(() => {
      void loadSession();
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [sessionId]);

  useEffect(() => {
    if (!volunteerUrl) return;

    void QRCode.toDataURL(volunteerUrl, { margin: 1, width: 1200 }).then(setQrData).catch(() => {
      setQrData(null);
    });
  }, [volunteerUrl]);

  async function handleCreateSession() {
    if (!user) {
      setMessage(text.signInBody);
      return;
    }
    if (!resolvedSelectedLessonId) {
      setMessage(text.noWords);
      return;
    }
    if (selectedLessonWordCount === 0) {
      setMessage(text.noWords);
      return;
    }

    setCreating(true);
    setMessage(null);

    const supabase = createClient();
    const { data, error } = await supabase.rpc("word_quiz_start_session", {
      p_lesson_id: resolvedSelectedLessonId,
      p_selected_language: selectedLanguage,
    });

    if (error || !data) {
      setMessage(error?.message ?? "Could not create Word Quiz session.");
      setCreating(false);
      return;
    }

    setSessionId(data as string);
    if (typeof window !== "undefined") {
      localStorage.setItem(WORD_QUIZ_SESSION_STORAGE_KEY, data as string);
    }
    setCreating(false);
  }

  async function handleResponse(nextValue: boolean) {
    if (!sessionId || !currentItem) return;
    setSavingResponse(true);
    setMessage(null);

    const supabase = createClient();
    const { error } = await supabase.rpc("word_quiz_record_response", {
      p_session_id: sessionId,
      p_vocab_id: currentItem.id,
      p_mastered: nextValue,
    });

    if (error) {
      setMessage(error.message);
      setSavingResponse(false);
      return;
    }

    const { data: refreshedSession, error: refreshError } = await supabase
      .from("word_quiz_sessions")
      .select("*")
      .eq("id", sessionId)
      .maybeSingle();

    if (refreshError) {
      setMessage(refreshError.message);
    } else {
      setSession((refreshedSession as WordQuizSession | null) ?? null);
    }

    setSavingResponse(false);
  }

  function resetRound() {
    if (typeof window !== "undefined") {
      localStorage.removeItem(WORD_QUIZ_SESSION_STORAGE_KEY);
    }
    setSessionId(null);
    setSession(null);
    setQrData(null);
    setMessage(null);
  }

  return (
    <AppShell title={text.title} subtitle={text.subtitle}>
      {!user ? (
        <Card className="border-0 bg-linear-to-br from-amber-300 via-orange-300 to-rose-300 text-slate-900 shadow-xl">
          <CardHeader>
            <CardTitle className="text-2xl font-black">{text.signInTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-base font-semibold">{text.signInBody}</p>
            <Link href="/profile">
              <Button className="w-full bg-slate-900 text-white hover:bg-slate-800">{text.signInCta}</Button>
            </Link>
          </CardContent>
        </Card>
      ) : null}

      <Card className="border-0 bg-white shadow-xl">
        <CardHeader>
          <CardTitle className="text-2xl font-black">{text.setupTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-base font-bold">{text.lesson}</Label>
            <Select value={resolvedSelectedLessonId} onValueChange={setSelectedLessonId} disabled={Boolean(sessionId && session?.status !== "finished")}>
              <SelectTrigger className="w-full bg-slate-50">
                <SelectValue placeholder={text.lesson} />
              </SelectTrigger>
              <SelectContent>
                {courseLessons.map((lesson) => (
                  <SelectItem key={lesson.id} value={lesson.id}>
                    {lessonLabel(lesson, language)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-base font-bold">{text.language}</Label>
            <Select
              value={selectedLanguage}
              onValueChange={(value) => setSelectedLanguage(value as WordQuizLanguage)}
              disabled={Boolean(sessionId && session?.status !== "finished")}
            >
              <SelectTrigger className="w-full bg-slate-50">
                <SelectValue placeholder={text.language} />
              </SelectTrigger>
              <SelectContent>
                {selectableLanguages.map((option) => (
                  <SelectItem key={option} value={option}>
                    {languageLabel(option)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            className="w-full bg-linear-to-r from-emerald-500 via-green-500 to-cyan-500 text-white hover:from-emerald-500/90 hover:via-green-500/90 hover:to-cyan-500/90"
            onClick={() => void handleCreateSession()}
            disabled={!user || creating || curriculumLoading || !resolvedSelectedLessonId || selectedLessonWordCount === 0 || Boolean(sessionId && session?.status !== "finished")}
          >
            {creating ? text.creating : text.start}
          </Button>
          {selectedLesson ? (
            <p className="text-sm font-semibold text-slate-600">
              {lessonLabel(selectedLesson, language)} • {selectedLessonWordCount} words
            </p>
          ) : null}
        </CardContent>
      </Card>

      {sessionId && !session ? (
        <Card>
          <CardContent className="p-5">
            <p className="text-base font-semibold text-slate-700">{text.loadingSession}</p>
          </CardContent>
        </Card>
      ) : null}

      {session && session.status === "waiting_for_volunteer" ? (
        <Card className="border-0 bg-linear-to-br from-sky-500 via-cyan-500 to-emerald-500 text-white shadow-2xl">
          <CardHeader>
            <CardTitle className="text-2xl font-black">{text.waitingTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-lg font-semibold text-cyan-50">{text.waitingBody}</p>
            {qrData ? (
              <div className="rounded-[2rem] bg-white p-4 shadow-lg">
                <Image
                  src={qrData}
                  alt="Volunteer approval QR code"
                  width={1200}
                  height={1200}
                  className="w-full rounded-2xl"
                />
              </div>
            ) : null}
            {volunteerUrl ? (
              <a href={volunteerUrl} className="block break-all rounded-2xl bg-white/15 p-3 text-sm font-bold underline underline-offset-4">
                {text.volunteerLink}: {volunteerUrl}
              </a>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {session && (session.status === "ready" || session.status === "active") ? (
        <>
          <Card className="border-0 bg-linear-to-br from-orange-300 via-amber-300 to-yellow-200 text-slate-900 shadow-xl">
            <CardHeader>
              <CardTitle className="text-2xl font-black">{text.approvedTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-lg font-semibold">{text.approvedBody}</p>
              <p className="text-base font-black">
                {text.progress}: {completedWords}/{totalWords} ({progressPercent}%)
              </p>
            </CardContent>
          </Card>

          {currentItem ? (
            <Card className="border-0 bg-white shadow-2xl">
              <CardContent className="space-y-6 p-6">
                <div className="rounded-[2rem] bg-linear-to-br from-fuchsia-500 via-rose-500 to-orange-400 p-6 text-white shadow-xl">
                  <p className="text-sm font-black uppercase tracking-[0.2em] text-rose-100">{languageLabel(session.selected_language)}</p>
                  <p className="mt-3 text-4xl font-black leading-tight">{promptText(currentItem, session.selected_language)}</p>
                </div>
                <p className="text-lg font-semibold text-slate-700">
                  {session.volunteer_name ? `${session.volunteer_name} is listening.` : "Your volunteer is listening."}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Button
                    className="h-16 rounded-3xl bg-linear-to-r from-emerald-600 to-lime-500 text-xl font-black text-white hover:from-emerald-600/90 hover:to-lime-500/90"
                    disabled={savingResponse}
                    onClick={() => void handleResponse(true)}
                  >
                    {savingResponse ? text.saving : text.mastered}
                  </Button>
                  <Button
                    className="h-16 rounded-3xl bg-linear-to-r from-rose-600 to-orange-500 text-xl font-black text-white hover:from-rose-600/90 hover:to-orange-500/90"
                    disabled={savingResponse}
                    onClick={() => void handleResponse(false)}
                  >
                    {savingResponse ? text.saving : text.needsPractice}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </>
      ) : null}

      {session && session.status === "finished" ? (
        <Card className="border-0 bg-linear-to-br from-emerald-500 via-teal-500 to-cyan-500 text-white shadow-2xl">
          <CardHeader>
            <CardTitle className="text-3xl font-black">{text.scoreTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-lg font-semibold text-emerald-50">{text.scoreBody}</p>
            <p className="text-5xl font-black">{session.score ?? 0}%</p>
            <p className="text-lg font-bold">
              {session.mastered_count}/{session.word_ids.length} {text.mastered.toLowerCase()}
            </p>
            <p className="text-base font-semibold text-cyan-50">
              {isMasteryScore(session.score ?? 0) ? text.masteryEarned : text.masteryPending}
            </p>
            <p className="text-sm font-semibold text-cyan-50">
              {activityLabel("word_quiz")} mastery unlocks at 80%.
            </p>
            <Button className="w-full bg-white text-emerald-700 hover:bg-white/90" onClick={resetRound}>
              {text.startAnother}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {message ? (
        <p className="rounded-2xl border-2 border-rose-200 bg-white p-4 text-base font-semibold text-rose-700">{message}</p>
      ) : null}
    </AppShell>
  );
}
