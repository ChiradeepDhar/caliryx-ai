import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { QuestionScreen } from '@/components/question-screen';
import {
  getExpandedProfileField,
  useProfile,
  useUpdateProfile,
  type ExpandedProfileFieldKey,
} from '@/lib/profile';
import { formatZodError } from '@/lib/validation/schemas';

/**
 * Generic single-field editor for the Profile-tab Q&A backfill.
 *
 * Reads `?field=<key>` from the URL, looks up the registry entry in
 * `lib/profile.ts`, and renders the same `<QuestionScreen>` card-picker the
 * onboarding flow uses. Tapping a card upserts the column via
 * `useUpdateProfile` (which validates against `profileUpdateSchema`) and
 * pops back to the field list.
 *
 * Why generic: every Q&A column has the same shape (single-select enum)
 * and the same UX (auto-advance card picker). Centralising the editor
 * means future columns need zero new screens — just a new registry entry.
 */
export default function ProfileEditFieldScreen() {
  const { field: fieldParam } = useLocalSearchParams<{ field?: string }>();
  const { data: profile } = useProfile();
  const updateProfile = useUpdateProfile();

  const field = useMemo(() => getExpandedProfileField(fieldParam), [fieldParam]);

  // Bad / missing field param → bounce. We do this in an effect so we never
  // call router.back() during render (would warn "Cannot navigate during
  // render"). The fallback view below is what shows for the single frame
  // before the back kicks in.
  useEffect(() => {
    if (!field) router.back();
  }, [field]);

  if (!field) {
    return (
      <View style={styles.errorWrap}>
        <Text style={styles.errorTitle}>Unknown field</Text>
        <Pressable onPress={() => router.back()} style={styles.errorBtn}>
          <Text style={styles.errorBtnText}>Back</Text>
        </Pressable>
      </View>
    );
  }

  // Current stored value, if any. Cast to string because the registry
  // options are typed as QuestionOption<string>; the underlying enum is
  // enforced at the DB + zod level.
  const currentValue = (profile?.[field.key] as string | null | undefined) ?? null;

  const handleSelect = async (value: string) => {
    try {
      await updateProfile.mutateAsync({
        // The column key is the same as the registry key — see ProfileRow.
        [field.key]: value,
      } as Parameters<typeof updateProfile.mutateAsync>[0]);
      router.back();
    } catch (err) {
      Alert.alert('Could not save', formatZodError(err));
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.headerBar}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
      </View>
      <QuestionScreen
        stepLabel={`Edit · ${field.label}`}
        title={field.prompt}
        subtitle={field.subtitle}
        options={field.options}
        value={currentValue}
        onSelect={handleSelect}
      />
    </View>
  );
}

// Type-only export to keep the import tree consistent for future readers.
export type _FieldKey = ExpandedProfileFieldKey;

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#fff' },
  headerBar: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: { paddingVertical: 8, paddingHorizontal: 6 },
  backText: { fontSize: 16, fontWeight: '600', color: '#111827' },
  errorWrap: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  errorTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  errorBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#111827',
    borderRadius: 12,
  },
  errorBtnText: { color: '#fff', fontWeight: '600' },
});
