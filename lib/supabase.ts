import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Database } from '@/types/database';

// ---------- Env var validation ----------------------------------------------
// EXPO_PUBLIC_* variables are inlined at Metro bundle time. Missing values
// here mean either (a) .env is absent / incomplete in dev, or (b) the prod
// build pipeline didn't inject them. In both cases, silently falling back to
// a placeholder URL (what this module used to do) causes every auth call to
// fail with an obscure DNS/TLS error downstream — very hard to diagnose.
//
// We now throw at module load with a clear message. In dev this surfaces as
// a red-screen pointing the developer straight at the fix; in prod, any CI
// build that omits the vars dies immediately on first render rather than
// shipping a subtly broken app. Security-relevant: this also prevents a
// misconfigured build from accidentally contacting an attacker-controlled
// placeholder domain if someone ever typo'd the constant.
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

function assertEnv(name: string, value: string | undefined): asserts value is string {
  if (!value || value.trim().length === 0) {
    throw new Error(
      `[config] Missing required environment variable: ${name}. ` +
        `Copy .env.example to .env (dev) or configure it in your build ` +
        `pipeline (prod) and restart Metro with \`npx expo start -c\`.`,
    );
  }
}

assertEnv('EXPO_PUBLIC_SUPABASE_URL', SUPABASE_URL);
assertEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY', SUPABASE_ANON_KEY);

// Defence-in-depth: if someone ever leaks a service_role key into the public
// env var by mistake, abort. Anon keys are JWTs whose payload contains
// `"role":"anon"`; service-role keys contain `"role":"service_role"`. The
// latter bypasses RLS and must never ship to the client.
try {
  const payload = SUPABASE_ANON_KEY.split('.')[1];
  if (payload) {
    // atob exists in Hermes; fall back to Buffer on platforms that lack it.
    const decoded =
      typeof atob === 'function'
        ? atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
        : // eslint-disable-next-line @typescript-eslint/no-require-imports
          require('buffer').Buffer.from(payload, 'base64').toString('utf8');
    const parsed = JSON.parse(decoded) as { role?: string };
    if (parsed.role === 'service_role') {
      throw new Error(
        '[config] EXPO_PUBLIC_SUPABASE_ANON_KEY contains a service_role JWT. ' +
          'This key bypasses RLS and must NEVER be exposed to the client. ' +
          'Replace it with the project\'s anon key.',
      );
    }
  }
} catch (e) {
  // Re-throw our own guard; swallow JSON/base64 errors (malformed key — the
  // downstream Supabase client will produce a better error).
  if (e instanceof Error && e.message.startsWith('[config]')) throw e;
}

// SecureStore has a 2KB value limit on iOS; Supabase sessions can exceed that.
// We chunk large values across multiple keys transparently.
const CHUNK_SIZE = 1800;

const secureStoreAdapter = {
  async getItem(key: string) {
    const meta = await SecureStore.getItemAsync(key);
    if (!meta) return null;
    if (!meta.startsWith('__chunked__:')) return meta;
    const count = parseInt(meta.slice('__chunked__:'.length), 10);
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(`${key}.${i}`);
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  },
  async setItem(key: string, value: string) {
    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }
    const count = Math.ceil(value.length / CHUNK_SIZE);
    await SecureStore.setItemAsync(key, `__chunked__:${count}`);
    for (let i = 0; i < count; i++) {
      await SecureStore.setItemAsync(
        `${key}.${i}`,
        value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
      );
    }
  },
  async removeItem(key: string) {
    const meta = await SecureStore.getItemAsync(key);
    if (meta?.startsWith('__chunked__:')) {
      const count = parseInt(meta.slice('__chunked__:'.length), 10);
      for (let i = 0; i < count; i++) {
        await SecureStore.deleteItemAsync(`${key}.${i}`);
      }
    }
    await SecureStore.deleteItemAsync(key);
  },
};

// On web, SecureStore isn't available; fall back to AsyncStorage (which maps to localStorage).
const storage = Platform.OS === 'web' ? AsyncStorage : secureStoreAdapter;

export const supabase: SupabaseClient<Database> = createClient<Database>(
  // Validated above — assertEnv guarantees non-null strings here.
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
    global: {
      // Identifies the app to Supabase telemetry / PostgREST logs so we can
      // distinguish client-generated requests in dashboard analytics.
      headers: { 'x-client-info': 'calify-ai-mobile' },
    },
  },
);
