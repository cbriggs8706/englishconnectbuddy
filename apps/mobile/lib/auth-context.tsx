import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import type { AuthUser } from "@englishconnectbuddy/auth";
import { applyAdminEmailOverride, DEFAULT_LANGUAGE, DEFAULT_SELECTED_COURSE, sessionUserFromUnknown } from "@englishconnectbuddy/auth";
import type { Profile } from "@englishconnectbuddy/types";
import { getSupabaseClient, supabaseConfigured } from "./supabase";

type AuthContextValue = {
  configured: boolean;
  loading: boolean;
  user: AuthUser | null;
  profile: Profile | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function profileFallback(user: AuthUser): Profile {
  return {
    id: user.id,
    display_name: user.name ?? user.email ?? null,
    real_name: user.name ?? null,
    last_name: null,
    nickname: null,
    selected_course: DEFAULT_SELECTED_COURSE,
    native_language: DEFAULT_LANGUAGE,
    is_admin: false,
    is_volunteer: false,
    ordinals_perfect_streak: 0,
    has_ordinals_medal: false,
    ordinals_medal_awarded_at: null,
  };
}

export function MobileAuthProvider({ children }: { children: ReactNode }) {
  const configured = supabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(configured);

  const user = sessionUserFromUnknown(
    session?.user
      ? {
          id: session.user.id,
          email: session.user.email ?? null,
          name: typeof session.user.user_metadata?.display_name === "string" ? session.user.user_metadata.display_name : null,
        }
      : null,
  );

  async function refreshProfile() {
    if (!configured || !user) {
      setProfile(null);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setProfile(null);
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, real_name, last_name, nickname, selected_course, native_language, is_admin, is_volunteer, ordinals_perfect_streak, has_ordinals_medal, ordinals_medal_awarded_at")
      .eq("id", user.id)
      .maybeSingle();

    if (error || !data) {
      setProfile(profileFallback(user));
      return;
    }

    setProfile(applyAdminEmailOverride(data as Profile, user.email, null));
  }

  useEffect(() => {
    if (!configured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [configured]);

  useEffect(() => {
    void refreshProfile();
  }, [user?.id]);

  const value = useMemo<AuthContextValue>(
    () => ({
      configured,
      loading,
      user,
      profile,
      async signIn(email: string, password: string) {
        if (!configured) return "Supabase is not configured for mobile yet.";
        const supabase = getSupabaseClient();
        if (!supabase) return "Supabase is not configured for mobile yet.";
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        return error?.message ?? null;
      },
      async signUp(email: string, password: string) {
        if (!configured) return "Supabase is not configured for mobile yet.";
        const supabase = getSupabaseClient();
        if (!supabase) return "Supabase is not configured for mobile yet.";
        const { error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
        });
        return error?.message ?? null;
      },
      async signOut() {
        if (!configured) return;
        const supabase = getSupabaseClient();
        if (!supabase) return;
        await supabase.auth.signOut();
        setProfile(null);
      },
      refreshProfile,
    }),
    [configured, loading, profile, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useMobileAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useMobileAuth must be used within MobileAuthProvider");
  }
  return context;
}
