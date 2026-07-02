import { supabaseConfigured } from "@/lib/supabase/client";
import { UserStreak } from "@/lib/types";

type ActivityType = "flashcards" | "matching" | "quiz";

function localDateFallback(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getDeviceTimeZone() {
  if (typeof Intl === "undefined") return null;
  return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
}

export function getLocalDay(date = new Date()) {
  const timeZone = getDeviceTimeZone();
  if (!timeZone || typeof Intl === "undefined") {
    return localDateFallback(date);
  }

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);

    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;

    if (!year || !month || !day) {
      return localDateFallback(date);
    }

    return `${year}-${month}-${day}`;
  } catch {
    return localDateFallback(date);
  }
}

export async function recordStreakLogin() {
  if (!supabaseConfigured()) return;

  const localDay = getLocalDay();
  const timeZone = getDeviceTimeZone();
  const response = await fetch("/api/streak", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: JSON.stringify({
      action: "login",
      localDay,
      timeZone,
    }),
  });

  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as
      | { error?: string }
      | null;
    console.error("recordStreakLogin failed", {
      localDay,
      timeZone,
      status: response.status,
      error: result?.error ?? "Unknown error",
    });
    throw new Error(result?.error ?? "Could not record streak login.");
  }
}

export async function recordStreakActivity({
  activityType,
  vocabId,
  becameMastered,
}: {
  activityType: ActivityType;
  vocabId?: string;
  becameMastered?: boolean;
}) {
  if (!supabaseConfigured()) return null;

  const localDay = getLocalDay();
  const timeZone = getDeviceTimeZone();
  const response = await fetch("/api/streak", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: JSON.stringify({
      action: "activity",
      activityType,
      localDay,
      timeZone,
      vocabId: vocabId ?? null,
      becameMastered: Boolean(becameMastered),
    }),
  });

  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as
      | { error?: string }
      | null;
    console.error("recordStreakActivity failed", {
      activityType,
      localDay,
      timeZone,
      vocabId: vocabId ?? null,
      becameMastered: Boolean(becameMastered),
      status: response.status,
      error: result?.error ?? "Unknown error",
    });
    return null;
  }

  const result = (await response.json()) as { streak?: UserStreak | null };
  return result.streak ?? null;
}

export async function fetchMyStreak() {
  if (!supabaseConfigured()) return null;

  const response = await fetch("/api/streak", {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as
      | { error?: string }
      | null;
    console.error("fetchMyStreak failed", {
      status: response.status,
      error: result?.error ?? "Unknown error",
    });
    return null;
  }

  const result = (await response.json()) as { streak?: UserStreak | null };
  return result.streak ?? null;
}
