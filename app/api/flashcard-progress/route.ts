import { authOptions } from "@/lib/auth";
import type { FlashcardProgress } from "@/lib/types";
import { createClient } from "@supabase/supabase-js";
import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";

type FlashcardProgressPayload = {
  vocab_id: string;
  streak_count: number;
  review_count: number;
  mastered: boolean;
  due_at: string;
  last_reviewed_at: string | null;
};

function getSupabaseAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json({ progress: [] }, { status: 200 });
  }

  const url = new URL(request.url);
  const masteredOnly = url.searchParams.get("mastered") === "true";

  try {
    const supabase = getSupabaseAdminClient();
    let query = supabase
      .from("user_flashcard_progress")
      .select("id, user_id, vocab_id, streak_count, review_count, mastered, due_at, last_reviewed_at")
      .eq("user_id", userId);

    if (masteredOnly) {
      query = query.eq("mastered", true);
    }

    const { data, error } = await query;

    if (error) {
      console.error("GET /api/flashcard-progress failed", {
        userId,
        masteredOnly,
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return NextResponse.json({ error: "Could not load flashcard progress." }, { status: 500 });
    }

    return NextResponse.json({
      progress: (data as FlashcardProgress[] | null) ?? [],
    });
  } catch (error) {
    console.error("GET /api/flashcard-progress crashed", error);
    return NextResponse.json({ error: "Could not load flashcard progress." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as FlashcardProgressPayload;
    const supabase = getSupabaseAdminClient();
    const row = {
      user_id: userId,
      vocab_id: body.vocab_id,
      streak_count: body.streak_count,
      review_count: body.review_count,
      mastered: body.mastered,
      due_at: body.due_at,
      last_reviewed_at: body.last_reviewed_at,
    };

    const { data, error } = await supabase
      .from("user_flashcard_progress")
      .upsert(row, { onConflict: "user_id,vocab_id" })
      .select("id, user_id, vocab_id, streak_count, review_count, mastered, due_at, last_reviewed_at")
      .single();

    if (error) {
      console.error("POST /api/flashcard-progress failed", {
        userId,
        vocabId: body.vocab_id,
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return NextResponse.json({ error: "Could not save flashcard progress." }, { status: 500 });
    }

    return NextResponse.json({
      progress: data as FlashcardProgress,
    });
  } catch (error) {
    console.error("POST /api/flashcard-progress crashed", error);
    return NextResponse.json({ error: "Could not save flashcard progress." }, { status: 500 });
  }
}
