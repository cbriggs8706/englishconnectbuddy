"use client";

import { AppShell } from "@/components/app/app-shell";
import { useCurriculum } from "@/components/app/use-curriculum";
import { useAuth } from "@/components/providers/auth-provider";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { languageLabel, lessonLabel } from "@/lib/content";
import { createClient, supabaseConfigured } from "@/lib/supabase/client";
import { Language, WordQuizSession } from "@/lib/types";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

const baseCopy = {
  title: "Volunteer Approval",
  subtitle: "Approve this student before their Word Quiz begins.",
  signInTitle: "Volunteer sign-in required",
  signInBody: "Scan the QR code, sign in, and make sure your account is marked as a volunteer.",
  signInCta: "Go to Profile",
  noAccessTitle: "Volunteer access needed",
  noAccessBody: "This page only works for signed-in users with volunteer access.",
  student: "Student",
  lesson: "Lesson",
  language: "Language",
  approve: "Approve student",
  approving: "Approving...",
  approvedTitle: "Student approved",
  approvedBody: "The student can begin now. Stay nearby so you can help them choose Mastered or Needs Practice.",
  alreadyApproved: "This session was already approved.",
  closed: "This session is already closed.",
  loading: "Loading session...",
  missing: "We could not find that Word Quiz session.",
};

function copyForLanguage(language: Language) {
  if (language === "es") {
    return {
      ...baseCopy,
      subtitle: "Aprueba a este estudiante antes de que comience su Word Quiz.",
      signInTitle: "Se requiere inicio de sesion del voluntario",
      signInBody: "Escanea el codigo QR, inicia sesion y confirma que tu cuenta este marcada como voluntario.",
      signInCta: "Ir al perfil",
      noAccessTitle: "Se necesita acceso de voluntario",
      noAccessBody: "Esta pagina solo funciona para usuarios que hayan iniciado sesion y tengan acceso de voluntario.",
      student: "Estudiante",
      lesson: "Leccion",
      language: "Idioma",
      approve: "Aprobar estudiante",
      approving: "Aprobando...",
      approvedTitle: "Estudiante aprobado",
      approvedBody: "El estudiante ya puede comenzar. Quedate cerca para ayudarle a elegir Dominada o Necesita practica.",
      alreadyApproved: "Esta sesion ya fue aprobada.",
      closed: "Esta sesion ya esta cerrada.",
      loading: "Cargando sesion...",
      missing: "No pudimos encontrar esa sesion de Word Quiz.",
    };
  }

  if (language === "pt") {
    return {
      ...baseCopy,
      subtitle: "Aprove este aluno antes de o Word Quiz comecar.",
      signInTitle: "Login de voluntario necessario",
      signInBody: "Escaneie o codigo QR, entre e confirme que sua conta esta marcada como voluntario.",
      signInCta: "Ir ao perfil",
      noAccessTitle: "Acesso de voluntario necessario",
      noAccessBody: "Esta pagina so funciona para usuarios conectados com acesso de voluntario.",
      student: "Aluno",
      lesson: "Licao",
      language: "Idioma",
      approve: "Aprovar aluno",
      approving: "Aprovando...",
      approvedTitle: "Aluno aprovado",
      approvedBody: "O aluno pode comecar agora. Fique por perto para ajudar a escolher Dominada ou Precisa praticar.",
      alreadyApproved: "Esta sessao ja foi aprovada.",
      closed: "Esta sessao ja foi encerrada.",
      loading: "Carregando sessao...",
      missing: "Nao conseguimos encontrar essa sessao do Word Quiz.",
    };
  }

  return baseCopy;
}

