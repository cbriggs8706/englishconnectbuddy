export {
  nicknameAllowed,
  normalizeJoinCode,
  quizDisplayName,
  quizWord,
} from "@englishconnectbuddy/core/quiz";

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
