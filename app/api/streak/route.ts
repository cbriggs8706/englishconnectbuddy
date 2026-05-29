import { authOptions } from "@/lib/auth";
import type { UserStreak } from "@/lib/types";
import { createClient } from "@supabase/supabase-js";
import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";

type StreakPostBody =
  | {
      action: "login";
      localDay: string;
      timeZone?: string | null;
    }
  | {
      action: "activity";
      activityType: "flashcards" | "matching" | "quiz";
      localDay: string;
      timeZone?: string | null;
      vocabId?: string | null;
      becameMastered?: boolean;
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

export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json({ streak: null }, { status: 200 });
  }

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("user_streaks")
      .select("user_id, current_streak, longest_streak, last_qualified_day")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      console.error("GET /api/streak failed", {
        userId,
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return NextResponse.json({ error: "Could not load streak." }, { status: 500 });
    }

    return NextResponse.json({
      streak: (data as UserStreak | null) ?? null,
    });
  } catch (error) {
    console.error("GET /api/streak crashed", error);
    return NextResponse.json({ error: "Could not load streak." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as StreakPostBody;
    const supabase = getSupabaseAdminClient();

    if (body.action === "login") {
      const { error } = await supabase.rpc("upsert_streak_login_for_user", {
        p_user_id: userId,
        p_local_day: body.localDay,
        p_time_zone: body.timeZone ?? null,
      });

      if (error) {
        console.error("POST /api/streak login failed", {
          userId,
          localDay: body.localDay,
          timeZone: body.timeZone ?? null,
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });
        return NextResponse.json({ error: "Could not record streak login." }, { status: 500 });
      }

      return NextResponse.json({ success: true });
    }

    const { data, error } = await supabase.rpc("record_streak_activity_for_user", {
      p_user_id: userId,
      p_activity_type: body.activityType,
      p_local_day: body.localDay,
      p_time_zone: body.timeZone ?? null,
      p_vocab_id: body.vocabId ?? null,
      p_became_mastered: Boolean(body.becameMastered),
    });

    if (error) {
      console.error("POST /api/streak activity failed", {
        userId,
        activityType: body.activityType,
        localDay: body.localDay,
        timeZone: body.timeZone ?? null,
        vocabId: body.vocabId ?? null,
        becameMastered: Boolean(body.becameMastered),
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return NextResponse.json({ error: "Could not record streak activity." }, { status: 500 });
    }

    return NextResponse.json({
      streak: (data as UserStreak | null) ?? null,
    });
  } catch (error) {
    console.error("POST /api/streak crashed", error);
    return NextResponse.json({ error: "Could not update streak." }, { status: 500 });
  }
}
