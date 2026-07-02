import "react-native-url-polyfill/auto";

import * as SecureStore from "expo-secure-store";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

const memoryStorage = new Map<string, string>();

const secureStorage = {
  async getItem(key: string) {
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return memoryStorage.get(key) ?? null;
    }
  },
  async setItem(key: string, value: string) {
    memoryStorage.set(key, value);
    try {
      await SecureStore.setItemAsync(key, value);
    } catch {
      // Expo web and some dev runtimes do not provide the native SecureStore module.
    }
  },
  async removeItem(key: string) {
    memoryStorage.delete(key);
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Expo web and some dev runtimes do not provide the native SecureStore module.
    }
  },
};

export function supabaseConfigured() {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

let client: SupabaseClient | null = null;

export function getSupabaseClient() {
  if (!supabaseConfigured()) return null;

  client ??= createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: false,
      persistSession: true,
      storage: secureStorage,
    },
  });

  return client;
}
