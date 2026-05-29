import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";

type AppUserRow = {
  id: string;
  email: string;
  password_hash: string | null;
  display_name: string | null;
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

function getSupabaseAnonClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

async function findLocalUserByEmail(email: string) {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("user")
    .select("id, email, password_hash, display_name")
    .eq("email", email)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return (data as AppUserRow | null) ?? null;
}

async function ensureAppUserForGoogle(params: { email: string; displayName?: string | null }) {
  const normalizedEmail = params.email.trim().toLowerCase();
  const existingLocalUser = await findLocalUserByEmail(normalizedEmail);

  if (existingLocalUser) {
    if (!existingLocalUser.display_name && params.displayName) {
      await upsertLocalUser({
        id: existingLocalUser.id,
        email: normalizedEmail,
        password: null,
        displayName: params.displayName,
      });
    }

    return {
      id: existingLocalUser.id,
      email: existingLocalUser.email,
      name: existingLocalUser.display_name ?? params.displayName ?? existingLocalUser.email,
    };
  }

  const supabase = getSupabaseAdminClient();
  const { data: createdUser, error: createError } = await supabase.auth.admin.createUser({
    email: normalizedEmail,
    email_confirm: true,
    user_metadata: {
      display_name: params.displayName ?? null,
    },
  });

  if (createError || !createdUser.user) {
    throw createError ?? new Error("Unable to create app user for Google sign-in.");
  }

  await upsertLocalUser({
    id: createdUser.user.id,
    email: normalizedEmail,
    password: null,
    displayName: params.displayName ?? null,
  });

  return {
    id: createdUser.user.id,
    email: normalizedEmail,
    name: params.displayName ?? normalizedEmail,
  };
}

async function upsertLocalUser(params: {
  id: string;
  email: string;
  password?: string | null;
  displayName?: string | null;
}) {
  const supabase = getSupabaseAdminClient();
  const passwordHash = params.password ? await bcrypt.hash(params.password, 10) : null;

  const { error } = await supabase.from("user").upsert(
    {
      id: params.id,
      email: params.email,
      password_hash: passwordHash,
      display_name: params.displayName ?? null,
    },
    {
      onConflict: "id",
    }
  );

  if (error) {
    throw error;
  }
}

async function authorizeWithExistingSupabaseUser(email: string, password: string) {
  const supabase = getSupabaseAnonClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return null;
  }

  await upsertLocalUser({
    id: data.user.id,
    email,
    password,
    displayName: data.user.user_metadata?.display_name ?? null,
  });

  return {
    id: data.user.id,
    email,
    name: data.user.user_metadata?.display_name ?? email,
  };
}

export const authOptions: NextAuthOptions = {
  secret:
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  session: {
    strategy: "jwt",
  },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
      allowDangerousEmailAccountLinking: true,
    }),
    CredentialsProvider({
      name: "Email and Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase();
        const password = credentials?.password ?? "";

        if (!email || !password) {
          return null;
        }

        const localUser = await findLocalUserByEmail(email);
        if (localUser?.password_hash) {
          const valid = await bcrypt.compare(password, localUser.password_hash);
          if (valid) {
            return {
              id: localUser.id,
              email: localUser.email,
              name: localUser.display_name ?? localUser.email,
            };
          }
        }

        return authorizeWithExistingSupabaseUser(email, password);
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, account }) {
      if (user) {
        if (account?.provider === "google" && user.email) {
          const appUser = await ensureAppUserForGoogle({
            email: user.email,
            displayName: user.name ?? null,
          });
          token.sub = appUser.id;
          token.email = appUser.email;
          token.name = appUser.name;
          return token;
        }

        token.sub = user.id;
        token.email = user.email;
        token.name = user.name;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }

      return session;
    },
  },
};

export const authHandler = NextAuth(authOptions);
