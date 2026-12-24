import * as Sentry from "@sentry/react-native";
import React, { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import {
  isDiagnosticsEnabled,
  scrubSentryBreadcrumb,
  scrubSentryEvent,
} from "@/services/diagnostics";

Sentry.init({
  dsn: "https://0c86f6079fb78fb72427b5b57d58253f@o4508620034473984.ingest.us.sentry.io/4512315183857664",

  // Privacy-safe defaults: do not collect default PII, remote logs, or session replay
  sendDefaultPii: false,
  enableLogs: false,
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 0,
  integrations: [],

  // Consent-gated and PII-scrubbed outbound event/breadcrumb filtering
  beforeSend(event) {
    return scrubSentryEvent(event);
  },
  beforeBreadcrumb(breadcrumb) {
    return scrubSentryBreadcrumb(breadcrumb);
  },
  beforeSendTransaction(transaction) {
    return isDiagnosticsEnabled() ? transaction : null;
  },
});
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { FinanceProvider, useFinance } from "@/context/FinanceContext";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { WalkthroughProvider } from "@/context/WalkthroughContext";
import { WalkthroughOverlay } from "@/components/walkthrough/WalkthroughOverlay";
import { useColors } from "@/hooks/useColors";
import { VoiceLoggingModal } from "@/components/VoiceLoggingModal";
import { ExpenseCelebrationModal } from "@/components/ExpenseCelebrationModal";
import { MerchantMemoryModal } from "@/components/MerchantMemoryModal";
import { preloadMascots } from "@/utils/mascotPreloader";
import { useFinancialNotifications } from "@/hooks/useFinancialNotifications";
import { PostHogProvider } from "posthog-react-native";
import { posthog } from "@/config/posthog";
import { ZenoMomentsService, DeferredMoment } from "@/services/zenoMoments";
import { ZenoMomentModal } from "@/components/moments/ZenoMomentModal";
import { AppLockGate } from "@/components/security/AppLockGate";
import { RedesignProvider } from "@/components/redesign/RedesignProvider";
import { fonts as redesignFonts } from "@/components/redesign/ui";

SplashScreen.preventAutoHideAsync();

function ThemedApp() {
  useFinancialNotifications();
  const colors = useColors();
  const {
    loading,
    onboardingState,
    syncSupabaseAuth,
    syncGuestAuth,
    voiceLoggingVisible,
    setVoiceLoggingVisible,
  } = useFinance();
  const {
    session,
    profile,
    accessState,
    isAuthenticated,
    isGuest,
    isLoading: authLoading,
  } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const isDark = colors.canvas === "#090B0A";

  const [deferredMoment, setDeferredMoment] = useState<DeferredMoment | null>(null);

  // Check for deferred moments when app is foregrounded
  useEffect(() => {
    const checkDeferredMoments = async () => {
      try {
        const pending = await ZenoMomentsService.getPendingDeferredMoments();
        if (pending && pending.length > 0) {
          setDeferredMoment(pending[0]);
          await ZenoMomentsService.clearDeferredMoments();
        }
      } catch {}
    };

    void ZenoMomentsService.scheduleSubscriptionMomentCheck();
    void ZenoMomentsService.evaluateSubscriptionMomentsNative();
    void checkDeferredMoments();
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void ZenoMomentsService.evaluateSubscriptionMomentsNative();
        void checkDeferredMoments();
      }
    });
    return () => sub.remove();
  }, []);

  // Pre-warm mascot cache in background so all screens render mascots immediately
  useEffect(() => {
    void preloadMascots();
  }, []);

  // Synchronize Supabase Auth or Guest identity to local FinanceContext
  const lastAuthSyncKey = useRef<string | null>(null);
  useEffect(() => {
    const key = JSON.stringify([
      session?.user?.id ?? null,
      session?.user?.email ?? null,
      profile?.displayName ?? null,
      profile?.avatarUrl ?? null,
      isGuest,
    ]);
    if (lastAuthSyncKey.current === key) return;
    lastAuthSyncKey.current = key;
    if (session?.user) {
      void syncSupabaseAuth(session.user, profile);
    } else if (isGuest) {
      void syncGuestAuth();
    } else {
      void syncSupabaseAuth(null, null);
    }
  }, [session, profile, isGuest, syncSupabaseAuth, syncGuestAuth]);

  const isAppReady = !loading && !authLoading;

  useEffect(() => {
    if (!isAppReady) return;

    // Hide native splash once both fonts, auth session, and finance data are ready
    SplashScreen.hideAsync().catch(() => {});

    const inAuthGroup = segments[0] === "(auth)";
    const currentSegment = segments[0] as string | undefined;
    const isAuthRoute =
      inAuthGroup ||
      currentSegment === "welcome" ||
      currentSegment === "onboarding" ||
      currentSegment === "user-name" ||
      currentSegment === "basic-setup";
    const isLegalRoute =
      currentSegment === "privacy" || currentSegment === "terms";

    const hasAccess = accessState === "authenticated" || accessState === "guest";

    // 1. Unauthenticated users must be redirected to (auth)/login
    if (!hasAccess) {
      if (!inAuthGroup && !isLegalRoute) {
        router.replace("/(auth)/login" as never);
      }
      return;
    }

    // 2. In (auth) group:
    // Never interrupt verify-otp or auth-success — they handle their own destination transitions
    if (inAuthGroup) {
      if (segments[1] === "auth-success" || segments[1] === "verify-otp") {
        return;
      }

      // If already authenticated and sitting on login screen, route into the app
      if (accessState === "authenticated" && inAuthGroup) {
        if (!onboardingState.completed) {
          router.replace("/welcome" as never);
        } else {
          router.replace("/(tabs)" as never);
        }
      }
      return;
    }

    // Outside (auth) group:
    if (!onboardingState.completed) {
      if (!isAuthRoute && !isLegalRoute) {
        router.replace("/welcome" as never);
      }
    } else {
      // If onboarding is completed and user is at root / index / welcome, send to tabs
      if (!currentSegment || currentSegment === "index" || currentSegment === "welcome") {
        router.replace("/(tabs)");
      }
    }
  }, [
    isAppReady,
    accessState,
    onboardingState.completed,
    segments,
    router,
  ]);

  if (loading) {
    return null;
  }

  if (!isAppReady) {
    return null;
  }

  return (
    <SafeAreaProvider style={{ backgroundColor: colors.canvas }}>
      <ErrorBoundary>
        <GestureHandlerRootView
          style={{ flex: 1, backgroundColor: colors.canvas }}
        >
          <AppLockGate>
            <StatusBar style={isDark ? "light" : "dark"} />
            <Stack
              screenOptions={{
                headerShown: false,
                headerBackTitle: "Back",
                contentStyle: { backgroundColor: colors.canvas },
                animation: "default",
              }}
            >
            <Stack.Screen name="(auth)" options={{ headerShown: false }} />
            <Stack.Screen name="welcome" options={{ headerShown: false }} />
            <Stack.Screen name="onboarding" options={{ headerShown: false }} />
            <Stack.Screen name="user-name" options={{ headerShown: false }} />
            <Stack.Screen name="basic-setup" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="accounts" options={{ headerShown: false }} />
            <Stack.Screen name="edit-account" options={{ headerShown: false }} />
            <Stack.Screen name="credit-card" options={{ headerShown: false }} />
            <Stack.Screen name="currency" options={{ headerShown: false }} />
            <Stack.Screen name="categories" options={{ headerShown: false }} />
            <Stack.Screen name="manage-budgets" options={{ headerShown: false }} />
            <Stack.Screen name="appearance" options={{ headerShown: false }} />
            <Stack.Screen name="privacy" options={{ headerShown: false }} />
            <Stack.Screen name="terms" options={{ headerShown: false }} />
            <Stack.Screen name="restore" options={{ headerShown: false }} />
            <Stack.Screen name="settings" options={{ headerShown: false }} />
            <Stack.Screen name="savings" options={{ headerShown: false }} />
            <Stack.Screen name="daily-spend" options={{ headerShown: false }} />
            <Stack.Screen name="spending" options={{ headerShown: false }} />
            <Stack.Screen
              name="category-expenses"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="quick-add-settings"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="smart-auto-track"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="money-architect"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="notifications"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="notification-settings"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="privacy-and-data"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="privacy-inventory"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="privacy-consents"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="privacy-requests"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="privacy-nominee"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="privacy-retention"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="merchant-rules"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="export-data"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="subscriptions/index"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="subscriptions/select-service"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="subscriptions/calendar"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="subscriptions/new"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="subscriptions/[id]/index"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="subscriptions/[id]/edit"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="offer"
              options={{
                headerShown: false,
                presentation: "fullScreenModal",
                animation: "slide_from_bottom",
              }}
            />
            <Stack.Screen
              name="paywall"
              options={{
                headerShown: false,
                presentation: "fullScreenModal",
                animation: "slide_from_bottom",
              }}
            />
            <Stack.Screen
              name="zeno-moments"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="zeno-moments-permission"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="security-privacy"
              options={{ headerShown: false }}
            />
          </Stack>
          <VoiceLoggingModal
            visible={voiceLoggingVisible}
            onClose={() => setVoiceLoggingVisible(false)}
          />
          <WalkthroughOverlay />
          <ExpenseCelebrationModal />
          <MerchantMemoryModal />
          <ZenoMomentModal
            visible={!!deferredMoment}
            moment={deferredMoment}
            onDismiss={() => setDeferredMoment(null)}
          />
        </AppLockGate>
        </GestureHandlerRootView>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    ...redesignFonts,
  });

  if (!fontsLoaded && !fontError) return null;

  const app = (
    <AuthProvider>
      <FinanceProvider>
        <WalkthroughProvider>
          <RedesignProvider>
            <ThemedApp />
          </RedesignProvider>
        </WalkthroughProvider>
      </FinanceProvider>
    </AuthProvider>
  );

  return posthog ? (
    <PostHogProvider client={posthog} autocapture={false}>
      {app}
    </PostHogProvider>
  ) : (
    app
  );
}

export default Sentry.wrap(RootLayout);
