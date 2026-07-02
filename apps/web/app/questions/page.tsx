"use client";

import { AppShell } from "@/components/app/app-shell";
import { Questions } from "@/components/app/questions";

export default function QuestionsPage() {
  return (
    <AppShell title="Questions" subtitle="Build 4 real-life practice questions from this week's lesson patterns.">
      <Questions />
    </AppShell>
  );
}
