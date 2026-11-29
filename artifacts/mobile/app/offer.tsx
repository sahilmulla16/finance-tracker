import React, { useEffect, useState, useRef, useMemo } from "react";
import {
  ActivityIndicator,
  Alert,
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
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import {
  LIMITED_OFFER_CONFIG,
  subscriptionService,
} from "@/services/subscriptionService";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { DiscountTypography } from "@/components/offer/DiscountTypography";
import { OfferLaurelBranch } from "@/components/offer/OfferLaurelBranch";

// Static deterministic particle field (matching the subtle dust/stars in the reference image)
const STAR_PARTICLES = [
  { top: "8%", left: "14%", size: 1.5, opacity: 0.25 },
  { top: "11%", left: "32%", size: 1.2, opacity: 0.2 },
  { top: "7%", left: "78%", size: 2.0, opacity: 0.3 },
  { top: "14%", left: "88%", size: 1.4, opacity: 0.2 },
  { top: "18%", left: "22%", size: 1.8, opacity: 0.35 },
  { top: "22%", left: "82%", size: 1.2, opacity: 0.25 },
  { top: "27%", left: "12%", size: 2.2, opacity: 0.4 },
  { top: "29%", left: "70%", size: 1.4, opacity: 0.2 },
  { top: "33%", left: "28%", size: 1.5, opacity: 0.3 },
  { top: "35%", left: "85%", size: 1.8, opacity: 0.35 },
  { top: "39%", left: "18%", size: 1.2, opacity: 0.2 },
  { top: "42%", left: "62%", size: 2.4, opacity: 0.45 },
  { top: "46%", left: "80%", size: 1.5, opacity: 0.25 },
  { top: "48%", left: "35%", size: 1.2, opacity: 0.2 },
  { top: "52%", left: "15%", size: 2.0, opacity: 0.35 },
  { top: "55%", left: "90%", size: 1.4, opacity: 0.25 },
  { top: "58%", left: "42%", size: 1.8, opacity: 0.3 },
  { top: "61%", left: "74%", size: 1.2, opacity: 0.2 },
  { top: "67%", left: "24%", size: 1.6, opacity: 0.25 },
  { top: "72%", left: "86%", size: 1.3, opacity: 0.2 },
  { top: "76%", left: "38%", size: 2.2, opacity: 0.4 },
  { top: "81%", left: "18%", size: 1.5, opacity: 0.25 },
  { top: "85%", left: "78%", size: 1.2, opacity: 0.2 },
  { top: "91%", left: "50%", size: 1.8, opacity: 0.3 },
];

export default function LimitedTimeOfferScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const isDark = colors.isDark;
  const { refreshProfile } = useAuth();

  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    LIMITED_OFFER_CONFIG.durationHours * 3600,
  );
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Initialize and persist countdown expiry
  useEffect(() => {
    let isMounted = true;

    async function initTimer() {
      const remaining = await subscriptionService.getRemainingSeconds();
      if (!isMounted) return;
      setRemainingSeconds(remaining);

      // Start tick interval (1s)
      timerRef.current = setInterval(async () => {
        const currentRemaining =
          await subscriptionService.getRemainingSeconds();
        if (!isMounted) return;
        setRemainingSeconds(currentRemaining);
        if (currentRemaining <= 0 && timerRef.current) {
          clearInterval(timerRef.current);
        }
      }, 1000);
    }

    void initTimer();

    return () => {
      isMounted = false;
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Format hours, minutes, seconds as 2-digit strings
  const { hours, minutes, seconds } = useMemo(() => {
    const total = Math.max(0, remainingSeconds);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return {
      hours: String(h).padStart(2, "0"),
      minutes: String(m).padStart(2, "0"),
      seconds: String(s).padStart(2, "0"),
    };
  }, [remainingSeconds]);

  // Primary CTA action: Claim Limited Offer
  const handleClaimOffer = async () => {
    if (isPurchasing) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsPurchasing(true);

    try {
      const res = await subscriptionService.purchaseAnnualOffer(
        LIMITED_OFFER_CONFIG,
      );
      if (res.success) {
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        );
        await refreshProfile?.();
        Alert.alert(
          "Welcome to Zeno+",
          "Your annual subscription is now active! All premium features have been unlocked.",
          [
            {
              text: "Get Started",
              onPress: () => router.back(),
            },
          ],
        );
      } else {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert("Subscription", res.error || "Purchase could not be processed.");
      }
    } catch {
      Alert.alert("Error", "Network issue. Please try again.");
    } finally {
      setIsPurchasing(false);
    }
  };

  // Footer action: Restore Purchase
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
    <View
      style={[
        styles.root,
        { backgroundColor: isDark ? "#000000" : "#F8FAFC" },
      ]}
    >
      {/* 1. Pure black/charcoal gradient (Dark) or Crisp Pearl gradient (Light) */}
      <LinearGradient
        colors={
          isDark
            ? ["#0C0D11", "#060608", "#000000"]
            : ["#F9FAFB", "#F4F6F4", "#EDF2F7"]
        }
        style={StyleSheet.absoluteFill}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />

      {/* 2. Soft blurred grey/blue lighting around the background (SVG Radial Gradient) */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient
              id="topFog"
              cx="50%"
              cy="20%"
              rx="60%"
              ry="35%"
            >
              <Stop
                offset="0%"
                stopColor={isDark ? "#FFFFFF" : "#00A2FF"}
                stopOpacity={isDark ? 0.04 : 0.08}
              />
              <Stop
                offset="50%"
                stopColor={isDark ? "#00A2FF" : "#0077FF"}
                stopOpacity={isDark ? 0.02 : 0.03}
              />
              <Stop
                offset="100%"
                stopColor={isDark ? "#000000" : "#FFFFFF"}
                stopOpacity={0}
              />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#topFog)" />
        </Svg>
      </View>

      {/* 3. Very subtle scattered particles/stars */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {STAR_PARTICLES.map((star, idx) => (
          <View
            key={`star-${idx}`}
            style={[
              styles.star,
              {
                top: star.top as any,
                left: star.left as any,
                width: star.size,
                height: star.size,
                borderRadius: star.size / 2,
                opacity: isDark ? star.opacity : star.opacity * 0.6,
                backgroundColor: isDark ? "#FFFFFF" : "#0284C7",
              },
            ]}
          />
        ))}
      </View>

      {/* 4. Top Header with Close Dismiss button */}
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
          accessibilityLabel="Close offer screen"
        >
          <Feather
            name="x"
            size={19}
            color={isDark ? "rgba(255, 255, 255, 0.65)" : "rgba(15, 23, 42, 0.65)"}
          />
        </Pressable>
      </View>

      {/* 5. Scrollable Screen Content */}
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
          {/* Discount Typography: -75% Hero element */}
          <View style={styles.discountSection}>
            <DiscountTypography discountText="-75" symbol="%" />
          </View>

          {/* Offer Heading & Supporting Description */}
          <View style={styles.headingSection}>
            <Text
              style={[
                styles.mainTitle,
                { color: isDark ? "#FFFFFF" : "#0F172A" },
              ]}
            >
              Limited time offer
            </Text>
            <Text
              style={[
                styles.description,
                { color: isDark ? "#9E9EA7" : "#64748B" },
              ]}
            >
              Unlock unlimited entries, daily summaries, reminders sync, cloud
              backup, and more..
            </Text>
          </View>

          {/* Countdown Timer with Laurel Wreath */}
          <View style={styles.countdownSection}>
            <Text
              style={[
                styles.expiresLabel,
                { color: isDark ? "#9E9EA7" : "#64748B" },
              ]}
            >
              Expires in
            </Text>

            <View style={styles.timerRow}>
              {/* Left Laurel Branch */}
              <OfferLaurelBranch
                side="left"
                width={26}
                height={48}
                color={isDark ? "#71717A" : "#94A3B8"}
              />

              {/* Countdown Digits: 23  29  59 with equal spacing */}
              <View style={styles.digitsContainer}>
                <Text
                  style={[
                    styles.digitNumber,
                    { color: isDark ? "#FFFFFF" : "#0F172A" },
                  ]}
                >
                  {hours}
                </Text>
                <Text
                  style={[
                    styles.digitNumber,
                    { color: isDark ? "#FFFFFF" : "#0F172A" },
                  ]}
                >
                  {minutes}
                </Text>
                <Text
                  style={[
                    styles.digitNumber,
                    { color: isDark ? "#FFFFFF" : "#0F172A" },
                  ]}
                >
                  {seconds}
                </Text>
              </View>

              {/* Right Laurel Branch (Mirrored) */}
              <OfferLaurelBranch
                side="right"
                width={26}
                height={48}
                color={isDark ? "#71717A" : "#94A3B8"}
              />
            </View>
          </View>

          {/* Annual Pricing Card */}
          <View
            style={[
              styles.pricingCard,
              {
                backgroundColor: isDark
                  ? "rgba(255, 255, 255, 0.055)"
                  : "rgba(0, 0, 0, 0.03)",
                borderColor: isDark
                  ? "rgba(255, 255, 255, 0.10)"
                  : "rgba(0, 0, 0, 0.08)",
              },
            ]}
          >
            <View style={styles.cardLeft}>
              <Text
                style={[
                  styles.planTitle,
                  { color: isDark ? "#FFFFFF" : "#0F172A" },
                ]}
              >
                {LIMITED_OFFER_CONFIG.period}
              </Text>
              <Text
                style={[
                  styles.planSubtitle,
                  { color: isDark ? "#9E9EA7" : "#64748B" },
                ]}
              >
                One year with Zeno+
              </Text>
            </View>

            <View style={styles.cardRight}>
              <Text
                style={[
                  styles.offerPrice,
                  { color: isDark ? "#FFFFFF" : "#0F172A" },
                ]}
              >
                {LIMITED_OFFER_CONFIG.formattedOfferPrice}
              </Text>
              <Text
                style={[
                  styles.regularPrice,
                  { color: isDark ? "#71717A" : "#94A3B8" },
                ]}
              >
                {LIMITED_OFFER_CONFIG.formattedRegularPrice}
              </Text>
            </View>
          </View>

          {/* Primary CTA: Claim limited offer */}
          <Pressable
            onPress={() => void handleClaimOffer()}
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
            accessibilityLabel="Claim limited offer"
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
                Claim limited offer
              </Text>
            )}
          </Pressable>

          {/* Footer: Restore Purchase & Legal Billing Terms */}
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
    backgroundColor: "#000000",
  },
  star: {
    position: "absolute",
    backgroundColor: "#FFFFFF",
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
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  mainContainer: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    alignItems: "center",
  },

  // Discount Hero Section
  discountSection: {
    marginTop: 4,
    marginBottom: 6,
    alignItems: "center",
    justifyContent: "center",
  },

  // Heading & Description
  headingSection: {
    alignItems: "center",
    marginTop: 8,
    marginBottom: 28,
  },
  mainTitle: {
    fontSize: 26,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
    letterSpacing: -0.3,
    marginBottom: 10,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: "#9E9EA7",
    textAlign: "center",
    maxWidth: 310,
    letterSpacing: -0.1,
  },

  // Countdown Timer Section
  countdownSection: {
    alignItems: "center",
    marginBottom: 32,
    width: "100%",
  },
  expiresLabel: {
    fontSize: 13.5,
    fontWeight: "500",
    color: "#9E9EA7",
    textAlign: "center",
    marginBottom: 8,
  },
  timerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  digitsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
  },
  digitNumber: {
    fontSize: 35,
    fontWeight: "700",
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.5,
    minWidth: 42,
    textAlign: "center",
  },

  // Annual Pricing Card
  pricingCard: {
    width: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.055)",
    borderWidth: 1.2,
    borderColor: "rgba(255, 255, 255, 0.10)",
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 22,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  cardLeft: {
    flex: 1,
    justifyContent: "center",
  },
  planTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.2,
  },
  planSubtitle: {
    fontSize: 13.5,
    fontWeight: "400",
    color: "#9E9EA7",
    marginTop: 4,
  },
  cardRight: {
    alignItems: "flex-end",
    justifyContent: "center",
  },
  offerPrice: {
    fontSize: 22,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  regularPrice: {
    fontSize: 14,
    fontWeight: "400",
    color: "#71717A",
    textDecorationLine: "line-through",
    marginTop: 2,
  },

  // Primary CTA
  primaryBtn: {
    width: "100%",
    height: 58,
    backgroundColor: "#FFFFFF",
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  primaryBtnText: {
    fontSize: 17,
    fontWeight: "700",
    color: "#000000",
    letterSpacing: -0.2,
  },

  // Footer Section
  footerSection: {
    alignItems: "center",
    marginTop: 4,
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
    color: "#9E9EA7",
  },
  infoCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: "#9E9EA7",
    alignItems: "center",
    justifyContent: "center",
  },
  infoLetter: {
    fontSize: 9.5,
    fontWeight: "700",
    color: "#9E9EA7",
    lineHeight: 11,
  },
  billingSubtext: {
    fontSize: 11.5,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 6,
    letterSpacing: 0.1,
  },
});
