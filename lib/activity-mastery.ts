export const ACTIVITY_MASTERY_THRESHOLD = 80;

export const ACTIVITY_LABELS: Record<string, string> = {
  word_quiz: "Word Quiz",
};

export function activityLabel(gameType: string) {
  return ACTIVITY_LABELS[gameType] ?? gameType.replaceAll("_", " ");
}

export function isMasteryScore(score: number) {
  return score >= ACTIVITY_MASTERY_THRESHOLD;
}
