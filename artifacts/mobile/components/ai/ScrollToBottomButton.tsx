import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { haptics } from "@/utils/haptics";

interface ScrollToBottomButtonProps {
  visible: boolean;
  reducedMotion?: boolean;
  onPress: () => void;
}

export const ScrollToBottomButton: React.FC<ScrollToBottomButtonProps> =
  React.memo(({ visible, reducedMotion = false, onPress }) => {
    const colors = useColors();
    const isDark = colors.isDark;
    const opacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
    const scale = useRef(new Animated.Value(visible ? 1 : 0.95)).current;

    useEffect(() => {
      if (reducedMotion) {
        opacity.setValue(visible ? 1 : 0);
        scale.setValue(visible ? 1 : 0.95);
        return;
      }

      if (visible) {
        const anim = Animated.parallel([
          Animated.timing(opacity, {
            toValue: 1,
            duration: 165,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(scale, {
            toValue: 1,
            duration: 165,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]);
        anim.start();
        return () => anim.stop();
      } else {
        const anim = Animated.timing(opacity, {
          toValue: 0,
          duration: 135,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        });
        anim.start(() => {
          scale.setValue(0.95);
        });
        return () => anim.stop();
      }
    }, [visible, reducedMotion, opacity, scale]);

    return (
      <Animated.View
        pointerEvents={visible ? "auto" : "none"}
        needsOffscreenAlphaCompositing
        style={[
          styles.anchor,
          {
            opacity,
            transform: [{ scale }],
          },
        ]}
      >
        <View
          style={[
            styles.circle,
            {
              backgroundColor: isDark ? colors.surfaceElevated : "#FFFFFF",
              borderColor: colors.border,
            },
          ]}
        >
          <Pressable
            onPress={() => {
              void haptics.selection();
              onPress();
            }}
            android_ripple={null}
            accessibilityRole="button"
            accessibilityLabel="Scroll to latest message"
            hitSlop={6}
            style={({ pressed }) => [
              styles.pressableFill,
              pressed && {
                backgroundColor: isDark
                  ? "rgba(255,255,255,0.08)"
                  : "rgba(15,30,54,0.06)",
              },
            ]}
          >
            <Feather name="arrow-down" size={18} color={colors.fg} />
          </Pressable>
        </View>
      </Animated.View>
    );
  });

const styles = StyleSheet.create({
  anchor: {
    position: "absolute",
    bottom: 14,
    alignSelf: "center",
    zIndex: 20,
  },
  circle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    overflow: "hidden",
    boxShadow: "0px 4px 12px rgba(0, 0, 0, 0.14)",
  },
  pressableFill: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
});
