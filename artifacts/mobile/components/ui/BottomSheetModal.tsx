import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Modal,
  View,
  Pressable,
  Animated,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  Dimensions,
  StyleProp,
  ViewStyle,
  Keyboard,
  LayoutChangeEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { motion } from "@/constants/motion";

export interface UseBottomSheetAnimationOptions {
  visible: boolean;
  onClose: () => void;
  onShow?: () => void;
  onDismiss?: () => void;
  initialHeight?: number;
  durationIn?: number;
  durationOut?: number;
  backdropDurationIn?: number;
  backdropDurationOut?: number;
}

export function useBottomSheetAnimation({
  visible,
  onClose,
  onShow,
  onDismiss,
  initialHeight,
  durationIn = 260,
  durationOut = 220,
  backdropDurationIn = 220,
  backdropDurationOut = 180,
}: UseBottomSheetAnimationOptions) {
  const screenHeight = Dimensions.get("window").height;
  const sheetHeightRef = useRef<number>(initialHeight ?? 0);
  const [mounted, setMounted] = useState(visible);
  const [isClosing, setIsClosing] = useState(false);
  const isClosingRef = useRef(false);

  // Store callbacks in mutable refs so changing function references on re-renders
  // (e.g. typing in text inputs) never trigger or restart animations.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const onShowRef = useRef(onShow);
  onShowRef.current = onShow;

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  // Track the previous visible state to execute animations ONLY on state transitions (false <-> true)
  const prevVisibleRef = useRef<boolean>(false);

  const backdropAnim = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const slideAnim = useRef(
    new Animated.Value(visible ? 0 : (initialHeight ?? screenHeight))
  ).current;

  const handleDismiss = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    setIsClosing(true);
    Keyboard.dismiss();

    const exitDistance =
      sheetHeightRef.current > 0 ? sheetHeightRef.current + 60 : screenHeight;

    Animated.parallel([
      Animated.timing(backdropAnim, {
        toValue: 0,
        duration: backdropDurationOut,
        easing: motion.easingDecelerate,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: exitDistance,
        duration: durationOut,
        easing: motion.easingDecelerate,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) {
        setMounted(false);
        isClosingRef.current = false;
        setIsClosing(false);
        prevVisibleRef.current = false;
        onCloseRef.current?.();
        onDismissRef.current?.();
      }
    });
  }, [
    backdropAnim,
    slideAnim,
    screenHeight,
    backdropDurationOut,
    durationOut,
  ]);

  useEffect(() => {
    const wasVisible = prevVisibleRef.current;
    prevVisibleRef.current = visible;

    if (visible && !wasVisible) {
      // Transition: false -> true (OPENING)
      if (isClosingRef.current) {
        backdropAnim.stopAnimation();
        slideAnim.stopAnimation();
        isClosingRef.current = false;
        setIsClosing(false);
      }
      setMounted(true);

      const startY =
        sheetHeightRef.current > 0 ? sheetHeightRef.current + 60 : screenHeight;
      slideAnim.setValue(startY);
      backdropAnim.setValue(0);

      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: backdropDurationIn,
          easing: motion.easingDecelerate,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: durationIn,
          easing: motion.easingDecelerate,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          onShowRef.current?.();
        }
      });
    } else if (!visible && wasVisible) {
      // Transition: true -> false (CLOSING from external prop change)
      if (!isClosingRef.current) {
        isClosingRef.current = true;
        setIsClosing(true);
        Keyboard.dismiss();

        const exitDistance =
          sheetHeightRef.current > 0 ? sheetHeightRef.current + 60 : screenHeight;

        Animated.parallel([
          Animated.timing(backdropAnim, {
            toValue: 0,
            duration: backdropDurationOut,
            easing: motion.easingDecelerate,
            useNativeDriver: true,
          }),
          Animated.timing(slideAnim, {
            toValue: exitDistance,
            duration: durationOut,
            easing: motion.easingDecelerate,
            useNativeDriver: true,
          }),
        ]).start(({ finished }) => {
          if (finished) {
            setMounted(false);
            isClosingRef.current = false;
            setIsClosing(false);
            onDismissRef.current?.();
          }
        });
      }
    }
    // Note: If visible === true and wasVisible === true (e.g. typing in inputs causing re-renders),
    // nothing runs! The modal remains mounted and in place with zero flicker.
  }, [
    visible,
    backdropAnim,
    slideAnim,
    screenHeight,
    durationIn,
    durationOut,
    backdropDurationIn,
    backdropDurationOut,
  ]);

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 0) {
      sheetHeightRef.current = h;
    }
  }, []);

  return {
    mounted,
    isClosing,
    backdropAnim,
    slideAnim,
    handleDismiss,
    handleLayout,
  };
}

