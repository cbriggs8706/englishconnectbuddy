"use client";

import { useAuth } from "@/components/providers/auth-provider";
import { useCurriculum } from "@/components/app/use-curriculum";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormEvent, useEffect, useMemo, useState } from "react";

const baseCopy: Record<
  "en" | "es" | "pt",
  {
    title: string;
    subtitle: string;
    nickname: string;
    course: string;
    save: string;
    error: string;
  }
> = {
  en: {
    title: "Complete your profile",
    subtitle: "Please choose a nickname and course before continuing.",
    nickname: "Nickname",
    course: "Course",
    save: "Save",
    error: "Could not save your profile.",
  },
  es: {
    title: "Completa tu perfil",
    subtitle: "Elige un apodo y un curso antes de continuar.",
    nickname: "Apodo",
    course: "Curso",
    save: "Guardar",
    error: "No se pudo guardar tu perfil.",
  },
  pt: {
    title: "Complete seu perfil",
    subtitle: "Escolha um apelido e um curso antes de continuar.",
    nickname: "Apelido",
    course: "Curso",
    save: "Salvar",
    error: "Nao foi possivel salvar seu perfil.",
  },
};

const copy: Record<"en" | "es" | "pt" | "sw" | "chk" | "zh", (typeof baseCopy)["en"]> = {
  ...baseCopy,
  sw: {
    title: "Kamilisha wasifu wako",
    subtitle: "Tafadhali chagua jina la utani na kozi kabla ya kuendelea.",
    nickname: "Jina la utani",
    course: "Kozi",
    save: "Hifadhi",
    error: "Haikuwezekana kuhifadhi wasifu wako.",
  },
  chk: {
    ...baseCopy.en,
  },
  zh: {
    ...baseCopy.en,
  },
};

export function ProfileOnboardingGate() {
  const { user, loading, profile, refreshProfile } = useAuth();
  const { lessons, loading: curriculumLoading } = useCurriculum();
  const { language } = useLanguage();
  const text = useMemo(() => copy[language], [language]);
  const courseOptions = useMemo(
    () => Array.from(new Set(lessons.map((lesson) => lesson.course))).sort((a, b) => a.localeCompare(b)),
    [lessons]
  );

  const [nickname, setNickname] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("EC1");
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const resolvedCourse = selectedCourse.trim() || courseOptions[0] || "EC1";

  useEffect(() => {
    if (profile?.selected_course?.trim()) {
      setSelectedCourse(profile.selected_course);
      return;
    }
    if (!profile?.selected_course && courseOptions.length > 0) {
      setSelectedCourse(courseOptions[0]);
    }
  }, [courseOptions, profile?.selected_course]);

  useEffect(() => {
    if (profile?.nickname?.trim()) {
      setNickname(profile.nickname);
    }
  }, [profile?.nickname]);

  const needsProfile =
    !!user &&
    !loading &&
    !curriculumLoading &&
    (!profile?.nickname?.trim() || !profile?.selected_course?.trim());

  if (!needsProfile) {
    return null;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;

    setSaving(true);
    setMessage(null);

    const response = await fetch("/api/profile", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        real_name: profile?.real_name?.trim() || user.name?.trim() || "",
        last_name: profile?.last_name?.trim() || "",
        nickname: nickname.trim() || profile?.nickname?.trim() || "",
        selected_course: resolvedCourse,
      }),
    });

    const result = (await response.json()) as { error?: string };
    if (!response.ok) {
      setMessage(result.error || text.error);
      setSaving(false);
      return;
    }

    await refreshProfile();
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{text.title}</CardTitle>
          <p className="text-sm text-muted-foreground">{text.subtitle}</p>
        </CardHeader>
        <CardContent>
          <form className="space-y-3" onSubmit={onSubmit}>
            <div className="space-y-1">
              <Label htmlFor="nickname">{text.nickname}</Label>
              <Input
                id="nickname"
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{text.course}</Label>
              {courseOptions.length <= 1 ? (
                <div className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-base font-semibold">
                  {resolvedCourse}
                </div>
              ) : (
                <Select value={resolvedCourse} onValueChange={setSelectedCourse}>
                  <SelectTrigger>
                    <SelectValue placeholder={text.course} />
                  </SelectTrigger>
                  <SelectContent>
                    {courseOptions.map((course) => (
                      <SelectItem key={course} value={course}>
                        {course}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            {message ? <p className="text-sm text-destructive">{message}</p> : null}
            <Button
              type="submit"
              disabled={
                saving ||
                curriculumLoading ||
                (!nickname.trim() && !profile?.nickname?.trim()) ||
                !resolvedCourse.trim()
              }
              className="w-full"
            >
              {text.save}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
