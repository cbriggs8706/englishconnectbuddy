"use client";

import { AppShell } from "@/components/app/app-shell";
import { useCurriculum } from "@/components/app/use-curriculum";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ACTIVITY_MASTERY_THRESHOLD, activityLabel, isMasteryScore } from "@/lib/activity-mastery";
import { t } from "@/lib/i18n";
import { createClient, supabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type GameScoreRow = {
  game_type: string;
  score: number;
};

function GoogleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5">
      <path
        fill="#FFC107"
        d="M43.61 20.08H42V20H24v8h11.3C33.65 32.66 29.2 36 24 36c-6.63 0-12-5.37-12-12s5.37-12 12-12c3.06 0 5.84 1.15 7.95 3.05l5.66-5.66C34.05 6.05 29.27 4 24 4 12.95 4 4 12.95 4 24s8.95 20 20 20 20-8.95 20-20c0-1.34-.14-2.65-.39-3.92z"
      />
      <path
        fill="#FF3D00"
        d="M6.31 14.69l6.57 4.82C14.66 15.06 18.97 12 24 12c3.06 0 5.84 1.15 7.95 3.05l5.66-5.66C34.05 6.05 29.27 4 24 4c-7.68 0-14.38 4.34-17.69 10.69z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.17 0 9.86-1.98 13.41-5.2l-6.19-5.24C29.15 35.17 26.7 36 24 36c-5.18 0-9.62-3.32-11.28-7.93l-6.52 5.02C9.47 39.56 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.61 20.08H42V20H24v8h11.3c-.79 2.27-2.23 4.25-4.08 5.56l.01-.01 6.19 5.24C36.97 39.19 44 34 44 24c0-1.34-.14-2.65-.39-3.92z"
      />
    </svg>
  );
}

