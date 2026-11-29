import React, { useState, useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
  TSpan,
  Path,
  Line,
} from "react-native-svg";

import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import {
  SUBSCRIPTION_PLANS,
  subscriptionService,
  SubscriptionPlan,
} from "@/services/subscriptionService";

// Existing transparent glossy Zeno cloud mascot asset
const MASCOT_ASSET = require("@/assets/images/mascots/income-popup.webp");

/**
 * Custom vector icon for "No Ads" matching the reference screenshot:
 * Rounded card with "AD" lettering and diagonal slash.
 */
function NoAdsIcon({
  color = "#34D399",
  size = 22,
}: {
  color?: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x="2"
        y="4"
        width="20"
        height="16"
        rx="3.5"
        stroke={color}
        strokeWidth="1.6"
      />
      {/* Letter 'A' */}
      <Path
        d="M6 15 L8.5 8.5 L11 15 M7 13.2 H10"
        stroke={color}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Letter 'D' */}
      <Path
        d="M13.5 8.5 H15.5 C17 8.5 18 9.7 18 11.8 C18 13.9 17 15 15.5 15 H13.5 V8.5 Z"
        stroke={color}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Diagonal Slash */}
      <Line
        x1="2"
        y1="2"
        x2="22"
        y2="22"
        stroke={color}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </Svg>
  );
}

/**
 * Crisp SVG vector checkmark for selection radio dots.
 * Guarantees reliable vector rendering on Android and iOS without font-icon clipping.
 */
