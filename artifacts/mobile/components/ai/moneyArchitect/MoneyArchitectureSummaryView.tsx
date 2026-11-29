import React, { useRef, useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Animated,
  Modal,
  BackHandler,
  useWindowDimensions,
  LayoutAnimation,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight } from "@/constants/tokens";
import { MascotGuide } from "@/components/MascotGuide";
import { CategoryVisual } from "@/components/ui/CategoryVisual";
import {
  MoneyArchitectState,
  calculateGrowthProjection,
} from "@/services/ai/moneyArchitectEngine";
import { haptics } from "@/utils/haptics";

interface MoneyArchitectureSummaryViewProps {
  state: MoneyArchitectState;
  onClose: () => void;
  onRestart?: () => void;
}

export function MoneyArchitectureSummaryView({
  state,
  onClose,
  onRestart,
}: MoneyArchitectureSummaryViewProps) {
  const colors = useColors();
  const isDark = colors.isDark;
  const sym = state.currencySym;

  const { burn, runway, build, play } = state;

  // Calculate factual growth projection and structured savings advice
  const projection = calculateGrowthProjection(state, sym);

  // Responsive slider width & page state
  const { width } = useWindowDimensions();
  const slideWidth = Math.min(width - 32, 520);
  const [currentSlide, setCurrentSlide] = useState(0);
  const sliderRef = useRef<ScrollView>(null);

  // Formatted compact amount helper
  const formatCompact = (val: number) => {
    if (val >= 100000) {
      return `${sym}${(val / 100000).toFixed(1).replace(/\.0$/, "")}L`;
    }
    return `${sym}${val.toLocaleString()}`;
  };

  // Expandable accordion state for "How to Save More" (single item expanded at a time)
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  const toggleExpandCategory = (catId: string) => {
    void haptics.selection();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedCategory(expandedCategory === catId ? null : catId);
  };

  // Two-page split state: Part 1 (12-Month Projection) & Part 2 (Four Pillars)
  const [activePart, setActivePart] = useState<1 | 2>(1);

  // Custom restart modal state & animation
  const [restartModalVisible, setRestartModalVisible] = useState(false);
  const modalFade = useRef(new Animated.Value(0)).current;
  const modalScale = useRef(new Animated.Value(0.92)).current;

  // Page animation transitions
  const pageFade = useRef(new Animated.Value(1)).current;
  const pageSlide = useRef(new Animated.Value(0)).current;

  const goToPart = (part: 1 | 2) => {
    if (part === activePart) return;
    void haptics.selection();
    Animated.parallel([
      Animated.timing(pageFade, { toValue: 0, duration: 140, useNativeDriver: true }),
      Animated.timing(pageSlide, { toValue: part === 2 ? -15 : 15, duration: 140, useNativeDriver: true }),
    ]).start(() => {
      setActivePart(part);
      pageSlide.setValue(part === 2 ? 15 : -15);
      Animated.parallel([
        Animated.timing(pageFade, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.timing(pageSlide, { toValue: 0, duration: 220, useNativeDriver: true }),
      ]).start();
    });
  };

  // Hardware back button: If on Part 2, back navigates to Part 1
  useEffect(() => {
    const onHardwareBack = () => {
      if (activePart === 2) {
        goToPart(1);
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener("hardwareBackPress", onHardwareBack);
    return () => sub.remove();
  }, [activePart]);

  const openRestartModal = () => {
    void haptics.selection();
    setRestartModalVisible(true);
    Animated.parallel([
      Animated.timing(modalFade, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(modalScale, {
        toValue: 1,
        friction: 8,
        tension: 80,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeRestartModal = () => {
    void haptics.selection();
    Animated.parallel([
      Animated.timing(modalFade, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
      }),
      Animated.timing(modalScale, {
        toValue: 0.92,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start(() => setRestartModalVisible(false));
  };

  const handleConfirmRestart = () => {
    void haptics.low();
    closeRestartModal();
    onRestart?.();
  };

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top 2-Segment Page Selector */}
        <View
          style={[
            styles.segmentBar,
            {
              backgroundColor: isDark ? "#141715" : "#F1F5F9",
              borderColor: isDark ? "#242E27" : "#E2E8F0",
            },
          ]}
        >
          <Pressable
            onPress={() => goToPart(1)}
            style={[
              styles.segmentTab,
              activePart === 1 && {
                backgroundColor: isDark ? "#1E2620" : "#FFFFFF",
                shadowColor: "#000",
                shadowOpacity: isDark ? 0.25 : 0.08,
                shadowRadius: 4,
                elevation: 2,
              },
            ]}
          >
            <Feather
              name="trending-up"
              size={13}
              color={activePart === 1 ? colors.primary : colors.fgMuted}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                styles.segmentLabel,
                { color: activePart === 1 ? colors.fg : colors.fgMuted },
                activePart === 1 && { fontWeight: fontWeight.bold },
              ]}
            >
              1. Next 12 Months
            </Text>
          </Pressable>

          <Pressable
            onPress={() => goToPart(2)}
            style={[
              styles.segmentTab,
              activePart === 2 && {
                backgroundColor: isDark ? "#1E2620" : "#FFFFFF",
                shadowColor: "#000",
                shadowOpacity: isDark ? 0.25 : 0.08,
                shadowRadius: 4,
                elevation: 2,
              },
            ]}
          >
            <Feather
              name="grid"
              size={13}
              color={activePart === 2 ? colors.primary : colors.fgMuted}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                styles.segmentLabel,
                { color: activePart === 2 ? colors.fg : colors.fgMuted },
                activePart === 2 && { fontWeight: fontWeight.bold },
              ]}
            >
              2. Four Pillars
            </Text>
          </Pressable>
        </View>

        {/* Animated Page Container */}
        <Animated.View
          style={{
            opacity: pageFade,
            transform: [{ translateX: pageSlide }],
          }}
        >
          {/* ========================================================================= */}
          {/* PART 1: YOUR NEXT 12 MONTHS (Cash Flow, Growth, Category Savings Advice)  */}
          {/* ========================================================================= */}
          {activePart === 1 && (
            <View>
              {/* Header */}
              <View style={styles.celebrationHeader}>
                <MascotGuide mascot="thinking" size={80} floating glow />
                <Text style={[styles.heading, { color: colors.fg }]}>
                  Where could your money take you?
                </Text>
                <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
                  Your 12-month trajectory, cash flow health & opportunities to save more.
                </Text>
              </View>

              {/* 3-Slide Horizontal Carousel / Slider (Equal Hierarchy & Consistent Dimensions) */}
              <View style={styles.sliderContainer}>
                <ScrollView
                  ref={sliderRef}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  decelerationRate="fast"
                  snapToInterval={slideWidth}
                  snapToAlignment="center"
                  nestedScrollEnabled
                  scrollEventThrottle={16}
                  onMomentumScrollEnd={(e) => {
                    const offset = e.nativeEvent.contentOffset.x;
                    const idx = Math.round(offset / slideWidth);
                    if (idx >= 0 && idx <= 2) {
                      setCurrentSlide(idx);
                    }
                  }}
                  style={{ width: slideWidth }}
                  contentContainerStyle={{ width: slideWidth * 3 }}
                >
                  {/* ========================================================= */}
                  {/* CARD 1: MONTHLY CASH FLOW (SURPLUS OR DEFICIT)            */}
                  {/* ========================================================= */}
                  <View style={[styles.slideCardWrapper, { width: slideWidth }]}>
                    <View
                      style={[
                        styles.slideCard,
                        {
                          backgroundColor: projection.isLosingMoney
                            ? isDark
                              ? "#231414"
                              : "#FEF2F2"
                            : isDark
                              ? "#141F18"
                              : "#F0FDF4",
                          borderColor: projection.isLosingMoney ? "#EF4444" : "#10B981",
                        },
                      ]}
                    >
                      <View style={styles.slideCardHeaderRow}>
                        <View style={styles.cashFlowBadge}>
                          <Feather
                            name={projection.isLosingMoney ? "alert-circle" : "check-circle"}
                            size={14}
                            color={projection.isLosingMoney ? "#EF4444" : "#10B981"}
                            style={{ marginRight: 6 }}
                          />
                          <Text
                            style={[
                              styles.cashFlowBadgeText,
                              { color: projection.isLosingMoney ? "#EF4444" : "#10B981" },
                            ]}
                          >
                            {projection.isLosingMoney
                              ? "MONTHLY CASH FLOW DEFICIT"
                              : "MONTHLY CASH FLOW SURPLUS"}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.tagBadge,
                            {
                              backgroundColor: projection.isLosingMoney
                                ? "rgba(239, 68, 68, 0.15)"
                                : isDark
                                  ? "rgba(183, 255, 99, 0.15)"
                                  : "rgba(16, 185, 129, 0.15)",
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.tagText,
                              { color: projection.isLosingMoney ? "#EF4444" : colors.primary },
                            ]}
                          >
                            CARD 01
                          </Text>
                        </View>
                      </View>

                      {/* Prominent Financial Amount */}
                      <Text
                        style={[
                          styles.twelveMonthHeroValue,
                          {
                            color: projection.isLosingMoney ? "#EF4444" : isDark ? "#B7FF63" : "#059669",
                            textAlign: "left",
                            marginVertical: 4,
                          },
                        ]}
                      >
                        {projection.isLosingMoney ? "-" : "+"}
                        {sym}
                        {Math.abs(projection.cashFlowDifference).toLocaleString()}
                        <Text style={styles.perMoSuffix}>/mo</Text>
                      </Text>

                      <Text style={[styles.cashFlowExplanation, { color: colors.fg }]}>
                        {projection.cashFlowAdvisory}
                      </Text>

                      <View style={styles.cashFlowMetricsRow}>
                        <View style={styles.cashFlowMiniMetric}>
                          <Text style={[styles.cashFlowMiniLabel, { color: colors.fgMuted }]}>
                            Monthly Income
                          </Text>
                          <Text style={[styles.cashFlowMiniValue, { color: colors.fg }]}>
                            {sym}{projection.monthlyIncome.toLocaleString()}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.metricDivider,
                            { backgroundColor: isDark ? "#2E3A31" : "#E2E8F0" },
                          ]}
                        />
                        <View style={styles.cashFlowMiniMetric}>
                          <Text style={[styles.cashFlowMiniLabel, { color: colors.fgMuted }]}>
                            Monthly Expenses
                          </Text>
                          <Text
                            style={[
                              styles.cashFlowMiniValue,
                              { color: projection.isLosingMoney ? "#EF4444" : colors.fg },
                            ]}
                          >
                            {sym}{projection.monthlyBurn.toLocaleString()}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.metricDivider,
                            { backgroundColor: isDark ? "#2E3A31" : "#E2E8F0" },
                          ]}
                        />
                        <View style={styles.cashFlowMiniMetric}>
                          <Text style={[styles.cashFlowMiniLabel, { color: colors.fgMuted }]}>
                            Net Surplus / Gap
                          </Text>
                          <Text
                            style={[
                              styles.cashFlowMiniValue,
                              { color: projection.isLosingMoney ? "#EF4444" : "#10B981" },
                            ]}
                          >
                            {projection.cashFlowDifference < 0 ? "-" : "+"}
                            {sym}{Math.abs(projection.cashFlowDifference).toLocaleString()}
                          </Text>
                        </View>
                      </View>

                      <Pressable
                        onPress={() => {
                          sliderRef.current?.scrollTo({ x: slideWidth, animated: true });
                          setCurrentSlide(1);
                        }}
                        style={styles.slideFooterHint}
                      >
                        <Text style={[styles.slideFooterHintText, { color: colors.fgMuted }]}>
                          Swipe to see 12-Month Savings →
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  {/* ========================================================= */}
                  {/* CARD 2: POTENTIAL 12-MONTH SAVINGS ACCUMULATION           */}
                  {/* ========================================================= */}
                  <View style={[styles.slideCardWrapper, { width: slideWidth }]}>
                    <View
                      style={[
                        styles.slideCard,
                        {
                          backgroundColor: projection.isDataUnavailable
                            ? isDark
                              ? "#171A18"
                              : "#F8FAFC"
                            : projection.isLosingMoney
                              ? isDark
                                ? "#231414"
                                : "#FEF2F2"
                              : isDark
                                ? "#141715"
                                : "#F4FDF7",
                          borderColor: projection.isDataUnavailable
                            ? isDark
                              ? "#2A322C"
                              : "#E2E8F0"
                            : projection.isLosingMoney
                              ? "#EF4444"
                              : isDark
                                ? "#293A2E"
                                : "#A7F3D0",
                        },
                      ]}
                    >
                      <View style={styles.slideCardHeaderRow}>
                        <View style={styles.cashFlowBadge}>
                          <Feather
                            name={projection.isLosingMoney ? "alert-triangle" : "trending-up"}
                            size={14}
                            color={projection.isLosingMoney ? "#EF4444" : colors.primary}
                            style={{ marginRight: 6 }}
                          />
                          <Text
                            style={[
                              styles.cashFlowBadgeText,
                              { color: projection.isLosingMoney ? "#EF4444" : colors.primary },
                            ]}
                          >
                            {projection.isLosingMoney
                              ? "POTENTIAL 12-MONTH SHORTFALL"
                              : "12-MONTH SAVINGS ACCUMULATION"}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.tagBadge,
                            {
                              backgroundColor: projection.isLosingMoney
                                ? "rgba(239, 68, 68, 0.15)"
                                : isDark
                                  ? "rgba(183, 255, 99, 0.15)"
                                  : "rgba(16, 185, 129, 0.15)",
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.tagText,
                              { color: projection.isLosingMoney ? "#EF4444" : colors.primary },
                            ]}
                          >
                            CARD 02
                          </Text>
                        </View>
                      </View>

                      {/* Prominent Amount */}
                      <Text
                        style={[
                          styles.twelveMonthHeroValue,
                          {
                            color: projection.isLosingMoney
                              ? "#EF4444"
                              : isDark
                                ? "#B7FF63"
                                : "#059669",
                            textAlign: "left",
                            marginVertical: 4,
                          },
                        ]}
                      >
                        {projection.isLosingMoney ? "-" : "+"}
                        {sym}
                        {Math.abs(
                          projection.isLosingMoney
                            ? projection.twelveMonthProjectedNet
                            : projection.twelveMonthPotentialSavings,
                        ).toLocaleString()}
                      </Text>

                      {/* Visual Milestone Progression Track (3mo -> 6mo -> 12mo) */}
                      <View style={styles.milestoneSection}>
                        <View style={styles.milestoneTrackWrap}>
                          <View
                            style={[
                              styles.milestoneTrackBase,
                              { backgroundColor: isDark ? "#232D26" : "#E2E8F0" },
                            ]}
                          >
                            <View
                              style={[
                                styles.milestoneTrackFill,
                                {
                                  backgroundColor: projection.isLosingMoney ? "#EF4444" : colors.primary,
                                },
                              ]}
                            />
                          </View>
                          <View style={styles.milestoneNodesRow}>
                            <View style={styles.milestoneNode}>
                              <View
                                style={[
                                  styles.milestoneDot,
                                  { backgroundColor: projection.isLosingMoney ? "#EF4444" : colors.primary },
                                ]}
                              />
                              <Text style={[styles.milestoneLabel, { color: colors.fgMuted }]}>3 Mo</Text>
                              <Text style={[styles.milestoneVal, { color: colors.fg }]}>
                                {projection.isLosingMoney ? "-" : ""}
                                {formatCompact(
                                  Math.abs(
                                    projection.isLosingMoney
                                      ? projection.twelveMonthProjectedNet * 0.25
                                      : projection.twelveMonthPotentialSavings * 0.25,
                                  ),
                                )}
                              </Text>
                            </View>
                            <View style={styles.milestoneNode}>
                              <View
                                style={[
                                  styles.milestoneDot,
                                  { backgroundColor: projection.isLosingMoney ? "#EF4444" : colors.primary },
                                ]}
                              />
                              <Text style={[styles.milestoneLabel, { color: colors.fgMuted }]}>6 Mo</Text>
                              <Text style={[styles.milestoneVal, { color: colors.fg }]}>
                                {projection.isLosingMoney ? "-" : ""}
                                {formatCompact(
                                  Math.abs(
                                    projection.isLosingMoney
                                      ? projection.twelveMonthProjectedNet * 0.5
                                      : projection.twelveMonthPotentialSavings * 0.5,
                                  ),
                                )}
                              </Text>
                            </View>
                            <View style={styles.milestoneNode}>
                              <View
                                style={[
                                  styles.milestoneDot,
                                  { backgroundColor: projection.isLosingMoney ? "#EF4444" : colors.primary },
                                ]}
                              />
                              <Text style={[styles.milestoneLabel, { color: colors.fgMuted }]}>12 Mo</Text>
                              <Text
                                style={[
                                  styles.milestoneVal,
                                  {
                                    color: projection.isLosingMoney ? "#EF4444" : colors.primary,
                                    fontWeight: fontWeight.bold,
                                  },
                                ]}
                              >
                                {projection.isLosingMoney ? "-" : ""}
                                {formatCompact(
                                  Math.abs(
                                    projection.isLosingMoney
                                      ? projection.twelveMonthProjectedNet
                                      : projection.twelveMonthPotentialSavings,
                                  ),
                                )}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>

                      <Text style={[styles.cashFlowExplanation, { color: colors.fg, marginTop: 6 }]}>
                        {projection.isLosingMoney
                          ? projection.shortfallSupportingText
                          : `Based on allocating ${sym}${projection.monthlySavingsForGoals.toLocaleString()}/month after ${sym}${projection.monthlyPlay.toLocaleString()}/month guilt-free play.`}
                      </Text>

                      <Pressable
                        onPress={() => {
                          sliderRef.current?.scrollTo({ x: slideWidth * 2, animated: true });
                          setCurrentSlide(2);
                        }}
                        style={styles.slideFooterHint}
                      >
                        <Text style={[styles.slideFooterHintText, { color: colors.fgMuted }]}>
                          Swipe to see 12-Month Opportunity →
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  {/* ========================================================= */}
                  {/* CARD 3: 12-MONTH OPPORTUNITY & GOAL HORIZON               */}
                  {/* ========================================================= */}
                  <View style={[styles.slideCardWrapper, { width: slideWidth }]}>
                    <View
                      style={[
                        styles.slideCard,
                        {
                          backgroundColor: isDark ? "#141715" : "#F4FDF7",
                          borderColor: isDark ? "#293A2E" : "#A7F3D0",
                        },
                      ]}
                    >
                      <View style={styles.slideCardHeaderRow}>
                        <View style={styles.cashFlowBadge}>
                          <Feather
                            name="target"
                            size={14}
                            color={colors.primary}
                            style={{ marginRight: 6 }}
                          />
                          <Text
                            style={[
                              styles.cashFlowBadgeText,
                              { color: colors.primary },
                            ]}
                          >
                            12-MONTH FINANCIAL OPPORTUNITY
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.tagBadge,
                            {
                              backgroundColor: isDark
                                ? "rgba(183, 255, 99, 0.15)"
                                : "rgba(16, 185, 129, 0.15)",
                            },
                          ]}
                        >
                          <Text style={[styles.tagText, { color: colors.primary }]}>
                            CARD 03
                          </Text>
                        </View>
                      </View>

                      {/* Prominent Amount */}
                      <Text
                        style={[
                          styles.twelveMonthHeroValue,
                          {
                            color: isDark ? "#B7FF63" : "#059669",
                            textAlign: "left",
                            marginVertical: 4,
                          },
                        ]}
                      >
                        {projection.isLosingMoney
                          ? "Protect Wealth Buffer"
                          : `${formatCompact(projection.twelveMonthPotentialSavings)} Goal Capacity`}
                      </Text>

                      <Text style={[styles.cashFlowExplanation, { color: colors.fg }]}>
                        {projection.isLosingMoney
                          ? "Focusing on moderating your top lifestyle categories can arrest the projected deficit and create your first reliable emergency cushion."
                          : projection.projectionNarrative}
                      </Text>

                      {/* Structured Goal & Milestone Trajectory */}
                      <View style={styles.opportunityHighlightsCol}>
                        <View style={styles.opportunityItem}>
                          <Feather name="shield" size={13} color="#3B82F6" style={{ marginTop: 2, marginRight: 8 }} />
                          <Text style={[styles.opportunityItemText, { color: colors.fg }]}>
                            <Text style={{ fontWeight: fontWeight.bold, color: "#3B82F6" }}>
                              Emergency Safety Net:{" "}
                            </Text>
                            {runway.coverageMonths >= runway.targetMonths
                              ? `Fully funded at ${runway.coverageMonths} months of living expenses.`
                              : `Can advance towards your ${runway.targetMonths}-month runway.`}
                          </Text>
                        </View>
                        <View style={styles.opportunityItem}>
                          <Feather name="trending-up" size={13} color="#10B981" style={{ marginTop: 2, marginRight: 8 }} />
                          <Text style={[styles.opportunityItemText, { color: colors.fg }]}>
                            <Text style={{ fontWeight: fontWeight.bold, color: "#10B981" }}>
                              Wealth Preservation Gap:{" "}
                            </Text>
                            {projection.isLosingMoney
                              ? `Rebalancing discretionary expenses prevents -${sym}${Math.abs(projection.twelveMonthProjectedNet).toLocaleString()} annual loss.`
                              : `Keeps ${sym}${projection.monthlyPlay.toLocaleString()}/mo guilt-free while compounding goals.`}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.slideFooterHint}>
                        <Text style={[styles.slideFooterHintText, { color: colors.fgMuted }]}>
                          Explore Actionable Savings Targets Below ↓
                        </Text>
                      </View>
                    </View>
                  </View>
                </ScrollView>

                {/* 3 Pagination Indicator Dots */}
                <View style={styles.paginationDotsRow}>
                  {[0, 1, 2].map((idx) => (
                    <Pressable
                      key={idx}
                      onPress={() => {
                        sliderRef.current?.scrollTo({ x: idx * slideWidth, animated: true });
                        setCurrentSlide(idx);
                      }}
                      hitSlop={10}
                      style={[
                        styles.paginationDot,
                        { backgroundColor: isDark ? "#2A362D" : "#CBD5E1" },
                        currentSlide === idx && [
                          styles.paginationDotActive,
                          { backgroundColor: colors.primary },
                        ],
                      ]}
                    />
                  ))}
                </View>
              </View>

              {/* ========================================================================= */}
              {/* SECTION: HOW TO SAVE MORE (PERSONALIZED EXPANDABLE ACCORDIONS)            */}
              {/* ========================================================================= */}
              <View
                style={[
                  styles.categorySavingsSection,
                  {
                    backgroundColor: isDark ? "#171A18" : "#FFFFFF",
                    borderColor: isDark ? "#2A322C" : "#E2E8F0",
                  },
                ]}
              >
                <View style={styles.sectionHeaderRow}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={[styles.sectionHeading, { color: colors.fg }]}>
                      How to Save More
                    </Text>
                    <Text style={[styles.sectionSubheading, { color: colors.fgMuted }]}>
                      Personalized targets based on your actual spending activity
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.sectionIconBadge,
                      { backgroundColor: isDark ? "#1C241E" : "#E8F8F0" },
                    ]}
                  >
                    <Feather name="scissors" size={15} color={isDark ? "#B7FF63" : "#059669"} />
                  </View>
                </View>

                {/* List of Expandable Accordion Opportunities */}
                <View style={styles.categoryTargetList}>
                  {projection.categorySavingsOpportunities.map((cat) => {
                    const isExpanded = expandedCategory === cat.categoryId;
                    return (
                      <Pressable
                        key={cat.categoryId}
                        onPress={() => toggleExpandCategory(cat.categoryId)}
                        style={({ pressed }) => [
                          styles.accordionCard,
                          {
                            backgroundColor: isDark ? "#141715" : "#F8FAFC",
                            borderColor: isExpanded
                              ? colors.primary
                              : isDark
                                ? "#222B24"
                                : "#E2E8F0",
                          },
                          pressed && { opacity: 0.92 },
                        ]}
                      >
                        {/* Accordion Header Row */}
                        <View style={styles.accordionHeaderRow}>
                          <View style={styles.accordionLeft}>
                            <CategoryVisual
                              categoryName={cat.categoryName}
                              iconName={cat.iconName}
                              color={cat.color}
                              size="small"
                            />
                            <View style={{ marginLeft: 10, flex: 1 }}>
                              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                <Text style={[styles.targetCatName, { color: colors.fg }]}>
                                  {cat.categoryName}
                                </Text>
                                {!cat.isPersonalized && (
                                  <View style={styles.generalPill}>
                                    <Text style={styles.generalPillText}>General</Text>
                                  </View>
                                )}
                              </View>
                              <Text
                                style={[styles.targetShortSub, { color: colors.fgMuted }]}
                                numberOfLines={isExpanded ? undefined : 2}
                              >
                                {cat.shortSubtitle}
                              </Text>
                              {cat.currentMonthlySpend > 0 && (
                                <Text style={[styles.targetSpendSub, { color: colors.fgMuted }]}>
                                  Current: {sym}{cat.currentMonthlySpend.toLocaleString()}/mo
                                </Text>
                              )}
                            </View>
                          </View>

                          <View style={styles.accordionRightCol}>
                            <View
                              style={[
                                styles.saveBadge,
                                {
                                  backgroundColor: isDark
                                    ? "rgba(183, 255, 99, 0.12)"
                                    : "rgba(16, 185, 129, 0.12)",
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.saveBadgeText,
                                  { color: isDark ? "#B7FF63" : "#059669" },
                                ]}
                              >
                                Save +{sym}{cat.potentialMonthlySavings.toLocaleString()}/mo
                              </Text>
                            </View>
                            <Feather
                              name={isExpanded ? "chevron-up" : "chevron-down"}
                              size={16}
                              color={isExpanded ? colors.primary : colors.fgMuted}
                              style={{ marginLeft: 8 }}
                            />
                          </View>
                        </View>

                        {/* Expanded Personalized Accordion Content */}
                        {isExpanded && (
                          <View style={styles.expandedDetailsWrap}>
                            <View
                              style={[
                                styles.expandedDivider,
                                { backgroundColor: isDark ? "#242E26" : "#E2E8F0" },
                              ]}
                            />

                            {/* 1. Observation */}
                            <View style={styles.detailRow}>
                              <View
                                style={[
                                  styles.detailIconCircle,
                                  { backgroundColor: isDark ? "#1E2620" : "#EDF2F7" },
                                ]}
                              >
                                <Feather name="eye" size={11} color={colors.fgMuted} />
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.detailHeading, { color: colors.fgMuted }]}>
                                  OBSERVATION
                                </Text>
                                <Text style={[styles.detailBody, { color: colors.fg }]}>
                                  {cat.observation}
                                </Text>
                              </View>
                            </View>

                            {/* 2. Practical Action */}
                            <View style={styles.detailRow}>
                              <View
                                style={[
                                  styles.detailIconCircle,
                                  {
                                    backgroundColor: isDark
                                      ? "rgba(183, 255, 99, 0.15)"
                                      : "rgba(16, 185, 129, 0.12)",
                                  },
                                ]}
                              >
                                <Feather name="check" size={11} color={colors.primary} />
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.detailHeading, { color: colors.primary }]}>
                                  PRACTICAL ACTION
                                </Text>
                                <Text style={[styles.detailBody, { color: colors.fg }]}>
                                  {cat.action}
                                </Text>
                              </View>
                            </View>

                            {/* 3. Potential Benefit */}
                            <View style={styles.detailRow}>
                              <View
                                style={[
                                  styles.detailIconCircle,
                                  {
                                    backgroundColor: isDark
                                      ? "rgba(59, 130, 246, 0.15)"
                                      : "rgba(59, 130, 246, 0.12)",
                                  },
                                ]}
                              >
                                <Feather name="trending-up" size={11} color="#3B82F6" />
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.detailHeading, { color: "#3B82F6" }]}>
                                  POTENTIAL BENEFIT
                                </Text>
                                <Text style={[styles.detailBody, { color: colors.fg }]}>
                                  {cat.benefit}
                                </Text>
                              </View>
                            </View>
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>

                {/* Combined Impact Banner */}
                {projection.totalPotentialMonthlySavings > 0 && (
                  <View
                    style={[
                      styles.totalImpactBanner,
                      {
                        backgroundColor: isDark ? "#131815" : "#ECFDF5",
                        borderColor: isDark ? "#233327" : "#A7F3D0",
                      },
                    ]}
                  >
                    <Text style={[styles.totalImpactText, { color: isDark ? "#B7FF63" : "#059669" }]}>
                      Trimming these categories frees up {sym}{projection.totalPotentialMonthlySavings.toLocaleString()}/month ({sym}{projection.totalPotentialAnnualSavings.toLocaleString()}/year) towards your savings!
                    </Text>
                  </View>
                )}
              </View>

              {/* Part 1 Navigation Buttons */}
              <View style={styles.partNavContainer}>
                <Pressable
                  onPress={() => goToPart(2)}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    { backgroundColor: colors.primary },
                    pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
                  ]}
                >
                  <Text style={[styles.primaryButtonText, { color: colors.onPrimary }]}>
                    Next: View Your Four Pillars →
                  </Text>
                </Pressable>

                {onRestart && (
                  <Pressable
                    onPress={openRestartModal}
                    hitSlop={10}
                    style={({ pressed }) => [
                      styles.restartBtn,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Feather
                      name="rotate-ccw"
                      size={12}
                      color={colors.fgMuted}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={[styles.restartBtnText, { color: colors.fgMuted }]}>
                      Restart Money Architect
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}

          {/* ========================================================================= */}
          {/* PART 2: YOUR FOUR PILLARS (Burn, Runway, Build, Play + Done Action)       */}
          {/* ========================================================================= */}
          {activePart === 2 && (
            <View>
              {/* Header */}
              <View style={styles.celebrationHeader}>
                <MascotGuide mascot="completed" size={88} floating glow />
                <Text style={[styles.heading, { color: colors.fg }]}>
                  Your Money System is Ready!
                </Text>
                <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
                  Here is your four-number financial operating system.
                </Text>
              </View>

              {/* 2 × 2 Four-Pillar Cards */}
              <View style={styles.grid2x2}>
                {/* Card 1: BURN */}
                <View
                  style={[
                    styles.cardSquare,
                    {
                      backgroundColor: isDark ? "#171A18" : "#FFFFFF",
                      borderColor: isDark ? "#2A322C" : "#E2E8F0",
                    },
                  ]}
                >
                  <View style={[styles.tagBadge, { backgroundColor: "rgba(239, 68, 68, 0.12)" }]}>
                    <Feather name="zap" size={11} color="#EF4444" style={{ marginRight: 4 }} />
                    <Text style={[styles.tagText, { color: "#EF4444" }]}>BURN</Text>
                  </View>
                  <Text style={[styles.cardRoleLabel, { color: colors.fgMuted }]}>
                    Average monthly spending
                  </Text>
                  <Text style={[styles.mainMetricText, { color: colors.fg }]}>
                    {sym}{burn.totalMonthlyBurn.toLocaleString()}
                    <Text style={styles.perMoSuffix}>/mo</Text>
                  </Text>
                </View>

                {/* Card 2: RUNWAY */}
                <View
                  style={[
                    styles.cardSquare,
                    {
                      backgroundColor: isDark ? "#171A18" : "#FFFFFF",
                      borderColor: isDark ? "#2A322C" : "#E2E8F0",
                    },
                  ]}
                >
                  <View style={[styles.tagBadge, { backgroundColor: "rgba(59, 130, 246, 0.12)" }]}>
                    <Feather name="shield" size={11} color="#3B82F6" style={{ marginRight: 4 }} />
                    <Text style={[styles.tagText, { color: "#3B82F6" }]}>RUNWAY</Text>
                  </View>
                  <Text style={[styles.cardRoleLabel, { color: colors.fgMuted }]}>
                    Emergency safety net
                  </Text>
                  <Text style={[styles.mainMetricText, { color: colors.fg }]}>
                    {runway.coverageMonths} Months
                  </Text>
                </View>

                {/* Card 3: BUILD */}
                <View
                  style={[
                    styles.cardSquare,
                    {
                      backgroundColor: isDark ? "#171A18" : "#FFFFFF",
                      borderColor: isDark ? "#2A322C" : "#E2E8F0",
                    },
                  ]}
                >
                  <View style={[styles.tagBadge, { backgroundColor: "rgba(16, 185, 129, 0.12)" }]}>
                    <Feather name="trending-up" size={11} color="#10B981" style={{ marginRight: 4 }} />
                    <Text style={[styles.tagText, { color: "#10B981" }]}>BUILD</Text>
                  </View>
                  <Text style={[styles.cardRoleLabel, { color: colors.fgMuted }]}>
                    Monthly surplus
                  </Text>
                  <Text style={[styles.mainMetricText, { color: colors.primary }]}>
                    {sym}{build.monthlySurplus.toLocaleString()}
                    <Text style={styles.perMoSuffix}>/mo</Text>
                  </Text>
                </View>

                {/* Card 4: PLAY */}
                <View
                  style={[
                    styles.cardSquare,
                    {
                      backgroundColor: isDark ? "#171A18" : "#FFFFFF",
                      borderColor: isDark ? "#2A322C" : "#E2E8F0",
                    },
                  ]}
                >
                  <View style={[styles.tagBadge, { backgroundColor: "rgba(245, 158, 11, 0.12)" }]}>
                    <Feather name="smile" size={11} color="#F59E0B" style={{ marginRight: 4 }} />
                    <Text style={[styles.tagText, { color: "#F59E0B" }]}>PLAY</Text>
                  </View>
                  <Text style={[styles.cardRoleLabel, { color: colors.fgMuted }]}>
                    Monthly enjoyment allowance
                  </Text>
                  <Text style={[styles.mainMetricText, { color: "#F59E0B" }]}>
                    {sym}{play.playAllowance.toLocaleString()}
                    <Text style={styles.perMoSuffix}>/mo</Text>
                  </Text>
                </View>
              </View>

              {/* AI Observation Card */}
              <View
                style={[
                  styles.observationCard,
                  {
                    backgroundColor: isDark ? "#141715" : "#F8FAFC",
                    borderColor: isDark ? "#222B24" : "#E2E8F0",
                  },
                ]}
              >
                <Feather name="info" size={16} color={colors.primary} style={{ marginRight: 8, marginTop: 2 }} />
                <Text style={[styles.observationText, { color: colors.fg }]}>
                  {projection.observationText}
                </Text>
              </View>

              {/* Zeno Motto */}
              <View
                style={[
                  styles.mottoCard,
                  {
                    backgroundColor: isDark ? "#131815" : "#ECFDF5",
                    borderColor: isDark ? "#233327" : "#A7F3D0",
                  },
                ]}
              >
                <Text style={[styles.mottoText, { color: isDark ? "#B7FF63" : "#059669" }]}>
                  Save for tomorrow. Enjoy today. Build your future without feeling restricted.
                </Text>
              </View>

              {/* Part 2 Navigation Buttons */}
              <View style={styles.partNavContainer}>
                <Pressable
                  onPress={() => {
                    void haptics.low();
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    { backgroundColor: colors.primary },
                    pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
                  ]}
                >
                  <Text style={[styles.primaryButtonText, { color: colors.onPrimary }]}>
                    Done
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => goToPart(1)}
                  hitSlop={10}
                  style={({ pressed }) => [
                    styles.backLinkBtn,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Feather name="arrow-left" size={13} color={colors.fgMuted} style={{ marginRight: 6 }} />
                  <Text style={[styles.backLinkText, { color: colors.fgMuted }]}>
                    Back to 12-Month Projection
                  </Text>
                </Pressable>

                {onRestart && (
                  <Pressable
                    onPress={openRestartModal}
                    hitSlop={10}
                    style={({ pressed }) => [
                      styles.restartBtn,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Feather
                      name="rotate-ccw"
                      size={12}
                      color={colors.fgMuted}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={[styles.restartBtnText, { color: colors.fgMuted }]}>
                      Restart Money Architect
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}
        </Animated.View>
      </ScrollView>

      {/* Custom Zeno-Styled Restart Modal */}
      <Modal
        visible={restartModalVisible}
        transparent
        animationType="none"
        onRequestClose={closeRestartModal}
      >
        <Animated.View style={[styles.modalBackdrop, { opacity: modalFade }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeRestartModal} />
          <Animated.View
            style={[
              styles.customModalCard,
              {
                backgroundColor: isDark ? "#171A18" : "#FFFFFF",
                borderColor: isDark ? "#2A322C" : "#E2E8F0",
                transform: [{ scale: modalScale }],
              },
            ]}
          >
            <View
              style={[
                styles.modalIconBadge,
                { backgroundColor: isDark ? "rgba(183, 255, 99, 0.12)" : "rgba(16, 185, 129, 0.12)" },
              ]}
            >
              <Feather name="rotate-ccw" size={24} color={isDark ? "#B7FF63" : "#059669"} />
            </View>

            <Text style={[styles.customModalTitle, { color: colors.fg }]}>
              Start fresh?
            </Text>

            <Text style={[styles.customModalDesc, { color: colors.fgMuted }]}>
              Restart your Money Architect setup to review your finances and update your four pillars.
            </Text>

            <View style={styles.modalBtnRow}>
              <Pressable
                onPress={closeRestartModal}
                style={({ pressed }) => [
                  styles.modalCancelBtn,
                  {
                    borderColor: isDark ? "#2B322D" : "#E2E8F0",
                    backgroundColor: isDark ? "#141715" : "#F8FAFC",
                  },
                  pressed && { opacity: 0.75 },
                ]}
              >
                <Text style={[styles.modalCancelText, { color: colors.fg }]}>
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                onPress={handleConfirmRestart}
                style={({ pressed }) => [
                  styles.modalConfirmBtn,
                  { backgroundColor: colors.primary },
                  pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
                ]}
              >
                <Text style={[styles.modalConfirmText, { color: colors.onPrimary }]}>
                  Restart
                </Text>
              </Pressable>
            </View>
          </Animated.View>
        </Animated.View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[8],
  },
  segmentBar: {
    flexDirection: "row",
    borderRadius: radius.full,
    borderWidth: 1,
    padding: 3,
    marginVertical: spacing[3],
    alignSelf: "center",
    width: "100%",
  },
  segmentTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: radius.full,
  },
  segmentLabel: {
    fontSize: 12,
  },
  celebrationHeader: {
    alignItems: "center",
    paddingTop: spacing[2],
    paddingBottom: spacing[3],
  },
  heading: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    textAlign: "center",
    letterSpacing: -0.4,
    marginTop: spacing[2],
    marginBottom: 4,
  },
  subtitle: {
    fontSize: fontSize.xs,
    lineHeight: 18,
    textAlign: "center",
    maxWidth: 320,
  },
  // 3-Slide Horizontal Carousel
  sliderContainer: {
    width: "100%",
    alignItems: "center",
  },
  slideCardWrapper: {
    paddingHorizontal: 2,
  },
  slideCard: {
    borderRadius: radius["2xl"],
    borderWidth: 1,
    padding: spacing[4],
    width: "100%",
    minHeight: 275,
    justifyContent: "space-between",
  },
  slideCardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  // Milestone Progression in Card 2
  milestoneSection: {
    marginVertical: 10,
    width: "100%",
  },
  milestoneTrackWrap: {
    width: "100%",
  },
  milestoneTrackBase: {
    height: 4,
    borderRadius: 2,
    width: "100%",
    position: "relative",
    justifyContent: "center",
  },
  milestoneTrackFill: {
    height: "100%",
    width: "100%",
    borderRadius: 2,
  },
  milestoneNodesRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginTop: 6,
  },
  milestoneNode: {
    alignItems: "center",
  },
  milestoneDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginBottom: 4,
  },
  milestoneLabel: {
    fontSize: 10,
    marginBottom: 1,
  },
  milestoneVal: {
    fontSize: 12,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  // Opportunity highlights in Card 3
  opportunityHighlightsCol: {
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(128, 128, 128, 0.15)",
  },
  opportunityItem: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  opportunityItemText: {
    fontSize: 12,
    lineHeight: 18,
    flex: 1,
  },
  // Accordion Styles in "How to Save More"
  accordionCard: {
    padding: 12,
    borderRadius: radius.xl,
    borderWidth: 1,
    marginBottom: 8,
  },
  accordionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  accordionLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 8,
  },
  accordionRightCol: {
    flexDirection: "row",
    alignItems: "center",
  },
  targetShortSub: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
  },
  generalPill: {
    backgroundColor: "rgba(128, 128, 128, 0.15)",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.full,
  },
  generalPillText: {
    fontSize: 9,
    fontWeight: fontWeight.semibold,
    opacity: 0.8,
  },
  expandedDetailsWrap: {
    marginTop: 10,
    gap: 8,
  },
  expandedDivider: {
    height: 1,
    width: "100%",
    marginBottom: 4,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  detailIconCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  detailHeading: {
    fontSize: 9,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  detailBody: {
    fontSize: 12,
    lineHeight: 17,
  },
  paginationDotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
    marginBottom: spacing[4],
  },
  paginationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  paginationDotActive: {
    width: 24,
    borderRadius: 4,
  },
  slideFooterHint: {
    marginTop: 12,
    paddingTop: 8,
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(128, 128, 128, 0.15)",
  },
  slideFooterHintText: {
    fontSize: 11,
    fontWeight: fontWeight.medium,
  },
  // Cash flow advisory card
  cashFlowCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 14,
    marginBottom: spacing[3],
  },
  cashFlowHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  cashFlowBadge: {
    flexDirection: "row",
    alignItems: "center",
  },
  cashFlowBadgeText: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.6,
  },
  cashFlowDiffValue: {
    fontSize: 17,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  cashFlowExplanation: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },
  cashFlowMetricsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(128, 128, 128, 0.2)",
  },
  cashFlowMiniMetric: {
    flex: 1,
  },
  cashFlowMiniLabel: {
    fontSize: 10,
    marginBottom: 2,
  },
  cashFlowMiniValue: {
    fontSize: 13,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  metricDivider: {
    width: 1,
    height: 24,
    marginHorizontal: 12,
  },
  // 12-Month Hero Metric
  twelveMonthHeroCard: {
    padding: spacing[4],
    borderRadius: radius.xl,
    borderWidth: 1,
    marginBottom: spacing[3],
    alignItems: "center",
  },
  twelveMonthHeroLabel: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.6,
    marginBottom: 4,
    textAlign: "center",
  },
  twelveMonthHeroValue: {
    fontSize: 28,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.5,
    fontVariant: ["tabular-nums"],
  },
  twelveMonthHeroSub: {
    fontSize: 11,
    marginTop: 4,
    textAlign: "center",
    lineHeight: 16,
    maxWidth: 320,
  },
  heroBreakdownRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(128, 128, 128, 0.15)",
    justifyContent: "center",
  },
  heroBreakdownItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroBreakdownText: {
    fontSize: 11,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  // Category Savings Section
  categorySavingsSection: {
    borderRadius: radius["2xl"],
    borderWidth: 1,
    padding: spacing[4],
    marginBottom: spacing[3],
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[3],
  },
  sectionHeading: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.3,
  },
  sectionSubheading: {
    fontSize: 11,
    marginTop: 2,
    maxWidth: 260,
    lineHeight: 16,
  },
  sectionIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryTargetList: {
    gap: 8,
    marginBottom: spacing[2],
  },
  noOpportunitiesText: {
    fontSize: 11,
    fontStyle: "italic",
    textAlign: "center",
    paddingVertical: 8,
  },
  categoryTargetCard: {
    padding: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  categoryTargetTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  categoryTargetLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 8,
  },
  targetCatName: {
    fontSize: 12,
    fontWeight: fontWeight.bold,
  },
  targetSpendSub: {
    fontSize: 10,
    marginTop: 1,
  },
  saveBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  saveBadgeText: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
  },
  catTipText: {
    fontSize: 11,
    lineHeight: 16,
    fontStyle: "italic",
  },
  totalImpactBanner: {
    padding: spacing[3],
    borderRadius: radius.lg,
    borderWidth: 1,
    marginTop: 8,
  },
  totalImpactText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
  },
  // Part 2: Four Pillars
  grid2x2: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[3],
    marginBottom: spacing[3],
  },
  cardSquare: {
    width: "48%",
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 14,
    minHeight: 120,
    justifyContent: "space-between",
  },
  tagBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  tagText: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.5,
  },
  cardRoleLabel: {
    fontSize: 11,
    marginTop: 4,
    marginBottom: 2,
  },
  mainMetricText: {
    fontSize: 20,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.3,
  },
  perMoSuffix: {
    fontSize: 11,
    fontWeight: fontWeight.normal,
    opacity: 0.75,
  },
  observationCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: spacing[3],
  },
  observationText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  mottoCard: {
    padding: spacing[3],
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: spacing[3],
  },
  mottoText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: fontWeight.medium,
    textAlign: "center",
  },
  // Actions & Navigation
  partNavContainer: {
    marginTop: spacing[3],
    gap: 8,
  },
  primaryButton: {
    height: 52,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#10B981",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  primaryButtonText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  backLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
  },
  backLinkText: {
    fontSize: 12,
    fontWeight: fontWeight.semibold,
  },
  restartBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
  },
  restartBtnText: {
    fontSize: 12,
    fontWeight: fontWeight.semibold,
  },
  // Custom Modal Styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing[4],
  },
  customModalCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 20,
    borderWidth: 1,
    padding: spacing[5],
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
  modalIconBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing[3],
  },
  customModalTitle: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    marginBottom: spacing[2],
    textAlign: "center",
  },
  customModalDesc: {
    fontSize: fontSize.sm,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: spacing[5],
  },
  modalBtnRow: {
    flexDirection: "row",
    gap: spacing[3],
    width: "100%",
  },
  modalCancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  modalCancelText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  modalConfirmBtn: {
    flex: 1,
    height: 46,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  modalConfirmText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
});
