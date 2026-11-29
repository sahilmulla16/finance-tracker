import React, { useState, useRef, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  TextInput,
  Animated,
  LayoutAnimation,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import Svg, { Circle, G } from "react-native-svg";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight } from "@/constants/tokens";
import { MascotGuide } from "@/components/MascotGuide";
import { RunwayPillarData } from "@/services/ai/moneyArchitectEngine";
import { haptics } from "@/utils/haptics";

interface PillarRunwayViewProps {
  data: RunwayPillarData;
  currencySym: string;
  subStep?: "intro" | "details";
  onNextSubStep?: () => void;
  onUpdateTargetMonths: (months: number) => void;
  onUpdateSavings: (savings: number) => void;
  onNext: () => void;
}

export function PillarRunwayView({
  data,
  currencySym,
  subStep = "details",
  onNextSubStep,
  onUpdateTargetMonths,
  onUpdateSavings,
  onNext,
}: PillarRunwayViewProps) {
  const colors = useColors();
  const isDark = colors.isDark;

  const [isEditingSavings, setIsEditingSavings] = useState(false);
  const [savingsInput, setSavingsInput] = useState(String(data.currentSavings || ""));

  // Floating animation for Mascot on intro step
  const floatAnim = useRef(new Animated.Value(0)).current;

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
    }
  }, [subStep, floatAnim]);

  // Circular gauge geometry
  const size = 130;
  const strokeWidth = 10;
  const center = size / 2;
  const radiusVal = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radiusVal;
  const strokeDashoffset =
    circumference - (circumference * Math.min(100, data.progressPercent)) / 100;

  const handleSelectMonths = (m: number) => {
    void haptics.selection();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    onUpdateTargetMonths(m);
  };

  const handleSaveSavings = () => {
    const val = parseFloat(savingsInput.replace(/,/g, ""));
    if (!isNaN(val) && val >= 0) {
      void haptics.low();
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      onUpdateSavings(val);
      setIsEditingSavings(false);
    }
  };

  // ── STEP 1: CENTERED INTRO SCREEN ───────────────────────────────────────────
  if (subStep === "intro") {
    return (
      <View style={styles.introContainer}>
        <View style={styles.introContentCentered}>
          <Animated.View style={{ transform: [{ translateY: floatAnim }], marginBottom: spacing[5] }}>
            <MascotGuide mascot="okay" size={130} floating={false} />
          </Animated.View>

          <View style={styles.pillBadgeCentered}>
            <Feather name="shield" size={14} color="#3B82F6" style={styles.pillIcon} />
            <Text style={styles.pillText}>PILLAR 02: RUNWAY</Text>
          </View>

          <Text style={[styles.introTitle, { color: colors.fg }]}>
            How much breathing room do you have?
          </Text>

          <Text style={[styles.introDescription, { color: colors.fgMuted }]}>
            If your income stopped tomorrow, how many months could your savings support you?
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

  // ── STEP 2: RUNWAY DETAILS (SIMPLIFIED & MINIMAL) ───────────────────────────
  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Clean Minimal Header */}
      <View style={styles.header}>
        <View style={styles.pillBadge}>
          <Feather name="shield" size={14} color="#3B82F6" style={styles.pillIcon} />
          <Text style={styles.pillText}>PILLAR 02: RUNWAY</Text>
        </View>
        <Text style={[styles.title, { color: colors.fg }]}>
          Your Safety Net
        </Text>
      </View>

      {/* Target Safety Net Horizon Selector */}
      <View style={styles.targetSection}>
        <Text style={[styles.sectionHeading, { color: colors.fgMuted }]}>
          SAFETY NET TARGET
        </Text>

        <View style={styles.prominentRow}>
          {/* 3 Months Card */}
          <Pressable
            onPress={() => handleSelectMonths(3)}
            style={({ pressed }) => [
              styles.prominentCard,
              {
                backgroundColor:
                  data.targetMonths === 3
                    ? isDark
                      ? "rgba(59, 130, 246, 0.18)"
                      : "rgba(59, 130, 246, 0.10)"
                    : isDark
                      ? "#171A18"
                      : "#FFFFFF",
                borderColor:
                  data.targetMonths === 3
                    ? "#3B82F6"
                    : isDark
                      ? "#2A322C"
                      : "#E2E8F0",
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Text
              style={[
                styles.prominentMonths,
                { color: data.targetMonths === 3 ? "#3B82F6" : colors.fg },
              ]}
            >
              3 Months
            </Text>
            <Text style={[styles.prominentDesc, { color: colors.fgMuted }]}>
              Lean Target
            </Text>
          </Pressable>

          {/* 6 Months Card (Recommended) */}
          <Pressable
            onPress={() => handleSelectMonths(6)}
            style={({ pressed }) => [
              styles.prominentCard,
              {
                backgroundColor:
                  data.targetMonths === 6
                    ? isDark
                      ? "rgba(59, 130, 246, 0.18)"
                      : "rgba(59, 130, 246, 0.10)"
                    : isDark
                      ? "#171A18"
                      : "#FFFFFF",
                borderColor:
                  data.targetMonths === 6
                    ? "#3B82F6"
                    : isDark
                      ? "#2A322C"
                      : "#E2E8F0",
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <View style={styles.recommendedBadge}>
              <Text style={styles.recommendedBadgeText}>RECOMMENDED</Text>
            </View>
            <Text
              style={[
                styles.prominentMonths,
                { color: data.targetMonths === 6 ? "#3B82F6" : colors.fg },
              ]}
            >
              6 Months
            </Text>
            <Text style={[styles.prominentDesc, { color: colors.fgMuted }]}>
              Optimal Safety
            </Text>
          </Pressable>
        </View>

        {/* Secondary options: 9 and 12 months */}
        <View style={styles.secondaryRow}>
          {[9, 12].map((m) => {
            const isSelected = data.targetMonths === m;
            return (
              <Pressable
                key={m}
                onPress={() => handleSelectMonths(m)}
                style={({ pressed }) => [
                  styles.secondaryChip,
                  {
                    backgroundColor: isSelected
                      ? isDark
                        ? "rgba(59, 130, 246, 0.18)"
                        : "rgba(59, 130, 246, 0.10)"
                      : isDark
                        ? "#151816"
                        : "#FFFFFF",
                    borderColor: isSelected
                      ? "#3B82F6"
                      : isDark
                        ? "#232A25"
                        : "#E2E8F0",
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text
                  style={[
                    styles.secondaryChipText,
                    {
                      color: isSelected ? "#3B82F6" : colors.fg,
                      fontWeight: isSelected ? fontWeight.bold : fontWeight.medium,
                    },
                  ]}
                >
                  {m} Months
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Main Runway Metric Card (Pure, Clean Data Only) */}
      <View
        style={[
          styles.runwayCard,
          {
            backgroundColor: isDark ? "#171A18" : "#FFFFFF",
            borderColor: isDark ? "#2A322C" : "#E2E8F0",
          },
        ]}
      >
        <View style={styles.gaugeAndMetricsRow}>
          {/* Animated Circular Gauge with Percentage in Center */}
          <View style={styles.gaugeContainer}>
            <Svg width={size} height={size}>
              <G rotation="-90" origin={`${center}, ${center}`}>
                <Circle
                  cx={center}
                  cy={center}
                  r={radiusVal}
                  stroke={isDark ? "#232D26" : "#E2E8E0"}
                  strokeWidth={strokeWidth}
                  fill="transparent"
                />
                <Circle
                  cx={center}
                  cy={center}
                  r={radiusVal}
                  stroke={data.coverageMonths >= data.targetMonths ? "#12B76A" : "#3B82F6"}
                  strokeWidth={strokeWidth}
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="transparent"
                />
              </G>
            </Svg>

            {/* Inner Center Label: Progress % */}
            <View style={styles.gaugeInner}>
              <Text style={[styles.progressPercentText, { color: colors.fg }]}>
                {data.progressPercent}%
              </Text>
              <Text style={[styles.progressLabelText, { color: colors.fgMuted }]}>
                Progress
              </Text>
            </View>
          </View>

          {/* Clean Key Metrics */}
          <View style={styles.metricsCol}>
            {/* 1. Monthly Burn */}
            <View style={styles.metricLine}>
              <Text style={[styles.metricLabel, { color: colors.fgMuted }]}>
                Your monthly Burn:
              </Text>
              <Text style={[styles.metricValue, { color: colors.fg }]}>
                {currencySym}{data.monthlyBurn.toLocaleString()}
              </Text>
            </View>

            {/* 2. Target emergency savings */}
            <View style={styles.metricLine}>
              <Text style={[styles.metricLabel, { color: colors.fgMuted }]}>
                {data.targetMonths}-month target:
              </Text>
              <Text style={[styles.metricValue, { color: "#3B82F6" }]}>
                {currencySym}{data.targetAmount.toLocaleString()}
              </Text>
            </View>

            {/* 3. Current eligible savings with edit button */}
            <View style={styles.metricLine}>
              <Text style={[styles.metricLabel, { color: colors.fgMuted }]}>
                Current savings:
              </Text>
              <View style={styles.editableRow}>
                <Text style={[styles.metricValue, { color: colors.fg }]}>
                  {currencySym}{data.currentSavings.toLocaleString()}
                </Text>
                <Pressable
                  onPress={() => {
                    void haptics.selection();
                    setSavingsInput(String(data.currentSavings || ""));
                    setIsEditingSavings(true);
                  }}
                  hitSlop={8}
                  style={styles.editIconBtn}
                >
                  <Feather name="edit-2" size={12} color={colors.primary} />
                </Pressable>
              </View>
            </View>

            {/* 4. Remaining */}
            <View style={styles.metricLine}>
              <Text style={[styles.metricLabel, { color: colors.fgMuted }]}>
                Remaining:
              </Text>
              <Text
                style={[
                  styles.metricValue,
                  { color: data.remainingAmount === 0 ? "#12B76A" : colors.fg },
                ]}
              >
                {data.remainingAmount === 0
                  ? "Fully Funded 🎉"
                  : `${currencySym}${data.remainingAmount.toLocaleString()}`}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Centered Zeno-Styled Modal for Current Savings */}
      <Modal
        visible={isEditingSavings}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setIsEditingSavings(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.modalOverlayCenter}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setIsEditingSavings(false)}
          />
          <View
            style={[
              styles.modalCardCenter,
              {
                backgroundColor: isDark ? "#171A18" : "#FFFFFF",
                borderColor: isDark ? "#2A322C" : "#E2E8F0",
              },
            ]}
          >
            <View style={styles.modalHeaderRow}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={[styles.modalTitle, { color: colors.fg }]}>
                  Update Your Current Savings
                </Text>
                <Text style={[styles.modalDesc, { color: colors.fgMuted }]}>
                  How much do you currently have set aside for emergencies?
                </Text>
              </View>
              <Pressable
                onPress={() => setIsEditingSavings(false)}
                hitSlop={8}
                style={{ padding: 4 }}
              >
                <Feather name="x" size={20} color={colors.fgMuted} />
              </Pressable>
            </View>

            <View
              style={[
                styles.modalInputBox,
                {
                  backgroundColor: isDark ? "#121513" : "#F8FAFC",
                  borderColor: isDark ? "#28352C" : "#CBD5E1",
                },
              ]}
            >
              <Text style={[styles.modalCurrencyPrefix, { color: colors.primary }]}>
                {currencySym}
              </Text>
              <TextInput
                style={[styles.modalNumericInput, { color: colors.fg }]}
                keyboardType="numeric"
                value={savingsInput}
                onChangeText={(text) => setSavingsInput(text.replace(/[^0-9.]/g, ""))}
                placeholder="100000"
                placeholderTextColor={colors.fgMuted}
                autoFocus
                selectTextOnFocus
              />
            </View>

            <View style={styles.modalActionsRow}>
              <Pressable
                onPress={() => {
                  void haptics.selection();
                  setSavingsInput(String(data.currentSavings || ""));
                  setIsEditingSavings(false);
                }}
                style={[
                  styles.modalActionBtn,
                  {
                    backgroundColor: isDark ? "#232A25" : "#F1F5F9",
                    borderColor: isDark ? "#2E3A31" : "#E2E8F0",
                  },
                ]}
              >
                <Text style={[styles.modalCancelBtnText, { color: colors.fg }]}>
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                onPress={handleSaveSavings}
                style={[
                  styles.modalActionBtn,
                  {
                    backgroundColor: colors.primary,
                  },
                ]}
              >
                <Text style={[styles.modalSaveBtnText, { color: colors.onPrimary }]}>
                  Save
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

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
          Continue to Build →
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
    backgroundColor: "rgba(59, 130, 246, 0.12)",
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

  // ── DETAILS SCREEN STYLES (MINIMAL & SIMPLE) ──────────────────────────────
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
    backgroundColor: "rgba(59, 130, 246, 0.12)",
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
    color: "#3B82F6",
    fontSize: 10,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.8,
  },
  title: {
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.bold,
    letterSpacing: -0.5,
  },
  targetSection: {
    marginBottom: spacing[4],
  },
  sectionHeading: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.8,
    marginBottom: spacing[2],
  },
  prominentRow: {
    flexDirection: "row",
    gap: spacing[3],
    marginBottom: spacing[2],
  },
  prominentCard: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  recommendedBadge: {
    position: "absolute",
    top: -9,
    backgroundColor: "#3B82F6",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  recommendedBadgeText: {
    color: "#FFFFFF",
    fontSize: 8,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.5,
  },
  prominentMonths: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  prominentDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  secondaryRow: {
    flexDirection: "row",
    gap: spacing[2],
  },
  secondaryChip: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryChipText: {
    fontSize: fontSize.xs,
  },
  runwayCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing[4],
    marginBottom: spacing[5],
  },
  gaugeAndMetricsRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  gaugeContainer: {
    width: 130,
    height: 130,
    alignItems: "center",
    justifyContent: "center",
  },
  gaugeInner: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  progressPercentText: {
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.bold,
  },
  progressLabelText: {
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  metricsCol: {
    flex: 1,
    marginLeft: spacing[4],
    gap: spacing[2],
  },
  metricLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  editableRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  metricLabel: {
    fontSize: fontSize.xs,
  },
  metricValue: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  editIconBtn: {
    marginLeft: 6,
    padding: 2,
  },
  editSavingsBox: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing[3],
    marginTop: spacing[4],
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
  savingsInput: {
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
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing[4],
  },
  modalCardCenter: {
    width: "100%",
    maxWidth: 380,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing[5],
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 10,
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: spacing[4],
  },
  modalTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.3,
  },
  modalDesc: {
    fontSize: fontSize.xs,
    marginTop: 4,
    lineHeight: 18,
  },
  modalInputBox: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing[4],
    paddingVertical: Platform.OS === "ios" ? spacing[3] : spacing[2],
    marginBottom: spacing[5],
  },
  modalCurrencyPrefix: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    marginRight: 8,
  },
  modalNumericInput: {
    flex: 1,
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    paddingVertical: 4,
  },
  modalActionsRow: {
    flexDirection: "row",
    gap: spacing[3],
  },
  modalActionBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  modalCancelBtnText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  modalSaveBtnText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
});