export interface BottomSheetModalProps {
  visible: boolean;
  onClose: () => void;
  onShow?: () => void;
  onDismiss?: () => void;
  statusBarTranslucent?: boolean;
  backdropColor?: string;
  sheetStyle?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  avoidKeyboard?: boolean;
  keyboardVerticalOffset?: number;
  children: React.ReactNode;
  overlays?: React.ReactNode;
  testID?: string;
  durationIn?: number;
  durationOut?: number;
  backdropDurationIn?: number;
  backdropDurationOut?: number;
  initialHeight?: number;
  safeAreaBottom?: boolean;
}

export function BottomSheetModal({
  visible,
  onClose,
  onShow,
  onDismiss,
  statusBarTranslucent = true,
  backdropColor = "rgba(0, 0, 0, 0.5)",
  sheetStyle,
  containerStyle,
  avoidKeyboard = false,
  keyboardVerticalOffset,
  children,
  overlays,
  testID,
  durationIn = 260,
  durationOut = 220,
  backdropDurationIn = 220,
  backdropDurationOut = 180,
  initialHeight,
  safeAreaBottom = true,
}: BottomSheetModalProps) {
  const insets = useSafeAreaInsets();
  const flattened = StyleSheet.flatten(sheetStyle) || {};
  const hasPaddingBottom = typeof flattened.paddingBottom === "number";
  const adaptivePadding =
    safeAreaBottom && insets.bottom > 0
      ? {
          paddingBottom: Math.max(
            hasPaddingBottom ? (flattened.paddingBottom as number) : 0,
            insets.bottom + (Platform.OS === "android" ? 12 : 8)
          ),
        }
      : null;

  const {
    mounted,
    isClosing,
    backdropAnim,
    slideAnim,
    handleDismiss,
    handleLayout,
  } = useBottomSheetAnimation({
    visible,
    onClose,
    onShow,
    onDismiss,
    durationIn,
    durationOut,
    backdropDurationIn,
    backdropDurationOut,
    initialHeight,
  });

  const Container = avoidKeyboard ? KeyboardAvoidingView : View;
  const containerProps = avoidKeyboard
    ? {
        behavior: Platform.OS === "ios" ? ("padding" as const) : ("height" as const),
        keyboardVerticalOffset,
      }
    : {};

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent={statusBarTranslucent}
      navigationBarTranslucent
      onRequestClose={handleDismiss}
      testID={testID}
    >
      {/* 1. Backdrop overlay */}
      <Animated.View
        pointerEvents={isClosing ? "none" : "auto"}
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: backdropColor,
            opacity: backdropAnim,
          },
        ]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleDismiss}
          accessibilityRole="button"
          accessibilityLabel="Dismiss modal backdrop"
        />
      </Animated.View>

      {/* 2. Container (KeyboardAvoidingView or View) */}
      <Container
        {...containerProps}
        pointerEvents="box-none"
        style={[styles.container, containerStyle]}
      >
        {/* 3. Sliding Sheet Card */}
        <Animated.View
          onLayout={handleLayout}
          pointerEvents={isClosing ? "none" : "auto"}
          style={[
            styles.sheet,
            sheetStyle,
            adaptivePadding,
            {
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {children}
        </Animated.View>
      </Container>
      {overlays}
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    width: "100%",
  },
});
