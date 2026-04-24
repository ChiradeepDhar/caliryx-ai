import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { profileUpdateSchema } from '@/lib/validation/schemas';
import type { Database } from '@/types/database';

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

const profileKey = (userId: string | undefined) => ['profile', userId] as const;

/** Fetches the current user's profile row. Returns `null` if no session. */
export function useProfile() {
  const { user } = useAuth();
  return useQuery<Profile | null>({
    queryKey: profileKey(user?.id),
    enabled: !!user?.id,
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/**
 * Creates or updates the current user's profile row.
 *
 * We use upsert (not update) for two reasons:
 *   1. Idempotent: first-time onboarding creates the row; later edits update it.
 *   2. Resilient: if the `handle_new_user` trigger failed silently for this
 *      account (rare but possible — e.g. schema mismatch at sign-up), update()
 *      returns 0 rows and `.single()` throws "Cannot coerce the result to a
 *      single JSON object". Upsert avoids that class of bug entirely.
 */
export function useUpdateProfile() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (patch: ProfileUpdate): Promise<Profile> => {
      if (!user) throw new Error('Not signed in.');
      // Validate every field before sending. The schema is .strict() so
      // any unknown column name throws immediately instead of reaching
      // PostgREST, and every numeric has a realistic upper bound so fat-
      // finger entries don't silently persist.
      const parsed = profileUpdateSchema.parse(patch);
      const { data, error } = await supabase
        .from('profiles')
        .upsert({ id: user.id, ...parsed }, { onConflict: 'id' })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (next) => {
      queryClient.setQueryData(profileKey(user?.id), next);
    },
  });
}

/**
 * Permanently deletes the current user's account and all associated data.
 *
 * Two-step flow:
 *
 *   1. Purge the user's files from the `progress-photos` Storage bucket
 *      using the Storage API. We must do this from the client because
 *      Supabase blocks direct writes to `storage.objects` (even from a
 *      SECURITY DEFINER SQL function) with:
 *        "Direct deletion from storage tables is not allowed.
 *         Use the Storage API instead."
 *      The caller's JWT satisfies the bucket's "progress_photos own delete"
 *      RLS policy, so no privilege escalation is needed.
 *
 *   2. Call the `delete_current_user` RPC (migration 0003 + 0004), which
 *      runs with SECURITY DEFINER and deletes the auth.users row. Every
 *      user-owned table has an ON DELETE CASCADE FK to auth.users(id), so a
 *      single `delete` purges profile, food_logs, workouts, measurements,
 *      progress_photos rows, etc. in one atomic transaction.
 *
 * After the RPC succeeds, the session is invalid server-side. Callers must
 * immediately call `signOut()` to drop the local SecureStore tokens.
 */
export function useDeleteAccount() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<void> => {
      if (!user) throw new Error('Not signed in.');

      // ---- Step 1: storage cleanup ---------------------------------------
      // Best-effort: failures here are logged but do not block the account
      // deletion. Worst case, a handful of orphaned photos survive in the
      // bucket — not ideal, but far better than leaving an undeletable
      // account. `list` defaults to 100 entries; we explicitly page through
      // in case the user has uploaded more.
      try {
        const folder = user.id;
        const bucket = supabase.storage.from('progress-photos');
        // Page through until list() returns fewer than the limit.
        const limit = 1000;
        let offset = 0;
        // eslint-disable-next-line no-constant-condition
        while (true) {
          const { data: files, error: listErr } = await bucket.list(folder, {
            limit,
            offset,
          });
          if (listErr) throw listErr;
          if (!files || files.length === 0) break;
          const paths = files.map((f) => `${folder}/${f.name}`);
          const { error: removeErr } = await bucket.remove(paths);
          if (removeErr) throw removeErr;
          if (files.length < limit) break;
          offset += files.length;
        }
      } catch (e) {
        // Non-fatal. Don't throw — proceed with auth-row deletion.
        // eslint-disable-next-line no-console
        console.warn('[deleteAccount] storage cleanup failed:', e);
      }

      // ---- Step 2: delete the auth row (cascades through the DB) ---------
      const { error } = await supabase.rpc('delete_current_user');
      if (error) throw error;
    },
    onSuccess: () => {
      // Wipe the whole cache — every keyed query belongs to a user that no
      // longer exists.
      queryClient.clear();
    },
  });
}

/** Convenience: whether the profile is present and onboarding is complete. */
export function isOnboarded(profile: Profile | null | undefined): boolean {
  return !!profile?.onboarding_completed_at;
}
