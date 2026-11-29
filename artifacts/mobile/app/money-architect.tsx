import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Animated,
  StatusBar,
  BackHandler,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight } from "@/constants/tokens";
import { useFinance } from "@/context/FinanceContext";
import { MascotGuide } from "@/components/MascotGuide";
import {
  computeMoneyArchitectInitialState,
  recalculateMoneyArchitect,
  persistMoneyArchitectState,
  loadPersistedMoneyArchitectState,
  MoneyArchitectState,
  PillarStep,
  CategoryClassification,
  ArchitectCategoryItem,
} from "@/services/ai/moneyArchitectEngine";
import { computeFinancialAggregates } from "@/services/ai/financialDataAggregator";
import { PillarProgressIndicator } from "@/components/ai/moneyArchitect/PillarProgressIndicator";
import { PillarBurnView } from "@/components/ai/moneyArchitect/PillarBurnView";
import { PillarRunwayView } from "@/components/ai/moneyArchitect/PillarRunwayView";
import { PillarBuildView } from "@/components/ai/moneyArchitect/PillarBuildView";
import { PillarPlayView } from "@/components/ai/moneyArchitect/PillarPlayView";
import { MoneyArchitectureSummaryView } from "@/components/ai/moneyArchitect/MoneyArchitectureSummaryView";
import { haptics } from "@/utils/haptics";

