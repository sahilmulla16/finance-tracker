import React, { useState, useRef, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  LayoutAnimation,
  Platform,
  Dimensions,
  Animated,
  PanResponder,
  useWindowDimensions,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight } from "@/constants/tokens";
import { CategoryVisual } from "@/components/ui/CategoryVisual";
import { MascotGuide } from "@/components/MascotGuide";
import {
  ArchitectCategoryItem,
  BurnPillarData,
  CategoryClassification,
} from "@/services/ai/moneyArchitectEngine";
import { CategoryReclassifySheet } from "./CategoryReclassifySheet";
import { haptics } from "@/utils/haptics";

// Staggered scatter offsets so logos appear organic and cloud-like (NOT in a straight line or grid)
const ESSENTIAL_SCATTER_PATTERNS = [
  { marginTop: 4, marginLeft: 2, marginRight: 8, alignSelf: "flex-start" as const },
  { marginTop: 22, marginLeft: 8, marginRight: 2, alignSelf: "flex-end" as const },
  { marginTop: 8, marginLeft: 6, marginRight: 6, alignSelf: "center" as const },
  { marginTop: 26, marginLeft: 10, marginRight: 2, alignSelf: "flex-start" as const },
  { marginTop: 12, marginLeft: 2, marginRight: 10, alignSelf: "flex-end" as const },
  { marginTop: 20, marginLeft: 4, marginRight: 6, alignSelf: "center" as const },
];

const LIFESTYLE_SCATTER_PATTERNS = [
  { marginTop: 18, marginLeft: 6, marginRight: 4, alignSelf: "flex-end" as const },
  { marginTop: 6, marginLeft: 2, marginRight: 8, alignSelf: "flex-start" as const },
  { marginTop: 26, marginLeft: 4, marginRight: 4, alignSelf: "center" as const },
  { marginTop: 10, marginLeft: 8, marginRight: 2, alignSelf: "flex-end" as const },
  { marginTop: 24, marginLeft: 2, marginRight: 10, alignSelf: "flex-start" as const },
  { marginTop: 8, marginLeft: 6, marginRight: 6, alignSelf: "center" as const },
];

interface DraggableScatteredLogoProps {
  item: ArchitectCategoryItem;
  columnType: "essential" | "lifestyle";
  currencySym: string;
  isDark: boolean;
  scatterStyle: {
    marginTop: number;
    marginLeft: number;
    marginRight: number;
    alignSelf: "flex-start" | "flex-end" | "center";
  };
  onPress: (item: ArchitectCategoryItem) => void;
  onDropCross: (
    item: ArchitectCategoryItem,
    target: CategoryClassification,
  ) => void;
  setScrollEnabled: (enabled: boolean) => void;
}

