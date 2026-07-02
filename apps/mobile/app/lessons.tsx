import { Link } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { buildLessonStats } from "@englishconnectbuddy/core/course-progress";
import { lessonDescription, lessonLabel, promptText } from "@englishconnectbuddy/core/content";
import { DEFAULT_LANGUAGE } from "@englishconnectbuddy/auth";
import { useMobileAuth } from "../lib/auth-context";
import { useMobileCurriculum } from "../lib/curriculum-context";
import { colors } from "../lib/styles";

const masteredMap = {
  v1: true,
  v2: true,
  v3: true,
} as Record<string, true>;

export default function LessonsScreen() {
  const { profile } = useMobileAuth();
  const { lessons, vocabulary, loading, source } = useMobileCurriculum();
  const nativeLanguage = profile?.native_language ?? DEFAULT_LANGUAGE;
  const lessonStats = buildLessonStats(lessons, vocabulary, masteredMap);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.header}>
        <Link href="/" style={styles.backLink}>
          Home
        </Link>
        <Text style={styles.title}>Lessons</Text>
        <Text style={styles.subtitle}>
          {loading ? "Loading lessons..." : `${lessons.length} lessons loaded from ${source}.`}
        </Text>
      </View>

      {lessons.map((lesson, index) => {
        const stats = lessonStats[lesson.id];
        const words = vocabulary.filter((item) => item.lesson_id === lesson.id);
        const percent = stats.totalWords === 0 ? 0 : Math.round((stats.masteredWords / stats.totalWords) * 100);

        return (
          <View key={lesson.id} style={styles.lessonCard}>
            <View style={styles.lessonTop}>
              <Text style={styles.lessonNumber}>Lesson {index + 1}</Text>
              <Text style={styles.lessonPercent}>{percent}%</Text>
            </View>
            <Text style={styles.lessonTitle}>{lessonLabel(lesson, nativeLanguage)}</Text>
            <Text style={styles.lessonDescription}>{lessonDescription(lesson, nativeLanguage)}</Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${percent}%` }]} />
            </View>
            <View style={styles.words}>
              {words.map((word) => (
                <View key={word.id} style={styles.wordChip}>
                  <Text style={styles.wordEnglish}>{word.english_text}</Text>
                  <Text style={styles.wordPrompt}>{promptText(word, nativeLanguage)}</Text>
                </View>
              ))}
            </View>
          </View>
        );
      })}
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
  lessonCard: {
    gap: 14,
    borderRadius: 26,
    padding: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: colors.border,
  },
  lessonTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  lessonNumber: {
    color: colors.blue,
    fontSize: 18,
    fontWeight: "900",
  },
  lessonPercent: {
    color: colors.emerald,
    fontSize: 20,
    fontWeight: "900",
  },
  lessonTitle: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34,
  },
  lessonDescription: {
    color: colors.muted,
    fontSize: 19,
    fontWeight: "700",
    lineHeight: 27,
  },
  progressTrack: {
    height: 14,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "#E0F2FE",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: colors.emerald,
  },
  words: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  wordChip: {
    minWidth: 128,
    gap: 2,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "#EEF2FF",
  },
  wordEnglish: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "900",
  },
  wordPrompt: {
    color: colors.violet,
    fontSize: 17,
    fontWeight: "800",
  },
});