function CheckIcon({
  color = "#000000",
  size = 13,
}: {
  color?: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M3 8.5 L6.5 12 L13 4.5"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function ZenoPlusPaywallScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const isDark = colors.isDark;
  const { refreshProfile } = useAuth();

  // Selected subscription plan (Default: Annual per reference design)
  const [selectedPlanId, setSelectedPlanId] = useState<"annual" | "monthly">(
    "annual",
  );
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  // Gentle floating animation for Zeno cloud mascot (100% native driver single timing loop)
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    floatAnim.setValue(0);
    const loopAnim = Animated.loop(
      Animated.timing(floatAnim, {
        toValue: 1,
        duration: 3600,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      }),
    );
    loopAnim.start();

    return () => {
      loopAnim.stop();
      floatAnim.setValue(0);
    };
  }, [floatAnim]);

  const floatTranslateY = floatAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, -6, 0],
  });

  const selectedPlan: SubscriptionPlan = SUBSCRIPTION_PLANS[selectedPlanId];

  // Primary Purchase Action
  const handlePurchase = async () => {
    if (isPurchasing) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsPurchasing(true);

    try {
      const res = await subscriptionService.purchasePlan(selectedPlan);
      if (res.success) {
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        );
        await refreshProfile?.();
        Alert.alert(
          "Welcome to Zeno+",
          `Your ${selectedPlan.name} plan is now active! All premium features have been unlocked.`,
          [
            {
              text: "Get Started",
              onPress: () => router.back(),
            },
          ],
        );
      } else {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert("Subscription", res.error || "Purchase could not be completed.");
      }
    } catch {
      Alert.alert("Error", "Network issue. Please try again.");
    } finally {
      setIsPurchasing(false);
    }
  };

  // Restore Purchases
  const handleRestore = async () => {
    if (isRestoring) return;
    void Haptics.selectionAsync();
    setIsRestoring(true);

    try {
      const res = await subscriptionService.restorePurchases();
      if (res.restored) {
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        );
        await refreshProfile?.();
        Alert.alert("Purchases Restored", res.message, [
          { text: "OK", onPress: () => router.back() },
        ]);
      } else {
        Alert.alert("Restore Purchases", res.message);
      }
    } catch {
      Alert.alert("Restore Purchases", "Could not check for past purchases.");
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: isDark ? "#000000" : "#F8FAFC" }]}>
      {/* 1. Background Gradient (Supports Dark & Light Mode) */}
      <LinearGradient
        colors={
          isDark
            ? ["#0C0D11", "#050608", "#000000"]
            : ["#F9FAFB", "#F4F6F4", "#EDF2F7"]
        }
        style={StyleSheet.absoluteFill}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />

      {/* 2. Top Header with Close Dismiss Button */}
      <View
        style={[
          styles.topHeader,
          {
            paddingTop: Math.max(insets.top + 6, 20),
          },
        ]}
      >
        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            router.back();
          }}
          style={({ pressed }) => [
            styles.closeBtn,
            {
              backgroundColor: isDark
                ? "rgba(255, 255, 255, 0.08)"
                : "rgba(0, 0, 0, 0.05)",
              borderColor: isDark
                ? "rgba(255, 255, 255, 0.08)"
                : "rgba(0, 0, 0, 0.08)",
            },
            pressed && { opacity: 0.7, transform: [{ scale: 0.94 }] },
          ]}
          hitSlop={14}
          accessibilityRole="button"
          accessibilityLabel="Close paywall"
        >
          <Feather
            name="x"
            size={19}
            color={isDark ? "rgba(255, 255, 255, 0.65)" : "rgba(15, 23, 42, 0.65)"}
          />
        </Pressable>
      </View>

      {/* 3. Main Scrollable Container */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: Math.max(insets.bottom + 16, 28),
          },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.mainContainer}>
          {/* Mascot Section with Ambient Green Glow & Floating Motion */}
          <View style={styles.mascotSection}>
            {/* Subtle green ambient glow behind mascot */}
            <View style={styles.mascotGlowWrap} pointerEvents="none">
              <Svg width={220} height={180} viewBox="0 0 220 180">
                <Defs>
                  <RadialGradient
                    id="mascotGlow"
                    cx="50%"
                    cy="50%"
                    rx="50%"
                    ry="50%"
                  >
                    <Stop
                      offset="0%"
                      stopColor="#34D399"
                      stopOpacity={isDark ? 0.32 : 0.22}
                    />
                    <Stop
                      offset="50%"
                      stopColor="#00E5FF"
                      stopOpacity={isDark ? 0.10 : 0.06}
                    />
                    <Stop
                      offset="100%"
                      stopColor={isDark ? "#000000" : "#FFFFFF"}
                      stopOpacity={0}
                    />
                  </RadialGradient>
                </Defs>
                <Rect x="0" y="0" width="220" height="180" fill="url(#mascotGlow)" />
              </Svg>
            </View>

            {/* Zeno cloud mascot with smooth floating breathing animation */}
            <Animated.View
              style={[
                styles.mascotImgContainer,
                {
                  transform: [{ translateY: floatTranslateY }],
                },
              ]}
            >
              <Image
                source={MASCOT_ASSET}
                style={styles.mascotImage}
                resizeMode="contain"
                accessibilityLabel="Zeno Mascot"
              />
            </Animated.View>
          </View>

          {/* Heading Section: "Upgrade to " beside "Zeno+" with Cyan/Blue Gradient */}
          <View style={styles.headingSection}>
            <View style={styles.titleRow}>
              <Text
                style={[
                  styles.titlePrefix,
                  { color: isDark ? "#FFFFFF" : "#0F172A" },
                ]}
              >
                Upgrade to{" "}
              </Text>
              <Svg
                width={92}
                height={36}
                viewBox="0 0 92 36"
                style={styles.zenoPlusSvg}
              >
                <Defs>
                  <SvgLinearGradient
                    id="zenoPlusGrad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="0%"
                  >
                    <Stop offset="0%" stopColor="#00E5FF" />
                    <Stop offset="50%" stopColor="#00B4FF" />
                    <Stop offset="100%" stopColor="#0077FF" />
                  </SvgLinearGradient>
                </Defs>
                <SvgText
                  x="0"
                  y="28"
                  fontSize="29"
                  fontWeight="800"
                  fontFamily="System"
                  letterSpacing="-0.3"
                  fill="url(#zenoPlusGrad)"
                >
                  Zeno+
                </SvgText>
              </Svg>
            </View>

            <Text
              style={[
                styles.subtitle,
                { color: isDark ? "#9E9EA7" : "#64748B" },
              ]}
            >
              Get the most out of your money{"\n"}with premium features
            </Text>
          </View>

          {/* 4 Compact Premium Feature Icons in Single Horizontal Row */}
          <View style={styles.featuresRow}>
            {/* Feature 1: Smart Auto Track */}
            <View style={styles.featureItem}>
              <View
                style={[
                  styles.featureIconBox,
                  {
                    backgroundColor: isDark
                      ? "rgba(16, 185, 129, 0.12)"
                      : "rgba(16, 185, 129, 0.10)",
                    borderColor: isDark
                      ? "rgba(16, 185, 129, 0.28)"
                      : "rgba(16, 185, 129, 0.24)",
                  },
                ]}
              >
                <Feather
                  name="zap"
                  size={21}
                  color={isDark ? "#34D399" : "#059669"}
                />
              </View>
              <Text
                style={[
                  styles.featureLabel,
                  { color: isDark ? "#FFFFFF" : "#0F172A" },
                ]}
              >
                Smart{"\n"}Auto Track
              </Text>
            </View>

            {/* Feature 2: Financial Plan */}
            <View style={styles.featureItem}>
              <View
                style={[
                  styles.featureIconBox,
                  {
                    backgroundColor: isDark
                      ? "rgba(16, 185, 129, 0.12)"
                      : "rgba(16, 185, 129, 0.10)",
                    borderColor: isDark
                      ? "rgba(16, 185, 129, 0.28)"
                      : "rgba(16, 185, 129, 0.24)",
                  },
                ]}
              >
                <Feather
                  name="layers"
                  size={21}
                  color={isDark ? "#34D399" : "#059669"}
                />
              </View>
              <Text
                style={[
                  styles.featureLabel,
                  { color: isDark ? "#FFFFFF" : "#0F172A" },
                ]}
              >
                Financial{"\n"}Plan
              </Text>
            </View>

            {/* Feature 3: AI Insights */}
            <View style={styles.featureItem}>
              <View
                style={[
                  styles.featureIconBox,
                  {
                    backgroundColor: isDark
                      ? "rgba(16, 185, 129, 0.12)"
                      : "rgba(16, 185, 129, 0.10)",
                    borderColor: isDark
                      ? "rgba(16, 185, 129, 0.28)"
                      : "rgba(16, 185, 129, 0.24)",
                  },
                ]}
              >
                <Feather
                  name="bar-chart-2"
                  size={21}
                  color={isDark ? "#34D399" : "#059669"}
                />
              </View>
              <Text
                style={[
                  styles.featureLabel,
                  { color: isDark ? "#FFFFFF" : "#0F172A" },
                ]}
              >
                AI{"\n"}Insights
              </Text>
            </View>

            {/* Feature 4: No Ads */}
            <View style={styles.featureItem}>
              <View
                style={[
                  styles.featureIconBox,
                  {
                    backgroundColor: isDark
                      ? "rgba(16, 185, 129, 0.12)"
                      : "rgba(16, 185, 129, 0.10)",
                    borderColor: isDark
                      ? "rgba(16, 185, 129, 0.28)"
                      : "rgba(16, 185, 129, 0.24)",
                  },
                ]}
              >
                <NoAdsIcon
                  color={isDark ? "#34D399" : "#059669"}
                  size={21}
                />
              </View>
              <Text
                style={[
                  styles.featureLabel,
                  { color: isDark ? "#FFFFFF" : "#0F172A" },
                ]}
              >
                No{"\n"}Ads
              </Text>
            </View>
          </View>

          {/* Pricing Cards Section (Vertical Stack) */}
          <View style={styles.pricingSection}>
            {/* Card 1: Monthly (₹199 / month) */}
            <View style={styles.cardContainer}>
              {selectedPlanId === "monthly" && (
                <View
                  style={[
                    styles.cardGlowHalo,
                    {
                      backgroundColor: isDark
                        ? "rgba(52, 211, 153, 0.16)"
                        : "rgba(16, 185, 129, 0.12)",
                    },
                  ]}
                  pointerEvents="none"
                />
              )}
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  setSelectedPlanId("monthly");
                }}
                android_ripple={{ color: "transparent" }}
                style={({ pressed }) => [
                  styles.planCard,
                  selectedPlanId === "monthly"
                    ? [
                        styles.selectedPlanCard,
                        {
                          backgroundColor: isDark
                            ? "rgba(16, 185, 129, 0.10)"
                            : "rgba(16, 185, 129, 0.08)",
                          borderColor: isDark ? "#34D399" : "#10B981",
                        },
                      ]
                    : [
                        styles.unselectedPlanCard,
                        {
                          backgroundColor: isDark
                            ? "rgba(255, 255, 255, 0.055)"
                            : "rgba(0, 0, 0, 0.03)",
                          borderColor: isDark
                            ? "rgba(255, 255, 255, 0.10)"
                            : "rgba(0, 0, 0, 0.08)",
                        },
                      ],
                  pressed && { opacity: 0.9 },
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: selectedPlanId === "monthly" }}
                accessibilityLabel="Monthly plan ₹199 per month"
              >
                <View style={styles.planCardLeft}>
                  <Text
                    style={[
                      styles.planName,
                      { color: isDark ? "#FFFFFF" : "#0F172A" },
                    ]}
                  >
                    Monthly
                  </Text>
                  <Text
                    style={[
                      styles.planSubtext,
                      { color: isDark ? "#9E9EA7" : "#64748B" },
                    ]}
                  >
                    Billed every month
                  </Text>
                </View>

                <View style={styles.planCardRightRow}>
                  <View style={styles.priceRow}>
                    <Text
                      style={[
                        styles.planPriceNumber,
                        { color: isDark ? "#FFFFFF" : "#0F172A" },
                      ]}
                    >
                      ₹199
                    </Text>
                    <Text
                      style={[
                        styles.planPriceUnit,
                        { color: isDark ? "#9E9EA7" : "#64748B" },
                      ]}
                    >
                      {" "}
                      / month
                    </Text>
                  </View>

                  {/* Radio Indicator */}
                  {selectedPlanId === "monthly" ? (
                    <View
                      style={[
                        styles.radioSelected,
                        { backgroundColor: isDark ? "#34D399" : "#10B981" },
                      ]}
                    >
                      <CheckIcon color={isDark ? "#000000" : "#FFFFFF"} size={13} />
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.radioUnselected,
                        {
                          borderColor: isDark
                            ? "rgba(255, 255, 255, 0.35)"
                            : "rgba(0, 0, 0, 0.25)",
                        },
                      ]}
                    />
                  )}
                </View>
              </Pressable>
            </View>

            {/* Card 2: Annual (₹1,999 / year) - Default selected */}
            <View style={styles.cardContainer}>
              {selectedPlanId === "annual" && (
                <View
                  style={[
                    styles.cardGlowHalo,
                    {
                      backgroundColor: isDark
                        ? "rgba(52, 211, 153, 0.16)"
                        : "rgba(16, 185, 129, 0.12)",
                    },
                  ]}
                  pointerEvents="none"
                />
              )}
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  setSelectedPlanId("annual");
                }}
                android_ripple={{ color: "transparent" }}
                style={({ pressed }) => [
                  styles.planCard,
                  selectedPlanId === "annual"
                    ? [
                        styles.selectedPlanCard,
                        {
                          backgroundColor: isDark
                            ? "rgba(16, 185, 129, 0.10)"
                            : "rgba(16, 185, 129, 0.08)",
                          borderColor: isDark ? "#34D399" : "#10B981",
                        },
                      ]
                    : [
                        styles.unselectedPlanCard,
                        {
                          backgroundColor: isDark
                            ? "rgba(255, 255, 255, 0.055)"
                            : "rgba(0, 0, 0, 0.03)",
                          borderColor: isDark
                            ? "rgba(255, 255, 255, 0.10)"
                            : "rgba(0, 0, 0, 0.08)",
                        },
                      ],
                  pressed && { opacity: 0.9 },
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: selectedPlanId === "annual" }}
                accessibilityLabel="Annual plan ₹1,999 per year, regular price ₹3,999"
              >
                <View style={styles.planCardLeft}>
                  <Text
                    style={[
                      styles.planName,
                      { color: isDark ? "#FFFFFF" : "#0F172A" },
                    ]}
                  >
                    Annual
                  </Text>
                  <Text
                    style={[
                      styles.planSubtext,
                      { color: isDark ? "#9E9EA7" : "#64748B" },
                    ]}
                  >
                    One year with Zeno+
                  </Text>
                </View>

                <View style={styles.planCardRightRow}>
                  <View style={styles.annualPriceColumn}>
                    <View style={styles.priceRow}>
                      <Text
                        style={[
                          styles.planPriceNumber,
                          { color: isDark ? "#FFFFFF" : "#0F172A" },
                        ]}
                      >
                        ₹1,999
                      </Text>
                      <Text
                        style={[
                          styles.planPriceUnit,
                          { color: isDark ? "#9E9EA7" : "#64748B" },
                        ]}
                      >
                        {" "}
                        / year
                      </Text>
                    </View>

                    {/* Strikethrough Reference Price */}
                    <Text
                      style={[
                        styles.regularPriceStrike,
                        { color: isDark ? "#71717A" : "#94A3B8" },
                      ]}
                    >
                      ₹3,999
                    </Text>
                  </View>

                  {/* Radio Indicator - Centered in middle of card layout beside prices */}
                  {selectedPlanId === "annual" ? (
                    <View
                      style={[
                        styles.radioSelected,
                        { backgroundColor: isDark ? "#34D399" : "#10B981" },
                      ]}
                    >
                      <CheckIcon color={isDark ? "#000000" : "#FFFFFF"} size={13} />
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.radioUnselected,
                        {
                          borderColor: isDark
                            ? "rgba(255, 255, 255, 0.35)"
                            : "rgba(0, 0, 0, 0.25)",
                        },
                      ]}
                    />
                  )}
                </View>
              </Pressable>
            </View>
          </View>

          {/* Primary CTA: Upgrade to Zeno+ */}
          <Pressable
            onPress={() => void handlePurchase()}
            disabled={isPurchasing}
            style={({ pressed }) => [
              styles.primaryBtn,
              {
                backgroundColor: isDark ? "#FFFFFF" : "#0F172A",
              },
              (pressed || isPurchasing) && {
                opacity: 0.92,
                transform: [{ scale: 0.985 }],
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Upgrade to Zeno+"
          >
            {isPurchasing ? (
              <ActivityIndicator
                size="small"
                color={isDark ? "#000000" : "#FFFFFF"}
              />
            ) : (
              <Text
                style={[
                  styles.primaryBtnText,
                  { color: isDark ? "#000000" : "#FFFFFF" },
                ]}
              >
                Upgrade to Zeno+
              </Text>
            )}
          </Pressable>

          {/* Footer: Restore purchase & Billing details */}
          <View style={styles.footerSection}>
            <Pressable
              onPress={() => void handleRestore()}
              disabled={isRestoring}
              style={({ pressed }) => [
                styles.restoreRow,
                pressed && { opacity: 0.6 },
              ]}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Restore purchase"
            >
              {isRestoring ? (
                <ActivityIndicator
                  size="small"
                  color={isDark ? "#9E9EA7" : "#64748B"}
                />
              ) : (
                <>
                  <Text
                    style={[
                      styles.restoreText,
                      { color: isDark ? "#9E9EA7" : "#64748B" },
                    ]}
                  >
                    Restore purchase
                  </Text>
                  <View
                    style={[
                      styles.infoCircle,
                      { borderColor: isDark ? "#9E9EA7" : "#64748B" },
                    ]}
                  >
                    <Text
                      style={[
                        styles.infoLetter,
                        { color: isDark ? "#9E9EA7" : "#64748B" },
                      ]}
                    >
                      i
                    </Text>
                  </View>
                </>
              )}
            </Pressable>

            <Text
              style={[
                styles.billingSubtext,
                { color: isDark ? "#6B7280" : "#94A3B8" },
              ]}
            >
              Recurring billing · Cancel any time
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topHeader: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: 20,
    zIndex: 10,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  mainContainer: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    alignItems: "center",
  },

  // Mascot Section
  mascotSection: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    width: "100%",
    height: 140,
    marginBottom: 4,
  },
  mascotGlowWrap: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  mascotImgContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  mascotImage: {
    width: 144,
    height: 120,
  },

  // Heading Section
  headingSection: {
    alignItems: "center",
    marginTop: 2,
    marginBottom: 22,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  titlePrefix: {
    fontSize: 29,
    fontWeight: "800",
    lineHeight: 36,
    letterSpacing: -0.4,
    includeFontPadding: false,
  },
  zenoPlusSvg: {
    justifyContent: "center",
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    letterSpacing: -0.1,
    marginTop: 6,
  },

  // Four Compact Feature Icons Row
  featuresRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    width: "100%",
    paddingHorizontal: 6,
    marginBottom: 26,
  },
  featureItem: {
    alignItems: "center",
    width: 72,
  },
  featureIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderWidth: 1.2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  featureLabel: {
    fontSize: 11.5,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 15,
    letterSpacing: -0.1,
  },

  // Pricing Cards
  pricingSection: {
    width: "100%",
    gap: 12,
    marginBottom: 16,
  },
  cardContainer: {
    width: "100%",
    position: "relative",
  },
  cardGlowHalo: {
    position: "absolute",
    top: -2.5,
    left: -2.5,
    right: -2.5,
    bottom: -2.5,
    borderRadius: 22.5,
    ...Platform.select({
      ios: {
        shadowColor: "#34D399",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 10,
      },
      android: {
        elevation: 0,
      },
    }),
  },
  planCard: {
    width: "100%",
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    overflow: "hidden",
  },
  unselectedPlanCard: {
    borderWidth: 1.2,
  },
  selectedPlanCard: {
    borderWidth: 1.8,
    ...Platform.select({
      ios: {
        shadowColor: "#34D399",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.35,
        shadowRadius: 10,
      },
      android: {
        elevation: 0,
      },
    }),
  },
  planCardLeft: {
    flex: 1,
    justifyContent: "center",
  },
  planName: {
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  planSubtext: {
    fontSize: 13,
    fontWeight: "400",
    marginTop: 3,
  },
  planCardRightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  annualPriceColumn: {
    alignItems: "flex-end",
    justifyContent: "center",
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  planPriceNumber: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  planPriceUnit: {
    fontSize: 13,
    fontWeight: "400",
  },
  regularPriceStrike: {
    fontSize: 13.5,
    fontWeight: "400",
    textDecorationLine: "line-through",
    marginTop: 2,
  },
  radioUnselected: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    backgroundColor: "transparent",
    overflow: "hidden",
  },
  radioSelected: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },

  // Primary CTA
  primaryBtn: {
    width: "100%",
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryBtnText: {
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.2,
  },

  // Footer
  footerSection: {
    alignItems: "center",
    marginTop: 2,
  },
  restoreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 4,
  },
  restoreText: {
    fontSize: 13,
    fontWeight: "500",
  },
  infoCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  infoLetter: {
    fontSize: 9.5,
    fontWeight: "700",
    lineHeight: 11,
  },
  billingSubtext: {
    fontSize: 11.5,
    textAlign: "center",
    marginTop: 5,
    letterSpacing: 0.1,
  },
});

