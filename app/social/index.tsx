/**
 * Calify AI — social hub screen (Phase 2c.1).
 *
 * Three pill tabs over a single screen:
 *   - Friends: accepted friendships, sorted by most-recent-update.
 *   - Requests: incoming pending requests (caller is the addressee).
 *               Bonus: outgoing pending requests below, dimmed, with a
 *               "Cancel" button so the user can unwind a misclick.
 *   - Search: typed display_name search via the SECURITY DEFINER RPC
 *             from migration 0015. Excludes self + anyone with an
 *             existing friendship row, so results are always actionable.
 *
 * The screen IS the surface — there's no separate "friend detail" route
 * yet (that's Phase 2c.2 territory once posts ship). Long-press on a
 * friend row → Alert with Unfriend.
 *
 * Empty states are deliberate copy, not silence: a fresh account on
 * Search shows a hint about minimum query length, a fresh account on
 * Friends or Requests gets coaching copy that nudges toward Search.
 */
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  partitionFriendships,
  useAcceptFriendRequest,
  useDeleteFriendship,
  useFriendships,
  useSearchProfiles,
  useSendFriendRequest,
  type FriendshipWithProfile,
  type ProfilePublic,
} from '@/lib/social';

type Tab = 'friends' | 'requests' | 'search';

export default function SocialScreen() {
  const [tab, setTab] = useState<Tab>('friends');
  const [query, setQuery] = useState('');

  const friendshipsQ = useFriendships();
  const searchQ = useSearchProfiles(query);
  const sendRequest = useSendFriendRequest();
  const acceptRequest = useAcceptFriendRequest();
  const deleteFriendship = useDeleteFriendship();

  const partitioned = useMemo(
    () => partitionFriendships(friendshipsQ.data),
    [friendshipsQ.data],
  );

  // Tab pill copy includes counts so the user sees pending-request
  // pressure without entering the tab. Friends count uses accepted
  // status; Requests uses incoming pending only (outgoing is shown
  // inside that tab as a secondary section).
  const friendCount = partitioned.friends.length;
  const incomingCount = partitioned.incoming.length;

  const onSendRequest = async (profile: ProfilePublic) => {
    if (sendRequest.isPending) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      /* */
    }
    try {
      await sendRequest.mutateAsync(profile.id);
    } catch (err) {
      Alert.alert('Could not send request', (err as Error).message);
    }
  };

  const onAccept = async (item: FriendshipWithProfile) => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      /* */
    }
    try {
      await acceptRequest.mutateAsync(item.friendship.id);
    } catch (err) {
      Alert.alert('Could not accept', (err as Error).message);
    }
  };

  const onDecline = (item: FriendshipWithProfile) => {
    Alert.alert(
      'Decline request?',
      `Decline ${displayNameOf(item.other)}'s friend request?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Decline',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteFriendship.mutateAsync(item.friendship.id);
            } catch (err) {
              Alert.alert('Could not decline', (err as Error).message);
            }
          },
        },
      ],
    );
  };

  const onCancelOutgoing = async (item: FriendshipWithProfile) => {
    try {
      await deleteFriendship.mutateAsync(item.friendship.id);
    } catch (err) {
      Alert.alert('Could not cancel', (err as Error).message);
    }
  };

  const onUnfriend = (item: FriendshipWithProfile) => {
    Alert.alert(
      `Unfriend ${displayNameOf(item.other)}?`,
      'You can send a new request later if you change your mind.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unfriend',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteFriendship.mutateAsync(item.friendship.id);
            } catch (err) {
              Alert.alert('Could not unfriend', (err as Error).message);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancel}>Done</Text>
        </Pressable>
        <Text style={styles.title}>Friends</Text>
        <View style={{ width: 60 }} />
      </View>

      {/* Pill tabs — counts let the user see incoming pressure without
          tapping in. */}
      <View style={styles.tabRow}>
        <TabPill
          label="Friends"
          count={friendCount}
          active={tab === 'friends'}
          onPress={() => setTab('friends')}
        />
        <TabPill
          label="Requests"
          count={incomingCount}
          active={tab === 'requests'}
          onPress={() => setTab('requests')}
          badged={incomingCount > 0}
        />
        <TabPill
          label="Search"
          active={tab === 'search'}
          onPress={() => setTab('search')}
        />
      </View>

      {tab === 'friends' ? (
        <FriendsTab
          items={partitioned.friends}
          loading={friendshipsQ.isLoading}
          onLongPress={onUnfriend}
        />
      ) : tab === 'requests' ? (
        <RequestsTab
          incoming={partitioned.incoming}
          outgoing={partitioned.outgoing}
          loading={friendshipsQ.isLoading}
          onAccept={onAccept}
          onDecline={onDecline}
          onCancelOutgoing={onCancelOutgoing}
        />
      ) : (
        <SearchTab
          query={query}
          setQuery={setQuery}
          results={searchQ.data ?? []}
          loading={searchQ.isLoading || searchQ.isFetching}
          sending={sendRequest.isPending}
          onSendRequest={onSendRequest}
        />
      )}
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------------- */
/* Tabs                                                                      */
/* ------------------------------------------------------------------------- */

function TabPill({
  label,
  count,
  active,
  onPress,
  badged,
}: {
  label: string;
  count?: number;
  active: boolean;
  onPress: () => void;
  badged?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.tab, active && styles.tabActive]}>
      <Text style={[styles.tabText, active && styles.tabTextActive]}>
        {label}
        {count != null && count > 0 ? ` (${count})` : ''}
      </Text>
      {badged ? <View style={styles.tabBadge} /> : null}
    </Pressable>
  );
}

function FriendsTab({
  items,
  loading,
  onLongPress,
}: {
  items: FriendshipWithProfile[];
  loading: boolean;
  onLongPress: (item: FriendshipWithProfile) => void;
}) {
  if (loading && items.length === 0) {
    return (
      <View style={styles.empty}>
        <ActivityIndicator />
      </View>
    );
  }
  if (items.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>No friends yet</Text>
        <Text style={styles.emptyHint}>
          Tap Search to find people by name and send a request.
        </Text>
      </View>
    );
  }
  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.friendship.id}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => (
        <FriendRow
          name={displayNameOf(item.other)}
          subtitle="Friends"
          onLongPress={() => onLongPress(item)}
        />
      )}
    />
  );
}

function RequestsTab({
  incoming,
  outgoing,
  loading,
  onAccept,
  onDecline,
  onCancelOutgoing,
}: {
  incoming: FriendshipWithProfile[];
  outgoing: FriendshipWithProfile[];
  loading: boolean;
  onAccept: (item: FriendshipWithProfile) => void;
  onDecline: (item: FriendshipWithProfile) => void;
  onCancelOutgoing: (item: FriendshipWithProfile) => void;
}) {
  if (loading && incoming.length === 0 && outgoing.length === 0) {
    return (
      <View style={styles.empty}>
        <ActivityIndicator />
      </View>
    );
  }
  if (incoming.length === 0 && outgoing.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>No pending requests</Text>
        <Text style={styles.emptyHint}>
          Incoming and outgoing requests will appear here.
        </Text>
      </View>
    );
  }
  return (
    <FlatList
      data={[]}
      keyExtractor={() => ''}
      ListHeaderComponent={
        <View>
          {incoming.length > 0 ? (
            <>
              <Text style={styles.sectionLabel}>Incoming</Text>
              {incoming.map((item) => (
                <FriendRow
                  key={item.friendship.id}
                  name={displayNameOf(item.other)}
                  subtitle="Wants to be friends"
                  rightAction={
                    <View style={styles.actionRow}>
                      <Pressable
                        onPress={() => onAccept(item)}
                        style={styles.acceptBtn}>
                        <Text style={styles.acceptBtnText}>Accept</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => onDecline(item)}
                        style={styles.declineBtn}>
                        <Text style={styles.declineBtnText}>Decline</Text>
                      </Pressable>
                    </View>
                  }
                />
              ))}
            </>
          ) : null}

          {outgoing.length > 0 ? (
            <>
              <Text style={styles.sectionLabel}>Sent</Text>
              {outgoing.map((item) => (
                <FriendRow
                  key={item.friendship.id}
                  name={displayNameOf(item.other)}
                  subtitle="Pending"
                  dimmed
                  rightAction={
                    <Pressable
                      onPress={() => onCancelOutgoing(item)}
                      style={styles.cancelBtn}>
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </Pressable>
                  }
                />
              ))}
            </>
          ) : null}
        </View>
      }
      renderItem={() => null}
    />
  );
}

function SearchTab({
  query,
  setQuery,
  results,
  loading,
  sending,
  onSendRequest,
}: {
  query: string;
  setQuery: (v: string) => void;
  results: ProfilePublic[];
  loading: boolean;
  sending: boolean;
  onSendRequest: (profile: ProfilePublic) => void;
}) {
  const trimmed = query.trim();
  const showHint = trimmed.length < 2;
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.searchWrap}>
        <TextInput
          placeholder="Search by name (min 2 letters)"
          placeholderTextColor="#9ca3af"
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
        />
      </View>

      {showHint ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Find friends</Text>
          <Text style={styles.emptyHint}>
            Type at least 2 letters of someone&apos;s name. Results exclude
            people you&apos;re already connected with.
          </Text>
        </View>
      ) : loading && results.length === 0 ? (
        <View style={styles.empty}>
          <ActivityIndicator />
        </View>
      ) : results.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No matches</Text>
          <Text style={styles.emptyHint}>
            Try a different spelling, or invite them to Calify directly.
          </Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <FriendRow
              name={displayNameOf(item)}
              rightAction={
                <Pressable
                  onPress={() => onSendRequest(item)}
                  disabled={sending}
                  style={[styles.acceptBtn, sending && styles.btnDisabled]}>
                  <Text style={styles.acceptBtnText}>Add</Text>
                </Pressable>
              }
            />
          )}
        />
      )}
    </View>
  );
}

/* ------------------------------------------------------------------------- */
/* Row                                                                       */
/* ------------------------------------------------------------------------- */

function FriendRow({
  name,
  subtitle,
  rightAction,
  onLongPress,
  dimmed,
}: {
  name: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
  onLongPress?: () => void;
  dimmed?: boolean;
}) {
  // First-letter avatar — no profile-photo upload yet, so a coloured
  // initial gives each row a distinct visual anchor.
  const initial = name.charAt(0).toUpperCase() || '?';
  return (
    <Pressable
      onLongPress={onLongPress}
      delayLongPress={400}
      style={[styles.row, dimmed && styles.rowDimmed]}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initial}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowName} numberOfLines={1}>
          {name}
        </Text>
        {subtitle ? (
          <Text style={styles.rowSub} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightAction}
    </Pressable>
  );
}

/* ------------------------------------------------------------------------- */
/* Helpers                                                                   */
/* ------------------------------------------------------------------------- */

function displayNameOf(profile: ProfilePublic): string {
  if (profile.display_name && profile.display_name.trim().length > 0) {
    return profile.display_name;
  }
  // Fallback for pending requests from strangers we can't read under the
  // tightened RLS — UUID prefix is at least a stable identifier.
  return `User ${profile.id.slice(0, 6)}`;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  headerRow: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cancel: { fontSize: 15, color: '#6b7280', width: 60 },
  title: { fontSize: 17, fontWeight: '700' },

  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#f3f4f6',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabActive: { backgroundColor: '#111827' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#4b5563' },
  tabTextActive: { color: '#fff' },
  tabBadge: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
  },

  searchWrap: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 },
  searchInput: {
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#111827',
  },

  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },

  list: { paddingHorizontal: 16, paddingBottom: 32 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
    gap: 12,
  },
  rowDimmed: { opacity: 0.6 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e0e7ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 17, fontWeight: '700', color: '#3730a3' },
  rowName: { fontSize: 15, fontWeight: '600', color: '#111827' },
  rowSub: { fontSize: 13, color: '#6b7280', marginTop: 2 },

  actionRow: { flexDirection: 'row', gap: 8 },
  acceptBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#111827',
  },
  acceptBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  declineBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#f3f4f6',
  },
  declineBtnText: { color: '#4b5563', fontSize: 13, fontWeight: '700' },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#f3f4f6',
  },
  cancelBtnText: { color: '#6b7280', fontSize: 13, fontWeight: '600' },
  btnDisabled: { opacity: 0.5 },

  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingTop: 48,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },
  emptyHint: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 320,
  },
});
