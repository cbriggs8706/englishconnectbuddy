import { authOptions } from "@/lib/auth";
import { createClient } from "@supabase/supabase-js";
import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";

type ConversationLog = {
  id: string;
  user_id: string;
  phrase_id: string;
  lesson_id: string;
  week_start_date: string;
  points_awarded: number;
  created_at: string;
};

type PhraseRow = {
  id: string;
  course: string;
  lesson: number;
  conversation_points: number;
};

type LessonRow = {
  id: string;
  course: string;
  sequence_number: number;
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
    },
  );
}

function validDateString(value: string | null) {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function lessonLookupKey(course: string, lessonNumber: number) {
  return `${course.trim().toUpperCase()}::${lessonNumber}`;
}

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json({ logs: [] }, { status: 200 });
  }

  const url = new URL(request.url);
  const weekStart = url.searchParams.get("weekStart");

  if (!validDateString(weekStart)) {
    return NextResponse.json({ error: "Invalid week." }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("conversation_phrase_logs")
      .select("id, user_id, phrase_id, lesson_id, week_start_date, points_awarded, created_at")
      .eq("user_id", userId)
      .eq("week_start_date", weekStart)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("GET /api/conversations failed", {
        userId,
        weekStart,
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return NextResponse.json({ error: "Could not load conversation points." }, { status: 500 });
    }

    return NextResponse.json({ logs: (data as ConversationLog[] | null) ?? [] });
  } catch (error) {
    console.error("GET /api/conversations crashed", error);
    return NextResponse.json({ error: "Could not load conversation points." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      phrase_id?: string;
      lesson_id?: string;
      week_start_date?: string;
    };

    if (!body.phrase_id || !body.lesson_id || !validDateString(body.week_start_date ?? null)) {
      return NextResponse.json({ error: "Missing conversation phrase details." }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();
    const [phraseRes, lessonRes] = await Promise.all([
      supabase
        .from("phrases")
        .select("id, course, lesson, conversation_points")
        .eq("id", body.phrase_id)
        .maybeSingle(),
      supabase
        .from("lessons")
        .select("id, course, sequence_number")
        .eq("id", body.lesson_id)
        .maybeSingle(),
    ]);

    if (phraseRes.error || lessonRes.error) {
      console.error("POST /api/conversations lookup failed", {
        userId,
        phraseId: body.phrase_id,
        lessonId: body.lesson_id,
        phraseError: phraseRes.error?.message,
        lessonError: lessonRes.error?.message,
      });
      return NextResponse.json({ error: "Could not save conversation points." }, { status: 500 });
    }

    const phrase = phraseRes.data as PhraseRow | null;
    const lesson = lessonRes.data as LessonRow | null;

    if (!phrase || !lesson) {
      return NextResponse.json({ error: "Conversation phrase not found." }, { status: 404 });
    }

    if (lessonLookupKey(phrase.course, phrase.lesson) !== lessonLookupKey(lesson.course, lesson.sequence_number)) {
      return NextResponse.json({ error: "Conversation phrase does not belong to this lesson." }, { status: 400 });
    }

    if (phrase.conversation_points <= 0) {
      return NextResponse.json({ error: "This phrase does not have conversation points assigned." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("conversation_phrase_logs")
      .insert({
        user_id: userId,
        phrase_id: phrase.id,
        lesson_id: lesson.id,
        week_start_date: body.week_start_date,
        points_awarded: phrase.conversation_points,
      })
      .select("id, user_id, phrase_id, lesson_id, week_start_date, points_awarded, created_at")
      .single();

    if (error) {
      console.error("POST /api/conversations failed", {
        userId,
        phraseId: phrase.id,
        lessonId: lesson.id,
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return NextResponse.json({ error: "Could not save conversation points." }, { status: 500 });
    }

    return NextResponse.json({ log: data as ConversationLog });
  } catch (error) {
    console.error("POST /api/conversations crashed", error);
    return NextResponse.json({ error: "Could not save conversation points." }, { status: 500 });
  }
}
