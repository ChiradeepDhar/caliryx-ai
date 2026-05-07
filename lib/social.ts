/**
 * Calify AI — social data layer (Phase 2c.1 — Phase 3 kickoff).
 *
 * Friend system over the existing `friendships` table from migration 0001.
 * Powers the social modal's three tabs: Search / Requests / Friends.
 *
 * Schema recap (from 0001_initial_schema.sql):
 *   friendships (id, requester_id FK auth.users, addressee_id FK auth.users,
 *                status check ('pending' | 'accepted' | 'blocked'),
 *                created_at, updated_at,
 *                unique (requester_id, addressee_id),
 *                check (requester_id <> addressee_id))
 *
 * RLS (also from 0001):
 *   - SELECT: requester or addressee
 *   - INSERT: requester only (only the sender can create the row)
 *   - UPDATE: either party (so the addressee can flip status to accepted)
 *   - DELETE: either party (decline / unfriend)
 *
 * Search uses migration 0015's `search_profiles_by_name` SECURITY DEFINER
 * function — the privacy-tightened `profiles` SELECT policy from 0012
 * doesn't allow cross-user reads, and the `profiles_public` view's
 * security_invoker setting respects that policy. The RPC is the single
 * audited surface for friend discovery.
 *
 * Cache strategy:
 *   - Search results: NOT cached (queries are dynamic + transient).
 *   - Friendships: single user-scoped cache key, every mutation
 *     invalidates it. 99% of users will have < 100 friendships, so
 *     pulling the whole list each invalidation is negligible.
 */
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Database, FriendshipRow } from '@/types/database';

export type Friendship = FriendshipRow;
export type FriendshipStatus = FriendshipRow['status'];

/** A profile_public row returned by the search RPC. */
export type ProfilePublic = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
};

/**
 * A friendship joined with the OTHER party's public profile. The data
 * layer normalises this so callers don't have to inspect requester_id
 * vs addressee_id and pull the matching profile manually.
 */
export type FriendshipWithProfile = {
  friendship: Friendship;
  /** The other person — never the caller. */
  other: ProfilePublic;
  /** True when the caller is the addressee on a pending request — i.e. it's
   *  in their inbox waiting for accept/decline. */
  isIncoming: boolean;
};

// ---------- Query keys ------------------------------------------------------

export const socialKeys = {
  all: ['social'] as const,
  friendships: (userId: string | undefined) =>
    ['social', 'friendships', userId] as const,
  search: (userId: string | undefined, query: string) =>
    ['social', 'search', userId, query] as const,
};

// ---------- Reads -----------------------------------------------------------

/**
 * Search the userbase by display_name (case-insensitive ilike, ≥ 2 chars).
 * Excludes self and users with any existing friendship row.
 *
 * Returns empty array for queries shorter than 2 chars — saves a round
 * trip and matches the RPC's server-side guard. `keepPreviousData` keeps
 * the last result visible while the user types, avoiding flash-of-empty.
 */
export function useSearchProfiles(query: string) {
  const { user } = useAuth();
  const trimmed = query.trim();
  return useQuery<ProfilePublic[]>({
    queryKey: socialKeys.search(user?.id, trimmed),
    enabled: !!user?.id && trimmed.length >= 2,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('search_profiles_by_name', {
        query: trimmed,
      });
      if (error) throw error;
      return (data ?? []) as ProfilePublic[];
    },
  });
}

/**
 * The caller's full friendship list, joined with each counterparty's
 * public profile (display_name + avatar_url). Returns one normalised
 * shape regardless of whether the caller was requester or addressee on
 * any given row.
 *
 * Implementation: pull the friendships rows (own RLS), then collect the
 * counterparty user_ids and fetch their public profiles in one batched
 * query. We use the search RPC's pattern of exposing only safe columns
 * by going through the same SECURITY DEFINER surface — but here with
 * an `id IN (...)` filter rather than a name-match. Actually no — for
 * the IN-list lookup we don't need the privacy-bypassing function; the
 * profiles RLS already allows reading rows of accepted friends, AND
 * the friend-discovery RPC isn't designed for ID lookup. For PENDING
 * rows where neither party is yet "accepted", the profile read would
 * fail under the tightened policy.
 *
 * Solution: a second SECURITY DEFINER function `friendship_profiles_for_ids`
 * could batch-resolve. But to keep migration 0015 minimal, we instead
 * call `search_profiles_by_name` per-counterparty? No — that's N RPCs.
 *
 * Pragmatic v1: go straight at `profiles` for the counterparty IDs.
 * Under the tightened RLS, accepted-friend rows return fine. Pending-
 * request rows from strangers would return null for that party's
 * profile — we display "Pending request" without a name (acceptable
 * fallback for v1). When social grows, we'll add a batch RPC.
 */
