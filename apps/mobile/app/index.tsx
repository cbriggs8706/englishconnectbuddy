import { Link } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { buildCourseStats, buildLessonStats, defaultLessonAfterLargestCompleted } from "@englishconnectbuddy/core/course-progress";
import { languageLabel, lessonLabel } from "@englishconnectbuddy/core/content";
import { DEFAULT_LANGUAGE, DEFAULT_SELECTED_COURSE } from "@englishconnectbuddy/auth";
import { useMobileAuth } from "../lib/auth-context";
import { useMobileCurriculum } from "../lib/curriculum-context";
import { demoLessons } from "../lib/demo-data";
import { colors, shadow } from "../lib/styles";

const masteredMap = {
  v1: true,
  v2: true,
  v3: true,
} as Record<string, true>;

const practiceCards = [
  {
    title: "Flashcards",
    description: "Review words with large text, images, and audio.",
    href: "/flashcards",
    color: colors.blue,
  },
  {
    title: "Matching",
    description: "Build memory with fast visual practice.",
    href: "/match",
    color: colors.fuchsia,
  },
  {
    title: "Unscramble",
    description: "Build English sentences one word at a time.",
    href: "/unscramble",
    color: colors.rose,
  },
  {
    title: "Profile",
    description: "Choose your language and course.",
    href: "/profile",
    color: colors.emerald,
  },
] as const;

export default function HomeScreen() {
  const { profile, user } = useMobileAuth();
  const { lessons, vocabulary, loading, source, error } = useMobileCurriculum();
  const selectedCourse = profile?.selected_course?.trim() || DEFAULT_SELECTED_COURSE;
  const nativeLanguage = profile?.native_language ?? DEFAULT_LANGUAGE;
  const lessonStats = buildLessonStats(lessons, vocabulary, masteredMap);
  const courseStats = buildCourseStats(lessons, lessonStats);
  const activeCourse = courseStats.find((course) => course.course === selectedCourse) ?? courseStats[0];
  const nextLessonId = defaultLessonAfterLargestCompleted(lessons, lessonStats, activeCourse?.course);
  const nextLesson = lessons.find((lesson) => lesson.id === nextLessonId) ?? demoLessons[0];
  const lessonPercent = Math.round(activeCourse?.lessonPercent ?? 0);
  const masteredWords = activeCourse?.masteredWords ?? 0;
  const totalWords = activeCourse?.totalWords ?? 0;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>EnglishConnect Buddy</Text>
        <Text style={styles.title}>{user ? "Welcome back" : "Practice English every day"}</Text>
        <Text style={styles.subtitle}>
          {activeCourse?.course ?? selectedCourse} progress: {lessonPercent}% of lessons complete.
        </Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.min(100, lessonPercent)}%` }]} />
        </View>
        <Link href="/lessons" style={styles.primaryAction}>
          Continue lesson
        </Link>
      </View>

      <View style={styles.nextCard}>
        <Text style={styles.sectionKicker}>Next up</Text>
        <Text style={styles.nextTitle}>{lessonLabel(nextLesson, nativeLanguage)}</Text>
        <Text style={styles.nextBody}>{masteredWords} of {totalWords} words mastered in this starter course.</Text>
      </View>

      <View style={styles.statusBand}>
        <Text style={styles.statusTitle}>{loading ? "Loading live lessons" : source === "supabase" ? "Live lesson data" : "Demo lesson data"}</Text>
        <Text style={styles.statusBody}>{error ?? `${lessons.length} lessons and ${vocabulary.length} practice items ready.`}</Text>
      </View>

      <View style={styles.grid}>
        {practiceCards.map((card) => (
          <Link key={card.title} href={card.href} style={[styles.card, { backgroundColor: card.color }]}>
            <Text style={styles.cardTitle}>{card.title}</Text>
            <Text style={styles.cardDescription}>{card.description}</Text>
          </Link>
        ))}
      </View>

      <View style={styles.footerBand}>
        <Text style={styles.footerTitle}>Learning language</Text>
        <Text style={styles.footerBody}>{languageLabel(nativeLanguage)}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: 20,
    padding: 20,
    paddingTop: 64,
    backgroundColor: colors.background,
  },
  hero: {
    gap: 16,
    borderRadius: 28,
    padding: 24,
    backgroundColor: colors.cyan,
    ...shadow,
  },
  eyebrow: {
    color: "#CFFAFE",
    fontSize: 18,
    fontWeight: "800",
  },
  title: {
    color: "#FFFFFF",
    fontSize: 38,
    fontWeight: "900",
    lineHeight: 44,
  },
  subtitle: {
    color: "#ECFEFF",
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 28,
  },
  progressTrack: {
    height: 16,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
  },
  primaryAction: {
    alignSelf: "flex-start",
    overflow: "hidden",
    borderRadius: 18,
    paddingHorizontal: 22,
    paddingVertical: 15,
    backgroundColor: "#FFFFFF",
    color: colors.cyan,
    fontSize: 20,
    fontWeight: "900",
  },
  nextCard: {
    gap: 8,
    borderRadius: 24,
    padding: 22,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
  },
  sectionKicker: {
    color: colors.violet,
    fontSize: 17,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  nextTitle: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34,
  },
  nextBody: {
    color: colors.muted,
    fontSize: 19,
    fontWeight: "700",
    lineHeight: 27,
  },
  grid: {
    gap: 14,
  },
  statusBand: {
    gap: 6,
    borderRadius: 24,
    padding: 20,
    backgroundColor: "#E0F2FE",
  },
  statusTitle: {
    color: colors.cyan,
    fontSize: 18,
    fontWeight: "900",
  },
  statusBody: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 25,
  },
  card: {
    gap: 8,
    overflow: "hidden",
    borderRadius: 24,
    padding: 22,
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "900",
  },
  cardDescription: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "700",
    lineHeight: 27,
  },
  footerBand: {
    gap: 6,
    borderRadius: 24,
    padding: 22,
    backgroundColor: "#FEF3C7",
  },
  footerTitle: {
    color: colors.amber,
    fontSize: 18,
    fontWeight: "900",
  },
  footerBody: {
    color: colors.ink,
    fontSize: 24,
    fontWeight: "900",
  },
});
