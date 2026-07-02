import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

type TranslationResponse = {
  spanish: string;
  portuguese: string;
  swahili: string;
  chuukese: string;
  simplifiedChinese: string;
};

function isAdminEmail(email?: string | null) {
  const configured = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(configured && email?.trim().toLowerCase() === configured);
}

function extractText(content: unknown) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";

  return content
    .map((part) => {
      if (!part || typeof part !== "object") return "";
      if ("text" in part && typeof part.text === "string") return part.text;
      return "";
    })
    .join("");
}

function parseTranslations(rawText: string): TranslationResponse | null {
  const trimmed = rawText.trim();
  const jsonCandidate = trimmed.match(/\{[\s\S]*\}/)?.[0];
  if (!jsonCandidate) return null;

  try {
    const parsed = JSON.parse(jsonCandidate) as Partial<TranslationResponse>;
    if (
      typeof parsed.spanish !== "string" ||
      typeof parsed.portuguese !== "string" ||
      typeof parsed.swahili !== "string" ||
      typeof parsed.chuukese !== "string" ||
      typeof parsed.simplifiedChinese !== "string"
    ) {
      return null;
    }

    return {
      spanish: parsed.spanish.trim(),
      portuguese: parsed.portuguese.trim(),
      swahili: parsed.swahili.trim(),
      chuukese: parsed.chuukese.trim(),
      simplifiedChinese: parsed.simplifiedChinese.trim(),
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Set OPENAI_API_KEY on the server to use AI translations." },
      { status: 500 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "You must be signed in." }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.is_admin && !isAdminEmail(user.email)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as { englishSentence?: unknown } | null;
  const englishSentence =
    typeof body?.englishSentence === "string" ? body.englishSentence.trim() : "";

  if (!englishSentence) {
    return NextResponse.json({ error: "English sentence is required." }, { status: 400 });
  }

  const prompt = [
    "Translate this English learning sentence into Spanish, Portuguese, Swahili, Chuukese, and Simplified Chinese.",
    "Keep the meaning natural, simple, and learner-friendly.",
    "Return valid JSON only with this shape:",
    '{"spanish":"...","portuguese":"...","swahili":"...","chuukese":"...","simplifiedChinese":"..."}',
    `Sentence: ${englishSentence}`,
  ].join("\n");

  const openAiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_TRANSLATION_MODEL ?? "gpt-4.1-mini",
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "You are a careful translator for beginner English learners. Return valid JSON only.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
    }),
  });

  if (!openAiResponse.ok) {
    const errorText = await openAiResponse.text();
    return NextResponse.json(
      { error: `Translation request failed: ${errorText}` },
      { status: 502 },
    );
  }

  const completion = (await openAiResponse.json()) as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };

  const rawText = extractText(completion.choices?.[0]?.message?.content);
  const translations = parseTranslations(rawText);

  if (
    !translations?.spanish ||
    !translations.portuguese ||
    !translations.swahili ||
    !translations.chuukese ||
    !translations.simplifiedChinese
  ) {
    return NextResponse.json(
      { error: "The translation response could not be parsed." },
      { status: 502 },
    );
  }

  return NextResponse.json(translations);
}
