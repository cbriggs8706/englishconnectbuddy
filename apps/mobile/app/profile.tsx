import { Link } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import {
  DEFAULT_LANGUAGE,
  DEFAULT_SELECTED_COURSE,
  languageValues,
  profileHasAdminAccess,
} from "../lib/profile-bridge";
import { useMobileAuth } from "../lib/auth-context";
import { colors } from "../lib/styles";

export default function ProfileScreen() {
  const { configured, loading, user, profile, signIn, signOut, signUp } = useMobileAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const selectedLanguage = profile?.native_language ?? DEFAULT_LANGUAGE;
  const selectedCourse = profile?.selected_course ?? DEFAULT_SELECTED_COURSE;

  async function handleAuth(action: "signin" | "signup") {
    setMessage(null);
    const result = action === "signin" ? await signIn(email, password) : await signUp(email, password);
    setMessage(result ?? (action === "signin" ? "Signed in." : "Check your email if confirmation is required."));
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.header}>
        <Link href="/" style={styles.backLink}>
          Home
        </Link>
        <Text style={styles.title}>Profile</Text>
        <Text style={styles.subtitle}>This native profile shell is ready for Expo auth and secure session storage.</Text>
      </View>

      <View style={styles.hero}>
        <Text style={styles.kicker}>{loading ? "Checking session" : user ? "Signed in" : "Signed out"}</Text>
        <Text style={styles.heroTitle}>{user ? profile?.display_name || user.email || "Ready to practice" : "Practice as a guest for now"}</Text>
        <Text style={styles.heroBody}>
          {configured
            ? "Mobile auth uses Supabase with Expo secure session storage."
            : "Add mobile Supabase env vars to enable login and live profile sync."}
        </Text>
      </View>

      {!user ? (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Email login</Text>
          <TextInput
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            onChangeText={setEmail}
            placeholder="email@example.com"
            placeholderTextColor="#64748B"
            style={styles.input}
            value={email}
          />
          <TextInput
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor="#64748B"
            secureTextEntry
            style={styles.input}
            value={password}
          />
          <View style={styles.buttonRow}>
            <Pressable style={[styles.actionButton, styles.primaryButton]} onPress={() => void handleAuth("signin")}>
              <Text style={styles.primaryButtonText}>Sign in</Text>
            </Pressable>
            <Pressable style={[styles.actionButton, styles.secondaryButton]} onPress={() => void handleAuth("signup")}>
              <Text style={styles.secondaryButtonText}>Sign up</Text>
            </Pressable>
          </View>
          {message ? <Text style={styles.message}>{message}</Text> : null}
        </View>
      ) : (
        <Pressable style={[styles.actionButton, styles.signOutButton]} onPress={() => void signOut()}>
          <Text style={styles.primaryButtonText}>Sign out</Text>
        </Pressable>
      )}

      <View style={styles.rowCard}>
        <Text style={styles.rowLabel}>Selected course</Text>
        <Text style={styles.rowValue}>{selectedCourse}</Text>
      </View>

      <View style={styles.rowCard}>
        <Text style={styles.rowLabel}>Learning language</Text>
        <Text style={styles.rowValue}>{selectedLanguage.toUpperCase()}</Text>
      </View>

      <View style={styles.rowCard}>
        <Text style={styles.rowLabel}>Admin access</Text>
        <Text style={styles.rowValue}>{profileHasAdminAccess(profile) ? "Enabled" : "Off"}</Text>
      </View>

      <View style={styles.languageGrid}>
        {languageValues.map((language) => (
          <View key={language} style={[styles.languageChip, language === selectedLanguage && styles.activeLanguage]}>
            <Text style={[styles.languageText, language === selectedLanguage && styles.activeLanguageText]}>
              {language.toUpperCase()}
            </Text>
          </View>
        ))}
      </View>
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
  hero: {
    gap: 10,
    borderRadius: 26,
    padding: 24,
    backgroundColor: colors.violet,
  },
  kicker: {
    color: "#DDD6FE",
    fontSize: 18,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "900",
    lineHeight: 36,
  },
  heroBody: {
    color: "#F5F3FF",
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 28,
  },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    borderRadius: 22,
    padding: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: colors.border,
  },
  formCard: {
    gap: 12,
    borderRadius: 24,
    padding: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: colors.border,
  },
  formTitle: {
    color: colors.ink,
    fontSize: 24,
    fontWeight: "900",
  },
  input: {
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: colors.ink,
    backgroundColor: "#F8FAFC",
    fontSize: 20,
    fontWeight: "700",
  },
  buttonRow: {
    flexDirection: "row",
    gap: 10,
  },
  actionButton: {
    flex: 1,
    alignItems: "center",
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 15,
  },
  primaryButton: {
    backgroundColor: colors.blue,
  },
  secondaryButton: {
    backgroundColor: "#DBEAFE",
  },
  signOutButton: {
    backgroundColor: colors.rose,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "900",
  },
  secondaryButtonText: {
    color: colors.blue,
    fontSize: 19,
    fontWeight: "900",
  },
  message: {
    color: colors.muted,
    fontSize: 17,
    fontWeight: "800",
    lineHeight: 24,
  },
  rowLabel: {
    flex: 1,
    color: colors.muted,
    fontSize: 19,
    fontWeight: "800",
  },
  rowValue: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: "900",
  },
  languageGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  languageChip: {
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: colors.border,
  },
  activeLanguage: {
    backgroundColor: colors.emerald,
    borderColor: colors.emerald,
  },
  languageText: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "900",
  },
  activeLanguageText: {
    color: "#FFFFFF",
  },
});
