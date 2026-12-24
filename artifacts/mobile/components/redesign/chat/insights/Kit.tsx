import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, {
  Circle,
  Path,
  Defs,
  LinearGradient as Gradient,
  Stop,
} from "react-native-svg";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  useReducedMotion,
  Easing,
  withDelay,
} from "react-native-reanimated";
import {
  ChevronRight,
  Utensils,
  ShoppingCart,
  Car,
  ShoppingBag,
  Clapperboard,
  Check,
  type LucideIcon,
} from "lucide-react-native";
import { T, Tap, row, center, useT, Enter, absolute } from "../../ui";
import { cash, palette, Entry, names, wallets, sum } from "./wallet";
export const icons = [Utensils, ShoppingCart, Car, ShoppingBag, Clapperboard];
export const between = [
  row,
  { justifyContent: "space-between" as const, gap: 8 },
];
export function Badge({
  i = 0,
  Icon = icons[i % 5],
  size = 35,
}: {
  i?: number;
  Icon?: LucideIcon;
  size?: number;
}) {
  return (
    <LinearGradient
      colors={[palette[i % 6], palette[i % 6] + "c9"]}
      style={[
        center,
        {
          width: size,
          height: size,
          borderRadius: size,
          borderWidth: 2,
          borderColor: "#ffffff55",
          boxShadow: "0 2px 6px " + palette[i % 6] + "24",
        },
      ]}
    >
      <Icon size={size * 0.49} strokeWidth={2} color="white" />
    </LinearGradient>
  );
}
export function Note({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "center" | "left";
}) {
  return (
    <T size={13} align={align} color={useT().muted}>
      {children}
    </T>
  );
}
export function Hero({
  value,
  label,
  color,
}: {
  value: string;
  label?: string;
  color?: string;
}) {
  return (
    <View style={{ alignItems: "center", gap: 3 }}>
      <Enter key={value}>
        <T
          size={value.length > 10 ? 29 : 35}
          weight="Heavy"
          color={color}
          align="center"
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          {value}
        </T>
      </Enter>
      {label && <Note align="center">{label}</Note>}
    </View>
  );
}
export function Pair({
  name,
  value,
  emphasis = false,
  color,
}: {
  name: string;
  value: string;
  emphasis?: boolean;
  color?: string;
}) {
  const t = useT();
  return (
    <View style={[...between, { minHeight: 29 }]}>
      <T
        style={{ flexShrink: 1 }}
        size={14}
        color={emphasis ? t.ink : t.muted}
        weight={emphasis ? "Bold" : "Book"}
      >
        {name}
      </T>
      <T size={14} color={color} weight="Bold">
        {value}
      </T>
    </View>
  );
}
export function Tabs({
  labels,
  index,
  select,
}: {
  labels: string[];
  index: number;
  select: (i: number) => void;
}) {
  const t = useT();
  return (
    <View
      style={[row, { borderRadius: 22, padding: 3, backgroundColor: t.soft }]}
    >
      {labels.map((l, i) => (
        <View key={l} style={{ flex: 1 }}>
          <Tap
            label={l}
            selected={index === i}
            onPress={() => select(i)}
            style={[
              center,
              {
                minHeight: 34,
                borderRadius: 22,
                backgroundColor: index === i ? t.card : "transparent",
                boxShadow: index === i ? "0 2px 5px #20113312" : "none",
              },
            ]}
          >
            <T
              size={13}
              color={index === i ? t.ink : t.muted}
              weight={index === i ? "Bold" : "Book"}
              adjustsFontSizeToFit
              numberOfLines={1}
            >
              {l}
            </T>
          </Tap>
        </View>
      ))}
    </View>
  );
}
export function Item({
  title,
  detail,
  value,
  icon,
  action,
  selected,
  label,
  extra,
}: {
  title: string;
  detail?: string;
  value?: string;
  icon?: React.ReactNode;
  action?: () => void;
  selected?: boolean;
  label?: string;
  extra?: string;
}) {
  const t = useT(),
    [show, toggle] = useState(false);
  const content = (
    <View
      style={{
        borderTopWidth: 0.6,
        borderColor: t.line,
        paddingVertical: 10,
        gap: 8,
      }}
    >
      <View style={[row, { gap: 9 }]}>
        {icon}
        <View style={{ flex: 1 }}>
          <T weight="Bold" size={14.5}>
            {title}
          </T>
          {!!detail && <Note>{detail}</Note>}
        </View>
        {!!value && (
          <T weight="Bold" size={14.5}>
            {value}
          </T>
        )}
        {selected !== undefined ? (
          <View
            style={[
              center,
              {
                borderRadius: 11,
                width: 20,
                height: 20,
                backgroundColor: selected ? t.green : t.soft,
              },
            ]}
          >
            {selected && <Check size={13} color={t.card} />}
          </View>
        ) : action || extra ? (
          <ChevronRight
            size={15}
            color={t.muted}
            style={{ transform: [{ rotate: show ? "90deg" : "0deg" }] }}
          />
        ) : null}
      </View>
      {!!extra && show && (
        <Enter
          style={{ backgroundColor: t.soft, borderRadius: 12, padding: 10 }}
        >
          <Note>{extra}</Note>
        </Enter>
      )}
    </View>
  );
  return action || extra ? (
    <Tap label={label ?? title} onPress={action ?? (() => toggle(!show))}>
      {content}
    </Tap>
  ) : (
    content
  );
}
export function Entries({
  list,
  rank = false,
}: {
  list: Entry[];
  rank?: boolean;
}) {
  const [all, expand] = useState(false),
    t = useT();
  return (
    <View>
      {list.slice(0, all ? undefined : 4).map((e, i) => (
        <Item
          key={e.id}
          title={e.merchant}
          label={"Open " + e.merchant + " · Dec " + e.day}
          value={cash(e.amount)}
          icon={
            <View style={[row, { gap: 7 }]}>
              {rank && (
                <T size={12} weight="Bold" color={t.muted}>
                  {i + 1}
                </T>
              )}
              <Badge i={e.cat} />
            </View>
          }
          detail={names[e.cat] + " · Dec " + e.day}
          extra={
            wallets[e.account] +
            " · " +
            (e.hour % 12 || 12) +
            (e.hour >= 12 ? " PM" : " AM") +
            " · " +
            (e.account === 2 ? "Cash payment" : "UPI payment")
          }
        />
      ))}
      {list.length > 4 && (
        <Tap
          onPress={() => expand(!all)}
          label={all ? "Show less" : "Show all transactions"}
          style={[
            center,
            { minHeight: 40, backgroundColor: t.soft, borderRadius: 22 },
          ]}
        >
          <T size={13} weight="Bold">
            {all ? "Show less" : "Show all " + list.length + " transactions"}
          </T>
        </Tap>
      )}
    </View>
  );
}
function useRise(delay = 0) {
  const reduced = useReducedMotion(),
    v = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced)
      v.set(
        withDelay(
          delay,
          withTiming(1, { duration: 485, easing: Easing.out(Easing.cubic) }),
        ),
      );
  }, [reduced]);
  return v;
}
export function Meter({
  fraction,
  color = palette[1],
  height = 10,
}: {
  fraction: number;
  color?: string;
  height?: number;
}) {
  const t = useT(),
    reduce = useReducedMotion(),
    v = useSharedValue(reduce ? fraction : 0);
  useEffect(
    () =>
      v.set(
        withTiming(Math.max(0, Math.min(fraction, 1)), {
          duration: 430,
          easing: Easing.out(Easing.cubic),
        }),
      ),
    [fraction],
  );
  const a = useAnimatedStyle(() => ({ transform: [{ scaleX: v.get() }] }));
  return (
    <View
      style={{
        backgroundColor: t.soft,
        height,
        borderRadius: 18,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={[
          absolute,
          {
            transformOrigin: "left center",
            backgroundColor: color,
            borderRadius: height,
          },
          a,
        ]}
      />
    </View>
  );
}
function Column({
  n,
  active,
  label,
  color,
  i,
  action,
}: {
  n: number;
  active: boolean;
  label: string;
  color: string;
  i: number;
  action: () => void;
}) {
  const progress = useRise(i * 36),
    a = useAnimatedStyle(() => ({ transform: [{ scaleY: progress.get() }] })),
    t = useT();
  return (
    <View style={{ flex: 1 }}>
      <Tap
        onPress={action}
        selected={active}
        label={label}
        style={{ alignItems: "center", gap: 5 }}
      >
        <View
          style={{
            height: 85,
            width: "70%",
            justifyContent: "flex-end",
            maxWidth: 42,
          }}
        >
          <Animated.View
            style={[
              {
                height: Math.max(5, 85 * n),
                backgroundColor: color,
                borderRadius: 10,
                transformOrigin: "bottom center",
                opacity: active ? 1 : 0.22,
              },
              a,
            ]}
          />
        </View>
        <T
          size={12}
          weight={active ? "Bold" : "Book"}
          color={active ? t.ink : t.muted}
        >
          {label}
        </T>
      </Tap>
    </View>
  );
}
export function Bars({
  labels,
  values,
  active,
  select,
  color = palette[0],
}: {
  labels: string[];
  values: number[];
  active: number;
  select: (n: number) => void;
  color?: string;
}) {
  return (
    <View style={row}>
      {labels.map((l, i) => (
        <Column
          key={l}
          i={i}
          n={values[i] / Math.max(...values, 1)}
          label={l}
          active={active === i}
          action={() => select(i)}
          color={color}
        />
      ))}
    </View>
  );
}
export function Ring({
  values,
  index = 0,
  colors = palette,
  children,
  size = 154,
  next,
}: {
  values: number[];
  index?: number;
  colors?: string[];
  children: React.ReactNode;
  size?: number;
  next?: () => void;
}) {
  const t = useT(),
    v = useRise(),
    a = useAnimatedStyle(() => ({
      transform: [
        { rotate: (v.get() - 1) * 48 + "deg" },
        { scale: 0.82 + 0.18 * v.get() },
      ],
    }));
  const r = size / 2 - 12,
    length = 2 * Math.PI * r;
  const body = (
    <View style={[center, { width: size, height: size }]}>
      <Animated.View style={[absolute, a]}>
        <Svg width={size} height={size}>
          {values.map((n, i) => {
            const arc = (length * n) / sum(values),
              gap = Math.min(15, arc * 0.68),
              deg = (360 * sum(values.slice(0, i))) / sum(values) - 90;
            return n > 0 ? (
              <Circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={r}
                rotation={deg + (gap / length) * 180}
                origin={size / 2 + "," + size / 2}
                fill="none"
                stroke={
                  index === i || index === -1
                    ? colors[i]
                    : t.dark
                      ? "#4c4355"
                      : "#eae9ed"
                }
                strokeWidth={index === i ? 13 : 10}
                strokeLinecap="round"
                strokeDasharray={[Math.max(0.01, arc - gap), length]}
              />
            ) : null;
          })}
        </Svg>
      </Animated.View>
      <LinearGradient
        colors={[(colors[Math.max(0, index)] || palette[0]) + "17", t.card]}
        style={[
          center,
          { width: size - 50, height: size - 50, borderRadius: size, gap: 2 },
        ]}
      >
        {children}
      </LinearGradient>
    </View>
  );
  return (
    <View style={center}>
      {next ? (
        <Tap label="Next segment" onPress={next}>
          {body}
        </Tap>
      ) : (
        body
      )}
    </View>
  );
}
export function Curve({
  values,
  color,
  active,
}: {
  values: number[];
  color: string;
  active: number;
}) {
  const id = React.useId().replace(/[^a-z0-9]/gi, ""),
    max = Math.max(...values),
    min = Math.min(...values),
    v = useRise();
  const coords = values.map((n, i) => [
    10 + (260 * i) / (values.length - 1),
    13 + (65 * (max - n)) / (max - min || 1),
  ]);
  const path = coords.reduce((s, [x, y], i) => {
    if (!i) return "M" + x + " " + y;
    const [a, b] = coords[i - 1],
      m = (x + a) / 2;
    return s + " C" + m + " " + b + " " + m + " " + y + " " + x + " " + y;
  }, "");
  const a = useAnimatedStyle(() => ({ transform: [{ scaleY: v.get() }] }));
  return (
    <Animated.View
      style={[{ height: 98, transformOrigin: "bottom center" }, a]}
    >
      <Svg
        width="100%"
        height={98}
        viewBox="0 0 280 98"
        preserveAspectRatio="none"
      >
        <Defs>
          <Gradient id={"line" + id} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor={color} stopOpacity={0.24} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </Gradient>
        </Defs>
        <Path d={path + " L270 97 L10 97 Z"} fill={"url(#line" + id + ")"} />
        <Path
          d={path}
          fill="none"
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
        />
        {coords.map(([x, y], i) => (
          <Circle
            key={i}
            cx={x}
            cy={y}
            r={i === active ? 6 : 3.5}
            stroke={color}
            strokeWidth={2.5}
            fill="white"
          />
        ))}
      </Svg>
    </Animated.View>
  );
}
