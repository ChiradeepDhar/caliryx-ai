import { useMemo } from 'react';
import {
  InputAccessoryView,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

/**
 * iOS-only: a "Done" toolbar that floats above the keyboard so users can
 * dismiss numeric-pad / decimal-pad keyboards which otherwise have no
 * return key.
 *
 * Android's number keyboard already includes a back-button to dismiss, so
 * this component is intentionally a no-op there — rendering it is safe on
 * any platform.
 *
 * Usage:
 *   const DONE_ID = 'done-bar';
 *   <TextInput inputAccessoryViewID={DONE_ID} ... />
 *   <KeyboardDoneBar nativeID={DONE_ID} />
 */
export function KeyboardDoneBar({ nativeID }: { nativeID: string }) {
  // Stable ID string so multiple mounts on the same screen don't collide.
  const id = useMemo(() => nativeID, [nativeID]);

  if (Platform.OS !== 'ios') return null;

  return (
    <InputAccessoryView nativeID={id}>
      <View style={styles.bar}>
        <Pressable
          onPress={Keyboard.dismiss}
          hitSlop={10}
          style={({ pressed }) => [styles.btn, pressed && styles.btnPressed]}
          accessibilityRole="button"
          accessibilityLabel="Dismiss keyboard"
        >
          <Text style={styles.btnText}>Done</Text>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    backgroundColor: '#f3f4f6',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e5e7eb',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  btn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  btnPressed: { opacity: 0.6 },
  btnText: { fontSize: 16, fontWeight: '600', color: '#111827' },
});
