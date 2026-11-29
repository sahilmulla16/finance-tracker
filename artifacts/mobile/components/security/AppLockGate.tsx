import React, { useEffect, useState } from "react";
import { AppState, AppStateStatus } from "react-native";
import { useFinance } from "@/context/FinanceContext";
import { BiometricService } from "@/services/biometricService";
import { AppLockScreen } from "./AppLockScreen";

interface AppLockGateProps {
  children: React.ReactNode;
}

export function AppLockGate({ children }: AppLockGateProps) {
  const { settings, onboardingState } = useFinance();
  const isEnabled = Boolean(settings.biometricAppLockEnabled && onboardingState?.completed);

  // If enabled, lock initially to prevent any flash of sensitive data on startup
  const [isLocked, setIsLocked] = useState<boolean>(() => isEnabled);

  // Sync state if setting changes
  useEffect(() => {
    if (!isEnabled) {
      setIsLocked(false);
    }
  }, [isEnabled]);

  // Handle application backgrounding and reopening
  useEffect(() => {
    if (!isEnabled) return;

    let previousState = AppState.currentState;

    const subscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      // Ignore transitions caused by the native biometric prompt itself
      if (BiometricService.isCurrentlyAuthenticating() || BiometricService.wasRecentlyAuthenticating(1800)) {
        previousState = nextState;
        return;
      }

      // When the app genuinely transitions to background or inactive, lock it
      if (nextState === "background" || (nextState === "inactive" && previousState === "active")) {
        setIsLocked(true);
      }

      previousState = nextState;
    });

    return () => {
      subscription.remove();
    };
  }, [isEnabled]);

  if (isEnabled && isLocked) {
    return <AppLockScreen onUnlock={() => setIsLocked(false)} />;
  }

  return <>{children}</>;
}
