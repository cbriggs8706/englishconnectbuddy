import { Link } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { lessonLabel, promptText } from "@englishconnectbuddy/core/content";
import { applyRating, progressKey, type GuestProgressMap, type Rating } from "@englishconnectbuddy/core/spaced-repetition";
import { DEFAULT_LANGUAGE, DEFAULT_SELECTED_COURSE } from "@englishconnectbuddy/auth";
import { useMobileAuth } from "../lib/auth-context";
import { useMobileCurriculum } from "../lib/curriculum-context";
import { colors, shadow } from "../lib/styles";

const ratingOptions: Array<{
  rating: Rating;
  label: string;
  color: string;
}> = [
  { rating: "weak", label: "Again", color: colors.rose },
  { rating: "improving", label: "Tomorrow", color: colors.amber },
  { rating: "strong", label: "Strong", color: colors.emerald },
  { rating: "master-now", label: "Mastered", color: colors.violet },
];

export default function FlashcardsScreen() {
  const { profile } = useMobileAuth();
  const { lessons, vocabulary, loading, source } = useMobileCurriculum();
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [progressMap, setProgressMap] = useState<GuestProgressMap>({});
  const selectedCourse = profile?.selected_course?.trim() || DEFAULT_SELECTED_COURSE;
  const nativeLanguage = profile?.native_language ?? DEFAULT_LANGUAGE;

  const visibleLessons = useMemo(
    () => lessons.filter((lesson) => lesson.course === selectedCourse),
    [lessons, selectedCourse],
  );
  const lessonIds = useMemo(() => new Set(visibleLessons.map((lesson) => lesson.id)), [visibleLessons]);
  const deck = useMemo(
    () =>
      vocabulary
        .filter((item) => lessonIds.has(item.lesson_id))
        .filter((item) => (item.item_type ?? "").trim().toLowerCase() === "word"),
    [lessonIds, vocabulary],
  );

  const current = deck[index] ?? null;
  const currentLesson = current ? lessons.find((lesson) => lesson.id === current.lesson_id) : null;
  const currentProgress = current ? progressMap[progressKey(current.id)] : null;
  const masteredCount = Object.values(progressMap).filter((progress) => progress.mastered).length;
  const percent = deck.length === 0 ? 0 : Math.round((masteredCount / deck.length) * 100);

  function move(nextIndex: number) {
    if (deck.length === 0) return;
    const bounded = (nextIndex + deck.length) % deck.length;
    setIndex(bounded);
    setFlipped(false);
  }

  function rateCurrent(rating: Rating) {
    if (!current) return;
    const key = progressKey(current.id);
    const next = applyRating(
      currentProgress
        ? {
            streak_count: currentProgress.streakCount,
            review_count: currentProgress.reviewCount,
            mastered: currentProgress.mastered,
          }
        : null,
      rating,
    );

    setProgressMap((previous) => ({
      ...previous,
      [key]: {
        vocabId: current.id,
        streakCount: next.streak_count,
        reviewCount: next.review_count,
        mastered: next.mastered,
        dueAt: next.due_at,
        lastReviewedAt: next.last_reviewed_at,
      },
    }));
    move(index + 1);
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.header}>
        <Link href="/" style={styles.backLink}>
          Home
        </Link>
        <Text style={styles.title}>Flashcards</Text>
        <Text style={styles.subtitle}>
          {loading ? "Loading deck..." : `${deck.length} ${source === "supabase" ? "live" : "demo"} words for ${selectedCourse}.`}
        </Text>
      </View>

      <View style={styles.progressCard}>
        <Text style={styles.progressLabel}>Mastered in this session</Text>
        <Text style={styles.progressValue}>{masteredCount} / {deck.length}</Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${percent}%` }]} />
        </View>
      </View>

      {current ? (
        <>
          <Pressable style={[styles.flashcard, flipped && styles.flashcardBack]} onPress={() => setFlipped((value) => !value)}>
            <Text style={styles.cardKicker}>{currentLesson ? lessonLabel(currentLesson, nativeLanguage) : "Practice word"}</Text>
            <Text style={styles.cardWord}>{flipped ? promptText(current, nativeLanguage) : current.english_text}</Text>
            <Text style={styles.cardSentence}>
              {flipped ? current.english_sentence || "Tap for English again." : "Tap to see the translation."}
            </Text>
          </Pressable>

          <View style={styles.navigationRow}>
            <Pressable style={styles.navButton} onPress={() => move(index - 1)}>
              <Text style={styles.navText}>Previous</Text>
            </Pressable>
            <Text style={styles.counter}>{index + 1} / {deck.length}</Text>
            <Pressable style={styles.navButton} onPress={() => move(index + 1)}>
              <Text style={styles.navText}>Next</Text>
            </Pressable>
          </View>

          <View style={styles.ratingGrid}>
            {ratingOptions.map((option) => (
              <Pressable
                key={option.rating}
                style={[styles.ratingButton, { backgroundColor: option.color }]}
                onPress={() => rateCurrent(option.rating)}
              >
                <Text style={styles.ratingText}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No words yet</Text>
          <Text style={styles.emptyBody}>Try a different course after live lessons finish loading.</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: 18,
    padding: 20,
    paddingTop: 64,
    backgroundColor: colors.background,
  },
  header: {
    gap: 10,
  },
  backLink: {
    alignSelf: "flex-start",
    overflow: "hidden",
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: colors.ink,
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900",
  },
  title: {
    color: colors.ink,
    fontSize: 40,
    fontWeight: "900",
    lineHeight: 46,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 28,
  },
  progressCard: {
    gap: 10,
    borderRadius: 24,
    padding: 20,
    backgroundColor: "#E0F2FE",
  },
  progressLabel: {
    color: colors.cyan,
    fontSize: 18,
    fontWeight: "900",
  },
  progressValue: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: "900",
  },
  progressTrack: {
    height: 14,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "#BAE6FD",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: colors.emerald,
  },
  flashcard: {
    minHeight: 320,
    justifyContent: "center",
    gap: 18,
    borderRadius: 30,
    padding: 26,
    backgroundColor: colors.blue,
    ...shadow,
  },
  flashcardBack: {
    backgroundColor: colors.fuchsia,
  },
  cardKicker: {
    color: "rgba(255,255,255,0.86)",
    fontSize: 17,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  cardWord: {
    color: "#FFFFFF",
    fontSize: 48,
    fontWeight: "900",
    lineHeight: 56,
  },
  cardSentence: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "700",
    lineHeight: 30,
  },
  navigationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  navButton: {
    flex: 1,
    alignItems: "center",
    borderRadius: 18,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: colors.border,
  },
  navText: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "900",
  },
  counter: {
    color: colors.muted,
    fontSize: 18,
    fontWeight: "900",
  },
  ratingGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  ratingButton: {
    minWidth: "47%",
    flexGrow: 1,
    alignItems: "center",
    borderRadius: 18,
    paddingVertical: 16,
  },
  ratingText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900",
  },
  emptyCard: {
    gap: 8,
    borderRadius: 24,
    padding: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: colors.border,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: "900",
  },
  emptyBody: {
    color: colors.muted,
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 28,
  },
});