export default function WordQuizVolunteerPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { language } = useLanguage();
  const text = useMemo(() => copyForLanguage(language), [language]);
  const { user, profile, loading: authLoading } = useAuth();
  const { lessons } = useCurriculum();

  const [session, setSession] = useState<WordQuizSession | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  const [loading, setLoading] = useState(true);

  const lesson = useMemo(
    () => lessons.find((item) => item.id === session?.lesson_id) ?? null,
    [lessons, session?.lesson_id]
  );

  useEffect(() => {
    if (!sessionId || !supabaseConfigured()) return;

    let cancelled = false;
    async function loadSession() {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("word_quiz_sessions")
        .select("*")
        .eq("id", sessionId)
        .maybeSingle();

      if (cancelled) return;
      if (error) {
        setMessage(error.message);
      } else {
        setSession((data as WordQuizSession | null) ?? null);
      }
      setLoading(false);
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

  async function handleApprove() {
    if (!sessionId) return;
    setApproving(true);
    setMessage(null);

    const supabase = createClient();
    const { error } = await supabase.rpc("word_quiz_approve_session", {
      p_session_id: sessionId,
    });

    if (error) {
      setMessage(error.message);
      setApproving(false);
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

    setApproving(false);
  }

  if (!user && !authLoading) {
    return (
      <AppShell title={text.title} subtitle={text.subtitle}>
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
      </AppShell>
    );
  }

  return (
    <AppShell title={text.title} subtitle={text.subtitle}>
      {loading ? (
        <Card>
          <CardContent className="p-5">
            <p className="text-base font-semibold text-slate-700">{text.loading}</p>
          </CardContent>
        </Card>
      ) : null}

      {!loading && !session ? (
        <Card>
          <CardContent className="p-5">
            <p className="text-base font-semibold text-rose-700">{text.missing}</p>
          </CardContent>
        </Card>
      ) : null}

      {user && !profile?.is_volunteer ? (
        <Card className="border-0 bg-linear-to-br from-rose-300 via-orange-200 to-amber-200 text-slate-900 shadow-xl">
          <CardHeader>
            <CardTitle className="text-2xl font-black">{text.noAccessTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-base font-semibold">{text.noAccessBody}</p>
          </CardContent>
        </Card>
      ) : null}

      {session && user && profile?.is_volunteer ? (
        <Card className="border-0 bg-white shadow-2xl">
          <CardHeader>
            <CardTitle className="text-2xl font-black">{session.student_name}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-[2rem] bg-linear-to-br from-sky-500 via-cyan-500 to-emerald-500 p-5 text-white">
              <p className="text-sm font-black uppercase tracking-[0.2em] text-cyan-100">{text.student}</p>
              <p className="mt-2 text-3xl font-black">{session.student_name}</p>
              <p className="mt-4 text-base font-semibold">
                {text.lesson}: {lesson ? lessonLabel(lesson, language) : session.lesson_id}
              </p>
              <p className="text-base font-semibold">
                {text.language}: {languageLabel(session.selected_language)}
              </p>
            </div>

            {session.status === "waiting_for_volunteer" ? (
              <Button
                className="h-14 w-full rounded-3xl bg-linear-to-r from-emerald-500 via-green-500 to-cyan-500 text-lg font-black text-white hover:from-emerald-500/90 hover:via-green-500/90 hover:to-cyan-500/90"
                disabled={approving}
                onClick={() => void handleApprove()}
              >
                {approving ? text.approving : text.approve}
              </Button>
            ) : null}

            {session.status === "ready" || session.status === "active" ? (
              <div className="rounded-[2rem] bg-linear-to-br from-emerald-500 via-teal-500 to-cyan-500 p-5 text-white">
                <p className="text-2xl font-black">{text.approvedTitle}</p>
                <p className="mt-2 text-base font-semibold text-cyan-50">{text.approvedBody}</p>
              </div>
            ) : null}

            {session.status === "finished" || session.status === "cancelled" ? (
              <div className="rounded-[2rem] bg-slate-100 p-5 text-slate-900">
                <p className="text-xl font-black">{text.closed}</p>
                {session.score !== null ? (
                  <p className="mt-2 text-base font-semibold">Final score: {session.score}%</p>
                ) : null}
              </div>
            ) : null}

            {session.volunteer_user_id && session.volunteer_user_id !== user.id ? (
              <p className="text-sm font-semibold text-slate-600">{text.alreadyApproved}</p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {message ? (
        <p className="rounded-2xl border-2 border-rose-200 bg-white p-4 text-base font-semibold text-rose-700">{message}</p>
      ) : null}
    </AppShell>
  );
}
