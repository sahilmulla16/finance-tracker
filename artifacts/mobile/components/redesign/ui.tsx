import React, { createContext, useContext, useEffect } from "react";
import {
  View,
  Text,
  Platform,
  Pressable,
  StyleSheet,
  ViewStyle,
  StyleProp,
  TextProps,
  Image,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  withDelay,
  withRepeat,
  Easing,
  useReducedMotion,
} from "react-native-reanimated";
import { feel, Feeling, useVoice } from "./Feedback";
export { Pet as Buddy } from "./Pet";
import { Volume2, VolumeX } from "lucide-react-native";
import { ArrowRight, Check } from "lucide-react-native";
export const light = {
  dark: false,
  ink: "#0c2424",
  muted: "#556569",
  green: "#027c60",
  button: "#074d40",
  buttonText: "#ffffff",
  bg: "#fcfefc",
  card: "#ffffff",
  soft: "#edf7f3",
  accent: "#caf5e3",
  line: "#dfe8e4",
  danger: "#b84035",
};
export const night = {
  dark: true,
  ink: "#effbf6",
  muted: "#acc2bd",
  green: "#78e6bb",
  button: "#95f1c9",
  buttonText: "#082b22",
  bg: "#0c191a",
  card: "#142628",
  soft: "#1c3534",
  accent: "#1e4a40",
  line: "#2b4141",
  danger: "#ffada1",
};
export const Theme = createContext(light),
  useT = () => useContext(Theme);
