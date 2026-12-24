import React from "react";
import { View, Image, Platform, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { RadialGradient, Defs, Stop, Rect } from "react-native-svg";
import { ChevronRight, Repeat2, type LucideIcon } from "lucide-react-native";
import { SubscriptionLogo } from "@/components/subscriptions/SubscriptionLogo";
import { absolute, T, Tap, center, row, useT, Float } from "../ui";
import { useColors } from "@/hooks/useColors";
import { useFrame } from "../Frame";
import {
  services,
  money,
  when,
  Plan,
  monthly,
  Brand,
  dueDate,
  dateLabel,
} from "./data";
export const swipeStyle =
  Platform.OS === "web" ? ({ touchAction: "pan-y" } as ViewStyle) : undefined;
export const orange = "#ff610c";
export const between = [row, { justifyContent: "space-between" as const }];
export const useUnit = () => {
  const { w } = useFrame();
  return (n: number) => Math.round(n * Math.min(1.1, w / 422));
};
export function Glow({
  color,
  x = 50,
  y = 0,
  r = 70,
  alpha = 1,
}: {
  color: string;
  x?: number;
  y?: number;
  r?: number;
  alpha?: number;
}) {
  const id = "s" + React.useId().replace(/[^a-z0-9]/gi, "");
  return (
    <View pointerEvents="none" style={absolute}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <Defs>
          <RadialGradient
            id={id}
            cx={x}
            cy={y}
            r={r}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset={0} stopColor={color} stopOpacity={alpha} />
            <Stop offset={1} stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={100} height={100} fill={"url(#" + id + ")"} />
      </Svg>
    </View>
  );
}
export function Backdrop() {
  const colors = useColors(),
    u = useUnit();
  const isDark = colors.isDark;
  return (
    <View
      pointerEvents="none"
      style={{
        height: u(340),
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        overflow: "hidden",
      }}
    >
      <LinearGradient
        colors={
          isDark
            ? ["#18251A", "#0D120E", "#090B0A"]
            : ["#D8E8FF", "#EDF4FF", "#F8FAFC"]
        }
        locations={[0, 0.4, 0.85]}
        style={absolute}
      />
      {isDark ? (
        <Glow color="#236B4F" x={50} y={4} r={85} alpha={0.32} />
      ) : (
        <>
          <Glow color="#3B82F6" x={82} y={14} r={70} alpha={0.2} />
          <Glow color="#60A5FA" x={12} y={24} r={55} alpha={0.14} />
        </>
      )}
    </View>
  );
}
export function Logo({
  p,
  size = 44,
  shadow = false,
}: {
  p: Pick<
    Plan,
    "name" | "brand" | "serviceId" | "logoKey" | "visualId" | "category" | "brandColor"
  >;
  size?: number;
  shadow?: boolean;
}) {
  const art = p.brand ? services[p.brand] : null;
  const hasRealMeta = Boolean(p.serviceId || p.logoKey || p.visualId || p.category);
  if (hasRealMeta || !art) {
    return (
      <View
        style={[
          center,
          {
            width: size,
            height: size,
            borderRadius: size,
            overflow: "hidden",
            boxShadow: shadow ? "0 3px 9px #1b122526" : "none",
          },
        ]}
      >
        <SubscriptionLogo
          subscription={{
            serviceId: p.serviceId,
            logoKey: p.logoKey,
            visualId: p.visualId,
            name: p.name,
            category: p.category,
            brandColor: p.brandColor,
          }}
          size={size}
          borderRadius={size / 2}
        />
      </View>
    );
  }
  const side = size * (art[3] ?? 1);
  return (
    <View
      style={[
        center,
        {
          width: size,
          height: size,
          borderRadius: size,
          backgroundColor: art[2] ?? "#f47036",
          boxShadow: shadow ? "0 3px 9px #1b122526" : "none",
        },
      ]}
    >
      <View
        style={[
          center,
          { width: size, height: size, overflow: "hidden", borderRadius: size },
        ]}
      >
        <Image
          source={art[0]}
          style={{ width: side, height: side }}
          fadeDuration={0}
        />
      </View>
    </View>
  );
}
const cluster: [Brand, number, number, number][] = [
  ["Prime Video", 27, 1, 26],
  ["Duolingo", 5, 17, 23],
  ["Netflix", 51, 9, 30],
  ["Headspace", 80, 26, 27],
  ["YouTube Premium", 28, 29, 29],
  ["Canva", 54, 42, 30],
  ["Figma", 1, 43, 28],
  ["Disney", 29, 59, 30],
  ["Notion", 62, 72, 22],
  ["Spotify", 0, 76, 32],
];
const clusterSlots: [number, number, number][] = [
  [27, 4, 28],
  [4, 20, 26],
  [54, 10, 30],
  [78, 30, 27],
  [30, 33, 31],
  [55, 45, 29],
  [3, 48, 28],
  [28, 63, 29],
  [62, 72, 25],
  [2, 75, 27],
];

export function Cluster({ size, plans }: { size: number; plans: Plan[] }) {
  const scale = size / 110;
  const visible = plans.slice(0, clusterSlots.length);

  if (visible.length === 1) {
    return (
      <View style={[center, { width: size, height: size }]}>
        <Float range={1.7} ms={1600}>
          <Logo p={visible[0]} size={size * 0.64} shadow />
        </Float>
      </View>
    );
  }

  return (
    <View style={{ width: size, height: size }}>
      {visible.map((p, i) => {
        const [x, y, d] = clusterSlots[i];
        return (
          <Float
            key={p.recurringId || `${p.id}-${i}`}
            range={1.7}
            ms={1400 + ((i * 313) % 950)}
            style={{ position: "absolute", left: x * scale, top: y * scale }}
          >
            <Logo p={p} size={d * scale} shadow />
          </Float>
        );
      })}
    </View>
  );
}
export function Round({
  icon: Icon,
  label,
  press,
}: {
  icon: LucideIcon;
  label: string;
  press: () => void;
}) {
  const t = useT();
  return (
    <Tap
      label={label}
      onPress={press}
      style={[
        center,
        {
          width: 41,
          height: 41,
          borderRadius: 25,
          backgroundColor: t.dark ? "#ffffff0e" : "#ffffffad",
          boxShadow: "0 2px 7px #26182913,0 1px 2px #0000000d",
          borderWidth: 1,
          borderColor: t.dark ? "#ffffff18" : "#fff9",
        },
      ]}
    >
      <Icon size={19} strokeWidth={1.7} color={t.ink} />
    </Tap>
  );
}
export function Rows({
  plans,
  open,
  calendar = false,
  month,
}: {
  plans: Plan[];
  open: (p: Plan) => void;
  calendar?: boolean;
  month?: Date;
}) {
  const t = useT(),
    u = useUnit();
  return (
    <View
      style={{
        borderRadius: u(26),
        overflow: "hidden",
        backgroundColor: t.card,
        ...(t.dark
          ? {}
          : {
              borderWidth: 1,
              borderColor: "#CFDCEF",
              shadowColor: "#0B1E38",
              shadowOpacity: 0.12,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 6 },
              elevation: 4,
            }),
      }}
    >
      {plans.map((p, i) => {
        const timing = when(p);
        return (
          <Tap
            key={p.id}
            label={"Open " + p.name}
            onPress={() => open(p)}
            style={[
              row,
              { gap: u(13), paddingHorizontal: u(17), minHeight: u(77) },
            ]}
          >
            <Logo p={p} size={u(46)} />
            <View
              style={[
                ...between,
                {
                  gap: 4,
                  flex: 1,
                  minHeight: Math.max(66, u(77)),
                  borderTopColor: t.line,
                  borderTopWidth: i ? 0.7 : 0,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <T numberOfLines={1} size={Math.max(16, u(18))} weight="Book">
                  {p.name}
                </T>
                <T
                  size={Math.max(12, u(14))}
                  color={!calendar && timing.soon ? "#ee733c" : t.muted}
                >
                  {month
                    ? dateLabel(dueDate(p, month)) + " · " + p.cycle
                    : calendar
                      ? p.cycle
                      : timing.long}
                </T>
              </View>
              <View style={{ gap: 2, alignItems: "flex-end" }}>
                <T size={Math.max(15, u(18))}>
                  {money(calendar ? p.cents : monthly(p))}
                </T>
                {!calendar && (
                  <View style={[row, { gap: 5 }]}>
                    <T color={t.muted} size={Math.max(12, u(14))}>
                      {p.cycle === "Yearly" ? "Avg / mo" : "Monthly"}
                    </T>
                    <Repeat2 color={t.muted} size={15} />
                  </View>
                )}
              </View>
              {calendar && <ChevronRight color={t.muted} size={16} />}
            </View>
          </Tap>
        );
      })}
      {!plans.length && (
        <View style={{ padding: 22 }}>
          <T align="center" size={15} color={t.muted}>
            No subscriptions here yet.
          </T>
        </View>
      )}
    </View>
  );
}
export type Actions = { add: (day?: Date) => void; open: (p: Plan) => void };
