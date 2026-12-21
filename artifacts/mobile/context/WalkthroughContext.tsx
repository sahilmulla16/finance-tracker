import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { NativeModules, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useSegments } from "expo-router";
import { useFinance } from "@/context/FinanceContext";
import { haptics } from "@/utils/haptics";

export const TOUR_STORAGE_KEY = "@zeno/first_use_tour_completed";
export const BUDGET_WALKTHROUGH_DELAY_MS = 3000;

export type WalkthroughStep =
  | 0 // Step 0: Center "Let's get started"
  | 1 // Step 1: Create your account
  | 2 // Step 2: Log your first expense
  | 3 // Step 3: Explore budgets
  | "completed";

export type SpotlightTargetKey = "newAccount" | "quickAddFab" | "budgetsTab";

export interface SpotlightRect {
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius?: number;
}

interface WalkthroughContextValue {
  isActive: boolean;
  currentStep: WalkthroughStep | null;
  spotlightRect: SpotlightRect | null;
  setSpotlightRect: (rect: SpotlightRect | null) => void;
  targetRects: Partial<Record<SpotlightTargetKey, SpotlightRect>>;
  setTargetRect: (key: SpotlightTargetKey, rect: SpotlightRect | null) => void;
  isQuickAddOpen: boolean;
  setIsQuickAddOpen: (open: boolean) => void;
  goToStep: (step: WalkthroughStep | null) => void;
  nextStep: () => void;
  skipWalkthrough: () => Promise<void>;
  completeWalkthrough: () => Promise<void>;
  startWalkthroughManually: () => void;
  isQuickAddAlreadyEnabled: boolean;
  hasAddedExpense: boolean;
  hasAddedAccount: boolean;
  hasExistingAccounts: boolean;
  setBudgetsScreenReady: (ready: boolean) => void;
}

const WalkthroughContext = createContext<WalkthroughContextValue | null>(null);

