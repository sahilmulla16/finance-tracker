import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { fontSize, fontWeight } from "@/constants/tokens";

interface VerificationSuccessAnimationProps {
  primaryColor: string;
  onPrimaryColor: string;
  fgColor: string;
  fgMutedColor: string;
  onAnimationComplete: () => void;
  reducedMotion?: boolean;
}

export function VerificationSuccessAnimation({
  primaryColor,
  onPrimaryColor,
  fgColor,
  fgMutedColor,
  onAnimationComplete,
  reducedMotion = false,
}: VerificationSuccessAnimationProps) {
  // Animation values
  const circleScale = useRef(new Animated.Value(reducedMotion ? 1 : 0.82)).current;
  const circleOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const checkScale = useRef(new Animated.Value(reducedMotion ? 1 : 0.4)).current;
  const checkOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const textTranslateY = useRef(new Animated.Value(reducedMotion ? 0 : 12)).current;
  const textOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    let isMounted = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    if (reducedMotion) {
      timer = setTimeout(() => {
        if (isMounted) onAnimationComplete();
      }, 500);
      return () => {
        isMounted = false;
        if (timer) clearTimeout(timer);
      };
    }

    // Stage 2: Checkmark circle appears (180ms - 450ms)
    // Stage 3: Text reveals (350ms - 650ms)
    // Stage 4: Trigger completion (approx 850ms)
    const animSequence = Animated.sequence([
      // Circle entrance
      Animated.parallel([
        Animated.spring(circleScale, {
          toValue: 1,
          tension: 80,
          friction: 7,
          useNativeDriver: true,
        }),
        Animated.timing(circleOpacity, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      // Checkmark drawing / scale pop
      Animated.parallel([
        Animated.spring(checkScale, {
          toValue: 1,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.timing(checkOpacity, {
          toValue: 1,
          duration: 160,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      // Verified text reveal
      Animated.parallel([
        Animated.timing(textTranslateY, {
          toValue: 0,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]);

    animSequence.start(() => {
      // Allow brief pause for user satisfaction before navigation
      if (isMounted) {
        timer = setTimeout(() => {
          if (isMounted) onAnimationComplete();
        }, 400);
      }
    });

    return () => {
      isMounted = false;
      animSequence.stop();
      if (timer) clearTimeout(timer);
    };
  }, [reducedMotion, onAnimationComplete]);

  return (
    <View style={styles.container}>
      {/* Animated Circular Success Badge */}
      <Animated.View
        style={[
          styles.circleBadge,
          {
            backgroundColor: primaryColor,
            opacity: circleOpacity,
            transform: [{ scale: circleScale }],
          },
        ]}
      >
        <Animated.View
          style={{
            opacity: checkOpacity,
            transform: [{ scale: checkScale }],
          }}
        >
          <Svg width={34} height={34} viewBox="0 0 24 24" fill="none">
            <Path
              d="M5 13l4.5 4.5L19 7"
              stroke={onPrimaryColor}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Animated.View>
      </Animated.View>

      {/* Verified Message */}
      <Animated.View
        style={[
          styles.textGroup,
          {
            opacity: textOpacity,
            transform: [{ translateY: textTranslateY }],
          },
        ]}
      >
        <Text style={[styles.title, { color: fgColor }]}>Email verified!</Text>
        <Text style={[styles.subtitle, { color: fgMutedColor }]}>
          You're all set.
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    minHeight: 180,
  },
  circleBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  textGroup: {
    alignItems: "center",
  },
  title: {
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.bold,
    textAlign: "center",
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: fontSize.sm,
    textAlign: "center",
  },
});