function DraggableScatteredLogo({
  item,
  columnType,
  currencySym,
  isDark,
  scatterStyle,
  onPress,
  onDropCross,
  setScrollEnabled,
}: DraggableScatteredLogoProps) {
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const scale = useRef(new Animated.Value(1)).current;
  const isDragging = useRef(false);
  const [crossTarget, setCrossTarget] = useState<CategoryClassification | null>(null);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return Math.abs(gestureState.dx) > 4 || Math.abs(gestureState.dy) > 4;
      },
      onPanResponderGrant: () => {
        isDragging.current = false;
        setCrossTarget(null);
      },
      onPanResponderMove: (_, gestureState) => {
        const dist = Math.hypot(gestureState.dx, gestureState.dy);
        if (dist > 6 && !isDragging.current) {
          isDragging.current = true;
          setScrollEnabled(false);
          void haptics.selection();
          Animated.spring(scale, {
            toValue: 1.18,
            friction: 5,
            useNativeDriver: false,
          }).start();
        }

        if (isDragging.current) {
          pan.setValue({ x: gestureState.dx, y: gestureState.dy });

          // Crossing threshold: 38px
          // Essential -> dragging right crosses into Lifestyle
          // Lifestyle -> dragging left crosses into Essential
          const threshold = 38;
          if (columnType === "essential") {
            const isAcross = gestureState.dx > threshold;
            setCrossTarget((prev) => {
              if (isAcross && prev !== "lifestyle") {
                haptics.low();
                return "lifestyle";
              }
              if (!isAcross && prev === "lifestyle") {
                return null;
              }
              return prev;
            });
          } else {
            const isAcross = gestureState.dx < -threshold;
            setCrossTarget((prev) => {
              if (isAcross && prev !== "essential") {
                haptics.low();
                return "essential";
              }
              if (!isAcross && prev === "essential") {
                return null;
              }
              return prev;
            });
          }
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        setScrollEnabled(true);
        Animated.spring(scale, {
          toValue: 1,
          friction: 6,
          useNativeDriver: false,
        }).start();

        const wasDragging = isDragging.current;
        isDragging.current = false;
        setCrossTarget(null);

        // Tap detection (minimal movement)
        if (!wasDragging || (Math.abs(gestureState.dx) < 7 && Math.abs(gestureState.dy) < 7)) {
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            friction: 6,
            useNativeDriver: false,
          }).start();
          onPress(item);
          return;
        }

        // Drop detection: crossed middle divider line
        const threshold = 38;
        const droppedAcross =
          (columnType === "essential" && gestureState.dx > threshold) ||
          (columnType === "lifestyle" && gestureState.dx < -threshold);

        if (droppedAcross) {
          const targetClassification: CategoryClassification =
            columnType === "essential" ? "lifestyle" : "essential";
          haptics.success();
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          onDropCross(item, targetClassification);
          pan.setValue({ x: 0, y: 0 });
        } else {
          // Snap back smoothly
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            friction: 6,
            tension: 50,
            useNativeDriver: false,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        setScrollEnabled(true);
        isDragging.current = false;
        setCrossTarget(null);
        Animated.parallel([
          Animated.spring(scale, { toValue: 1, useNativeDriver: false }),
          Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }),
        ]).start();
      },
    }),
  ).current;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.scatterItem,
        scatterStyle,
        {
          transform: [
            { translateX: pan.x },
            { translateY: pan.y },
            { scale },
          ],
          zIndex: crossTarget ? 9999 : 1,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${currencySym}${item.monthlyAverage.toLocaleString()} per month.`}
    >
      {/* Drop Target Badge Indicator */}
      {crossTarget && (
        <View
          style={[
            styles.dropBadge,
            {
              backgroundColor: crossTarget === "lifestyle" ? "#F59E0B" : "#10B981",
            },
          ]}
        >
          <Feather
            name={crossTarget === "lifestyle" ? "arrow-right" : "arrow-left"}
            size={9}
            color="#FFFFFF"
            style={{ marginRight: 2 }}
          />
          <Text style={styles.dropBadgeText}>
            {crossTarget === "lifestyle" ? "Lifestyle" : "Essential"}
          </Text>
        </View>
      )}

      {/* Clean Floating Logo (NO square box / bubble around it) */}
      <View style={styles.scatterLogoWrapper}>
        <CategoryVisual
          categoryName={item.name}
          iconName={item.iconName}
          color={item.color}
          size={38}
        />
      </View>

      {/* Monthly Average below the logo (NO category name) */}
      <Text
        style={[
          styles.scatterAmount,
          {
            color: columnType === "essential" ? "#10B981" : "#F59E0B",
          },
        ]}
        numberOfLines={1}
      >
        {currencySym}{item.monthlyAverage.toLocaleString()}
        <Text style={styles.scatterPerMo}>/mo</Text>
      </Text>
    </Animated.View>
  );
}

interface PillarBurnViewProps {
  data: BurnPillarData;
  currencySym: string;
  subStep?: "intro" | "categorize";
  onNextSubStep?: () => void;
  onUpdateCategoryClassification: (
    categoryId: string,
    classification: CategoryClassification,
    newAmount?: number,
  ) => void;
  onAddCategory?: (
    name: string,
    amount: number,
    classification: CategoryClassification,
  ) => void;
  onConfirmBurn: () => void;
  onNext: () => void;
}

export function PillarBurnView({
  data,
  currencySym,
  subStep = "categorize",
  onNextSubStep,
  onUpdateCategoryClassification,
  onAddCategory,
  onConfirmBurn,
  onNext,
}: PillarBurnViewProps) {
  const colors = useColors();
  const isDark = colors.isDark;
  const { width } = useWindowDimensions();
  const isCompactScreen = width < 330;
  const isWide = width >= 700;

  const [selectedCategory, setSelectedCategory] = useState<ArchitectCategoryItem | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [isAddMode, setIsAddMode] = useState(false);
  const [scrollEnabled, setScrollEnabled] = useState(true);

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

  const essentialCategories = data.categories.filter((c) => c.classification === "essential");
  const lifestyleCategories = data.categories.filter((c) => c.classification === "lifestyle");

  const handleCategoryPress = (cat: ArchitectCategoryItem) => {
    void haptics.selection();
    setSelectedCategory(cat);
    setIsAddMode(false);
    setSheetVisible(true);
  };

  const handleOpenAdd = () => {
    void haptics.selection();
    setSelectedCategory(null);
    setIsAddMode(true);
    setSheetVisible(true);
  };

  const handleClassificationChange = (
    catId: string,
    newClass: CategoryClassification,
    newAmount?: number,
  ) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    onUpdateCategoryClassification(catId, newClass, newAmount);
  };

  const handleDropCross = (
    cat: ArchitectCategoryItem,
    targetClassification: CategoryClassification,
  ) => {
    handleClassificationChange(cat.id, targetClassification, cat.monthlyAverage);
  };

  // ── STEP 1: CENTERED INTRO SCREEN ───────────────────────────────────────────
  if (subStep === "intro") {
    return (
      <View style={styles.introContainer}>
        <View style={styles.introContentCentered}>
          <Animated.View style={{ transform: [{ translateY: floatAnim }], marginBottom: spacing[5] }}>
            <MascotGuide mascot="thinking" size={130} floating={false} />
          </Animated.View>

          <View style={styles.pillBadgeCentered}>
            <Feather name="zap" size={14} color="#EF4444" style={styles.pillIcon} />
            <Text style={styles.pillText}>PILLAR 01: BURN</Text>
          </View>

          <Text style={[styles.introTitle, { color: colors.fg }]}>
            What does it cost to be you?
          </Text>

          <Text style={[styles.introDescription, { color: colors.fgMuted }]}>
            Let's understand how much money you need every month to maintain your current lifestyle.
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
                backgroundColor: colors.primary,
                opacity: pressed ? 0.85 : 1,
                transform: [{ scale: pressed ? 0.98 : 1 }],
              },
            ]}
          >
            <Text
              style={[
                styles.primaryButtonText,
                { color: colors.onPrimary },
              ]}
            >
              Next
            </Text>
            <Feather
              name="arrow-right"
              size={18}
              color={colors.onPrimary}
              style={{ marginLeft: 8 }}
            />
          </Pressable>
        </View>
      </View>
    );
  }

  // ── STEP 2: CATEGORIZATION SCREEN ───────────────────────────────────────────
  return (
    <View style={styles.root}>
      <ScrollView
        scrollEnabled={scrollEnabled}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Step Header */}
        <View style={styles.header}>
          <View style={styles.pillBadge}>
            <Feather name="zap" size={14} color="#EF4444" style={styles.pillIcon} />
            <Text style={styles.pillText}>STEP 2: CATEGORIZE EXPENSES</Text>
          </View>
          <Text style={[styles.title, { color: colors.fg }]}>
            Review Your Monthly Burn
          </Text>
          <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
            We've separated your spending into Essential and Lifestyle. Drag logos across the center line to reclassify, or tap to edit.
          </Text>
        </View>

        {/* Total Monthly Burn Hero Card */}
        <View
          style={[
            styles.heroMetricCard,
            {
              backgroundColor: isDark ? "#141715" : "#FFFFFF",
              borderColor: isDark ? "rgba(239, 68, 68, 0.3)" : "#FECACA",
            },
          ]}
        >
          <View style={styles.heroMetricRow}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <View style={styles.historyBadgeRow}>
                <Text style={[styles.heroMetricLabel, { color: colors.fgMuted }]}>
                  AVERAGE MONTHLY BURN
                </Text>
              </View>
              <Text style={[styles.heroMetricValue, { color: colors.fg }]}>
                {currencySym}{data.totalMonthlyBurn.toLocaleString()}
                <Text style={styles.heroMetricPerMonth}> / month avg</Text>
              </Text>
              {data.historySummary ? (
                <View style={[styles.historyBadge, { backgroundColor: isDark ? "#1C241E" : "#E8F8F0" }]}>
                  <Feather name="calendar" size={10} color={isDark ? "#B7FF63" : "#059669"} style={{ marginRight: 4 }} />
                  <Text style={[styles.historyBadgeText, { color: isDark ? "#B7FF63" : "#059669" }]}>
                    {data.historySummary}
                  </Text>
                </View>
              ) : null}
            </View>
            <Pressable
              onPress={handleOpenAdd}
              style={({ pressed }) => [
                styles.addExpenseBtn,
                {
                  backgroundColor: isDark ? "rgba(183, 255, 99, 0.12)" : "rgba(16, 185, 129, 0.12)",
                  borderColor: isDark ? "rgba(183, 255, 99, 0.3)" : "rgba(16, 185, 129, 0.3)",
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Feather name="plus" size={14} color={isDark ? "#B7FF63" : "#059669"} />
              <Text style={[styles.addExpenseBtnText, { color: isDark ? "#B7FF63" : "#059669" }]}>
                Add Expense
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Interactive Drag & Tap Guidance Pill */}
        <View
          style={[
            styles.dragHintBanner,
            {
              backgroundColor: isDark
                ? "rgba(255, 255, 255, 0.04)"
                : "rgba(0, 0, 0, 0.03)",
              borderColor: isDark
                ? "rgba(255, 255, 255, 0.08)"
                : "rgba(0, 0, 0, 0.06)",
            },
          ]}
        >
          <Feather
            name="move"
            size={12}
            color={isDark ? "#B7FF63" : "#059669"}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.dragHintText, { color: colors.fgMuted }]}>
            Drag logos across the line to reclassify • Tap to edit
          </Text>
        </View>

        {/* Two-Column Layout with Straight Vertical Line in the Middle */}
        <View
          style={[
            styles.splitBurnContainer,
            {
              backgroundColor: isDark ? "#171A18" : "#FFFFFF",
              borderColor: isDark ? "#242E27" : "#E2E8F0",
            },
          ]}
        >
          {/* Left Column: Essential Burn */}
          <View style={styles.splitColumn}>
            <View style={styles.columnHeaderRow}>
              <View
                style={[
                  styles.pillarIconBadge,
                  { backgroundColor: isDark ? "#1F2821" : "#E8F8F0" },
                ]}
              >
                <Feather name="shield" size={13} color="#10B981" />
              </View>
              <Text
                style={[styles.columnTitle, { color: colors.fg }]}
                numberOfLines={1}
              >
                Essential
              </Text>
            </View>

            {/* Total Monthly Average */}
            <View style={styles.totalAverageBlock}>
              <Text style={[styles.totalAverageValue, { color: "#10B981" }]}>
                {currencySym}{data.essentialTotal.toLocaleString()}
              </Text>
              <Text style={[styles.totalAverageLabel, { color: colors.fgMuted }]}>
                /month avg
              </Text>
            </View>

            {/* Scattered Floating Logos (No square card, no category name, only logo & monthly average) */}
            <View style={styles.scatterContainer}>
              {essentialCategories.length === 0 ? (
                <View style={styles.emptyColInner}>
                  <Feather
                    name="shield"
                    size={16}
                    color={colors.fgMuted}
                    style={{ marginBottom: 4, opacity: 0.4 }}
                  />
                  <Text style={[styles.emptyColumnText, { color: colors.fgMuted }]}>
                    Drag essential logos here
                  </Text>
                </View>
              ) : (
                essentialCategories.map((item, index) => (
                  <DraggableScatteredLogo
                    key={item.id}
                    item={item}
                    columnType="essential"
                    currencySym={currencySym}
                    isDark={isDark}
                    scatterStyle={
                      ESSENTIAL_SCATTER_PATTERNS[
                        index % ESSENTIAL_SCATTER_PATTERNS.length
                      ]
                    }
                    onPress={handleCategoryPress}
                    onDropCross={handleDropCross}
                    setScrollEnabled={setScrollEnabled}
                  />
                ))
              )}
            </View>
          </View>

          {/* Straight Vertical Line in the Middle */}
          <View
            style={[
              styles.straightMiddleDivider,
              { backgroundColor: isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.08)" },
            ]}
          />

          {/* Right Column: Lifestyle Burn (Similar to Essential Burn) */}
          <View style={styles.splitColumn}>
            <View style={styles.columnHeaderRow}>
              <View
                style={[
                  styles.pillarIconBadge,
                  { backgroundColor: isDark ? "#2C2216" : "#FEF3C7" },
                ]}
              >
                <Feather name="smile" size={13} color="#F59E0B" />
              </View>
              <Text
                style={[styles.columnTitle, { color: colors.fg }]}
                numberOfLines={1}
              >
                Lifestyle
              </Text>
            </View>

            {/* Total Lifestyle Monthly Average */}
            <View style={styles.totalAverageBlock}>
              <Text style={[styles.totalAverageValue, { color: "#F59E0B" }]}>
                {currencySym}{data.lifestyleTotal.toLocaleString()}
              </Text>
              <Text style={[styles.totalAverageLabel, { color: colors.fgMuted }]}>
                /month avg
              </Text>
            </View>

            {/* Scattered Floating Logos (No square card, no category name, only logo & monthly average) */}
            <View style={styles.scatterContainer}>
              {lifestyleCategories.length === 0 ? (
                <View style={styles.emptyColInner}>
                  <Feather
                    name="smile"
                    size={16}
                    color={colors.fgMuted}
                    style={{ marginBottom: 4, opacity: 0.4 }}
                  />
                  <Text style={[styles.emptyColumnText, { color: colors.fgMuted }]}>
                    Drag lifestyle logos here
                  </Text>
                </View>
              ) : (
                lifestyleCategories.map((item, index) => (
                  <DraggableScatteredLogo
                    key={item.id}
                    item={item}
                    columnType="lifestyle"
                    currencySym={currencySym}
                    isDark={isDark}
                    scatterStyle={
                      LIFESTYLE_SCATTER_PATTERNS[
                        index % LIFESTYLE_SCATTER_PATTERNS.length
                      ]
                    }
                    onPress={handleCategoryPress}
                    onDropCross={handleDropCross}
                    setScrollEnabled={setScrollEnabled}
                  />
                ))
              )}
            </View>
          </View>
        </View>

        {/* Continue to Runway Action Button (Primary Theme Color) */}
        <View style={styles.continueSection}>
          <Pressable
            onPress={() => {
              void haptics.selection();
              onConfirmBurn();
            }}
            style={({ pressed }) => [
              styles.primaryButton,
              {
                backgroundColor: colors.primary,
                opacity: pressed ? 0.85 : 1,
                transform: [{ scale: pressed ? 0.98 : 1 }],
              },
            ]}
          >
            <Text
              style={[
                styles.primaryButtonText,
                { color: colors.onPrimary },
              ]}
            >
              Continue to Runway
            </Text>
            <Feather
              name="arrow-right"
              size={18}
              color={colors.onPrimary}
              style={{ marginLeft: 8 }}
            />
          </Pressable>
        </View>
      </ScrollView>

      {/* Reclassification & Edit Sheet Modal */}
      <CategoryReclassifySheet
        visible={sheetVisible}
        category={selectedCategory}
        currencySym={currencySym}
        isAddMode={isAddMode}
        onClose={() => setSheetVisible(false)}
        onSaveClassification={handleClassificationChange}
        onAddCategory={onAddCategory}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  // Centered Intro Styles
  introContainer: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: "space-between",
    paddingTop: 40,
    paddingBottom: 24,
  },
  introContentCentered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
  },
  pillBadgeCentered: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: "rgba(239, 68, 68, 0.12)",
    marginBottom: spacing[3],
  },
  introTitle: {
    fontSize: 26,
    fontWeight: fontWeight.bold,
    textAlign: "center",
    letterSpacing: -0.5,
    marginBottom: spacing[2],
  },
  introDescription: {
    fontSize: fontSize.base,
    textAlign: "center",
    lineHeight: 22,
    paddingHorizontal: 16,
  },
  introFooter: {
    paddingTop: 16,
  },

  // Categorize Screen Styles
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },
  header: {
    marginBottom: spacing[3],
  },
  pillBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: "rgba(239, 68, 68, 0.12)",
    alignSelf: "flex-start",
    marginBottom: spacing[2],
  },
  pillIcon: {
    marginRight: 4,
  },
  pillText: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    color: "#EF4444",
    letterSpacing: 0.6,
  },
  title: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  heroMetricCard: {
    padding: spacing[4],
    borderRadius: radius.xl,
    borderWidth: 1,
    marginBottom: spacing[4],
  },
  heroMetricRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroMetricLabel: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  heroMetricValue: {
    fontSize: 24,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  heroMetricPerMonth: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.normal,
    color: "#94A3B8",
  },
  addExpenseBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  addExpenseBtnText: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
  },
  // Redesigned Unified Two-Column Section with Straight Line in Middle
  splitBurnContainer: {
    flexDirection: "row",
    borderRadius: radius.xl,
    borderWidth: 1,
    paddingVertical: spacing[3],
    paddingHorizontal: 8,
    marginBottom: spacing[3],
  },
  splitColumn: {
    flex: 1,
    paddingHorizontal: 4,
  },
  straightMiddleDivider: {
    width: 1,
    alignSelf: "stretch",
    marginHorizontal: 4,
  },
  columnHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  columnTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.2,
    flex: 1,
  },
  totalAverageBlock: {
    marginBottom: 10,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(128, 128, 128, 0.15)",
  },
  totalAverageValue: {
    fontSize: 16,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  totalAverageLabel: {
    fontSize: 10,
    marginTop: 1,
  },
  dragHintBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    borderWidth: 1,
    marginBottom: spacing[3],
    alignSelf: "center",
  },
  dragHintText: {
    fontSize: 11,
    fontWeight: fontWeight.medium,
  },
  scatterContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-around",
    alignItems: "flex-start",
    paddingVertical: 6,
    minHeight: 180,
  },
  scatterItem: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
    paddingHorizontal: 3,
    minWidth: 54,
    maxWidth: 72,
    marginBottom: 6,
  },
  scatterLogoWrapper: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  scatterAmount: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  scatterPerMo: {
    fontSize: 8,
    fontWeight: fontWeight.normal,
    opacity: 0.75,
  },
  dropBadge: {
    position: "absolute",
    top: -20,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.full,
    zIndex: 10000,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
    elevation: 8,
  },
  dropBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: fontWeight.bold,
  },
  emptyColInner: {
    paddingVertical: spacing[3],
    alignItems: "center",
    justifyContent: "center",
  },
  emptyColumnText: {
    fontSize: 10,
    fontStyle: "italic",
    textAlign: "center",
  },
  widgetsContainer: {
    gap: spacing[4],
  },
  widgetsContainerWide: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  burnCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing[4],
    flex: 1,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[3],
    paddingBottom: spacing[2],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(128, 128, 128, 0.15)",
  },
  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    flex: 1,
  },
  pillarIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  cardSubDesc: {
    fontSize: 11,
    marginTop: 1,
  },
  cardSum: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    marginLeft: 8,
  },
  categoriesList: {
    gap: spacing[2],
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  categoryLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 8,
  },
  categoryTextCol: {
    marginLeft: spacing[2],
    flex: 1,
  },
  categoryTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  categoryCount: {
    fontSize: 11,
    marginTop: 1,
  },
  categoryRight: {
    alignItems: "flex-end",
  },
  categoryAmount: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  perMonthText: {
    fontSize: 10,
    fontWeight: fontWeight.normal,
  },
  notEnoughHistoryText: {
    fontSize: 11,
    fontStyle: "italic",
  },
  historyBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  historyBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
    marginTop: 4,
  },
  historyBadgeText: {
    fontSize: 10,
    fontWeight: fontWeight.semibold,
  },
  editPill: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
  },
  editPillText: {
    fontSize: 10,
    fontWeight: fontWeight.semibold,
    marginRight: 2,
  },
  emptyContainer: {
    paddingVertical: spacing[3],
    alignItems: "center",
  },
  emptyText: {
    fontSize: fontSize.xs,
  },
  continueSection: {
    marginTop: spacing[5],
  },
  primaryButton: {
    height: 50,
    borderRadius: radius.full,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#10B981",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4,
  },
  primaryButtonText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
});
