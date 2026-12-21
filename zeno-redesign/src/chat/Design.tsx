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
  bg: "#241f29",
  ink: "#fff9ff",
  muted: "#c6bccb",
  green: "#8ae2bb",
  soft: "#37303f",
  line: "#453e50",
  card: "#302a38",
};
export function ChatTheme({ children }: { children: React.ReactNode }) {
  const t = useT();
  return (
    <Theme.Provider value={t.dark ? dusk : day}>{children}</Theme.Provider>
  );
}
export const glaze = (dark: boolean): ViewStyle => ({
  backgroundColor: dark ? "#463d4dba" : "#ffffffa3",
  borderColor: dark ? "#ffffff14" : "#ffffffcd",
  borderWidth: 0.85,
  boxShadow: "0 3px 8px #5335450b, 0 1px 2px #4a36430b",
});
export const card = (dark: boolean): ViewStyle => ({
  borderRadius: 24,
  paddingHorizontal: 18,
  paddingVertical: 16,
  backgroundColor: dark ? "#302938eb" : "#fffffff0",
  borderWidth: 1,
  borderColor: dark ? "#ffffff12" : "#ffffff",
  boxShadow: "0 5px 15px #6c45550b",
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
  const spots: [number, number, number, number, string, number][] = [
    [97, 7, 71, 32, "#ffd5ae", 0.46],
    [-12, 62, 79, 42, "#c9c1ff", 0.31],
    [87, 55, 76, 31, "#e3c8fd", 0.17],
    [12, 103, 78, 18, "#aa8afc", 0.69],
    [92, 102, 76, 19, "#ff998d", 0.63],
    [53, 100, 42, 15, "#f6a5f6", 0.33],
  ];
  if (active)
    spots.push(
      [16, 1, 75, 27, "#ff8c75", 0.72],
      [92, 4, 71, 29, "#b780ff", 0.65],
    );
  if (listening)
    spots.push(
      [32, 100, 30, 10, "#45bdff", 0.85],
      [65, 99, 30, 9, "#9c6bff", 0.8],
    );
  return (
    <View pointerEvents="none" style={absolute}>
      <LinearGradient
        colors={
          t.dark
            ? ["#342838", "#211f32", "#332736"]
            : ["#fff3e7", "#f7eff4", "#fcf2f3"]
        }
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
