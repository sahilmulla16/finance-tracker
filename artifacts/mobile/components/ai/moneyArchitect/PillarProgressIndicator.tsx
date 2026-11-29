import React from "react";
import { StyleSheet, Text, View, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight } from "@/constants/tokens";
import { PillarStep } from "@/services/ai/moneyArchitectEngine";
import { haptics } from "@/utils/haptics";

interface PillarProgressIndicatorProps {
  currentStep: PillarStep;
  completedSteps: PillarStep[];
  onSelectStep: (step: PillarStep) => void;
}

const PILLARS: Array<{
  id: "burn" | "runway" | "build" | "play";
  label: string;
  icon: keyof typeof Feather.glyphMap;
  targetStep: PillarStep;
}> = [
  { id: "burn", label: "BURN", icon: "zap", targetStep: "burn_categorize" },
  { id: "runway", label: "RUNWAY", icon: "shield", targetStep: "runway_details" },
  { id: "build", label: "BUILD", icon: "trending-up", targetStep: "build_cashflow" },
  { id: "play", label: "PLAY", icon: "smile", targetStep: "play_allocation" },
];

export function PillarProgressIndicator({
  currentStep,
  completedSteps,
  onSelectStep,
}: PillarProgressIndicatorProps) {
  const colors = useColors();
  const isDark = colors.isDark;

  if (currentStep === "intro") return null;

  const isPillarActive = (pillarId: string) => {
    if (pillarId === "burn") {
      return (
        currentStep === "burn_intro" ||
        currentStep === "burn_categorize" ||
        (currentStep as string) === "burn"
      );
    }
    if (pillarId === "runway") {
      return (
        currentStep === "runway_intro" ||
        currentStep === "runway_details" ||
        (currentStep as string) === "runway"
      );
    }
    if (pillarId === "build") {
      return (
        currentStep === "build_intro" ||
        currentStep === "build_cashflow" ||
        currentStep === "build_allocation" ||
        (currentStep as string) === "build"
      );
    }
    if (pillarId === "play") {
      return (
        currentStep === "play_intro" ||
        currentStep === "play_allocation" ||
        (currentStep as string) === "play"
      );
    }
    return false;
  };

  const isPillarDone = (pillarId: string) => {
    return (
      completedSteps.includes(pillarId as any) ||
      currentStep === "summary"
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.stepsRow}>
        {PILLARS.map((pillar, idx) => {
          const isActive = isPillarActive(pillar.id);
          const isDone = isPillarDone(pillar.id);
          const isAccessible = isDone || isActive;

          return (
            <React.Fragment key={pillar.id}>
              {/* Connector line */}
              {idx > 0 && (
                <View
                  style={[
                    styles.connector,
                    {
                      backgroundColor:
                        isDone || (isActive && idx === 1)
                          ? colors.primary
                          : isDark
                            ? "#242A26"
                            : "#E2E8E0",
                    },
                  ]}
                />
              )}

              {/* Step Pill */}
              <Pressable
                onPress={() => {
                  if (isAccessible) {
                    void haptics.selection();
                    onSelectStep(pillar.targetStep);
                  }
                }}
                disabled={!isAccessible}
                style={({ pressed }) => [
                  styles.pill,
                  {
                    backgroundColor: isActive
                      ? isDark
                        ? "rgba(183, 255, 99, 0.15)"
                        : "rgba(16, 185, 129, 0.12)"
                      : isDone
                        ? isDark
                          ? "#151916"
                          : "#F0FDF4"
                        : isDark
                          ? "#111412"
                          : "#F4F6F4",
                    borderColor: isActive
                      ? colors.primary
                      : isDone
                        ? isDark
                          ? "#29362C"
                          : "#BBF7D0"
                        : isDark
                          ? "#1D231F"
                          : "#E2E8E0",
                  },
                  pressed && isAccessible && { opacity: 0.8 },
                ]}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`${pillar.label} step`}
              >
                {isDone && !isActive ? (
                  <Feather
                    name="check"
                    size={12}
                    color={colors.primary}
                    style={styles.icon}
                  />
                ) : (
                  <Feather
                    name={pillar.icon}
                    size={11}
                    color={
                      isActive
                        ? colors.primary
                        : isDark
                          ? "#768278"
                          : "#94A3B8"
                    }
                    style={styles.icon}
                  />
                )}
                <Text
                  style={[
                    styles.pillText,
                    {
                      color: isActive
                        ? colors.primary
                        : isDone
                          ? colors.fg
                          : isDark
                            ? "#768278"
                            : "#94A3B8",
                      fontWeight: isActive
                        ? fontWeight.bold
                        : fontWeight.semibold,
                    },
                  ]}
                >
                  {pillar.label}
                </Text>
              </Pressable>
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
  },
  stepsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  connector: {
    flex: 1,
    height: 1.5,
    marginHorizontal: 3,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  icon: {
    marginRight: 4,
  },
  pillText: {
    fontSize: fontSize.xs,
    letterSpacing: 0.5,
  },
});
