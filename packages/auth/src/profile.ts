import type { Language, Profile } from "@englishconnectbuddy/types";

export const DEFAULT_SELECTED_COURSE = "EC1";
export const DEFAULT_LANGUAGE: Language = "es";
export const LANGUAGE_VALUES = ["en", "es", "pt", "sw", "chk", "zh"] as const satisfies readonly Language[];

export type ProfileUpdateInput = {
  real_name?: string | null;
  last_name?: string | null;
  nickname?: string | null;
  selected_course?: string | null;
};

export type ProfileUpdatePayload = {
  real_name: string;
  last_name: string;
  nickname: string;
  display_name: string;
  selected_course: string;
};

export function isLanguage(value: string | null | undefined): value is Language {
  return LANGUAGE_VALUES.includes(value as Language);
}

export function trimOrEmpty(value: string | null | undefined) {
  return value?.trim() ?? "";
}

export function normalizeSelectedCourse(value: string | null | undefined) {
  return trimOrEmpty(value) || DEFAULT_SELECTED_COURSE;
}

export function buildProfileUpdatePayload(input: ProfileUpdateInput): ProfileUpdatePayload {
  const nickname = trimOrEmpty(input.nickname);

  return {
    real_name: trimOrEmpty(input.real_name),
    last_name: trimOrEmpty(input.last_name),
    nickname,
    display_name: nickname,
    selected_course: normalizeSelectedCourse(input.selected_course),
  };
}

export function profileDisplayName(profile: Pick<Profile, "display_name" | "real_name" | "last_name" | "nickname" | "id">) {
  const fullName = [profile.real_name, profile.last_name].map(trimOrEmpty).filter(Boolean).join(" ");
  return (
    fullName ||
    trimOrEmpty(profile.display_name) ||
    trimOrEmpty(profile.nickname) ||
    `User ${profile.id.slice(0, 8)}`
  );
}

export function profilePreferredName(profile: Pick<Profile, "nickname" | "real_name" | "display_name"> | null | undefined) {
  if (!profile) return null;
  return trimOrEmpty(profile.nickname) || trimOrEmpty(profile.real_name) || trimOrEmpty(profile.display_name) || null;
}

export function profileNeedsOnboarding(profile: Pick<Profile, "nickname" | "selected_course"> | null | undefined) {
  return !trimOrEmpty(profile?.nickname) || !trimOrEmpty(profile?.selected_course);
}
