import React from "react";
import { View, Image, Platform, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { RadialGradient, Defs, Stop, Rect } from "react-native-svg";
import { ChevronRight, Repeat2, type LucideIcon } from "lucide-react-native";
import { absolute, T, Tap, center, row, useT, Float } from "../ui";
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
  const t = useT(),
    u = useUnit();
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
          t.dark ? ["#240e0a", "#130b0b", "#000"] : ["#fffcf6", "#fff", "#fff"]
        }
        style={absolute}
      />
      {t.dark ? (
        <Glow color="#7a321c" x={46} y={2} r={99} alpha={0.8} />
      ) : (
        <>
          <Glow color="#ffdcc4" x={83} y={16} r={68} alpha={0.5} />
          <Glow color="#e3ddff" x={3} y={22} r={49} alpha={0.34} />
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
  p: Pick<Plan, "name" | "brand">;
  size?: number;
  shadow?: boolean;
}) {
  const art = p.brand ? services[p.brand] : null;
  const side = size * (art?.[3] ?? 1);
  return (
    <View
      style={[
        center,
        {
          width: size,
          height: size,
          borderRadius: size,
          backgroundColor: art?.[2] ?? "#f47036",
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
        {art ? (
          <Image
            source={art[0]}
            style={{ width: side, height: side }}
            fadeDuration={0}
          />
        ) : (
          <T size={size * 0.5} color="#fff" weight="Heavy">
            {p.name.slice(0, 1).toUpperCase()}
          </T>
        )}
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
export function Cluster({ size, plans }: { size: number; plans: Plan[] }) {
  const scale = size / 110;
  return (
    <View style={{ width: size, height: size }}>
      {cluster.map(([brand, x, y, d], i) => {
        const p = plans.find((p) => p.brand === brand);
        return p ? (
          <Float
            key={brand}
            range={1.7}
            ms={1400 + ((i * 313) % 950)}
            style={{ position: "absolute", left: x * scale, top: y * scale }}
          >
            <Logo p={p} size={d * scale} shadow />
          </Float>
        ) : null;
      })}
      {plans.length > 0 &&
        !plans.some((p) => cluster.some(([b]) => b === p.brand)) && (
          <Logo p={plans[0]} size={size * 0.72} />
        )}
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
