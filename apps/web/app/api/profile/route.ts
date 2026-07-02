import { authOptions } from "@/lib/auth";
import { applyAdminEmailOverride, buildProfileUpdatePayload } from "@englishconnectbuddy/auth";
import { createClient } from "@supabase/supabase-js";
import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";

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

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      real_name?: string;
      last_name?: string;
      nickname?: string;
      selected_course?: string;
    };

    const updates = buildProfileUpdatePayload(body);

    const supabase = getSupabaseAdminClient();
    const { error } = await supabase.from("profiles").update(updates).eq("id", userId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Profile update failed", error);
    return NextResponse.json({ error: "Could not save profile." }, { status: 500 });
  }
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json({ user: null, profile: null }, { status: 200 });
  }

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, real_name, last_name, nickname, selected_course, native_language, is_admin, is_volunteer, ordinals_perfect_streak, has_ordinals_medal, ordinals_medal_awarded_at")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const effectiveProfile = data
      ? applyAdminEmailOverride(data, session.user.email, process.env.ADMIN_EMAIL)
      : null;

    return NextResponse.json({
      user: {
        id: session.user.id,
        email: session.user.email ?? null,
        name: session.user.name ?? null,
      },
      profile: effectiveProfile,
    });
  } catch (error) {
    console.error("Profile fetch failed", error);
    return NextResponse.json({ error: "Could not load profile." }, { status: 500 });
  }
}
