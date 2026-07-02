import { Link } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { promptText } from "@englishconnectbuddy/core/content";
import { DEFAULT_LANGUAGE, DEFAULT_SELECTED_COURSE } from "@englishconnectbuddy/auth";
import type { VocabularyItem } from "@englishconnectbuddy/types";
import { useMobileAuth } from "../lib/auth-context";
import { useMobileCurriculum } from "../lib/curriculum-context";
import { colors, shadow } from "../lib/styles";

type CardSide = "prompt" | "answer";
type Selection = {
  id: string;
  side: CardSide;
};
type RoundCard = {
  id: string;
  label: string;
  side: CardSide;
  item: VocabularyItem;
};

function shuffle<T>(items: T[]) {
  return [...items].sort(() => Math.random() - 0.5);
}

function makeRound(items: VocabularyItem[], language: typeof DEFAULT_LANGUAGE): RoundCard[] {
  const unique = new Map<string, VocabularyItem>();
  for (const item of shuffle(items)) {
    const english = item.english_text.trim().toLowerCase();
    const translated = promptText(item, language).trim().toLowerCase();
    if (!english || !translated || english === translated) continue;
    const key = `${english}:${translated}`;
    if (!unique.has(key)) {
      unique.set(key, item);
    }
    if (unique.size >= 6) break;
  }

  const selected = Array.from(unique.values());
  return shuffle([
    ...selected.map((item) => ({
      id: `${item.id}:prompt`,
      side: "prompt" as const,
      label: item.english_text,
      item,
    })),
    ...selected.map((item) => ({
      id: `${item.id}:answer`,
      side: "answer" as const,
      label: promptText(item, language),
      item,
    })),
  ]);
}

export default function MatchScreen() {
  const { profile } = useMobileAuth();
  const { lessons, vocabulary, loading, source } = useMobileCurriculum();
  const [selected, setSelected] = useState<Selection | null>(null);
  const [matchedIds, setMatchedIds] = useState<Record<string, true>>({});
  const [feedback, setFeedback] = useState<"idle" | "good" | "bad" | "complete">("idle");
  const [roundNonce, setRoundNonce] = useState(0);
  const selectedCourse = profile?.selected_course?.trim() || DEFAULT_SELECTED_COURSE;
  const nativeLanguage = profile?.native_language ?? DEFAULT_LANGUAGE;

  const lessonIds = useMemo(
    () => new Set(lessons.filter((lesson) => lesson.course === selectedCourse).map((lesson) => lesson.id)),
    [lessons, selectedCourse],
  );
  const playableWords = useMemo(
    () =>
      vocabulary
        .filter((item) => lessonIds.has(item.lesson_id))
        .filter((item) => (item.item_type ?? "").trim().toLowerCase() === "word"),
    [lessonIds, vocabulary],
  );
  const roundCards = useMemo(() => makeRound(playableWords, nativeLanguage), [nativeLanguage, playableWords, roundNonce]);
  const pairCount = roundCards.length / 2;
  const matchedCount = Object.keys(matchedIds).length;
  const isComplete = pairCount > 0 && matchedCount === pairCount;

  function resetRound() {
    setSelected(null);
    setMatchedIds({});
    setFeedback("idle");
    setRoundNonce((value) => value + 1);
  }

  function choose(card: RoundCard) {
    if (matchedIds[card.item.id]) return;

    if (!selected) {
      setSelected({ id: card.id, side: card.side });
      setFeedback("idle");
      return;
    }

    if (selected.id === card.id) {
      setSelected(null);
      setFeedback("idle");
      return;
    }

    const selectedCard = roundCards.find((item) => item.id === selected.id);
    if (!selectedCard || selected.side === card.side) {
      setSelected({ id: card.id, side: card.side });
      setFeedback("idle");
      return;
    }

    if (selectedCard.item.id === card.item.id) {
      const nextMatched: Record<string, true> = {
        ...matchedIds,
        [card.item.id]: true,
      };
      setMatchedIds(nextMatched);
      setSelected(null);
      setFeedback(Object.keys(nextMatched).length === pairCount ? "complete" : "good");
      return;
    }

    setSelected(null);
    setFeedback("bad");
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.header}>
        <Link href="/" style={styles.backLink}>
          Home
        </Link>
        <Text style={styles.title}>Matching</Text>
        <Text style={styles.subtitle}>
          {loading ? "Loading words..." : `${pairCount} ${source === "supabase" ? "live" : "demo"} pairs for ${selectedCourse}.`}
        </Text>
      </View>

      <View style={[styles.scoreCard, isComplete && styles.completeCard]}>
        <Text style={styles.scoreLabel}>{isComplete ? "Round complete" : "Matched pairs"}</Text>
        <Text style={styles.scoreValue}>{matchedCount} / {pairCount}</Text>
        <Text style={styles.scoreBody}>
          {feedback === "bad"
            ? "Try another pair."
            : feedback === "good"
              ? "Nice match."
              : feedback === "complete"
                ? "Excellent work. Start a new round when ready."
                : "Tap an English word, then tap its translation."}
        </Text>
      </View>

      {roundCards.length > 0 ? (
        <View style={styles.cardGrid}>
          {roundCards.map((card) => {
            const isSelected = selected?.id === card.id;
            const isMatched = Boolean(matchedIds[card.item.id]);
            return (
              <Pressable
                key={card.id}
                disabled={isMatched}
                onPress={() => choose(card)}
                style={[
                  styles.matchCard,
                  card.side === "prompt" ? styles.promptCard : styles.answerCard,
                  isSelected && styles.selectedCard,
                  isMatched && styles.matchedCard,
                ]}
              >
                <Text style={[styles.cardSide, isMatched && styles.matchedText]}>
                  {card.side === "prompt" ? "English" : nativeLanguage.toUpperCase()}
                </Text>
                <Text style={[styles.cardText, isMatched && styles.matchedText]}>{card.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No matching words yet</Text>
          <Text style={styles.emptyBody}>Try again after live lessons finish loading.</Text>
        </View>
      )}

      <Pressable style={styles.newRoundButton} onPress={resetRound}>
        <Text style={styles.newRoundText}>New round</Text>
      </Pressable>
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
  scoreCard: {
    gap: 8,
    borderRadius: 26,
    padding: 22,
    backgroundColor: colors.fuchsia,
    ...shadow,
  },
  completeCard: {
    backgroundColor: colors.emerald,
  },
  scoreLabel: {
    color: "rgba(255,255,255,0.86)",
    fontSize: 18,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  scoreValue: {
    color: "#FFFFFF",
    fontSize: 36,
    fontWeight: "900",
  },
  scoreBody: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 28,
  },
  cardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  matchCard: {
    minHeight: 116,
    width: "48%",
    justifyContent: "center",
    gap: 8,
    borderRadius: 22,
    padding: 16,
    borderWidth: 3,
    borderColor: "transparent",
  },
  promptCard: {
    backgroundColor: "#DBEAFE",
  },
  answerCard: {
    backgroundColor: "#FEF3C7",
  },
  selectedCard: {
    borderColor: colors.violet,
  },
  matchedCard: {
    backgroundColor: colors.emerald,
    opacity: 0.82,
  },
  cardSide: {
    color: colors.muted,
    fontSize: 15,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  cardText: {
    color: colors.ink,
    fontSize: 23,
    fontWeight: "900",
    lineHeight: 29,
  },
  matchedText: {
    color: "#FFFFFF",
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
  newRoundButton: {
    alignItems: "center",
    borderRadius: 20,
    paddingVertical: 17,
    backgroundColor: colors.ink,
  },
  newRoundText: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900",
  },
});
