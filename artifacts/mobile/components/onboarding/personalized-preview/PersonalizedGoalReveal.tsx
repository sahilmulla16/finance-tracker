import React, { memo, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { fontWeight, spacing } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";
import type { Currency } from "@/context/FinanceContext";
import type {
  OnboardingGoalId,
  OnboardingTimelineId,
} from "@/services/onboardingCatalog";
import { AnimatedOnboardingHeadline } from "../AnimatedOnboardingHeadline";
import { BudgetControlVisual } from "./BudgetControlVisual";
import { FinancialClarityVisual } from "./FinancialClarityVisual";
import { PaymentCalendarVisual } from "./PaymentCalendarVisual";
import { resolveGoalRevealConfig } from "./personalizationConfig";
import { SavingsJarVisual } from "./SavingsJarVisual";
import { useGoalRevealAnimation } from "./useGoalRevealAnimation";
import { WalletStackVisual } from "./WalletStackVisual";

export interface PersonalizedGoalRevealProps {
  goal?: OnboardingGoalId;
  challenge?: string;
  timeline?: OnboardingTimelineId;
  monthlyBudget?: string;
  budgetSkipped?: boolean;
  currency: Currency;
  active: boolean;
}

const MILESTONES_BY_GOAL: Record<OnboardingGoalId, readonly number[]> = {
  track_spending: [1650, 2400],
  control_spending: [1750, 2450],
  save_money: [1150, 1750, 2450],
  manage_bills: [1550, 2400],
  explore: [1600, 2350],
};

export const PersonalizedGoalReveal = memo(function PersonalizedGoalReveal({
  goal = "explore",
  challenge,
  timeline: selectedTimeline,
  monthlyBudget,
  budgetSkipped = false,
  currency,
  active,
}: PersonalizedGoalRevealProps) {
  const colors = useColors();
  const accent = colors.primary;

  const config = useMemo(
    () =>
      resolveGoalRevealConfig({
        goal,
        challenge,
        timeline: selectedTimeline,
        monthlyBudget,
        budgetSkipped,
        currency,
      }),
    [goal, challenge, selectedTimeline, monthlyBudget, budgetSkipped, currency],
  );

  const resetKey = `${config.goal}::${config.challengeId ?? ""}::${config.timelineLabel ?? ""}::${config.formattedBudget ?? "none"}::${config.currency}`;

  const revealTimeline = useGoalRevealAnimation({
    active,
    resetKey,
    milestoneDelays:
      config.goal === "explore" ? [] : MILESTONES_BY_GOAL[config.goal],
  });

  const outcomeStyle = useAnimatedStyle(() => {
    const p = revealTimeline.outcomeProgress.get();
    return {
      opacity: p,
      transform: [
        { translateY: revealTimeline.reducedMotion ? 0 : (1 - p) * 8 },
      ],
    };
  });

  return (
    <View style={styles.container}>
      {/* 1. Personalized two-line headline (Line 2 in theme primary accent) */}
      <View style={styles.headlineWrap}>
        <AnimatedOnboardingHeadline
          screenId={`goal-reveal-${resetKey}`}
          text={config.headline}
          highlightLineIndex={1}
          highlightColor={accent}
          wordDuration={220}
          wordStagger={70}
          lineDelay={210}
          style={[styles.headline, { color: colors.fg, textAlign: "center" }]}
          active={active}
        />
      </View>

      {/* 2. Single dominant hero visual (only the selected goal is mounted) */}
      <View style={styles.heroStage}>
        {config.goal === "track_spending" && (
          <FinancialClarityVisual config={config} timeline={revealTimeline} />
        )}
        {config.goal === "control_spending" && (
          <BudgetControlVisual config={config} timeline={revealTimeline} />
        )}
        {config.goal === "save_money" && (
          <SavingsJarVisual config={config} timeline={revealTimeline} />
        )}
        {config.goal === "manage_bills" && (
          <PaymentCalendarVisual config={config} timeline={revealTimeline} />
        )}
        {config.goal === "explore" && <WalletStackVisual active={active} />}
      </View>

      {/* 3. Minimal personalized outcome & optional timeline focus */}
      <Animated.View style={[styles.outcomeWrap, outcomeStyle]}>
        {config.timelineLabel ? (
          <Text style={[styles.timelineLabel, { color: accent }]}>
            {config.timelineLabel}
          </Text>
        ) : null}
        <Text style={[styles.outcomeText, { color: colors.fgMuted }]}>
          {config.outcomeText}
        </Text>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: "100%",
    justifyContent: "space-between",
    paddingBottom: spacing[2],
  },
  headlineWrap: {
    width: "100%",
    alignItems: "center",
    marginTop: -spacing[10],
  },
  headline: {
    fontSize: 34,
    lineHeight: 42,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.8,
  },
  heroStage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 220,
  },
  outcomeWrap: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[1],
    paddingTop: spacing[2],
  },
  timelineLabel: {
    fontSize: 13,
    fontWeight: fontWeight.semibold,
    letterSpacing: -0.1,
    textAlign: "center",
  },
  outcomeText: {
    fontSize: 15,
    fontWeight: fontWeight.medium,
    letterSpacing: -0.1,
    textAlign: "center",
  },
});
