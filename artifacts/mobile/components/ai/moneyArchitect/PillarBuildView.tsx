import React, { useState, useRef, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  TextInput,
  LayoutAnimation,
  Animated,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight } from "@/constants/tokens";
import { MascotGuide } from "@/components/MascotGuide";
import { BuildPillarData } from "@/services/ai/moneyArchitectEngine";
import { haptics } from "@/utils/haptics";

interface PillarBuildViewProps {
  data: BuildPillarData;
  currencySym: string;
  runwayMonths: number;
  subStep?: "intro" | "cashflow" | "allocation";
  onNextSubStep?: () => void;
  onUpdateIncome?: (income: number) => void;
  onUpdateSurplusGoals: (goals: string[]) => void;
  onNext: () => void;
}

const MAIN_SURPLUS_GOALS = [
  { id: "emergency", label: "Emergency Savings", icon: "shield" as const, desc: "Safety net reserve" },
  { id: "security", label: "Long-term Savings", icon: "lock" as const, desc: "Retirement & stability" },
  { id: "invest", label: "Investments", icon: "trending-up" as const, desc: "Wealth growth & equities" },
  { id: "goals", label: "Financial Goals", icon: "target" as const, desc: "Gadget, car, house" },
];

const ADDITIONAL_SURPLUS_GOALS = [
  { id: "business", label: "Business Opportunities", icon: "briefcase" as const, desc: "Venture & side projects" },
  { id: "accessible", label: "Keep Money Accessible", icon: "credit-card" as const, desc: "High-yield liquid cash" },
  { id: "later", label: "Decide Later", icon: "clock" as const, desc: "Keep it flexible" },
];

const SURPLUS_GOALS = [...MAIN_SURPLUS_GOALS, ...ADDITIONAL_SURPLUS_GOALS];

