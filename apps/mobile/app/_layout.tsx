import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { MobileAuthProvider } from "../lib/auth-context";
import { MobileCurriculumProvider } from "../lib/curriculum-context";

export default function RootLayout() {
  return (
    <MobileAuthProvider>
      <MobileCurriculumProvider>
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: "#F8FAFC" },
          headerShown: false,
        }}
      />
      <StatusBar style="dark" />
      </MobileCurriculumProvider>
    </MobileAuthProvider>
  );
}