function isLocalOrigin(origin: string) {
  try {
    const { hostname } = new URL(origin);
    return hostname === "localhost" || hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

export function ProfilePageClient({ authError }: { authError?: string }) {
  const { language } = useLanguage();
  const copy = t(language);
  const { user, profile, refreshProfile } = useAuth();
  const { lessons } = useCurriculum();
  const courseOptions = useMemo(
    () => Array.from(new Set(lessons.map((lesson) => lesson.course))).sort((a, b) => a.localeCompare(b)),
    [lessons]
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [realName, setRealName] = useState<string | null>(null);
  const [lastName, setLastName] = useState<string | null>(null);
  const [nickname, setNickname] = useState<string | null>(null);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [masteredActivities, setMasteredActivities] = useState<string[]>([]);
  const resolvedSelectedCourse = selectedCourse.trim() || profile?.selected_course?.trim() || courseOptions[0] || "EC1";

  function applyTemplate(template: string, values: Record<string, string | number>) {
    return Object.entries(values).reduce(
      (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
      template
    );
  }

  useEffect(() => {
    const userId = user?.id;
    if (!userId || !supabaseConfigured()) return;

    let cancelled = false;
    async function loadMasteredActivities() {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("game_scores")
        .select("game_type, score")
        .eq("user_id", userId);

      if (cancelled || error) return;

      const bestByGameType = new Map<string, number>();
      for (const row of ((data as GameScoreRow[] | null) ?? [])) {
        const current = bestByGameType.get(row.game_type) ?? Number.NEGATIVE_INFINITY;
        if (row.score > current) {
          bestByGameType.set(row.game_type, row.score);
        }
      }

      setMasteredActivities(
        Array.from(bestByGameType.entries())
          .filter(([, score]) => isMasteryScore(score))
          .map(([gameType]) => gameType)
          .sort((a, b) => activityLabel(a).localeCompare(activityLabel(b)))
      );
    }

    void loadMasteredActivities();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  async function saveNames() {
    if (!supabaseConfigured() || !user) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        real_name: (realName ?? profile?.real_name ?? "").trim(),
        last_name: (lastName ?? profile?.last_name ?? "").trim(),
        nickname: (nickname ?? profile?.nickname ?? "").trim(),
        display_name: (nickname ?? profile?.nickname ?? "").trim(),
        selected_course: resolvedSelectedCourse,
      })
      .eq("id", user.id);
    setMessage(error ? error.message : copy.profileSaved);
    await refreshProfile();
  }

  async function handleSignUp() {
    if (!supabaseConfigured()) {
      setMessage(copy.supabaseMissing);
      return;
    }

    const supabase = createClient();
    const chosenCourse = resolvedSelectedCourse;
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          course: chosenCourse,
        },
      },
    });
    setMessage(error ? error.message : copy.accountCreated);
    await refreshProfile();
  }

  async function handleSignIn(event: FormEvent) {
    event.preventDefault();
    if (!supabaseConfigured()) {
      setMessage(copy.supabaseMissing);
      return;
    }

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setMessage(error ? error.message : copy.signedIn);
    await refreshProfile();
  }

  async function handleSignOut() {
    if (!supabaseConfigured()) {
      setMessage(copy.supabaseMissing);
      return;
    }

    const supabase = createClient();
    await supabase.auth.signOut();
    await refreshProfile();
    setMessage(copy.signedOut);
  }

  async function handleGoogleSignIn() {
    if (!supabaseConfigured()) {
      setMessage(copy.supabaseMissing);
      return;
    }

    const supabase = createClient();
    const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
    const redirectBase =
      configuredSiteUrl && !isLocalOrigin(window.location.origin) ? configuredSiteUrl : window.location.origin;
    const callbackUrl = new URL("/auth/callback", redirectBase);
    setMessage(null);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callbackUrl.toString(),
        skipBrowserRedirect: true,
      },
    });

    if (error) {
      setMessage(error.message);
      return;
    }

    if (!data?.url) {
      setMessage("Google sign-in could not start. Please try again.");
      return;
    }

    window.location.assign(data.url);
  }

  return (
    <AppShell title={copy.profile} subtitle={copy.optionalLogin}>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {user ? `${copy.loggedInAs} ${user.email}` : copy.continueGuest}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{copy.gamesOpenNotice}</p>
        </CardContent>
      </Card>

      {user ? (
        <Card
          className={cn(
            "border-0 shadow-xl",
            profile?.has_ordinals_medal
              ? "bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 text-slate-900 shadow-amber-500/30"
              : "bg-gradient-to-r from-slate-100 via-white to-slate-100 text-slate-900 shadow-slate-200"
          )}
        >
          <CardContent className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-2xl font-black">{copy.ordinalsMedalTitle}</p>
                <p className={cn("text-base font-semibold", profile?.has_ordinals_medal ? "text-slate-800" : "text-slate-600")}>
                  {copy.ordinalsMedalDescription}
                </p>
              </div>
              <div className="text-5xl" aria-hidden="true">
                {profile?.has_ordinals_medal ? "🏅" : "🎯"}
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <Badge
                variant="secondary"
                className={cn(
                  "rounded-full px-3 py-1 text-sm font-bold",
                  profile?.has_ordinals_medal ? "bg-white text-amber-700" : "bg-slate-200 text-slate-700"
                )}
              >
                {applyTemplate(copy.ordinalsMedalProgressTemplate, {
                  count: Math.min(profile?.ordinals_perfect_streak ?? 0, 5),
                })}
              </Badge>
              {profile?.has_ordinals_medal ? (
                <p className="text-base font-black">{copy.profileUnlocked}</p>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {user ? (
        <Card className="border-0 bg-linear-to-br from-cyan-500 via-sky-500 to-blue-500 text-white shadow-xl">
          <CardHeader>
            <CardTitle className="text-2xl font-black">{copy.profileActivityMasteryTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-base font-semibold text-cyan-50">
              {applyTemplate(copy.profileActivityMasteryDescriptionTemplate, {
                threshold: ACTIVITY_MASTERY_THRESHOLD,
              })}
            </p>
            {masteredActivities.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {masteredActivities.map((gameType) => (
                  <Badge key={gameType} className="rounded-full bg-white px-3 py-1 text-sm font-black text-sky-700">
                    {activityLabel(gameType)}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-base font-semibold text-cyan-50">{copy.profileNoMasteredActivities}</p>
            )}
          </CardContent>
        </Card>
      ) : null}

      {!user ? (
        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-slate-700">{copy.googleSignInEasier}</p>
              <Button
                type="button"
                size="lg"
                className="w-full bg-linear-to-r from-emerald-500 via-green-500 to-lime-500 text-white shadow-lg hover:from-emerald-500/90 hover:via-green-500/90 hover:to-lime-500/90"
                onClick={() => void handleGoogleSignIn()}
              >
                <GoogleLogo />
                {copy.continueWithGoogle}
              </Button>
            </div>
            <form className="space-y-3" onSubmit={handleSignIn}>
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-sm font-medium text-slate-600">{copy.useEmailInstead}</p>
                <div className="space-y-1">
                  <Label htmlFor="email" className="text-slate-700">
                    {copy.email}
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    className="bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="password" className="text-slate-700">
                    {copy.password}
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    className="bg-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button type="submit" variant="secondary">
                    {copy.signIn}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => void handleSignUp()}>
                    {copy.signUp}
                  </Button>
                </div>
                <div className="space-y-1">
                  <Label className="text-slate-700">{copy.profileCourse}</Label>
                  <Select value={resolvedSelectedCourse} onValueChange={setSelectedCourse}>
                    <SelectTrigger className="bg-white">
                      <SelectValue placeholder={copy.profileChooseCourse} />
                    </SelectTrigger>
                    <SelectContent>
                      {courseOptions.length > 0 ? (
                        courseOptions.map((course) => (
                          <SelectItem key={course} value={course}>
                            {course}
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem value="EC1">EC1</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="space-y-1">
              <Label>{copy.profileFirstName}</Label>
              <Input
                onChange={(event) => setRealName(event.target.value)}
                value={realName ?? profile?.real_name ?? ""}
              />
            </div>
            <div className="space-y-1">
              <Label>{copy.profileLastName}</Label>
              <Input
                onChange={(event) => setLastName(event.target.value)}
                value={lastName ?? profile?.last_name ?? ""}
              />
            </div>
            <div className="space-y-1">
              <Label>{copy.profileNickname}</Label>
              <Input
                onChange={(event) => setNickname(event.target.value)}
                value={nickname ?? profile?.nickname ?? ""}
              />
            </div>
            <div className="space-y-1">
              <Label>{copy.profileCourse}</Label>
              <Select value={resolvedSelectedCourse} onValueChange={setSelectedCourse}>
                <SelectTrigger>
                  <SelectValue placeholder={copy.profileChooseCourse} />
                </SelectTrigger>
                <SelectContent>
                  {courseOptions.length > 0 ? (
                    courseOptions.map((course) => (
                      <SelectItem key={course} value={course}>
                        {course}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value={resolvedSelectedCourse}>{resolvedSelectedCourse}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <Button variant="secondary" onClick={() => void saveNames()}>
              {copy.profileSaveButton}
            </Button>
            {profile?.is_admin ? (
              <div>
                <Link href="/admin">
                  <Button className="w-full bg-linear-to-r from-indigo-500 to-blue-500 text-white hover:from-indigo-500/90 hover:to-blue-500/90">
                    Admin Panel
                  </Button>
                </Link>
              </div>
            ) : null}
            <Button onClick={handleSignOut}>{copy.signOut}</Button>
          </CardContent>
        </Card>
      )}

      {message ?? authError ? (
        <p className="rounded-xl border bg-white p-3 text-sm text-muted-foreground">{message ?? authError}</p>
      ) : null}
    </AppShell>
  );
}
