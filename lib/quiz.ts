import { Language, Profile } from "@/lib/types";

const GUEST_TOKEN_KEY = "ecb-quiz-guest-token";

export function getOrCreateGuestToken() {
  if (typeof window === "undefined") {
    return "";
  }

  const existing = localStorage.getItem(GUEST_TOKEN_KEY);
  if (existing) return existing;

  const token = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(GUEST_TOKEN_KEY, token);
  return token;
}

export function normalizeJoinCode(value: string) {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function quizDisplayName(profile: Profile | null) {
  if (!profile) return null;
  const nickname = profile.nickname?.trim();
  if (nickname) return nickname;

  const realName = profile.real_name?.trim();
  if (!realName) return null;

  return realName.split(/\s+/)[0] ?? realName;
}

const bannedTerms = ["badword", "curseword", "offensive"];

export function nicknameAllowed(value: string) {
  const normalized = value.toLowerCase().trim();
  if (!normalized) return false;
  return !bannedTerms.some((term) => normalized.includes(term));
}

export function quizWord(item: {
  english_text: string;
  spanish_text: string;
  portuguese_text: string;
  swahili_text?: string | null;
  chuukese_text?: string | null;
  chinese_text?: string | null;
}, language: Language) {
  if (language === "es") return item.spanish_text;
  if (language === "pt") return item.portuguese_text;
  if (language === "sw") return item.swahili_text || item.spanish_text || item.portuguese_text || item.english_text;
  if (language === "chk") return item.chuukese_text || item.spanish_text || item.portuguese_text || item.english_text;
  if (language === "zh") return item.chinese_text || item.spanish_text || item.portuguese_text || item.english_text;
  return item.english_text;
}
