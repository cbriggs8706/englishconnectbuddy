"use client";

import { createClient, supabaseConfigured } from "@/lib/supabase/client";
import { getLocalDay, recordStreakLogin } from "@/lib/streak";
import { Profile } from "@/lib/types";
import { useSession } from "next-auth/react";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

type AuthUser = {
  id: string;
  email?: string | null;
  name?: string | null;
};

type AuthContextValue = {
  user: AuthUser | null;
  profile: Profile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);

  async function refreshProfile() {
    const currentUser = session?.user?.id
      ? {
          id: session.user.id,
          email: session.user.email ?? null,
          name: session.user.name ?? null,
        }
      : null;

    if (!currentUser) {
      setUser(null);
      setProfile(null);
      return;
    }

    setUser(currentUser);

    const response = await fetch("/api/profile", {
      method: "GET",
      cache: "no-store",
    });

    if (!response.ok) {
      setProfile(null);
      return;
    }

    const result = (await response.json()) as { profile: Profile | null };
    setProfile(result.profile ?? null);
  }

  useEffect(() => {
    void refreshProfile();
  }, [session?.user?.id, status]);

  const value = useMemo(
    () => ({
      user: user ?? null,
      profile: profile ?? null,
      loading:
        status === "loading" ||
        user === undefined ||
        (user !== null && profile === undefined),
      refreshProfile,
    }),
    [profile, status, user]
  );

  useEffect(() => {
    if (!user || !supabaseConfigured() || typeof window === "undefined") return;

    const day = getLocalDay();
    const cacheKey = `ecb-streak-login:${user.id}:${day}`;
    if (localStorage.getItem(cacheKey) === "1") return;

    void recordStreakLogin()
      .then(() => {
        localStorage.setItem(cacheKey, "1");
      })
      .catch(() => {
        // Keep retrying later this same day if the write fails.
      });
  }, [user?.id]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
}
