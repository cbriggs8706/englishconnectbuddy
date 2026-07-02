"use client";

import { AdminGate } from "@/components/app/admin-gate";
import { AdminShell } from "@/components/app/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient, supabaseConfigured } from "@/lib/supabase/client";
import { Language, Profile } from "@/lib/types";
import { Search, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type AdminProfileRow = Pick<
  Profile,
  | "id"
  | "display_name"
  | "real_name"
  | "last_name"
  | "nickname"
  | "selected_course"
  | "native_language"
  | "is_admin"
  | "is_volunteer"
> & {
  created_at: string;
};

const PAGE_SIZE = 500;

function formatLanguage(language: Language | null) {
  if (!language) return "Not set";

  const labels: Record<Language, string> = {
    en: "English",
    es: "Spanish",
    pt: "Portuguese",
    sw: "Swahili",
    chk: "Marshallese",
    zh: "Chinese",
  };

  return labels[language] ?? language.toUpperCase();
}

function buildDisplayName(profile: AdminProfileRow) {
  const fullName = [profile.real_name, profile.last_name].filter(Boolean).join(" ").trim();
  if (fullName) return fullName;
  if (profile.display_name?.trim()) return profile.display_name.trim();
  if (profile.nickname?.trim()) return profile.nickname.trim();
  return "Unnamed user";
}

function matchesSearch(profile: AdminProfileRow, query: string) {
  if (!query) return true;

  const haystack = [
    buildDisplayName(profile),
    profile.display_name,
    profile.real_name,
    profile.last_name,
    profile.nickname,
    profile.selected_course,
    profile.native_language,
    profile.id,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}

async function fetchAllProfiles() {
  const supabase = createClient();
  const allProfiles: AdminProfileRow[] = [];
  let from = 0;

  while (true) {
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from("profiles")
      .select(
        "id, display_name, real_name, last_name, nickname, selected_course, native_language, is_admin, is_volunteer, created_at",
      )
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) throw error;

    const batch = (data ?? []) as AdminProfileRow[];
    allProfiles.push(...batch);

    if (batch.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return allProfiles;
}

export default function AdminUsersPage() {
  const configured = supabaseConfigured();
  const [profiles, setProfiles] = useState<AdminProfileRow[]>([]);
  const [loading, setLoading] = useState(configured);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState<string | null>(configured ? null : "Supabase is not configured.");
  const [savingProfileId, setSavingProfileId] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) return;

    let active = true;

    async function loadProfiles() {
      setLoading(true);
      setMessage(null);

      try {
        const rows = await fetchAllProfiles();
        if (!active) return;
        setProfiles(rows);
      } catch (error) {
        if (!active) return;
        setMessage(error instanceof Error ? error.message : "Failed to load profiles.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadProfiles();

    return () => {
      active = false;
    };
  }, [configured]);

  const normalizedSearch = search.trim().toLowerCase();
  const filteredProfiles = useMemo(
    () => profiles.filter((profile) => matchesSearch(profile, normalizedSearch)),
    [profiles, normalizedSearch],
  );

  const volunteerCount = useMemo(
    () => profiles.filter((profile) => profile.is_volunteer).length,
    [profiles],
  );

  async function handleVolunteerToggle(profileId: string, nextValue: boolean) {
    if (!configured) return;

    const previousProfiles = profiles;
    setSavingProfileId(profileId);
    setMessage(null);
    setProfiles((current) =>
      current.map((profile) =>
        profile.id === profileId ? { ...profile, is_volunteer: nextValue } : profile,
      ),
    );

    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({ is_volunteer: nextValue })
      .eq("id", profileId);

    if (error) {
      setProfiles(previousProfiles);
      setMessage(error.message);
    } else {
      setMessage(nextValue ? "Volunteer access enabled." : "Volunteer access removed.");
    }

    setSavingProfileId(null);
  }

  return (
    <AdminShell title="User Manager" subtitle="Review profiles and choose who counts as a volunteer">
      <AdminGate>
        <Card className="border-0 bg-linear-to-r from-fuchsia-600 via-pink-600 to-rose-500 text-white shadow-xl shadow-pink-500/30">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-white/18 p-3">
                <Users className="h-8 w-8" />
              </div>
              <div>
                <CardTitle className="text-3xl font-black">User Roles</CardTitle>
                <p className="mt-1 text-lg font-semibold text-pink-50">
                  Load every profile, search quickly, and toggle the `is_volunteer` flag without leaving admin.
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3 text-base font-bold text-white">
            <Badge className="bg-white text-fuchsia-700">{profiles.length} total profiles</Badge>
            <Badge className="bg-white/20 text-white">{volunteerCount} volunteers</Badge>
            <Badge className="bg-white/20 text-white">
              {profiles.filter((profile) => profile.is_admin).length} admins
            </Badge>
          </CardContent>
        </Card>

        <Card className="border-0 bg-white/95 shadow-lg shadow-slate-300/40">
          <CardHeader>
            <CardTitle className="text-2xl font-black text-slate-900">Find a profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="profile-search" className="text-lg font-bold text-slate-800">
              Search by name, nickname, course, language, or user ID
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
              <Input
                id="profile-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Type a learner name or UUID"
                className="h-14 rounded-2xl border-2 border-slate-200 bg-slate-50 pl-12 text-lg font-semibold"
              />
            </div>
            <p className="text-base font-semibold text-slate-700">
              Showing {filteredProfiles.length} of {profiles.length} profiles.
            </p>
            {message ? (
              <div className="rounded-2xl bg-slate-100 px-4 py-3 text-base font-semibold text-slate-800">
                {message}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="border-0 bg-white/95 shadow-lg shadow-slate-300/40">
          <CardHeader>
            <CardTitle className="text-2xl font-black text-slate-900">Profiles</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-8 text-lg font-semibold text-slate-700">Loading profiles...</p>
            ) : filteredProfiles.length === 0 ? (
              <p className="py-8 text-lg font-semibold text-slate-700">No profiles match this search yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full border-separate border-spacing-y-3">
                  <thead>
                    <tr className="text-left text-sm uppercase tracking-[0.16em] text-slate-500">
                      <th className="px-3 py-2">Profile</th>
                      <th className="px-3 py-2">Course</th>
                      <th className="px-3 py-2">Language</th>
                      <th className="px-3 py-2">Access</th>
                      <th className="px-3 py-2">Volunteer</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProfiles.map((profile) => {
                      const busy = savingProfileId === profile.id;

                      return (
                        <tr key={profile.id} className="rounded-3xl bg-slate-50 align-top shadow-sm">
                          <td className="rounded-l-3xl px-3 py-4">
                            <div className="min-w-[280px]">
                              <p className="text-xl font-black text-slate-900">{buildDisplayName(profile)}</p>
                              <p className="mt-1 text-base font-semibold text-slate-700">
                                {profile.nickname?.trim() ? `Nickname: ${profile.nickname}` : "No nickname saved"}
                              </p>
                              <p className="mt-2 break-all text-sm font-semibold text-slate-500">{profile.id}</p>
                            </div>
                          </td>
                          <td className="px-3 py-4 text-lg font-bold text-slate-800">
                            {profile.selected_course || "Not set"}
                          </td>
                          <td className="px-3 py-4 text-lg font-bold text-slate-800">
                            {formatLanguage(profile.native_language)}
                          </td>
                          <td className="px-3 py-4">
                            <div className="flex flex-wrap gap-2">
                              {profile.is_admin ? (
                                <Badge className="bg-sky-600 text-white">Admin</Badge>
                              ) : (
                                <Badge variant="outline" className="border-slate-300 bg-white text-slate-700">
                                  Learner
                                </Badge>
                              )}
                              {profile.is_volunteer ? (
                                <Badge className="bg-emerald-600 text-white">Volunteer</Badge>
                              ) : (
                                <Badge variant="outline" className="border-slate-300 bg-white text-slate-700">
                                  Not volunteer
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="rounded-r-3xl px-3 py-4">
                            <label className="flex min-w-[180px] items-center gap-3 rounded-2xl bg-white px-4 py-3 text-base font-bold text-slate-900 shadow-sm">
                              <input
                                type="checkbox"
                                checked={profile.is_volunteer}
                                disabled={busy}
                                onChange={(event) =>
                                  void handleVolunteerToggle(profile.id, event.target.checked)
                                }
                                className="h-6 w-6 accent-emerald-600"
                              />
                              <span>{busy ? "Saving..." : "Is volunteer"}</span>
                            </label>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </AdminGate>
    </AdminShell>
  );
}
