import { Link } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { lessonLabel, promptText } from "@englishconnectbuddy/core/content";
import {
  normalizeSentence,
  sentenceCase,
  shuffleWords,
  toButtonTokens,
  tokenizeSentence,
} from "@englishconnectbuddy/core/unscramble";
import { DEFAULT_LANGUAGE, DEFAULT_SELECTED_COURSE } from "@englishconnectbuddy/auth";
import type { VocabularyItem } from "@englishconnectbuddy/types";
import { useMobileAuth } from "../lib/auth-context";
import { useMobileCurriculum } from "../lib/curriculum-context";
import { colors, shadow } from "../lib/styles";

type PhraseRound = {
  id: string;
  item: VocabularyItem;
  sentence: string;
  lessonLabel: string;
};

function phraseTranslation(item: VocabularyItem, language: typeof DEFAULT_LANGUAGE) {
  if (language === "en") return item.english_text;
  return promptText(item, language);
}

export default function UnscrambleScreen() {
  const { profile } = useMobileAuth();
  const { lessons, vocabulary, loading, source } = useMobileCurriculum();
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [completedIds, setCompletedIds] = useState<Record<string, true>>({});
  const [showHint, setShowHint] = useState(false);
  const selectedCourse = profile?.selected_course?.trim() || DEFAULT_SELECTED_COURSE;
  const nativeLanguage = profile?.native_language ?? DEFAULT_LANGUAGE;

  const rounds = useMemo<PhraseRound[]>(() => {
    const lessonsById = new Map(lessons.map((lesson) => [lesson.id, lesson]));
    return vocabulary
      .filter((item) => {
        const lesson = lessonsById.get(item.lesson_id);
        return lesson?.course === selectedCourse;
      })
      .filter((item) => (item.item_type ?? "").trim().toLowerCase() === "phrase")
      .map((item) => {
        const lesson = lessonsById.get(item.lesson_id);
        return {
          id: item.id,
          item,
          sentence: item.english_text,
          lessonLabel: lesson ? lessonLabel(lesson, nativeLanguage) : "Practice sentence",
        };
      })
      .filter((round) => tokenizeSentence(round.sentence).length > 1)
      .slice(0, 20);
  }, [lessons, nativeLanguage, selectedCourse, vocabulary]);

  const pendingRounds = rounds.filter((round) => !completedIds[round.id]);
  const current = pendingRounds[index] ?? pendingRounds[0] ?? null;
  const expectedTokens = current ? toButtonTokens(current.sentence) : [];
  const displayTokens = current ? tokenizeSentence(current.sentence) : [];
  const options = useMemo(() => (current ? shuffleWords(expectedTokens) : []), [current?.id]);
  const completedCount = Object.keys(completedIds).length;
  const progressPercent = rounds.length === 0 ? 0 : Math.round((completedCount / rounds.length) * 100);
  const isCorrect =
    Boolean(current) &&
    selected.length === expectedTokens.length &&
    selected.every((word, tokenIndex) => word === expectedTokens[tokenIndex]);
  const isLocked = Boolean(current) && selected.length === expectedTokens.length && !isCorrect;

  function choose(token: string) {
    if (!current || isCorrect || isLocked) return;
    setSelected((previous) => [...previous, token]);
  }

  function removeSelected(tokenIndex: number) {
    if (isCorrect) return;
    setSelected((previous) => previous.filter((_, indexToKeep) => indexToKeep !== tokenIndex));
  }

  function resetAttempt() {
    setSelected([]);
    setShowHint(false);
  }

  function nextRound() {
    if (!current) return;
    const nextCompleted: Record<string, true> = isCorrect
      ? {
          ...completedIds,
          [current.id]: true,
        }
      : completedIds;

    setCompletedIds(nextCompleted);
    setSelected([]);
    setShowHint(false);
    setIndex((previous) => {
      const nextPendingCount = rounds.filter((round) => !nextCompleted[round.id]).length;
      if (nextPendingCount <= 1) return 0;
      return (previous + 1) % nextPendingCount;
    });
  }

  const selectedSentence = selected.length > 0 ? sentenceCase(selected.join(" ")) : "";
  const hint = displayTokens.slice(0, Math.min(3, displayTokens.length)).join(" ");

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.header}>
        <Link href="/" style={styles.backLink}>
          Home
        </Link>
        <Text style={styles.title}>Unscramble</Text>
        <Text style={styles.subtitle}>
          {loading ? "Loading sentences..." : `${rounds.length} ${source === "supabase" ? "live" : "demo"} sentences for ${selectedCourse}.`}
        </Text>
      </View>

      <View style={styles.progressCard}>
        <Text style={styles.progressLabel}>Completed</Text>
        <Text style={styles.progressValue}>{completedCount} / {rounds.length}</Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
        </View>
      </View>

      {current ? (
        <>
          <View style={[styles.promptCard, isCorrect && styles.correctCard, isLocked && styles.tryAgainCard]}>
            <Text style={styles.promptKicker}>{current.lessonLabel}</Text>
            <Text style={styles.translation}>{phraseTranslation(current.item, nativeLanguage)}</Text>
            <View style={styles.answerBox}>
              {selected.length === 0 ? (
                <Text style={styles.answerPlaceholder}>Tap words below to build the English sentence.</Text>
              ) : (
                selected.map((token, tokenIndex) => (
                  <Pressable key={`${token}-${tokenIndex}`} style={styles.selectedToken} onPress={() => removeSelected(tokenIndex)}>
                    <Text style={styles.selectedTokenText}>{token}</Text>
                  </Pressable>
                ))
              )}
            </View>
            <Text style={styles.feedback}>
              {isCorrect
                ? normalizeSentence(current.sentence)
                : isLocked
                  ? "Almost. Reset and try the order again."
                  : selectedSentence || " "}
            </Text>
            {showHint ? <Text style={styles.hint}>Starts with: {hint}</Text> : null}
          </View>

          <View style={styles.wordBank}>
            {options.map((token, tokenIndex) => {
              const usedCount = selected.filter((word) => word === token).length;
              const allowedCount = expectedTokens.filter((word) => word === token).length;
              const disabled = usedCount >= allowedCount || isCorrect || isLocked;
              return (
                <Pressable
                  key={`${token}-${tokenIndex}`}
                  disabled={disabled}
                  onPress={() => choose(token)}
                  style={[styles.wordButton, disabled && styles.disabledWord]}
                >
                  <Text style={[styles.wordButtonText, disabled && styles.disabledWordText]}>{token}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.actions}>
            <Pressable style={[styles.actionButton, styles.hintButton]} onPress={() => setShowHint((value) => !value)}>
              <Text style={styles.actionText}>Hint</Text>
            </Pressable>
            <Pressable style={[styles.actionButton, styles.resetButton]} onPress={resetAttempt}>
              <Text style={styles.actionText}>Reset</Text>
            </Pressable>
            <Pressable style={[styles.actionButton, styles.nextButton]} onPress={nextRound}>
              <Text style={styles.actionText}>{isCorrect ? "Next" : "Skip"}</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No sentences yet</Text>
          <Text style={styles.emptyBody}>Live phrase content will appear here when it is available for this course.</Text>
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
  promptCard: {
    gap: 14,
    borderRadius: 28,
    padding: 24,
    backgroundColor: colors.violet,
    ...shadow,
  },
  correctCard: {
    backgroundColor: colors.emerald,
  },
  tryAgainCard: {
    backgroundColor: colors.rose,
  },
  promptKicker: {
    color: "rgba(255,255,255,0.84)",
    fontSize: 16,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  translation: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "900",
    lineHeight: 36,
  },
  answerBox: {
    minHeight: 112,
    flexDirection: "row",
    flexWrap: "wrap",
    alignContent: "flex-start",
    gap: 8,
    borderRadius: 22,
    padding: 14,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  answerPlaceholder: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "700",
    lineHeight: 27,
  },
  selectedToken: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
  },
  selectedTokenText: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "900",
  },
  feedback: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
    lineHeight: 28,
  },
  hint: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900",
  },
  wordBank: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  wordButton: {
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 15,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: colors.border,
  },
  disabledWord: {
    backgroundColor: "#E2E8F0",
  },
  wordButtonText: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "900",
  },
  disabledWordText: {
    color: "#94A3B8",
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  actionButton: {
    flex: 1,
    alignItems: "center",
    borderRadius: 18,
    paddingVertical: 16,
  },
  hintButton: {
    backgroundColor: colors.blue,
  },
  resetButton: {
    backgroundColor: colors.amber,
  },
  nextButton: {
    backgroundColor: colors.emerald,
  },
  actionText: {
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
