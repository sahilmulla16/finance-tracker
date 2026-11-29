import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  TextInput,
  LayoutAnimation,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight } from "@/constants/tokens";
import { PlayPillarData } from "@/services/ai/moneyArchitectEngine";
import { CategoryVisual } from "@/components/ui/CategoryVisual";
import { haptics } from "@/utils/haptics";

interface PillarPlayViewProps {
  data: PlayPillarData;
  currencySym: string;
  monthlySurplus: number;
  lifestyleBurn?: number;
  subStep?: "allowance" | "categories" | "intro" | "allocation";
  onNextSubStep?: () => void;
  onUpdatePlayAllowance: (allowance: number) => void;
  onComplete: () => void;
}

const PLAY_PRESETS = [3000, 5000, 8000, 12000, 15000];

const ENJOYMENT_CATEGORIES = [
  { name: "Dining & Restaurants", icon: "food" },
  { name: "Shopping", icon: "shopping" },
  { name: "Entertainment", icon: "entertainment" },
  { name: "Travel", icon: "travel" },
  { name: "Hobbies", icon: "gaming" },
  { name: "Experiences", icon: "target" },
  { name: "Personal Care", icon: "sparkles" },
];

export function PillarPlayView({
  data,
  currencySym,
  monthlySurplus,
  lifestyleBurn = 0,
  subStep = "allowance",
  onNextSubStep,
  onUpdatePlayAllowance,
  onComplete,
}: PillarPlayViewProps) {
  const colors = useColors();
  const isDark = colors.isDark;

  const [inputVal, setInputVal] = useState(String(data.playAllowance || 5000));
  const [selectedCats, setSelectedCats] = useState<string[]>(
    data.selectedPlayCategories && data.selectedPlayCategories.length > 0
      ? data.selectedPlayCategories
      : ["Dining & Restaurants", "Entertainment"],
  );

  const currentAllowance = data.playAllowance;
  const remainingSurplus = Math.max(0, monthlySurplus - currentAllowance);
  const maxSliderValue = Math.max(30000, monthlySurplus > 0 ? monthlySurplus * 1.5 : 30000);

  const handleApplyAmount = (val: number) => {
    const clamped = Math.max(0, Math.round(val));
    void haptics.selection();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setInputVal(String(clamped));
    onUpdatePlayAllowance(clamped);
  };

  const handleInputChange = (text: string) => {
    setInputVal(text);
    const parsed = parseInt(text.replace(/[^0-9]/g, ""), 10);
    if (!isNaN(parsed)) {
      onUpdatePlayAllowance(parsed);
    }
  };

  const handleAdjustStep = (delta: number) => {
    const next = Math.max(0, currentAllowance + delta);
    handleApplyAmount(next);
  };

  const toggleCategory = (name: string) => {
    void haptics.selection();
    setSelectedCats((prev) =>
      prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name],
    );
  };

  // Slider track touch calculation
  const handleSliderTrackTouch = (evt: any) => {
    const { locationX } = evt.nativeEvent;
    // Estimate based on approximate track width
    const ratio = Math.min(1, Math.max(0, locationX / 280));
    const calculated = Math.round((ratio * maxSliderValue) / 500) * 500;
    handleApplyAmount(calculated);
  };

  // ── STEP 2: ENJOYMENT CATEGORIES ──────────────────────────────────────────
  if (subStep === "categories") {
    return (
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Step Header */}
        <View style={styles.header}>
          <View style={styles.pillBadge}>
            <Feather name="heart" size={14} color="#F59E0B" style={styles.pillIcon} />
            <Text style={styles.pillText}>STEP 2: ENJOYMENT WAYS</Text>
          </View>
          <Text style={[styles.title, { color: colors.fg }]}>
            Make room for the things you love.
          </Text>
          <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
            Your Play allowance is yours to enjoy. Here are a few ways you could use it.
          </Text>
        </View>

        {/* Short creative line callout card */}
        <View
          style={[
            styles.creativeQuoteCard,
            {
              backgroundColor: isDark ? "#171E19" : "#FEF3C7",
              borderColor: isDark ? "#28382A" : "#FDE68A",
            },
          ]}
        >
          <Feather name="smile" size={18} color="#F59E0B" style={{ marginRight: 10, marginTop: 1 }} />
          <Text style={[styles.creativeQuoteText, { color: colors.fg }]}>
            Save a little for your goals. Keep a little for life's good moments.
          </Text>
        </View>

        {/* Suggestion note */}
        <Text style={[styles.suggestionNote, { color: colors.fgMuted }]}>
          These are suggestions, not restrictions. Use your {currencySym}
          {currentAllowance.toLocaleString()} allowance across any of these however you like:
        </Text>

        {/* Categories Grid */}
        <View style={styles.categoriesGrid}>
          {ENJOYMENT_CATEGORIES.map((cat) => {
            const isSelected = selectedCats.includes(cat.name);
            return (
              <Pressable
                key={cat.name}
                onPress={() => toggleCategory(cat.name)}
                style={({ pressed }) => [
                  styles.categoryCard,
                  {
                    backgroundColor: isSelected
                      ? isDark
                        ? "rgba(245, 158, 11, 0.16)"
                        : "rgba(245, 158, 11, 0.10)"
                      : isDark
                        ? "#171A18"
                        : "#FFFFFF",
                    borderColor: isSelected
                      ? "#F59E0B"
                      : isDark
                        ? "#2A322C"
                        : "#E2E8F0",
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View style={styles.catCardHeader}>
                  <CategoryVisual categoryName={cat.name} size="medium" />
                  {isSelected && (
                    <View style={styles.catCheckBadge}>
                      <Feather name="check" size={12} color="#FFFFFF" />
                    </View>
                  )}
                </View>
                <Text
                  style={[
                    styles.catCardName,
                    {
                      color: isSelected ? "#F59E0B" : colors.fg,
                      fontWeight: isSelected ? fontWeight.bold : fontWeight.medium,
                    },
                  ]}
                  numberOfLines={2}
                >
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Primary Completion CTA */}
        <Pressable
          onPress={() => {
            void haptics.low();
            onComplete();
          }}
          style={({ pressed }) => [
            styles.completeBtn,
            { backgroundColor: colors.primary },
            pressed && { opacity: 0.9 },
          ]}
        >
          <Text style={[styles.completeBtnText, { color: colors.onPrimary }]}>
            Complete My Money System ✨
          </Text>
        </Pressable>
      </ScrollView>
    );
  }

  // ── STEP 1: SET MONTHLY PLAY ALLOWANCE ─────────────────────────────────────
  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Step Header */}
      <View style={styles.header}>
        <View style={styles.pillBadge}>
          <Feather name="smile" size={14} color="#F59E0B" style={styles.pillIcon} />
          <Text style={styles.pillText}>PILLAR 04: PLAY</Text>
        </View>
        <Text style={[styles.title, { color: colors.fg }]}>
          How much would you like to enjoy each month?
        </Text>
        <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
          Set aside some money for the things you enjoy. You can spend it without feeling guilty.
        </Text>
      </View>

      {/* Main Play Allowance Adjustment Card */}
      <View
        style={[
          styles.mainAllowanceCard,
          {
            backgroundColor: isDark ? "#171A18" : "#FFFFFF",
            borderColor: isDark ? "#2A322C" : "#E2E8F0",
          },
        ]}
      >
        {/* Suggested Chip */}
        <View style={styles.suggestedBadgeRow}>
          <View style={styles.suggestedChip}>
            <Text style={styles.suggestedChipText}>
              Suggested: {currencySym}
              {(data.recommendedMaxPlay || 5000).toLocaleString()}/mo
            </Text>
          </View>
        </View>

        {/* Numeric Input & Step Adjusters */}
        <View style={styles.amountInputRow}>
          <Pressable
            onPress={() => handleAdjustStep(-1000)}
            style={({ pressed }) => [
              styles.stepBtn,
              {
                backgroundColor: isDark ? "#202822" : "#F1F5F9",
                borderColor: isDark ? "#2D3930" : "#CBD5E1",
              },
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={[styles.stepBtnText, { color: colors.fg }]}>−{currencySym}1k</Text>
          </Pressable>

          <View style={styles.numericInputWrap}>
            <Text style={[styles.currencyPrefix, { color: "#F59E0B" }]}>{currencySym}</Text>
            <TextInput
              style={[styles.numericInput, { color: colors.fg }]}
              keyboardType="numeric"
              value={inputVal}
              onChangeText={handleInputChange}
              placeholder="5000"
              placeholderTextColor={colors.fgMuted}
            />
          </View>

          <Pressable
            onPress={() => handleAdjustStep(1000)}
            style={({ pressed }) => [
              styles.stepBtn,
              {
                backgroundColor: isDark ? "#202822" : "#F1F5F9",
                borderColor: isDark ? "#2D3930" : "#CBD5E1",
              },
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={[styles.stepBtnText, { color: colors.fg }]}>+{currencySym}1k</Text>
          </Pressable>
        </View>

        {/* Interactive Slider Bar */}
        <View style={styles.sliderContainer}>
          <Pressable onPress={handleSliderTrackTouch} style={styles.sliderTrackPressArea}>
            <View
              style={[
                styles.sliderTrackBg,
                { backgroundColor: isDark ? "#242E27" : "#E2E8E0" },
              ]}
            >
              <View
                style={[
                  styles.sliderFill,
                  {
                    width: `${Math.min(100, Math.max(5, (currentAllowance / maxSliderValue) * 100))}%`,
                    backgroundColor: "#F59E0B",
                  },
                ]}
              />
            </View>
          </Pressable>
          <View style={styles.sliderLabelsRow}>
            <Text style={[styles.sliderLimitText, { color: colors.fgMuted }]}>
              {currencySym}0
            </Text>
            <Text style={[styles.sliderLimitText, { color: colors.fgMuted }]}>
              {currencySym}{Math.round(maxSliderValue / 1000)}k
            </Text>
          </View>
        </View>

        {/* Popular Presets Row */}
        <View style={styles.presetsRow}>
          {PLAY_PRESETS.map((preset) => {
            const isSelected = currentAllowance === preset;
            return (
              <Pressable
                key={preset}
                onPress={() => handleApplyAmount(preset)}
                style={({ pressed }) => [
                  styles.presetChip,
                  {
                    backgroundColor: isSelected
                      ? isDark
                        ? "rgba(245, 158, 11, 0.22)"
                        : "rgba(245, 158, 11, 0.12)"
                      : isDark
                        ? "#151816"
                        : "#F8FAFC",
                    borderColor: isSelected
                      ? "#F59E0B"
                      : isDark
                        ? "#263028"
                        : "#E2E8F0",
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text
                  style={[
                    styles.presetText,
                    {
                      color: isSelected ? "#F59E0B" : colors.fg,
                      fontWeight: isSelected ? fontWeight.bold : fontWeight.medium,
                    },
                  ]}
                >
                  {currencySym}{(preset / 1000).toFixed(0)}k
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Reference Context Cards (Lifestyle Burn & Remaining Surplus) */}
      <View style={styles.referenceCardsRow}>
        {/* Lifestyle Burn Reference */}
        <View
          style={[
            styles.refCard,
            {
              backgroundColor: isDark ? "#171A18" : "#FFFFFF",
              borderColor: isDark ? "#2A322C" : "#E2E8F0",
            },
          ]}
        >
          <Text style={[styles.refCardLabel, { color: colors.fgMuted }]}>
            Current Lifestyle Burn
          </Text>
          <Text style={[styles.refCardValue, { color: colors.fg }]}>
            {currencySym}{lifestyleBurn.toLocaleString()}
            <Text style={{ fontSize: 10, fontWeight: "normal" }}>/mo</Text>
          </Text>
        </View>

        {/* Remaining Surplus Reference */}
        <View
          style={[
            styles.refCard,
            {
              backgroundColor: isDark ? "#171A18" : "#FFFFFF",
              borderColor: isDark ? "#2A322C" : "#E2E8F0",
            },
          ]}
        >
          <Text style={[styles.refCardLabel, { color: colors.fgMuted }]}>
            Remaining Monthly Surplus
          </Text>
          <Text style={[styles.refCardValue, { color: colors.primary }]}>
            {currencySym}{remainingSurplus.toLocaleString()}
            <Text style={{ fontSize: 10, fontWeight: "normal" }}>/mo</Text>
          </Text>
        </View>
      </View>

      {/* Primary Next CTA */}
      <Pressable
        onPress={() => {
          void haptics.low();
          if (onNextSubStep) {
            onNextSubStep();
          } else {
            onComplete();
          }
        }}
        style={({ pressed }) => [
          styles.nextBtn,
          { backgroundColor: colors.primary },
          pressed && { opacity: 0.9 },
        ]}
      >
        <Text style={[styles.nextBtnText, { color: colors.onPrimary }]}>
          Next: Choose Enjoyment Categories →
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
    backgroundColor: "rgba(245, 158, 11, 0.12)",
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
    color: "#F59E0B",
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
  mainAllowanceCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing[4],
    marginBottom: spacing[3],
  },
  suggestedBadgeRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: spacing[3],
  },
  suggestedChip: {
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  suggestedChipText: {
    color: "#F59E0B",
    fontSize: 11,
    fontWeight: fontWeight.semibold,
  },
  amountInputRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[4],
  },
  stepBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBtnText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  numericInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 140,
  },
  currencyPrefix: {
    fontSize: fontSize["3xl"],
    fontWeight: fontWeight.bold,
    marginRight: 4,
  },
  numericInput: {
    fontSize: fontSize["3xl"],
    fontWeight: fontWeight.bold,
    textAlign: "center",
    minWidth: 80,
  },
  sliderContainer: {
    marginBottom: spacing[4],
  },
  sliderTrackPressArea: {
    paddingVertical: 10,
  },
  sliderTrackBg: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },
  sliderFill: {
    height: "100%",
    borderRadius: 4,
  },
  sliderLabelsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 2,
  },
  sliderLimitText: {
    fontSize: 10,
  },
  presetsRow: {
    flexDirection: "row",
    gap: spacing[2],
  },
  presetChip: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    borderWidth: 1,
  },
  presetText: {
    fontSize: fontSize.xs,
  },
  referenceCardsRow: {
    flexDirection: "row",
    gap: spacing[3],
    marginBottom: spacing[5],
  },
  refCard: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing[3],
  },
  refCardLabel: {
    fontSize: 10,
    marginBottom: 4,
  },
  refCardValue: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  nextBtn: {
    paddingVertical: 15,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  nextBtnText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  creativeQuoteCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing[3],
    marginBottom: spacing[4],
  },
  creativeQuoteText: {
    flex: 1,
    fontSize: fontSize.xs,
    fontStyle: "italic",
    lineHeight: 18,
  },
  suggestionNote: {
    fontSize: fontSize.xs,
    lineHeight: 18,
    marginBottom: spacing[3],
  },
  categoriesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[2],
    marginBottom: spacing[5],
  },
  categoryCard: {
    width: "48%",
    borderRadius: radius.lg,
    borderWidth: 1.5,
    padding: spacing[3],
  },
  catCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: spacing[2],
  },
  catCheckBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#F59E0B",
    alignItems: "center",
    justifyContent: "center",
  },
  catCardName: {
    fontSize: fontSize.xs,
    lineHeight: 16,
  },
  completeBtn: {
    paddingVertical: 15,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  completeBtnText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
});