export function useFriendships() {
  const { user } = useAuth();
  return useQuery<FriendshipWithProfile[]>({
    queryKey: socialKeys.friendships(user?.id),
    enabled: !!user?.id,
    queryFn: async () => {
      const uid = user!.id;
      const { data: rows, error } = await supabase
        .from('friendships')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw error;
      const list = rows ?? [];
      if (list.length === 0) return [];

      // Counterparty IDs for the profile lookup.
      const otherIds = list.map((f) =>
        f.requester_id === uid ? f.addressee_id : f.requester_id,
      );
      const { data: profiles, error: pErr } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url')
        .in('id', otherIds);
      if (pErr) throw pErr;
      const profileById = new Map<string, ProfilePublic>();
      for (const p of profiles ?? []) {
        profileById.set(p.id, {
          id: p.id,
          display_name: p.display_name,
          avatar_url: p.avatar_url,
        });
      }

      return list.map((f) => {
        const otherId = f.requester_id === uid ? f.addressee_id : f.requester_id;
        const other: ProfilePublic = profileById.get(otherId) ?? {
          id: otherId,
          // Pending requests from strangers we can't read under tightened
          // RLS — show a placeholder rather than crashing. v1 acceptable.
          display_name: null,
          avatar_url: null,
        };
        return {
          friendship: f,
          other,
          isIncoming: f.status === 'pending' && f.addressee_id === uid,
        };
      });
    },
  });
}

// ---------- Writes ----------------------------------------------------------

type FriendshipInsert = Database['public']['Tables']['friendships']['Insert'];

/**
 * Send a friend request to another user. Inserts a friendships row with
 * status='pending'. RLS allows insert only when requester_id = auth.uid(),
 * so the caller can't impersonate someone else's request.
 *
 * The unique (requester_id, addressee_id) constraint prevents double-
 * sending the same request. We surface the error if the user clicks twice
 * before the optimistic UI updates — caller decides whether to silence.
 */
export function useSendFriendRequest() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (addresseeId: string): Promise<Friendship> => {
      if (!user) throw new Error('Not signed in.');
      if (addresseeId === user.id) throw new Error("You can't friend yourself.");
      const payload: FriendshipInsert = {
        requester_id: user.id,
        addressee_id: addresseeId,
        status: 'pending',
      };
      const { data, error } = await supabase
        .from('friendships')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: socialKeys.all });
    },
  });
}

/**
 * Accept a pending request. Flip status from 'pending' → 'accepted'. RLS
 * allows update by either party, but we additionally check the caller is
 * the addressee — only the recipient should be able to accept (otherwise
 * a malicious requester could "accept" their own request and bypass the
 * recipient's consent).
 */
export function useAcceptFriendRequest() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (friendshipId: string): Promise<Friendship> => {
      if (!user) throw new Error('Not signed in.');
      // Pull the row first to confirm the caller is the addressee.
      const { data: row, error: rErr } = await supabase
        .from('friendships')
        .select('*')
        .eq('id', friendshipId)
        .single();
      if (rErr) throw rErr;
      if (row.addressee_id !== user.id) {
        throw new Error('Only the recipient can accept a request.');
      }
      const { data, error } = await supabase
        .from('friendships')
        .update({ status: 'accepted', updated_at: new Date().toISOString() })
        .eq('id', friendshipId)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: socialKeys.all });
    },
  });
}

/**
 * Decline a pending request OR unfriend an accepted friendship — both
 * delete the row. We expose a single mutation rather than two because
 * the underlying operation is identical; callers wrap it in different
 * confirmation copy.
 *
 * Decline / unfriend is idempotent: deleting an already-deleted row
 * returns 0 affected rows but no error, so spamming the button is
 * harmless.
 */
export function useDeleteFriendship() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (friendshipId: string): Promise<void> => {
      if (!user) throw new Error('Not signed in.');
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', friendshipId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: socialKeys.all });
    },
  });
}

// ---------- Selectors -------------------------------------------------------

/**
 * Convenience derived shapes for the three tabs. Pure — pass the result
 * of `useFriendships().data` and these split it into Friends / Incoming /
 * Outgoing. Empty arrays when input is null/undefined.
 */
export function partitionFriendships(items: FriendshipWithProfile[] | null | undefined) {
  const friends: FriendshipWithProfile[] = [];
  const incoming: FriendshipWithProfile[] = [];
  const outgoing: FriendshipWithProfile[] = [];
  for (const item of items ?? []) {
    if (item.friendship.status === 'accepted') friends.push(item);
    else if (item.friendship.status === 'pending') {
      if (item.isIncoming) incoming.push(item);
      else outgoing.push(item);
    }
    // 'blocked' rows: not surfaced in v1 — block UI is a Phase 4 concern.
  }
  return { friends, incoming, outgoing };
}
