import React, { useEffect } from "react";
import { View, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, RadialGradient, Stop, Rect } from "react-native-svg";
import Animated, {
  useSharedValue,
  withTiming,
  withRepeat,
  useAnimatedStyle,
  Easing,
  useReducedMotion,
} from "react-native-reanimated";
import { type LucideIcon } from "lucide-react-native";
import {
  absolute,
  center,
  row,
  T,
  Tap,
  useT,
  Theme,
  light,
  night,
} from "../ui";

const day = {
  ...light,
  bg: "#fbf7f6",
  ink: "#1a171e",
  muted: "#6c646f",
  green: "#14795f",
  button: "#1a191c",
  soft: "#f2edf2",
  line: "#e8e3e9",
  card: "#fff",
};
const dusk = {
  ...night,
  bg: "#0B0D0C",
  ink: "#effbf6",
  muted: "#a9b2ad",
  green: "#8ae2bb",
  soft: "#1B211E",
  line: "#272F2B",
  card: "#141816",
};
export function ChatTheme({ children }: { children: React.ReactNode }) {
  const t = useT();
  return (
    <Theme.Provider value={t.dark ? dusk : day}>{children}</Theme.Provider>
  );
}
export const glaze = (dark: boolean): ViewStyle => ({
  backgroundColor: dark ? "#161d19cc" : "#ffffffb8",
  borderColor: dark ? "#ffffff1a" : "#ffffffe0",
  borderWidth: 1,
  boxShadow: dark
    ? "0 4px 14px #00000040, 0 1px 2px #00000030"
    : "0 3px 10px #2b1f2912, 0 1px 2px #2b1f290c",
});
export const card = (dark: boolean): ViewStyle => ({
  borderRadius: 26,
  paddingHorizontal: 20,
  paddingVertical: 18,
  backgroundColor: dark ? "#121714e6" : "#fffffff5",
  borderWidth: 1,
  borderColor: dark ? "#ffffff18" : "#ffffff",
  boxShadow: dark
    ? "0 10px 28px #00000048, 0 2px 6px #0000002c"
    : "0 8px 22px #4a364310, 0 2px 5px #4a364308",
});
export function IconButton({
  icon: Icon,
  label,
  onPress,
  size = 42,
  disabled,
  primary = false,
  ghost = false,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  size?: number;
  disabled?: boolean;
  primary?: boolean;
  ghost?: boolean;
}) {
  const t = useT();
  return (
    <Tap
      disabled={disabled}
      label={label}
      onPress={onPress}
      style={[
        center,
        !ghost && glaze(t.dark),
        { width: size, height: size, borderRadius: size / 2 },
        primary && {
          backgroundColor: disabled
            ? t.dark
              ? "#ffffff12"
              : "#4324360a"
            : t.ink,
          borderWidth: 0,
          boxShadow: "none",
        },
      ]}
    >
      <Icon
        color={
          disabled ? (t.dark ? "#8e8592" : "#bcb0b8") : primary ? t.bg : t.ink
        }
        size={size >= 40 ? 20 : 17}
        strokeWidth={1.9}
      />
    </Tap>
  );
}
export function ChatRow({
  title,
  detail,
  Icon,
  action,
}: {
  title: string;
  detail?: string;
  Icon: LucideIcon;
  action: () => void;
}) {
  const t = useT();
  return (
    <Tap
      label={title}
      onPress={action}
      style={[row, { gap: 13, minHeight: 48 }]}
    >
      <View
        style={[
          center,
          { width: 40, height: 40, borderRadius: 20, backgroundColor: t.soft },
        ]}
      >
        <Icon color={t.ink} size={19} />
      </View>
      <View style={{ flex: 1 }}>
        <T size={16} weight="Bold">
          {title}
        </T>
        {!!detail && (
          <T color={t.muted} size={13}>
            {detail}
          </T>
        )}
      </View>
    </Tap>
  );
}
export function Atmosphere({
  active,
  listening,
}: {
  active: boolean;
  listening: boolean;
}) {
  const t = useT(),
    reduce = useReducedMotion(),
    pulse = useSharedValue(0),
    wash = "wash" + React.useId().replace(/[^a-z0-9]/gi, "");
  useEffect(() => {
    if (!reduce)
      pulse.set(
        withRepeat(
          withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
          -1,
          true,
        ),
      );
  }, []);
  const movement = useAnimatedStyle(() => ({
    transform: [
      { translateX: (pulse.get() - 0.5) * 27 },
      { scale: 1 + pulse.get() * 0.08 },
    ],
  }));
  const spots: [number, number, number, number, string, number][] = t.dark
    ? [
        [84, 10, 76, 36, "#B8F36B", 0.16],
        [72, 22, 68, 32, "#1C6B4D", 0.28],
        [-6, 54, 78, 44, "#124834", 0.26],
        [46, 98, 86, 26, "#9EE854", 0.14],
        [86, 90, 68, 24, "#1C6B4D", 0.22],
      ]
    : [
        [97, 7, 71, 32, "#ffd5ae", 0.46],
        [-12, 62, 79, 42, "#c9c1ff", 0.31],
        [87, 55, 76, 31, "#e3c8fd", 0.17],
        [12, 103, 78, 18, "#aa8afc", 0.69],
        [92, 102, 76, 19, "#ff998d", 0.63],
        [53, 100, 42, 15, "#f6a5f6", 0.33],
      ];
  if (active)
    spots.push(
      t.dark
        ? [24, 6, 76, 30, "#B8F36B", 0.2]
        : [16, 1, 75, 27, "#ff8c75", 0.72],
      t.dark
        ? [82, 10, 74, 30, "#1C6B4D", 0.3]
        : [92, 4, 71, 29, "#b780ff", 0.65],
    );
  if (listening)
    spots.push(
      t.dark
        ? [35, 98, 44, 16, "#B8F36B", 0.24]
        : [32, 100, 30, 10, "#45bdff", 0.85],
      t.dark
        ? [68, 98, 42, 16, "#1C6B4D", 0.36]
        : [65, 99, 30, 9, "#9c6bff", 0.8],
    );
  return (
    <View pointerEvents="none" style={absolute}>
      <LinearGradient
        colors={
          t.dark
            ? ["#0B0D0C", "#070A08", "#050706"]
            : ["#fff3e7", "#f7eff4", "#fcf2f3"]
        }
        locations={t.dark ? [0, 0.5, 1] : undefined}
        style={absolute}
      />
      <Animated.View style={[absolute, { left: -15, right: -15 }, movement]}>
        <Svg
          height="100%"
          width="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <Defs>
            {spots.map(([x, y, rx, ry, col, a], i) => (
              <RadialGradient
                key={i}
                id={wash + i}
                cx={x}
                cy={y}
                rx={rx}
                ry={ry}
                gradientUnits="userSpaceOnUse"
              >
                <Stop
                  offset="0"
                  stopColor={col}
                  stopOpacity={a * (t.dark ? 0.37 : 1)}
                />
                <Stop offset="1" stopColor={col} stopOpacity={0} />
              </RadialGradient>
            ))}
          </Defs>
          {spots.map((_, i) => (
            <Rect
              key={i}
              width={100}
              height={100}
              fill={"url(#" + wash + i + ")"}
            />
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
}
export function SoundBar({ i }: { i: number }) {
  const v = useSharedValue(0.2),
    reduce = useReducedMotion(),
    t = useT();
  useEffect(() => {
    if (!reduce)
      v.set(withRepeat(withTiming(1, { duration: 180 + i * 63 }), -1, true));
  }, []);
  const motion = useAnimatedStyle(() => ({ transform: [{ scaleY: v.get() }] }));
  return (
    <Animated.View
      style={[
        {
          backgroundColor: t.ink,
          borderRadius: 4,
          width: 2.5,
          height: [11, 19, 15, 20, 12][i],
        },
        motion,
      ]}
    />
  );
}
