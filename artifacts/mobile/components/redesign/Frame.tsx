import React from "react";
import { View, useWindowDimensions } from "react-native";
import {
  Sun,
  Moon,
  RotateCcw,
  Wifi,
  CalendarDays,
  ChartColumn,
  X,
} from "lucide-react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { T, useT, web, row, center, Tap, Logo, absolute } from "./ui";
export function useFrame() {
  let { width, height } = useWindowDimensions(),
    insets = useSafeAreaInsets();
  let desktop = web && width >= 640 && height >= 600,
    h = desktop ? Math.min(height - 64, 852) : height,
    w = desktop
      ? Math.min(393, Math.max(324, Math.round(h * 0.477)))
      : Math.min(width, 520);
  return {
    desktop,
    w,
    h,
    top: desktop ? 49 : Math.max(insets.top, 16),
    bottom: desktop ? 23 : Math.max(insets.bottom, 10),
  };
}
export function Frame({
  tracker,
  toggle,
  chat,
  reset,
  children,
}: {
  toggle: () => void;
  reset: () => void;
  chat: boolean;
  tracker?: string;
  children: React.ReactNode;
}) {
  let t = useT(),
    { desktop, w, h } = useFrame();
  const tool = [
    center,
    {
      width: 45,
      height: 45,
      backgroundColor: t.dark ? "#172928cc" : "#ffffffbd",
      borderRadius: 25,
      borderWidth: 1,
      borderColor: t.dark ? "#304644" : "#0d463514",
    },
  ];
  return (
    <View
      style={[
        { flex: 1, backgroundColor: t.bg },
        center,
        desktop && {
          backgroundColor: t.dark ? "#0a1617" : "#edf5f1",
          ...({
            backgroundImage: t.dark
              ? "radial-gradient(ellipse at center,#1b4d41,transparent 68%),radial-gradient(#ffffff12 1px, transparent 1px)"
              : "radial-gradient(ellipse at center,#beefddab,transparent 68%),radial-gradient(#114d3616 1px, transparent 1px)",
            backgroundSize: "100% 100%,22px 22px",
          } as any),
        },
        chat &&
          desktop &&
          ({
            backgroundImage: "none",
            backgroundColor: t.dark ? "#1a1921" : "#f1f1f3",
          } as any),
      ]}
    >
      <StatusBar style={t.dark ? "light" : "dark"} />
      {desktop && (
        <>
          <View style={{ position: "absolute", top: 32, left: 38 }}>
            <Logo size={34} />
          </View>
          <View
            style={[row, { position: "absolute", top: 26, right: 32, gap: 9 }]}
          >
            <Tap
              label={
                tracker
                  ? t.dark
                    ? "View calendar"
                    : "View overview"
                  : t.dark
                    ? "Light mode"
                    : "Dark mode"
              }
              onPress={toggle}
              style={tool}
            >
              {tracker ? (
                t.dark ? (
                  <CalendarDays size={20} color={t.ink} />
                ) : (
                  <ChartColumn size={20} color={t.ink} />
                )
              ) : t.dark ? (
                <Sun size={20} color={t.ink} />
              ) : (
                <Moon size={20} color={t.ink} />
              )}
            </Tap>
            <Tap
              label={tracker ? "Close tracker" : "Replay onboarding"}
              onPress={reset}
              style={tool}
            >
              {tracker ? (
                <X size={20} color={t.ink} />
              ) : (
                <RotateCcw size={19} color={t.ink} />
              )}
            </Tap>
          </View>
        </>
      )}
      <View
        style={[
          desktop && {
            borderRadius: 56,
            borderColor: "#101212",
            borderWidth: 10,
            boxShadow:
              "0 0 0 2px #535957,0 0 0 3px #afb3b1,0 30px 65px #0b382d35,0 6px 16px #06221920",
            backgroundColor: "#111",
          },
        ]}
      >
        <View
          style={{
            width: w,
            height: h,
            backgroundColor: t.bg,
            overflow: "hidden",
            borderRadius: desktop ? 46 : 0,
          }}
        >
          {children}
          {desktop && (
            <View style={[absolute, { pointerEvents: "none" }]}>
              <View
                style={[
                  row,
                  {
                    height: 48,
                    paddingHorizontal: 30,
                    justifyContent: "space-between",
                  },
                ]}
              >
                <T weight="Heavy" size={15}>
                  9:41
                </T>
                <View style={[row, { gap: 5 }]}>
                  <View style={[row, { alignItems: "flex-end", gap: 1.4 }]}>
                    {[5, 7, 10, 12].map((n) => (
                      <View
                        key={n}
                        style={{
                          height: n,
                          width: 3,
                          borderRadius: 1,
                          backgroundColor: t.ink,
                        }}
                      />
                    ))}
                  </View>
                  <Wifi size={16} strokeWidth={3} color={t.ink} />
                  <View
                    style={[
                      center,
                      {
                        width: 22,
                        height: 11,
                        borderRadius: 3,
                        borderWidth: 1,
                        borderColor: t.muted,
                      },
                    ]}
                  >
                    <View
                      style={{
                        width: 17,
                        height: 7,
                        borderRadius: 1.4,
                        backgroundColor: t.ink,
                      }}
                    />
                  </View>
                </View>
              </View>
              <View
                style={{
                  position: "absolute",
                  alignSelf: "center",
                  top: 10,
                  width: w * 0.29,
                  height: 29,
                  borderRadius: 30,
                  backgroundColor: "#080909",
                }}
              />
              <View
                style={{
                  position: "absolute",
                  bottom: 9,
                  alignSelf: "center",
                  width: 120,
                  height: 4.5,
                  borderRadius: 6,
                  backgroundColor: t.ink,
                }}
              />
            </View>
          )}
        </View>
      </View>
    </View>
  );
}
