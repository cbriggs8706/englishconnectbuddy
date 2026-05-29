import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";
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

export async function POST(request: Request) {
  try {
    const { email, password, course } = await request.json();
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const chosenCourse = String(course || "").trim() || "EC1";

    if (!normalizedEmail || !password) {
      return NextResponse.json({ error: "Missing email or password." }, { status: 400 });
    }

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ error: "Server auth is not configured." }, { status: 500 });
    }

    const supabase = getSupabaseAdminClient();
    const { data: existingLocalUser } = await supabase
      .from("user")
      .select("id")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (existingLocalUser) {
      return NextResponse.json({ error: "That email is already registered." }, { status: 409 });
    }

    const { data: createdUser, error: createError } = await supabase.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: {
        course: chosenCourse,
      },
    });

    if (createError || !createdUser.user) {
      return NextResponse.json(
        { error: createError?.message || "Unable to create account." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const { error: insertError } = await supabase.from("user").insert({
      id: createdUser.user.id,
      email: normalizedEmail,
      password_hash: passwordHash,
      display_name: null,
    });

    if (insertError) {
      await supabase.auth.admin.deleteUser(createdUser.user.id);
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Registration failed", error);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