export function WalkthroughProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    onboardingState,
    accounts,
    transactions,
    celebrationExpense,
    merchantMemoryPrompt,
  } = useFinance();
  const segments = useSegments();

  const [currentStep, setCurrentStep] = useState<WalkthroughStep | null>(null);
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(
    null,
  );
  const [targetRects, setTargetRects] = useState<
    Partial<Record<SpotlightTargetKey, SpotlightRect>>
  >({});
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isQuickAddAlreadyEnabled, setIsQuickAddAlreadyEnabled] =
    useState(false);
  const [hasAddedExpense, setHasAddedExpense] = useState(false);
  const [hasAddedAccount, setHasAddedAccount] = useState(false);
  const [awaitingHomeForStep2, setAwaitingHomeForStep2] = useState(false);
  const [budgetsScreenReady, setBudgetsScreenReady] = useState(false);

  const prevTxCountRef = useRef(transactions.length);
  const prevAccCountRef = useRef(accounts.length);
  const navigatedHomeForAccountRef = useRef(false);
  const budgetDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const segmentList = segments as string[];
  const isAccountsRoute = segmentList.includes("accounts");
  const isEditAccountRoute = segmentList.includes("edit-account");
  const isBudgetsRoute = segmentList.includes("budgets");
  const isHomeTabsRoute =
    !isAccountsRoute && !isEditAccountRoute && !isBudgetsRoute;

  const setTargetRect = useCallback(
    (key: SpotlightTargetKey, rect: SpotlightRect | null) => {
      setTargetRects((prev) => {
        const existing = prev[key];
        if (!rect && !existing) return prev;
        if (
          rect &&
          existing &&
          Math.abs(existing.x - rect.x) < 1 &&
          Math.abs(existing.y - rect.y) < 1 &&
          Math.abs(existing.width - rect.width) < 1 &&
          Math.abs(existing.height - rect.height) < 1 &&
          existing.borderRadius === rect.borderRadius
        ) {
          return prev;
        }
        const next = { ...prev };
        if (rect) {
          next[key] = rect;
        } else {
          delete next[key];
        }
        return next;
      });
    },
    [],
  );

  // Check if Quick Add was already enabled
  const checkQuickAddState = useCallback(async () => {
    if (Platform.OS !== "android") {
      setIsQuickAddAlreadyEnabled(false);
      return;
    }
    try {
      const enabled =
        await NativeModules.PocketflowQuickAdd?.isAccessibilityServiceEnabled();
      setIsQuickAddAlreadyEnabled(!!enabled);
    } catch {
      setIsQuickAddAlreadyEnabled(false);
    }
  }, []);

  // Determine if walkthrough should launch on first app entry
  useEffect(() => {
    let isMounted = true;
    async function initTour() {
      await checkQuickAddState();
      try {
        const completed = await AsyncStorage.getItem(TOUR_STORAGE_KEY);
        if (isMounted && onboardingState.completed && completed !== "true") {
          prevTxCountRef.current = transactions.length;
          prevAccCountRef.current = accounts.length;
          setCurrentStep(0);
        }
      } catch {}
    }

    if (onboardingState.completed) {
      void initTour();
    }

    return () => {
      isMounted = false;
    };
  }, [onboardingState.completed, checkQuickAddState]);

  // Step 1: Detect successful account creation, return Home, then advance to Step 2 once Home is mounted
  useEffect(() => {
    if (currentStep !== 1) {
      navigatedHomeForAccountRef.current = false;
      setAwaitingHomeForStep2(false);
      return;
    }

    if (accounts.length > prevAccCountRef.current) {
      setHasAddedAccount(true);
      if (!navigatedHomeForAccountRef.current) {
        navigatedHomeForAccountRef.current = true;
        void haptics.success();
        setAwaitingHomeForStep2(true);
        if (!isHomeTabsRoute) {
          if (router.canDismiss()) {
            router.dismissAll();
          } else {
            router.replace("/(tabs)");
          }
        }
      }
    }
  }, [accounts.length, currentStep, isHomeTabsRoute]);

  useEffect(() => {
    if (currentStep === 1 && awaitingHomeForStep2 && isHomeTabsRoute) {
      prevTxCountRef.current = transactions.length;
      setAwaitingHomeForStep2(false);
      navigatedHomeForAccountRef.current = false;
      setCurrentStep(2);
    }
  }, [
    currentStep,
    awaitingHomeForStep2,
    isHomeTabsRoute,
    transactions.length,
  ]);

  // Step 2: Detect successful expense creation, wait for QuickAdd + Celebration + MerchantMemory modals to close, then Step 3
  useEffect(() => {
    if (currentStep !== 2) return;

    if (transactions.length > prevTxCountRef.current && !hasAddedExpense) {
      setHasAddedExpense(true);
      void haptics.success();
    }

    if (
      (hasAddedExpense || transactions.length > prevTxCountRef.current) &&
      !isQuickAddOpen &&
      !celebrationExpense &&
      !merchantMemoryPrompt
    ) {
      setCurrentStep(3);
    }
  }, [
    currentStep,
    transactions.length,
    hasAddedExpense,
    isQuickAddOpen,
    celebrationExpense,
    merchantMemoryPrompt,
  ]);

  const clearBudgetDelayTimer = useCallback(() => {
    if (budgetDelayTimerRef.current !== null) {
      clearTimeout(budgetDelayTimerRef.current);
      budgetDelayTimerRef.current = null;
    }
  }, []);

  // Step 3: Wait for Budget screen focus & layout, then observe for 3 seconds before completing walkthrough
  useEffect(() => {
    if (currentStep !== 3 || !isBudgetsRoute || !budgetsScreenReady) {
      clearBudgetDelayTimer();
      return;
    }

    if (budgetDelayTimerRef.current === null) {
      budgetDelayTimerRef.current = setTimeout(() => {
        budgetDelayTimerRef.current = null;
        void haptics.success();
        setCurrentStep("completed");
      }, BUDGET_WALKTHROUGH_DELAY_MS);
    }

    return () => {
      clearBudgetDelayTimer();
    };
  }, [currentStep, isBudgetsRoute, budgetsScreenReady, clearBudgetDelayTimer]);

  const goToStep = useCallback(
    (step: WalkthroughStep | null) => {
      if (step === 2) {
        prevTxCountRef.current = transactions.length;
        setHasAddedExpense(false);
      }
      if (step === 1) {
        prevAccCountRef.current = accounts.length;
        setHasAddedAccount(false);
        setAwaitingHomeForStep2(false);
        navigatedHomeForAccountRef.current = false;
      }
      setCurrentStep(step);
    },
    [transactions.length, accounts.length],
  );

  const completeWalkthrough = useCallback(async () => {
    clearBudgetDelayTimer();
    setCurrentStep(null);
    setSpotlightRect(null);
    setAwaitingHomeForStep2(false);
    try {
      await AsyncStorage.setItem(TOUR_STORAGE_KEY, "true");
    } catch {}
  }, [clearBudgetDelayTimer]);

  const skipWalkthrough = useCallback(async () => {
    clearBudgetDelayTimer();
    setCurrentStep(null);
    setSpotlightRect(null);
    setAwaitingHomeForStep2(false);
    try {
      await AsyncStorage.setItem(TOUR_STORAGE_KEY, "true");
    } catch {}
  }, [clearBudgetDelayTimer]);

  const nextStep = useCallback(() => {
    setCurrentStep((prev) => {
      if (prev === 0) {
        prevAccCountRef.current = accounts.length;
        return 1;
      }
      if (prev === 1) {
        prevTxCountRef.current = transactions.length;
        return 2;
      }
      if (prev === 2) return 3;
      if (prev === 3) return "completed";
      return null;
    });
  }, [accounts.length, transactions.length]);

  const startWalkthroughManually = useCallback(async () => {
    try {
      await AsyncStorage.removeItem(TOUR_STORAGE_KEY);
    } catch {}
    void checkQuickAddState();
    prevTxCountRef.current = transactions.length;
    prevAccCountRef.current = accounts.length;
    setHasAddedAccount(false);
    setHasAddedExpense(false);
    setAwaitingHomeForStep2(false);
    navigatedHomeForAccountRef.current = false;
    router.replace("/(tabs)");
    setCurrentStep(0);
  }, [checkQuickAddState, transactions.length, accounts.length]);

  return (
    <WalkthroughContext.Provider
      value={{
        isActive: currentStep !== null,
        currentStep,
        spotlightRect,
        setSpotlightRect,
        targetRects,
        setTargetRect,
        isQuickAddOpen,
        setIsQuickAddOpen,
        goToStep,
        nextStep,
        skipWalkthrough,
        completeWalkthrough,
        startWalkthroughManually,
        isQuickAddAlreadyEnabled,
        hasAddedExpense,
        hasAddedAccount,
        hasExistingAccounts: accounts.length > 0,
        setBudgetsScreenReady,
      }}
    >
      {children}
    </WalkthroughContext.Provider>
  );
}

export function useWalkthrough() {
  const context = useContext(WalkthroughContext);
  if (!context) {
    return {
      isActive: false,
      currentStep: null,
      spotlightRect: null,
      setSpotlightRect: () => {},
      targetRects: {},
      setTargetRect: () => {},
      isQuickAddOpen: false,
      setIsQuickAddOpen: () => {},
      goToStep: () => {},
      nextStep: () => {},
      skipWalkthrough: async () => {},
      completeWalkthrough: async () => {},
      startWalkthroughManually: () => {},
      isQuickAddAlreadyEnabled: false,
      hasAddedExpense: false,
      hasAddedAccount: false,
      hasExistingAccounts: false,
      setBudgetsScreenReady: () => {},
    };
  }
  return context;
}