export function PillarBuildView({
  data,
  currencySym,
  runwayMonths,
  subStep = "allocation",
  onNextSubStep,
  onUpdateIncome,
  onUpdateSurplusGoals,
  onNext,
}: PillarBuildViewProps) {
  const colors = useColors();
  const isDark = colors.isDark;

  const [selectedGoals, setSelectedGoals] = useState<string[]>(
    data.selectedSurplusGoals && data.selectedSurplusGoals.length > 0
      ? data.selectedSurplusGoals
      : ["invest", "emergency"],
  );

  // Income editing state
  const [isEditingIncome, setIsEditingIncome] = useState(false);
  const [incomeInput, setIncomeInput] = useState(String(data.monthlyIncome || ""));

  // Floating animation for Mascot on intro step
  const floatAnim = useRef(new Animated.Value(0)).current;

  // Pulse animation for cashflow visualization
  const flowPulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (subStep === "intro") {
      const anim = Animated.loop(
        Animated.sequence([
          Animated.timing(floatAnim, {
            toValue: -8,
            duration: 1500,
            useNativeDriver: true,
          }),
          Animated.timing(floatAnim, {
            toValue: 0,
            duration: 1500,
            useNativeDriver: true,
          }),
        ]),
      );
      anim.start();
      return () => anim.stop();
    } else if (subStep === "cashflow") {
      const anim = Animated.loop(
        Animated.sequence([
          Animated.timing(flowPulseAnim, {
            toValue: 1.05,
            duration: 1200,
            useNativeDriver: true,
          }),
          Animated.timing(flowPulseAnim, {
            toValue: 1,
            duration: 1200,
            useNativeDriver: true,
          }),
        ]),
      );
      anim.start();
      return () => anim.stop();
    }
  }, [subStep, floatAnim, flowPulseAnim]);

  const toggleGoal = (id: string) => {
    void haptics.selection();
    let next: string[];
    if (id === "later") {
      next = selectedGoals.includes("later") ? [] : ["later"];
    } else {
      const filtered = selectedGoals.filter((g) => g !== "later");
      if (filtered.includes(id)) {
        next = filtered.filter((g) => g !== id);
      } else {
        next = [...filtered, id];
      }
    }
    setSelectedGoals(next);
    onUpdateSurplusGoals(next);
  };

  const handleSaveIncome = () => {
    const val = parseFloat(incomeInput.replace(/,/g, ""));
    if (!isNaN(val) && val >= 0) {
      void haptics.low();
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      onUpdateIncome?.(val);
      setIsEditingIncome(false);
    }
  };

  // ── STEP 1: INTRO SCREEN ──────────────────────────────────────────────────
  if (subStep === "intro") {
    return (
      <View style={styles.introContainer}>
        <View style={styles.introContentCentered}>
          <Animated.View style={{ transform: [{ translateY: floatAnim }], marginBottom: spacing[5] }}>
            <MascotGuide mascot="welcome" size={130} floating={false} />
          </Animated.View>

          <View style={styles.pillBadgeCentered}>
            <Feather name="trending-up" size={14} color="#10B981" style={styles.pillIcon} />
            <Text style={styles.pillText}>PILLAR 03: BUILD</Text>
          </View>

          <Text style={[styles.introTitle, { color: colors.fg }]}>
            Is your money helping you grow?
          </Text>

          <Text style={[styles.introDescription, { color: colors.fgMuted }]}>
            This is where you see how much money is working for your future.
          </Text>
        </View>

        {/* Primary CTA */}
        <View style={styles.introFooter}>
          <Pressable
            onPress={() => {
              void haptics.selection();
              if (onNextSubStep) {
                onNextSubStep();
              } else {
                onNext();
              }
            }}
            style={({ pressed }) => [
              styles.primaryButton,
              {
                backgroundColor: isDark ? "#B7FF63" : "#10B981",
                opacity: pressed ? 0.85 : 1,
                transform: [{ scale: pressed ? 0.98 : 1 }],
              },
            ]}
          >
            <Text
              style={[
                styles.primaryButtonText,
                { color: isDark ? "#0D110E" : "#FFFFFF" },
              ]}
            >
              Next
            </Text>
            <Feather
              name="arrow-right"
              size={18}
              color={isDark ? "#0D110E" : "#FFFFFF"}
              style={{ marginLeft: 6 }}
            />
          </Pressable>
        </View>
      </View>
    );
  }

  // ── STEP 2: INCOME AND CASH FLOW ──────────────────────────────────────────
  if (subStep === "cashflow") {
    return (
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.pillBadge}>
            <Feather name="trending-up" size={14} color="#10B981" style={styles.pillIcon} />
            <Text style={styles.pillText}>PILLAR 03: BUILD</Text>
          </View>
          <Text style={[styles.title, { color: colors.fg }]}>
            Your Monthly Income & Cash Flow
          </Text>
          <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
            Wealth is built by protecting your surplus gap, not just by earning more.
          </Text>
        </View>

        {/* Section: Your Monthly Income (Prominent with Edit option) */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: isDark ? "#171A18" : "#FFFFFF",
              borderColor: isDark ? "#2A322C" : "#E2E8F0",
            },
          ]}
        >
          <View style={styles.incomeHeaderRow}>
            <View>
              <Text style={[styles.cardTitle, { color: colors.fgMuted }]}>
                YOUR MONTHLY INCOME
              </Text>
              <Text style={[styles.prominentIncomeAmount, { color: "#10B981" }]}>
                {currencySym}{data.monthlyIncome.toLocaleString()}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                void haptics.selection();
                setIsEditingIncome(!isEditingIncome);
              }}
              style={({ pressed }) => [
                styles.editPillBtn,
                {
                  backgroundColor: isDark ? "#1E2621" : "#F1F5F9",
                  borderColor: isDark ? "#2A362D" : "#CBD5E1",
                },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Feather name="edit-2" size={13} color={colors.primary} style={{ marginRight: 6 }} />
              <Text style={[styles.editPillText, { color: colors.primary }]}>
                {isEditingIncome ? "Cancel" : "Edit"}
              </Text>
            </Pressable>
          </View>

          {/* Edit Income Box */}
          {isEditingIncome && (
            <View
              style={[
                styles.editIncomeBox,
                {
                  backgroundColor: isDark ? "#121513" : "#F8FAFC",
                  borderColor: isDark ? "#28352C" : "#CBD5E1",
                },
              ]}
            >
              <Text style={[styles.inputLabel, { color: colors.fgMuted }]}>
                Enter your average monthly income:
              </Text>
              <View style={styles.inputRow}>
                <Text style={[styles.currencyPrefix, { color: colors.fg }]}>{currencySym}</Text>
                <TextInput
                  style={[styles.incomeInput, { color: colors.fg }]}
                  keyboardType="numeric"
                  value={incomeInput}
                  onChangeText={setIncomeInput}
                  placeholder="85000"
                  placeholderTextColor={colors.fgMuted}
                  autoFocus
                />
                <Pressable
                  onPress={handleSaveIncome}
                  style={[styles.saveInputBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.saveInputBtnText, { color: colors.onPrimary }]}>
                    Save
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {/* Animated Cash Flow Visualization: Income -> Expenses -> Surplus */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: isDark ? "#171A18" : "#FFFFFF",
              borderColor: isDark ? "#2A322C" : "#E2E8F0",
            },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.fgMuted }]}>
            MONTHLY CASH FLOW PIPELINE
          </Text>

          <View style={styles.flowRow}>
            {/* Stage 1: Income */}
            <View style={styles.flowCol}>
              <View
                style={[
                  styles.iconBubble,
                  { backgroundColor: isDark ? "rgba(16, 185, 129, 0.15)" : "rgba(16, 185, 129, 0.12)" },
                ]}
              >
                <Feather name="arrow-down-left" size={16} color="#10B981" />
              </View>
              <Text style={[styles.flowLabel, { color: colors.fgMuted }]}>Income</Text>
              <Text style={[styles.flowAmount, { color: "#10B981" }]}>
                {currencySym}{data.monthlyIncome.toLocaleString()}
              </Text>
            </View>

            {/* Minus Arrow */}
            <View style={styles.flowConnector}>
              <Text style={[styles.operatorText, { color: colors.fgMuted }]}>−</Text>
            </View>

            {/* Stage 2: Expenses / Burn */}
            <View style={styles.flowCol}>
              <View
                style={[
                  styles.iconBubble,
                  { backgroundColor: isDark ? "rgba(239, 68, 68, 0.15)" : "rgba(239, 68, 68, 0.12)" },
                ]}
              >
                <Feather name="arrow-up-right" size={16} color="#EF4444" />
              </View>
              <Text style={[styles.flowLabel, { color: colors.fgMuted }]}>Expenses</Text>
              <Text style={[styles.flowAmount, { color: "#EF4444" }]}>
                {currencySym}{data.monthlyBurn.toLocaleString()}
              </Text>
            </View>

            {/* Equals Arrow */}
            <View style={styles.flowConnector}>
              <Text style={[styles.operatorText, { color: colors.fgMuted }]}>=</Text>
            </View>

            {/* Stage 3: Monthly Surplus (Animated Pulse) */}
            <Animated.View
              style={[
                styles.flowCol,
                styles.surplusCol,
                { transform: [{ scale: flowPulseAnim }] },
              ]}
            >
              <View
                style={[
                  styles.iconBubble,
                  {
                    backgroundColor: isDark
                      ? "rgba(183, 255, 99, 0.20)"
                      : "rgba(16, 185, 129, 0.20)",
                  },
                ]}
              >
                <Feather name="check-circle" size={16} color={colors.primary} />
              </View>
              <Text style={[styles.flowLabel, { color: colors.primary, fontWeight: fontWeight.bold }]}>
                Surplus
              </Text>
              <Text style={[styles.flowAmount, { color: colors.primary, fontWeight: fontWeight.bold }]}>
                {currencySym}{data.monthlySurplus.toLocaleString()}
              </Text>
            </Animated.View>
          </View>

          {/* Retained Surplus Gap Bar */}
          <View style={styles.gapProgressArea}>
            <View style={styles.gapLabelsRow}>
              <Text style={[styles.gapTitle, { color: colors.fg }]}>
                Retained Wealth Gap
              </Text>
              <Text style={[styles.gapPercent, { color: colors.primary }]}>
                {data.savingsRate}% of income kept
              </Text>
            </View>
            <View
              style={[
                styles.progressBarTrack,
                { backgroundColor: isDark ? "#232D25" : "#E2E8E0" },
              ]}
            >
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${Math.min(100, Math.max(5, data.savingsRate))}%`,
                    backgroundColor: colors.primary,
                  },
                ]}
              />
            </View>
          </View>
        </View>

        {/* CTA to Allocation */}
        <Pressable
          onPress={() => {
            void haptics.low();
            if (onNextSubStep) {
              onNextSubStep();
            } else {
              onNext();
            }
          }}
          style={({ pressed }) => [
            styles.continueButton,
            { backgroundColor: colors.primary },
            pressed && { opacity: 0.9 },
          ]}
        >
          <Text style={[styles.continueButtonText, { color: colors.onPrimary }]}>
            Next: Allocate Your Surplus →
          </Text>
        </Pressable>
      </ScrollView>
    );
  }

  // ── STEP 3: SURPLUS ALLOCATION ────────────────────────────────────────────
  const isEmergencyNeeded = runwayMonths < 6;

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.pillBadge}>
          <Feather name="trending-up" size={14} color="#10B981" style={styles.pillIcon} />
          <Text style={styles.pillText}>PILLAR 03: BUILD</Text>
        </View>
        <Text style={[styles.title, { color: colors.fg }]}>
          What would you like to do with your monthly surplus?
        </Text>
        <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
          You have {currencySym}{data.monthlySurplus.toLocaleString()} to put to work each month. Select what resonates with your goals.
        </Text>
      </View>

      {/* 2x2 Grid for Main Allocation Cards */}
      <View style={styles.grid2x2}>
        {MAIN_SURPLUS_GOALS.map((g) => {
          const isSelected = selectedGoals.includes(g.id);
          const isSuggested = isEmergencyNeeded && g.id === "emergency";

          return (
            <Pressable
              key={g.id}
              onPress={() => toggleGoal(g.id)}
              style={({ pressed }) => [
                styles.gridCard,
                {
                  backgroundColor: isSelected
                    ? isDark
                      ? "rgba(183, 255, 99, 0.14)"
                      : "rgba(16, 185, 129, 0.10)"
                    : isDark
                      ? "#171A18"
                      : "#FFFFFF",
                  borderColor: isSelected
                    ? colors.primary
                    : isDark
                      ? "#2A322C"
                      : "#E2E8F0",
                },
                pressed && { opacity: 0.8 },
              ]}
            >
              <View style={styles.gridCardHeader}>
                <View
                  style={[
                    styles.goalIconWrap,
                    {
                      backgroundColor: isSelected
                        ? isDark ? "rgba(183, 255, 99, 0.2)" : "rgba(16, 185, 129, 0.2)"
                        : isDark ? "#222B24" : "#F1F5F9",
                    },
                  ]}
                >
                  <Feather
                    name={g.icon}
                    size={16}
                    color={isSelected ? colors.primary : colors.fgMuted}
                  />
                </View>
                {isSelected ? (
                  <View style={[styles.checkCircle, { backgroundColor: colors.primary }]}>
                    <Feather name="check" size={11} color={colors.onPrimary} />
                  </View>
                ) : isSuggested ? (
                  <View style={styles.suggestedBadge}>
                    <Text style={styles.suggestedBadgeText}>REC</Text>
                  </View>
                ) : null}
              </View>

              <Text
                style={[
                  styles.gridGoalTitle,
                  {
                    color: isSelected ? colors.primary : colors.fg,
                    fontWeight: isSelected ? fontWeight.bold : fontWeight.semibold,
                  },
                ]}
                numberOfLines={1}
              >
                {g.label}
              </Text>
              <Text style={[styles.gridGoalDesc, { color: colors.fgMuted }]} numberOfLines={2}>
                {g.desc}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Additional Options Below 2x2 Grid */}
      <View style={styles.additionalGoalsSection}>
        <Text style={[styles.additionalGoalsLabel, { color: colors.fgMuted }]}>
          ADDITIONAL OPTIONS
        </Text>
        <View style={styles.additionalGrid}>
          {ADDITIONAL_SURPLUS_GOALS.map((g) => {
            const isSelected = selectedGoals.includes(g.id);

            return (
              <Pressable
                key={g.id}
                onPress={() => toggleGoal(g.id)}
                style={({ pressed }) => [
                  styles.additionalCard,
                  {
                    backgroundColor: isSelected
                      ? isDark
                        ? "rgba(183, 255, 99, 0.14)"
                        : "rgba(16, 185, 129, 0.10)"
                      : isDark
                        ? "#171A18"
                        : "#FFFFFF",
                    borderColor: isSelected
                      ? colors.primary
                      : isDark
                        ? "#2A322C"
                        : "#E2E8F0",
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View style={styles.additionalCardLeft}>
                  <Feather
                    name={g.icon}
                    size={16}
                    color={isSelected ? colors.primary : colors.fgMuted}
                    style={{ marginRight: 10 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.additionalCardTitle,
                        {
                          color: isSelected ? colors.primary : colors.fg,
                          fontWeight: isSelected ? fontWeight.bold : fontWeight.semibold,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {g.label}
                    </Text>
                    <Text style={[styles.additionalCardDesc, { color: colors.fgMuted }]}>
                      {g.desc}
                    </Text>
                  </View>
                </View>

                {isSelected && (
                  <View style={[styles.checkCircle, { backgroundColor: colors.primary }]}>
                    <Feather name="check" size={11} color={colors.onPrimary} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Personalized Suggestion Box */}
      <View
        style={[
          styles.recommendationBox,
          {
            backgroundColor: isDark ? "#141916" : "#F0FDF4",
            borderColor: isDark ? "#243327" : "#BBF7D0",
          },
        ]}
      >
        <Feather name="compass" size={18} color={colors.primary} style={{ marginTop: 2, marginRight: 10 }} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.recTitle, { color: colors.fg }]}>
            Personalized Recommendation
          </Text>
          <Text style={[styles.recBody, { color: colors.fgMuted }]}>
            {isEmergencyNeeded
              ? `Your emergency runway is ${runwayMonths} months (below the 6-month safety net). We recommend routing a meaningful portion of your ${currencySym}${data.monthlySurplus.toLocaleString()} surplus into liquid savings first.`
              : `With a healthy ${runwayMonths}-month emergency reserve, you can comfortably channel your ${currencySym}${data.monthlySurplus.toLocaleString()} surplus into investments, retirement security, and goals.`}
          </Text>
        </View>
      </View>

      {/* CTA Button */}
      <Pressable
        onPress={() => {
          void haptics.low();
          onNext();
        }}
        style={({ pressed }) => [
          styles.continueButton,
          { backgroundColor: colors.primary },
          pressed && { opacity: 0.9 },
        ]}
      >
        <Text style={[styles.continueButtonText, { color: colors.onPrimary }]}>
          Continue to Play →
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // ── INTRO SCREEN STYLES ───────────────────────────────────────────────────
  introContainer: {
    flex: 1,
    paddingHorizontal: spacing[5],
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: spacing[8],
    paddingBottom: spacing[6],
  },
  introContentCentered: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    maxWidth: 380,
  },
  pillBadgeCentered: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
    marginBottom: spacing[3],
  },
  introTitle: {
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.bold,
    textAlign: "center",
    letterSpacing: -0.5,
    marginBottom: spacing[3],
  },
  introDescription: {
    fontSize: fontSize.base,
    lineHeight: 24,
    textAlign: "center",
  },
  introFooter: {
    width: "100%",
    paddingBottom: spacing[4],
  },
  primaryButton: {
    width: "100%",
    paddingVertical: 16,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  primaryButtonText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },

  // ── COMMON & DETAILS STYLES ───────────────────────────────────────────────
  scrollContent: {
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[8],
  },
  header: {
    marginBottom: spacing[4],
  },
  pillBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    marginBottom: spacing[2],
  },
  pillIcon: {
    marginRight: 4,
  },
  pillText: {
    color: "#10B981",
    fontSize: 10,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.8,
  },
  title: {
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.bold,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing[4],
    marginBottom: spacing[4],
  },
  cardTitle: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.8,
    marginBottom: spacing[2],
  },
  incomeHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  prominentIncomeAmount: {
    fontSize: fontSize["3xl"],
    fontWeight: fontWeight.bold,
    letterSpacing: -0.5,
  },
  editPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  editPillText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  editIncomeBox: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing[3],
    marginTop: spacing[3],
  },
  inputLabel: {
    fontSize: fontSize.xs,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  currencyPrefix: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    marginRight: 6,
  },
  incomeInput: {
    flex: 1,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    paddingVertical: 6,
  },
  saveInputBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
  saveInputBtnText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  flowRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginVertical: spacing[3],
  },
  flowCol: {
    alignItems: "center",
    flex: 1,
  },
  surplusCol: {
    backgroundColor: "rgba(183, 255, 99, 0.08)",
    paddingVertical: 8,
    borderRadius: radius.lg,
  },
  iconBubble: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  flowLabel: {
    fontSize: fontSize.xs,
    marginBottom: 2,
  },
  flowAmount: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  flowConnector: {
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  operatorText: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
  },
  gapProgressArea: {
    marginTop: spacing[2],
  },
  gapLabelsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  gapTitle: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  gapPercent: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 4,
  },
  educationCard: {
    flexDirection: "row",
    padding: spacing[4],
    borderRadius: radius.xl,
    borderWidth: 1,
    marginBottom: spacing[4],
  },
  educationIcon: {
    marginTop: 2,
    marginRight: 10,
  },
  educationHeading: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    marginBottom: 4,
  },
  educationBody: {
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  grid2x2: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: spacing[3],
  },
  gridCard: {
    width: "48%",
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing[3],
    minHeight: 105,
    justifyContent: "space-between",
  },
  gridCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  goalIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  suggestedBadge: {
    backgroundColor: "#10B981",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  suggestedBadgeText: {
    color: "#FFFFFF",
    fontSize: 8,
    fontWeight: fontWeight.bold,
  },
  gridGoalTitle: {
    fontSize: 12,
    fontWeight: fontWeight.bold,
    marginBottom: 2,
  },
  gridGoalDesc: {
    fontSize: 10,
    lineHeight: 14,
  },
  additionalGoalsSection: {
    marginBottom: spacing[4],
  },
  additionalGoalsLabel: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  additionalGrid: {
    gap: 8,
  },
  additionalCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  additionalCardLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 8,
  },
  additionalCardTitle: {
    fontSize: 12,
    fontWeight: fontWeight.semibold,
  },
  additionalCardDesc: {
    fontSize: 10,
    marginTop: 1,
  },
  recommendationBox: {
    flexDirection: "row",
    padding: spacing[4],
    borderRadius: radius.xl,
    borderWidth: 1,
    marginBottom: spacing[5],
  },
  recTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    marginBottom: 4,
  },
  recBody: {
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  continueButton: {
    paddingVertical: 14,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  continueButtonText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
});
