import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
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
      const { data, error } = await supabase
        .from('profiles')
        .upsert({ id: user.id, ...patch }, { onConflict: 'id' })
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
 * Calls the `delete_current_user` Postgres RPC (migration 0003), which runs
 * with SECURITY DEFINER so it can delete from `auth.users`. Deletion of the
 * auth row cascades to every user-owned table via ON DELETE CASCADE foreign
 * keys, and the RPC also removes any files under the user's folder in the
 * progress-photos bucket.
 *
 * After the RPC succeeds the session is invalid server-side; callers should
 * immediately call `signOut({ scope: 'local' })` to clear local tokens.
 */
export function useDeleteAccount() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<void> => {
      if (!user) throw new Error('Not signed in.');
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