export default function MoneyArchitectScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const isDark = colors.isDark;
  const { transactions, categories, accounts, settings } = useFinance();
  const params = useLocalSearchParams<{ initialStep?: PillarStep }>();
  const initialStep: PillarStep = params.initialStep || "intro";

  const [state, setState] = useState<MoneyArchitectState | null>(null);
  const [completedSteps, setCompletedSteps] = useState<PillarStep[]>([]);

  // Entrance animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(15)).current;

  // Initialize state from existing financial context or saved storage
  useEffect(() => {
    let isMounted = true;
    void (async () => {
      const aggregates = computeFinancialAggregates(
        transactions,
        categories,
        accounts,
        settings,
      );

      const saved = await loadPersistedMoneyArchitectState();
      if (!isMounted) return;

      // Returning users immediately see their previously completed 4-card snapshot
      if (saved && saved.isCompleted) {
        setState({
          ...saved,
          currentStep: "summary",
        });
        setCompletedSteps(["burn", "runway", "build", "play"]);
      } else {
        // First-time user setup
        const fresh = computeMoneyArchitectInitialState(
          transactions,
          categories,
          accounts,
          settings,
          aggregates,
        );
        setState({
          ...fresh,
          currentStep: initialStep,
        });

        if (initialStep !== "intro") {
          const steps: PillarStep[] = [];
          if (
            [
              "runway_intro",
              "runway_details",
              "runway",
              "build_intro",
              "build_cashflow",
              "build_allocation",
              "build",
              "play_allowance",
              "play_categories",
              "play_intro",
              "play_allocation",
              "play",
              "summary",
            ].includes(initialStep)
          ) {
            steps.push("burn");
          }
          if (
            [
              "build_intro",
              "build_cashflow",
              "build_allocation",
              "build",
              "play_allowance",
              "play_categories",
              "play_intro",
              "play_allocation",
              "play",
              "summary",
            ].includes(initialStep)
          ) {
            steps.push("runway");
          }
          if (
            [
              "play_allowance",
              "play_categories",
              "play_intro",
              "play_allocation",
              "play",
              "summary",
            ].includes(initialStep)
          ) {
            steps.push("build");
          }
          if (initialStep === "summary") {
            steps.push("play");
          }
          setCompletedSteps(steps);
        }
      }

      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();
    })();

    return () => {
      isMounted = false;
    };
  }, [initialStep, transactions, categories, accounts, settings, fadeAnim, slideAnim]);

  const handleStepChange = useCallback((newStep: PillarStep) => {
    void haptics.selection();
    setState((prev) => (prev ? { ...prev, currentStep: newStep } : null));
  }, []);

  const handleRestart = useCallback(() => {
    void haptics.low();
    const aggregates = computeFinancialAggregates(
      transactions,
      categories,
      accounts,
      settings,
    );
    const fresh = computeMoneyArchitectInitialState(
      transactions,
      categories,
      accounts,
      settings,
      aggregates,
    );
    const resetState: MoneyArchitectState = {
      ...fresh,
      currentStep: "burn_intro",
      isCompleted: false,
    };
    setState(resetState);
    setCompletedSteps([]);
    void persistMoneyArchitectState(resetState);
  }, [transactions, categories, accounts, settings]);

  const handleBack = useCallback(() => {
    void haptics.selection();
    if (!state) {
      router.back();
      return;
    }
    switch (state.currentStep) {
      case "intro":
        router.back();
        break;
      case "burn_intro":
        handleStepChange("intro");
        break;
      case "burn_categorize":
      case "burn":
        handleStepChange("burn_intro");
        break;
      case "runway_intro":
        handleStepChange("burn_categorize");
        break;
      case "runway_details":
      case "runway":
        handleStepChange("runway_intro");
        break;
      case "build_intro":
        handleStepChange("runway_details");
        break;
      case "build_cashflow":
        handleStepChange("build_intro");
        break;
      case "build_allocation":
      case "build":
        handleStepChange("build_cashflow");
        break;
      case "play_allowance":
      case "play_intro":
        handleStepChange("build_allocation");
        break;
      case "play_categories":
      case "play_allocation":
      case "play":
        handleStepChange("play_allowance");
        break;
      case "summary":
        router.back();
        break;
      default:
        router.back();
        break;
    }
  }, [state, handleStepChange, router]);

  // Android Hardware Back Button Handling
  useEffect(() => {
    const onHardwareBack = () => {
      handleBack();
      return true; // handled
    };
    const backSub = BackHandler.addEventListener("hardwareBackPress", onHardwareBack);
    return () => backSub.remove();
  }, [handleBack]);

  // 1. Burn Updates
  const handleUpdateCategoryClassification = useCallback(
    (
      catId: string,
      classification: CategoryClassification,
      newAmount?: number,
    ) => {
      setState((prev) => {
        if (!prev) return null;
        const updatedCategories = prev.burn.categories.map((c) =>
          c.id === catId
            ? {
                ...c,
                classification,
                amount: newAmount !== undefined ? newAmount : c.amount,
                monthlyAverage: newAmount !== undefined ? newAmount : c.monthlyAverage,
              }
            : c,
        );
        const updated = recalculateMoneyArchitect({
          ...prev,
          burn: { ...prev.burn, categories: updatedCategories },
        });
        void persistMoneyArchitectState(updated);
        return updated;
      });
    },
    [],
  );

  const handleAddCategory = useCallback(
    (
      name: string,
      amount: number,
      classification: CategoryClassification,
    ) => {
      setState((prev) => {
        if (!prev) return null;
        const newCat: ArchitectCategoryItem = {
          id: `custom_${Date.now()}`,
          name,
          amount: Math.round(amount),
          monthlyAverage: Math.round(amount),
          classification,
          transactionCount: 1,
          trackedMonthsCount: prev.burn.trackedMonthsCount,
          hasEnoughHistory: true,
          historyNote: prev.burn.historySummary,
        };
        const updated = recalculateMoneyArchitect({
          ...prev,
          burn: {
            ...prev.burn,
            categories: [newCat, ...prev.burn.categories],
          },
        });
        void persistMoneyArchitectState(updated);
        return updated;
      });
    },
    [],
  );

  const handleConfirmBurn = useCallback(() => {
    setCompletedSteps((prev) => (prev.includes("burn") ? prev : [...prev, "burn"]));
    setState((prev) => {
      if (!prev) return null;
      const updated: MoneyArchitectState = {
        ...prev,
        burn: { ...prev.burn, isConfirmed: true },
        currentStep: "runway_intro",
      };
      void persistMoneyArchitectState(updated);
      return updated;
    });
  }, []);

  // 2. Runway Updates
  const handleUpdateTargetMonths = useCallback((months: number) => {
    setState((prev) => {
      if (!prev) return null;
      const updated = recalculateMoneyArchitect({
        ...prev,
        runway: { ...prev.runway, targetMonths: months },
      });
      void persistMoneyArchitectState(updated);
      return updated;
    });
  }, []);

  const handleUpdateSavings = useCallback((savings: number) => {
    setState((prev) => {
      if (!prev) return null;
      const updated = recalculateMoneyArchitect({
        ...prev,
        runway: { ...prev.runway, currentSavings: savings, hasUserSetSavings: true },
      });
      void persistMoneyArchitectState(updated);
      return updated;
    });
  }, []);

  const handleNextFromRunway = useCallback(() => {
    setCompletedSteps((prev) => (prev.includes("runway") ? prev : [...prev, "runway"]));
    setState((prev) => (prev ? { ...prev, currentStep: "build_intro" } : null));
  }, []);

  // 3. Build Updates
  const handleUpdateIncome = useCallback((income: number) => {
    setState((prev) => {
      if (!prev) return null;
      const updated = recalculateMoneyArchitect({
        ...prev,
        build: { ...prev.build, monthlyIncome: income },
      });
      void persistMoneyArchitectState(updated);
      return updated;
    });
  }, []);

  const handleUpdateSurplusGoals = useCallback((goals: string[]) => {
    setState((prev) => {
      if (!prev) return null;
      const updated = {
        ...prev,
        build: { ...prev.build, selectedSurplusGoals: goals },
      };
      void persistMoneyArchitectState(updated);
      return updated;
    });
  }, []);

  const handleNextFromBuild = useCallback(() => {
    setCompletedSteps((prev) => (prev.includes("build") ? prev : [...prev, "build"]));
    setState((prev) => (prev ? { ...prev, currentStep: "play_allowance" } : null));
  }, []);

  // 4. Play Updates
  const handleUpdatePlayAllowance = useCallback((allowance: number) => {
    setState((prev) => {
      if (!prev) return null;
      const updated = recalculateMoneyArchitect({
        ...prev,
        play: { ...prev.play, playAllowance: allowance },
      });
      void persistMoneyArchitectState(updated);
      return updated;
    });
  }, []);

  const handleCompleteArchitecture = useCallback(() => {
    setCompletedSteps(["burn", "runway", "build", "play"]);
    setState((prev) => {
      if (!prev) return null;
      const completed: MoneyArchitectState = {
        ...prev,
        currentStep: "summary",
        isCompleted: true,
        lastUpdated: new Date().toISOString(),
      };
      void persistMoneyArchitectState(completed);
      return completed;
    });
  }, []);

  if (!state) {
    return (
      <View style={[styles.root, { backgroundColor: colors.canvas, paddingTop: insets.top }]}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      {/* Top Navbar */}
      <View style={styles.topBar}>
        {state.currentStep === "intro" || state.currentStep === "summary" ? (
          <View style={styles.navPlaceholder} />
        ) : (
          <Pressable
            onPress={handleBack}
            hitSlop={12}
            style={({ pressed }) => [
              styles.navBtn,
              {
                backgroundColor: isDark ? "#141715" : "#FFFFFF",
                borderColor: isDark ? "#202521" : "#E2E8E0",
              },
              pressed && { opacity: 0.7 },
            ]}
            accessibilityLabel="Go back"
          >
            <Feather name="arrow-left" size={18} color={colors.fg} />
          </Pressable>
        )}

        <View style={styles.titleContainer}>
          <Text style={[styles.navTitle, { color: colors.fg }]}>
            Money Architect
          </Text>
          <Text style={[styles.navSub, { color: colors.primary }]}>
            ZENO AI SYSTEM
          </Text>
        </View>

        {/* Top-right close button: returns to previous section of Zeno Finance */}
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={({ pressed }) => [
            styles.navBtn,
            {
              backgroundColor: isDark ? "#141715" : "#FFFFFF",
              borderColor: isDark ? "#202521" : "#E2E8E0",
            },
            pressed && { opacity: 0.7 },
          ]}
          accessibilityLabel="Close Money Architect"
        >
          <Feather name="x" size={18} color={colors.fg} />
        </Pressable>
      </View>

      {/* Progress Indicator (BURN -> RUNWAY -> BUILD -> PLAY) */}
      {state.currentStep !== "summary" && (
        <PillarProgressIndicator
          currentStep={state.currentStep}
          completedSteps={completedSteps}
          onSelectStep={handleStepChange}
        />
      )}

      {/* Dynamic Content Views */}
      <Animated.View
        style={[
          styles.contentContainer,
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
        ]}
      >
        {/* STEP 0: INTRO */}
        {state.currentStep === "intro" && (
          <View style={styles.introContainer}>
            <View style={styles.introMascotWrapper}>
              <MascotGuide mascot="welcome" size={120} floating glow />
            </View>

            <Text style={[styles.introHeadline, { color: colors.fg }]}>
              Hey! Let's understand how your money is working for you.
            </Text>
            <Text style={[styles.introBody, { color: colors.fgMuted }]}>
              I've already analyzed your transactions and spending habits. Let's explore four simple pillars together and build a money architecture that actually fits your life.
            </Text>

            <View style={styles.pillarsPreviewGrid}>
              <View style={[styles.previewPill, { borderColor: isDark ? "#242E27" : "#E2E8E0" }]}>
                <Text style={{ color: "#EF4444", fontWeight: fontWeight.bold }}>1. BURN</Text>
                <Text style={[styles.previewSub, { color: colors.fgMuted }]}>Where it goes</Text>
              </View>
              <View style={[styles.previewPill, { borderColor: isDark ? "#242E27" : "#E2E8E0" }]}>
                <Text style={{ color: "#3B82F6", fontWeight: fontWeight.bold }}>2. RUNWAY</Text>
                <Text style={[styles.previewSub, { color: colors.fgMuted }]}>Safety net</Text>
              </View>
              <View style={[styles.previewPill, { borderColor: isDark ? "#242E27" : "#E2E8E0" }]}>
                <Text style={{ color: "#10B981", fontWeight: fontWeight.bold }}>3. BUILD</Text>
                <Text style={[styles.previewSub, { color: colors.fgMuted }]}>Surplus gap</Text>
              </View>
              <View style={[styles.previewPill, { borderColor: isDark ? "#242E27" : "#E2E8E0" }]}>
                <Text style={{ color: "#F59E0B", fontWeight: fontWeight.bold }}>4. PLAY</Text>
                <Text style={[styles.previewSub, { color: colors.fgMuted }]}>Guilt-free joy</Text>
              </View>
            </View>

            <Pressable
              onPress={() => {
                void haptics.low();
                handleStepChange("burn_intro");
              }}
              style={({ pressed }) => [
                styles.getStartedBtn,
                { backgroundColor: colors.primary },
                pressed && { opacity: 0.9 },
              ]}
            >
              <Text style={[styles.getStartedBtnText, { color: colors.onPrimary }]}>
                Let's get started →
              </Text>
            </Pressable>
          </View>
        )}

        {/* STEP 1: BURN (burn_intro & burn_categorize) */}
        {(state.currentStep === "burn_intro" ||
          state.currentStep === "burn_categorize" ||
          state.currentStep === "burn") && (
          <PillarBurnView
            data={state.burn}
            currencySym={state.currencySym}
            subStep={state.currentStep === "burn_intro" ? "intro" : "categorize"}
            onNextSubStep={() => handleStepChange("burn_categorize")}
            onUpdateCategoryClassification={handleUpdateCategoryClassification}
            onAddCategory={handleAddCategory}
            onConfirmBurn={handleConfirmBurn}
            onNext={() => handleStepChange("runway_intro")}
          />
        )}

        {/* STEP 2: RUNWAY (runway_intro & runway_details) */}
        {(state.currentStep === "runway_intro" ||
          state.currentStep === "runway_details" ||
          state.currentStep === "runway") && (
          <PillarRunwayView
            data={state.runway}
            currencySym={state.currencySym}
            subStep={state.currentStep === "runway_intro" ? "intro" : "details"}
            onNextSubStep={() => handleStepChange("runway_details")}
            onUpdateTargetMonths={handleUpdateTargetMonths}
            onUpdateSavings={handleUpdateSavings}
            onNext={handleNextFromRunway}
          />
        )}

        {/* STEP 3: BUILD (build_intro, build_cashflow & build_allocation) */}
        {(state.currentStep === "build_intro" ||
          state.currentStep === "build_cashflow" ||
          state.currentStep === "build_allocation" ||
          state.currentStep === "build") && (
          <PillarBuildView
            data={state.build}
            currencySym={state.currencySym}
            runwayMonths={state.runway.coverageMonths}
            subStep={
              state.currentStep === "build_intro"
                ? "intro"
                : state.currentStep === "build_cashflow"
                  ? "cashflow"
                  : "allocation"
            }
            onNextSubStep={() => {
              if (state.currentStep === "build_intro") {
                handleStepChange("build_cashflow");
              } else if (state.currentStep === "build_cashflow") {
                handleStepChange("build_allocation");
              }
            }}
            onUpdateIncome={handleUpdateIncome}
            onUpdateSurplusGoals={handleUpdateSurplusGoals}
            onNext={handleNextFromBuild}
          />
        )}

        {/* STEP 4: PLAY (play_allowance & play_categories) */}
        {(state.currentStep === "play_allowance" ||
          state.currentStep === "play_categories" ||
          state.currentStep === "play_intro" ||
          state.currentStep === "play_allocation" ||
          state.currentStep === "play") && (
          <PillarPlayView
            data={state.play}
            currencySym={state.currencySym}
            monthlySurplus={state.build.monthlySurplus}
            lifestyleBurn={state.burn.lifestyleTotal}
            subStep={
              state.currentStep === "play_categories"
                ? "categories"
                : "allowance"
            }
            onNextSubStep={() => handleStepChange("play_categories")}
            onUpdatePlayAllowance={handleUpdatePlayAllowance}
            onComplete={handleCompleteArchitecture}
          />
        )}

        {/* STEP 5: FINAL RESULT (4-Card Square Layout, AI Observation, 12-Mo Projection) */}
        {state.currentStep === "summary" && (
          <MoneyArchitectureSummaryView
            state={state}
            onClose={() => router.back()}
            onRestart={handleRestart}
          />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(128, 128, 128, 0.15)",
  },
  navPlaceholder: {
    width: 38,
    height: 38,
  },
  navBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  titleContainer: {
    alignItems: "center",
  },
  navTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.3,
  },
  navSub: {
    fontSize: 9,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.8,
    marginTop: 1,
  },
  contentContainer: {
    flex: 1,
  },
  // Intro styles
  introContainer: {
    flex: 1,
    paddingHorizontal: spacing[6],
    paddingTop: spacing[6],
    paddingBottom: spacing[6],
    alignItems: "center",
    justifyContent: "space-between",
  },
  introMascotWrapper: {
    marginVertical: spacing[3],
  },
  introHeadline: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    textAlign: "center",
    letterSpacing: -0.4,
    marginBottom: spacing[2],
    lineHeight: 28,
  },
  introBody: {
    fontSize: fontSize.sm,
    lineHeight: 22,
    textAlign: "center",
    maxWidth: 340,
    marginBottom: spacing[4],
  },
  pillarsPreviewGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "center",
    marginVertical: spacing[2],
    width: "100%",
  },
  previewPill: {
    width: "46%",
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[3],
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: "center",
  },
  previewSub: {
    fontSize: 11,
    marginTop: 2,
  },
  getStartedBtn: {
    width: "100%",
    height: 52,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing[4],
  },
  getStartedBtnText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
});
