/**
 * Calify AI — top-level ErrorBoundary.
 *
 * Purpose: prevent a single unhandled render error from white-screening the
 * entire app. In production (once we wire Sentry in Phase 3) `onCaptureError`
 * will also forward the error to a crash reporter so we actually learn when
 * users hit these. Today it just logs to the dev console.
 *
 * Why a class component: React's error-boundary API is still class-only. The
 * `getDerivedStateFromError` + `componentDidCatch` pair is what makes a
 * component a real boundary — a hook-based equivalent does not exist as of
 * React 19. No need to retrofit this later; the API is stable.
 *
 * Pattern:
 *   <ErrorBoundary>
 *     <App />
 *   </ErrorBoundary>
 *
 * On error:
 *   - Shows a minimal recovery UI with "Try again" that resets boundary state.
 *   - Logs the error + componentStack in dev.
 *   - In production, falls back to a generic message (never surface a raw
 *     stack trace to end users — can leak file paths, schema names, etc.).
 */
import { Component, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  children: ReactNode;
  /** Optional callback for crash-reporting forwarders (Sentry, etc.). */
  onCaptureError?: (error: Error, componentStack: string) => void;
};

type State = {
  error: Error | null;
};

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    // In dev, the red-screen from Metro already shows the stack. Still log
    // so it ends up in the device console for remote debugging.
    // In prod, this is where Sentry.captureException would go.
    if (__DEV__) {
      console.error('[ErrorBoundary]', error, info.componentStack);
    }
    this.props.onCaptureError?.(error, info.componentStack ?? '');
  }

  handleReset = () => {
    // Clears the error and re-renders the subtree. If the underlying bug is
    // deterministic (bad state, missing data), the boundary will trip again
    // immediately — that's the correct behaviour, and the user at least sees
    // the recovery UI rather than a hung splash.
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.message}>
            {__DEV__
              ? this.state.error.message
              : 'The app hit an unexpected error. Please try again.'}
          </Text>
          <Pressable
            onPress={this.handleReset}
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            accessibilityRole="button"
            accessibilityLabel="Try again">
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
    maxWidth: 320,
  },
  button: {
    backgroundColor: '#111827',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  buttonPressed: { opacity: 0.8 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
