import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { radius, spacing } from '@/constants/tokens';

/**
 * Progressively reveals response text in small word groups for a natural local reveal.
 */
export function useProgressiveWords(
  fullText: string,
  animate: boolean,
  onComplete?: () => void,
): string {
  const [visibleText, setVisibleText] = useState(animate ? '' : fullText);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const completedForTextRef = useRef<string | null>(animate ? null : fullText);

  useEffect(() => {
    const fireComplete = () => {
      if (completedForTextRef.current !== fullText) {
        completedForTextRef.current = fullText;
        onCompleteRef.current?.();
      }
    };

    if (!animate) {
      setVisibleText(fullText);
      fireComplete();
      return;
    }

    const tokens = fullText.split(/(\s+)/);
    if (tokens.length <= 8) {
      setVisibleText(fullText);
      fireComplete();
      return;
    }

    completedForTextRef.current = null;
    let idx = 0;
    const chunkSize = Math.max(4, Math.ceil(tokens.length / 8));
    setVisibleText(tokens.slice(0, chunkSize).join(''));
    idx = chunkSize;

    const timer = setInterval(() => {
      idx += chunkSize;
      if (idx >= tokens.length) {
        setVisibleText(fullText);
        clearInterval(timer);
        fireComplete();
      } else {
        setVisibleText(tokens.slice(0, idx).join(''));
      }
    }, 45);

    return () => clearInterval(timer);
  }, [fullText, animate]);

  return visibleText;
}

/**
 * Subtle fade-up entrance (6dp upward movement, 240ms) for financial cards and follow-up chips.
 */
export function FadeUpEntrance({
  animate,
  delay = 0,
  children,
}: {
  animate: boolean;
  delay?: number;
  children: React.ReactNode;
}) {
  const hasAnimatedRef = useRef(!animate);
  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  const opacity = useRef(new Animated.Value(animate ? 0 : 1)).current;
  const translateY = useRef(new Animated.Value(animate ? 4 : 0)).current;

  const startEntrance = React.useCallback(() => {
    if (!animate || hasAnimatedRef.current) return;
    hasAnimatedRef.current = true;
    animRef.current = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 200,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    animRef.current.start();
  }, [animate, delay, opacity, translateY]);

  useEffect(() => {
    if (!animate) {
      opacity.setValue(1);
      translateY.setValue(0);
    }
    return () => {
      animRef.current?.stop();
    };
  }, [animate, opacity, translateY]);

  return (
    <Animated.View
      needsOffscreenAlphaCompositing
      onLayout={startEntrance}
      style={{ opacity, transform: [{ translateY }] }}
    >
      {children}
    </Animated.View>
  );
}

interface ZenoThinkingLoaderProps {
  statusText?: string;
  reducedMotion?: boolean;
}

/**
 * Gemini-inspired loading experience around the existing Zeno mascot:
 * - Smooth primary-tinted text shimmer (~1.5s cycle)
 * - Subtle animated loading dots
 * - Shimmering placeholder lines
 * Animates only the loading experience (never the mascot itself).
 */
export function ZenoThinkingLoader({
  statusText = 'Thinking...',
  reducedMotion = false,
}: ZenoThinkingLoaderProps) {
  const colors = useColors();
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const dot1 = useRef(new Animated.Value(0.3)).current;
  const dot2 = useRef(new Animated.Value(0.3)).current;
  const dot3 = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    if (reducedMotion) {
      shimmerAnim.setValue(0.75);
      dot1.setValue(0.7);
      dot2.setValue(0.7);
      dot3.setValue(0.7);
      return;
    }

    const shimmerLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    const makeDotLoop = (anim: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 360,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0.3,
            duration: 360,
            useNativeDriver: true,
          }),
          Animated.delay(360 - delay),
        ]),
      );

    const d1 = makeDotLoop(dot1, 0);
    const d2 = makeDotLoop(dot2, 160);
    const d3 = makeDotLoop(dot3, 320);

    shimmerLoop.start();
    d1.start();
    d2.start();
    d3.start();

    return () => {
      shimmerLoop.stop();
      d1.stop();
      d2.stop();
      d3.stop();
    };
  }, [reducedMotion, shimmerAnim, dot1, dot2, dot3]);

  const textOpacity = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 1],
  });

  const barOpacity = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.22, 0.52],
  });

  return (
    <View style={styles.container}>
      <View style={styles.statusRow}>
        <Animated.Text
          style={[
            styles.statusText,
            { color: colors.primary, opacity: textOpacity },
          ]}
        >
          {statusText}
        </Animated.Text>
        <View style={styles.dotsRow}>
          <Animated.View style={[styles.dot, { backgroundColor: colors.primary, opacity: dot1 }]} />
          <Animated.View style={[styles.dot, { backgroundColor: colors.primary, opacity: dot2 }]} />
          <Animated.View style={[styles.dot, { backgroundColor: colors.primary, opacity: dot3 }]} />
        </View>
      </View>

      {/* Shimmering placeholder lines */}
      <View style={styles.skeletonGroup}>
        <Animated.View
          style={[
            styles.skeletonLine,
            { width: '86%', backgroundColor: colors.border, opacity: barOpacity },
          ]}
        />
        <Animated.View
          style={[
            styles.skeletonLine,
            { width: '64%', backgroundColor: colors.border, opacity: barOpacity },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: spacing[1],
    gap: 8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusText: {
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  dot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.5,
  },
  skeletonGroup: {
    gap: 6,
    paddingRight: spacing[4],
  },
  skeletonLine: {
    height: 8,
    borderRadius: radius.full,
  },
});
