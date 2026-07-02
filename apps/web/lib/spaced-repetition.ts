export { applyRating, progressKey } from "@englishconnectbuddy/core/spaced-repetition";
import type { GuestProgressMap } from "@englishconnectbuddy/core/spaced-repetition";
export type {
  GuestProgressMap,
  GuestProgressRecord,
  ProgressLike,
  Rating,
} from "@englishconnectbuddy/core/spaced-repetition";

const STORAGE_KEY = "ecb-flashcard-progress-v2";

export function loadGuestProgress(): GuestProgressMap {
  if (typeof window === "undefined") return {};
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};

  try {
    return JSON.parse(raw) as GuestProgressMap;
  } catch {
    return {};
  }
}

export function saveGuestProgress(map: GuestProgressMap) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}
