import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CompleteProfileBanner } from '@/components/complete-profile-banner';
import { useAuth } from '@/lib/auth';
import { ACTIVITY_LABEL, GOAL_LABEL } from '@/lib/fitness/tdee';
import { useDeleteAccount, useProfile } from '@/lib/profile';

const DELETE_CONFIRM_WORD = 'DELETE';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { data: profile } = useProfile();
  const deleteAccount = useDeleteAccount();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const handleSignOut = () => {
    Alert.alert('Sign out?', 'You can sign back in anytime.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut();
          } catch (err: any) {
            Alert.alert('Sign-out failed', err.message ?? 'Something went wrong.');
          }
        },
      },
    ]);
  };

  /**
   * Open the platform mail composer with a feedback template pre-filled
   * with diagnostic info (Phase 2e.1 beta readiness).
   *
   * Why pre-fill: a tester typing "the app crashed" tells us nothing.
   * Auto-attaching app version + device + user id (truncated) lets us
   * triage from the email alone without a back-and-forth. The template
   * also includes "What happened / Expected / Steps" prompts so the
   * user fills the gaps without having to think about format.
   *
   * Recipient is read from `app.json → extra.feedbackEmail`. If that's
   * empty (placeholder not yet replaced by the project owner), we fall
   * back to a coaching Alert rather than firing a broken mailto.
   */
  const openFeedback = async () => {
    const recipient =
      (Constants.expoConfig?.extra as { feedbackEmail?: string } | undefined)
        ?.feedbackEmail ?? '';
    if (!recipient) {
      Alert.alert(
        'Feedback not configured',
        'Set feedbackEmail in app.json extra to enable in-app feedback.',
      );
      return;
    }

    const appVersion = Constants.expoConfig?.version ?? 'dev';
    const buildNumber =
      Platform.OS === 'ios'
        ? Constants.expoConfig?.ios?.buildNumber ?? '—'
        : `${Constants.expoConfig?.android?.versionCode ?? '—'}`;
    const deviceLabel = Device.isDevice
      ? `${Device.modelName ?? 'Unknown'} (${Device.osName ?? Platform.OS} ${Device.osVersion ?? ''})`.trim()
      : `${Platform.OS} simulator`;
    const userId = user?.id ? user.id.slice(0, 8) : 'anon';

    const subject = `Calify AI Beta Feedback — v${appVersion} (${buildNumber})`;
    const body =
      `[App] Calify AI v${appVersion} build ${buildNumber}\n` +
      `[Device] ${deviceLabel}\n` +
      `[User] ${userId}\n` +
      `\n` +
      `What happened:\n` +
      `(describe what you were doing)\n` +
      `\n` +
      `What you expected:\n` +
      `(describe what should have happened)\n` +
      `\n` +
      `Steps to reproduce:\n` +
      `1.\n` +
      `2.\n` +
      `3.\n`;

    const url = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    try {
      const canOpen = await Linking.canOpenURL(url);
      if (!canOpen) {
        Alert.alert(
          'No mail app',
          `Email your feedback to ${recipient}.`,
        );
        return;
      }
      await Linking.openURL(url);
    } catch (err) {
      Alert.alert(
        'Could not open mail',
        `Email your feedback to ${recipient}. (${(err as Error).message})`,
      );
    }
  };

  const armed = confirmText.trim().toUpperCase() === DELETE_CONFIRM_WORD;
  const deleting = deleteAccount.isPending;

  const closeDeleteModal = () => {
    if (deleting) return; // don't let the user escape mid-RPC
    setDeleteOpen(false);
    setConfirmText('');
  };

  const handleDelete = async () => {
    if (!armed || deleting) return;
    try {
      await deleteAccount.mutateAsync();
      // Server has destroyed the session + data. Clear local tokens so the
      // auth gate routes us back to sign-in. signOut uses scope:'local' under
      // the hood, so it won't try to hit the now-invalid JWT endpoint.
      try {
        await signOut();
      } catch {
        // Non-fatal — AuthProvider will still drop the in-memory session.
      }
      setDeleteOpen(false);
      setConfirmText('');
    } catch (err: any) {
      Alert.alert(
        'Could not delete account',
        err.message ?? 'Something went wrong. Please try again or contact support.',
      );
    }
  };

  const macroSplit =
    profile?.daily_calorie_goal && profile.protein_goal_g
      ? `${profile.protein_goal_g}P / ${profile.carbs_goal_g ?? 0}C / ${profile.fat_goal_g ?? 0}F`
      : 'Not set';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <View style={styles.avatar} />
          <Text style={styles.email}>{user?.email ?? 'Guest'}</Text>
        </View>

        {/* Q&A backfill entry. Hides itself once every column is set, so
            users who completed onboarding after migrations 0008+0009 landed
            never see this card. */}
        <CompleteProfileBanner />

        {/* Persistent entry into the same modal. Visible even at 100%
            completeness so users can edit their preferences any time. */}
        <Pressable
          style={styles.prefsRow}
          onPress={() => router.push('/profile/edit')}
          accessibilityRole="button"
        >
          <Text style={styles.prefsEmoji}>⚙️</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.prefsLabel}>Preferences</Text>
            <Text style={styles.prefsSub}>Diet, cuisine, lifestyle</Text>
          </View>
          <Text style={styles.prefsChevron}>›</Text>
        </Pressable>

        {/* Friends entry — Phase 2c.1 (Phase 3 kickoff). Opens the social
            hub modal: Search / Requests / Friends. */}
        <Pressable
          style={styles.prefsRow}
          onPress={() => router.push('/social')}
          accessibilityRole="button"
        >
          <Text style={styles.prefsEmoji}>👥</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.prefsLabel}>Friends</Text>
            <Text style={styles.prefsSub}>Find people, accept requests</Text>
          </View>
          <Text style={styles.prefsChevron}>›</Text>
        </Pressable>

        {/* Feed entry — Phase 2c.2 (posts core). Opens the feed modal
            with own + accepted-friend posts. Compose lives one push deeper. */}
        <Pressable
          style={styles.prefsRow}
          onPress={() => router.push('/feed')}
          accessibilityRole="button"
        >
          <Text style={styles.prefsEmoji}>📰</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.prefsLabel}>Feed</Text>
            <Text style={styles.prefsSub}>Posts from you and your friends</Text>
          </View>
          <Text style={styles.prefsChevron}>›</Text>
        </Pressable>

        {/* Send feedback entry — Phase 2e.1 (beta readiness). Opens
            mailto: with prefilled diagnostic info (app version, device,
            user id) so beta-tester emails carry enough context to
            triage without a back-and-forth. Recipient is configured
            in app.json → extra.feedbackEmail. */}
        <Pressable
          style={styles.prefsRow}
          onPress={openFeedback}
          accessibilityRole="button"
        >
          <Text style={styles.prefsEmoji}>💌</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.prefsLabel}>Send feedback</Text>
            <Text style={styles.prefsSub}>
              Report bugs or share what you&apos;d like to see
            </Text>
          </View>
          <Text style={styles.prefsChevron}>›</Text>
        </Pressable>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Goals</Text>
          <Row
            label="Daily calorie goal"
            value={
              profile?.daily_calorie_goal
                ? `${profile.daily_calorie_goal.toLocaleString()} kcal`
                : 'Not set'
            }
          />
          <Row label="Macros (g)" value={macroSplit} />
          <Row
            label="Goal"
            value={profile?.goal ? GOAL_LABEL[profile.goal] : 'Not set'}
          />
          <Row
            label="Activity level"
            value={
              profile?.activity_level
                ? ACTIVITY_LABEL[profile.activity_level].split(' — ')[0]
                : 'Not set'
            }
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Body</Text>
          <Row
            label="Height"
            value={profile?.height_cm ? `${profile.height_cm} cm` : 'Not set'}
          />
          <Row
            label="Date of birth"
            value={
              profile?.date_of_birth
                ? new Date(profile.date_of_birth).toLocaleDateString()
                : 'Not set'
            }
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Subscription</Text>
          <Row label="Plan" value="Free" />
          <Row label="Upgrade to Pro" value="Coming soon" />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Integrations</Text>
          <Row label="Apple Health" value="Not connected" />
          <Row label="Google Fit / Health Connect" value="Not connected" />
        </View>

        <Pressable style={styles.signOutBtn} onPress={handleSignOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>

        <View style={styles.dangerZone}>
          <Text style={styles.dangerTitle}>Danger zone</Text>
          <Text style={styles.dangerBody}>
            Permanently delete your account and all associated data. This cannot be undone.
          </Text>
          <Pressable
            style={styles.deleteBtn}
            onPress={() => setDeleteOpen(true)}
          >
            <Text style={styles.deleteText}>Delete account</Text>
          </Pressable>
        </View>
      </ScrollView>

      <Modal
        visible={deleteOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeDeleteModal}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top']}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView
              contentContainerStyle={styles.modalContent}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.modalTitle}>Delete your account?</Text>
              <Text style={styles.modalBody}>
                This permanently removes your Calify AI account and every piece of
                data tied to it. We do this in a single atomic operation — there is
                no recovery window.
              </Text>

              <View style={styles.bulletBox}>
                <Bullet text="Profile, goals, height/weight, date of birth" />
                <Bullet text="All food logs and macro history" />
                <Bullet text="All workouts, sets, and personal records" />
                <Bullet text="All body measurements" />
                <Bullet text="Progress photos (both database rows and stored image files)" />
                <Bullet text="Friendships, posts, and likes" />
                <Bullet text="Your authentication record — you will be signed out" />
              </View>

              <Text style={styles.modalBody}>
                Custom foods and exercises you created for the public library will
                remain available to other users but will no longer be attributed to
                you.
              </Text>

              <Text style={styles.confirmLabel}>
                Type <Text style={styles.confirmWord}>{DELETE_CONFIRM_WORD}</Text> to
                confirm
              </Text>
              <TextInput
                style={styles.confirmInput}
                value={confirmText}
                onChangeText={setConfirmText}
                placeholder={DELETE_CONFIRM_WORD}
                autoCapitalize="characters"
                autoCorrect={false}
                spellCheck={false}
                editable={!deleting}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <Pressable
                style={[styles.modalBtn, styles.modalCancel]}
                onPress={closeDeleteModal}
                disabled={deleting}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.modalBtn,
                  styles.modalDelete,
                  (!armed || deleting) && styles.modalDeleteDisabled,
                ]}
                onPress={handleDelete}
                disabled={!armed || deleting}
              >
                {deleting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalDeleteText}>Delete forever</Text>
                )}
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={styles.bulletDot}>•</Text>
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20, gap: 20 },
  header: { alignItems: 'center', marginTop: 8, marginBottom: 8 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#e5e7eb',
    marginBottom: 12,
  },
  email: { fontSize: 16, fontWeight: '600' },
  section: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  rowLabel: { fontSize: 15, color: '#374151' },
  rowValue: { fontSize: 15, color: '#9ca3af' },
  prefsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  prefsEmoji: { fontSize: 22 },
  prefsLabel: { fontSize: 15, fontWeight: '600', color: '#111827' },
  prefsSub: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  prefsChevron: { fontSize: 22, color: '#d1d5db' },
  signOutBtn: {
    borderWidth: 1,
    borderColor: '#fecaca',
    backgroundColor: '#fef2f2',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  signOutText: { color: '#dc2626', fontWeight: '600', fontSize: 15 },

  // Danger zone
  dangerZone: {
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 16,
    padding: 16,
    backgroundColor: '#fffafa',
  },
  dangerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#b91c1c',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  dangerBody: { fontSize: 13, color: '#7f1d1d', lineHeight: 18, marginBottom: 14 },
  deleteBtn: {
    backgroundColor: '#dc2626',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  deleteText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  // Modal
  flex: { flex: 1 },
  modalSafe: { flex: 1, backgroundColor: '#fff' },
  modalContent: { padding: 24, paddingBottom: 24, gap: 14 },
  modalTitle: { fontSize: 24, fontWeight: '700', color: '#111827', marginBottom: 4 },
  modalBody: { fontSize: 15, color: '#374151', lineHeight: 22 },
  bulletBox: {
    backgroundColor: '#fef2f2',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#fecaca',
    gap: 6,
  },
  bulletRow: { flexDirection: 'row', gap: 8 },
  bulletDot: { color: '#b91c1c', fontSize: 14, lineHeight: 20, fontWeight: '700' },
  bulletText: { flex: 1, fontSize: 14, color: '#7f1d1d', lineHeight: 20 },
  confirmLabel: { fontSize: 14, color: '#374151', marginTop: 8 },
  confirmWord: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontWeight: '700' },
  confirmInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
    backgroundColor: '#f9fafb',
    letterSpacing: 2,
    color: '#111827', // explicit so iOS dark-mode users see what they're typing
    fontWeight: '600',
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    backgroundColor: '#fff',
  },
  modalBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancel: { borderWidth: 1, borderColor: '#d1d5db', backgroundColor: '#fff' },
  modalCancelText: { color: '#111827', fontWeight: '600', fontSize: 15 },
  modalDelete: { backgroundColor: '#dc2626' },
  modalDeleteDisabled: { opacity: 0.4 },
  modalDeleteText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