export const row: ViewStyle = { flexDirection: "row", alignItems: "center" };
export const center: ViewStyle = {
  alignItems: "center",
  justifyContent: "center",
};
export const absolute = StyleSheet.absoluteFillObject;
export const web = Platform.OS === "web";
export const fonts = {
  Book: require("@expo-google-fonts/dm-sans/500Medium/DMSans_500Medium.ttf"),
  Bold: require("@expo-google-fonts/dm-sans/700Bold/DMSans_700Bold.ttf"),
  Heavy: require("@expo-google-fonts/dm-sans/800ExtraBold/DMSans_800ExtraBold.ttf"),
  Black: require("@expo-google-fonts/dm-sans/900Black/DMSans_900Black.ttf"),
};
export function T({
  size = 16,
  weight = "Book",
  color,
  align,
  style,
  ...props
}: TextProps & {
  size?: number;
  weight?: keyof typeof fonts;
  color?: string;
  align?: "left" | "center" | "right";
}) {
  let t = useT();
  return (
    <Text
      {...props}
      style={[
        {
          fontFamily: weight,
          fontSize: size,
          color: color || t.ink,
          letterSpacing: size > 26 ? -size * 0.046 : -size * 0.016,
          textAlign: align,
          lineHeight: Math.ceil(size * (size > 26 ? 1.1 : 1.38)),
        },
        style,
      ]}
    />
  );
}
type TapProps = {
  children: React.ReactNode;
  onPress: () => void;
  label?: string;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  selected?: boolean;
  testID?: string;
  feeling?: Feeling;
};
export function Tap({
  children,
  onPress,
  label,
  style,
  disabled,
  selected,
  testID,
  feeling = "tick",
}: TapProps) {
  const scale = useSharedValue(1),
    a = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole={selected === undefined ? "button" : "radio"}
      accessibilityState={{ disabled, checked: selected }}
      testID={testID}
      disabled={disabled}
      onPressIn={() => scale.set(withTiming(0.965, { duration: 100 }))}
      onPressOut={() =>
        scale.set(withSpring(1, { damping: 16, stiffness: 360 }))
      }
      onPress={() => {
        feel(feeling);
        onPress();
      }}
      style={({ hovered }: { hovered?: boolean; pressed: boolean }) => ({
        opacity: hovered && !disabled ? 0.88 : 1,
      })}
    >
      <Animated.View style={[style, a]}>{children}</Animated.View>
    </Pressable>
  );
}
export function Button({
  title,
  onPress,
  disabled = false,
  arrow = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  arrow?: boolean;
}) {
  let t = useT();
  return (
    <Tap
      label={title}
      feeling={
        title === "Launch Zeno" || title === "Save expense" ? "success" : "tap"
      }
      onPress={onPress}
      disabled={disabled}
      style={[
        row,
        center,
        {
          height: 58,
          borderRadius: 30,
          gap: 12,
          backgroundColor: disabled ? t.line : t.button,
          boxShadow: disabled || t.dark ? undefined : "0px 6px 14px #005a4121",
        },
      ]}
    >
      <T weight="Heavy" size={17} color={disabled ? t.muted : t.buttonText}>
        {title}
      </T>
      {arrow && (
        <ArrowRight
          size={21}
          strokeWidth={2.4}
          color={disabled ? t.muted : t.buttonText}
        />
      )}
    </Tap>
  );
}
export function Enter({
  children,
  delay = 0,
  style,
  direction = 0,
}: {
  children: React.ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  direction?: number;
}) {
  const reduce = useReducedMotion(),
    v = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    v.set(
      withDelay(
        delay,
        withTiming(1, {
          duration: direction ? 245 : 310,
          easing: Easing.out(Easing.cubic),
        }),
      ),
    );
  }, []);
  const a = useAnimatedStyle(() => ({
    opacity: v.get(),
    transform: [
      { translateY: direction ? 0 : 13 * (1 - v.get()) },
      { translateX: direction * 30 * (1 - v.get()) },
    ],
  }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <View style={[row, { gap: 8 }]}>
      <Image
        source={require("@/assets/redesign/logo.png")}
        style={{ width: size, height: size, borderRadius: size * 0.25 }}
      />
      <T
        size={size * 0.85}
        weight="Black"
        style={{ letterSpacing: -size * 0.05 }}
      >
        Zeno
      </T>
    </View>
  );
}
export function Float({
  children,
  range = 6,
  ms = 1900,
  style,
}: {
  children: React.ReactNode;
  range?: number;
  ms?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const f = useSharedValue(0),
    reduce = useReducedMotion();
  useEffect(() => {
    if (!reduce)
      f.set(
        withRepeat(
          withTiming(1, { duration: ms, easing: Easing.inOut(Easing.sin) }),
          -1,
          true,
        ),
      );
  }, [reduce]);
  const a = useAnimatedStyle(() => ({
    transform: [
      { translateY: range * (1 - 2 * f.get()) },
      { rotate: (f.get() - 0.5) * 3 + "deg" },
    ],
  }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}
export function VoiceToggle() {
  const { toggle, muted } = useVoice(),
    t = useT(),
    Icon = muted ? VolumeX : Volume2;
  return (
    <Tap
      label={muted ? "Unmute Zeno" : "Mute Zeno"}
      onPress={toggle}
      style={[center, { width: 44, height: 44, borderRadius: 22 }]}
    >
      <Icon size={20} color={t.ink} />
    </Tap>
  );
}
function Word({ text, delay }: { text: string; delay: number }) {
  const reduced = useReducedMotion(),
    v = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced)
      v.set(
        withDelay(
          delay,
          withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) }),
        ),
      );
  }, []);
  const a = useAnimatedStyle(() => ({ opacity: v.get() }));
  return <Animated.Text style={a}>{text}</Animated.Text>;
}
export function Reveal({
  children,
  delay = 60,
  pace = 50,
  ...props
}: Omit<React.ComponentProps<typeof T>, "children"> & {
  children: string;
  delay?: number;
  pace?: number;
}) {
  const words = children.match(/\S+\s*/g) ?? [];
  const gap = Math.min(pace, 260 / Math.max(1, words.length));
  return (
    <T accessibilityLabel={children} {...props}>
      {words.map((part, i) => (
        <Word key={i} text={part} delay={delay + i * gap} />
      ))}
    </T>
  );
}
export function Radio({ active }: { active: boolean }) {
  const t = useT();
  return (
    <View
      style={[
        center,
        {
          width: 23,
          height: 23,
          borderRadius: 12,
          borderWidth: active ? 0 : 1.6,
          borderColor: t.dark ? "#68837a" : "#c9d5d1",
          backgroundColor: active ? t.green : "transparent",
        },
      ]}
    >
      {active && <Check size={15} strokeWidth={3.5} color={t.bg} />}
    </View>
  );
}
