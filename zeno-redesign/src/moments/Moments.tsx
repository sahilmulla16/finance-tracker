import React, { useEffect, useState } from "react";
import { View, Pressable, ScrollView, Switch, BackHandler } from "react-native";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Globe2,
  Volume2,
  VolumeX,
  X,
  Play,
} from "lucide-react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withSpring,
  useReducedMotion,
  Easing,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useFrame } from "../Frame";
import { Enter, Reveal, Tap, T, absolute, center, row, useT, web } from "../ui";
import { useVoice } from "../Feedback";
import { Atmosphere, ChatTheme, IconButton, glaze, card } from "../chat/Design";
import { Badge, Meter } from "../chat/insights/Kit";
import { palette } from "../chat/insights/wallet";
import { examples, Language, Moment } from "./examples";
import { Illustration } from "./Illustration";
import { Patch, Profile } from "../model";

type Props = {
  p: Profile;
  patch: Patch;
  exit: () => void;
  setup: () => void;
  blocked: boolean;
  preview: boolean;
};
const between = [row, { justifyContent: "space-between" as const }];
export function Moments(props: Props) {
  return (
    <ChatTheme>
      <Screen {...props} />
    </ChatTheme>
  );
}
function Screen({ p, patch, exit, setup, blocked, preview }: Props) {
  const t = useT(),
    f = useFrame(),
    { say, quiet, toggle, muted } = useVoice();
  const [index, select] = useState(0),
    [opened, show] = useState(preview);
  const m = examples[index],
    enabled = p.features[2].state === "Ready",
    language = p.momentLanguage ?? "Hinglish";
  const small = f.h < 720;
  function play(i: number) {
    select(i);
    show(true);
    say(examples[i].sound);
  }
  function change(offset: number) {
    const next = (index + offset + examples.length) % examples.length;
    select(next);
    say(examples[next].sound);
  }
  useBack(!opened && !blocked, exit);
  return (
    <View style={[absolute, { backgroundColor: t.bg }]}>
      <Atmosphere active={false} listening={false} />
      <View
        style={{ flex: 1, paddingTop: f.top }}
        {...(web && opened ? { inert: true } : {})}
        aria-hidden={opened}
        importantForAccessibility={opened ? "no-hide-descendants" : "auto"}
      >
        <View
          style={[...between, { paddingHorizontal: 17, paddingVertical: 10 }]}
        >
          <IconButton
            label="Back from Moments"
            icon={ChevronLeft}
            onPress={exit}
          />
          <T weight="Bold" size={20}>
            Zeno Moments
          </T>
          <IconButton
            label={muted ? "Unmute Zeno" : "Mute Zeno"}
            icon={muted ? VolumeX : Volume2}
            onPress={toggle}
          />
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingTop: 12,
            paddingBottom: f.bottom + 24,
            gap: 16,
          }}
        >
          <View
            style={[
              row,
              glaze(t.dark),
              {
                gap: 10,
                borderRadius: 24,
                paddingVertical: 15,
                paddingHorizontal: 17,
              },
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <T weight="Bold" size={16}>
                Floating alerts
              </T>
              <T color={t.muted} size={13}>
                {enabled
                  ? "Active · Simulated"
                  : "Off · Previews still available"}
              </T>
            </View>
            <Switch
              accessibilityLabel="Floating alerts"
              value={enabled}
              onValueChange={setup}
              trackColor={{
                true: "#14b68c",
                false: t.dark ? "#655c71" : "#cfc9d3",
              }}
              thumbColor="#fff"
            />
          </View>
          <View style={{ gap: 8, alignItems: "center", paddingBottom: 8 }}>
            <View style={[center, { width: "100%" }]}>
              <Enter key={index}>
                <Illustration
                  example={m}
                  size={Math.min(f.w - 74, small ? 212 : 268)}
                />
              </Enter>
              <View style={{ position: "absolute", left: 0 }}>
                <IconButton
                  size={39}
                  label="Previous moment"
                  icon={ChevronLeft}
                  onPress={() => change(-1)}
                />
              </View>
              <View style={{ position: "absolute", right: 0 }}>
                <IconButton
                  size={39}
                  label="Next moment"
                  icon={ChevronRight}
                  onPress={() => change(1)}
                />
              </View>
            </View>
            <Enter key={m.title}>
              <T
                align="center"
                weight="Bold"
                size={24}
                style={{ letterSpacing: -0.9 }}
              >
                {m.title}
              </T>
            </Enter>
            <View style={[row, { gap: 5, marginBottom: 10 }]}>
              {examples.map((e, i) => (
                <View
                  key={e.title}
                  style={{
                    height: 5,
                    borderRadius: 5,
                    width: index === i ? 15 : 5,
                    backgroundColor: t.ink,
                    opacity: index === i ? 1 : 0.18,
                  }}
                />
              ))}
            </View>
            <Tap
              label="Preview popup"
              onPress={() => play(index)}
              style={[
                row,
                center,
                {
                  height: 45,
                  borderRadius: 26,
                  gap: 8,
                  paddingHorizontal: 23,
                  backgroundColor: t.ink,
                },
              ]}
            >
              <Play size={14} color={t.bg} fill={t.bg} />
              <T color={t.bg} weight="Bold" size={15}>
                Preview popup
              </T>
            </Tap>
          </View>
          <View style={{ gap: 12 }}>
            <View style={[...between, { paddingHorizontal: 4 }]}>
              <T size={19} weight="Bold">
                Try a moment
              </T>
              <T color={t.muted} size={13}>
                Sample data
              </T>
            </View>
            <View
              style={[
                card(t.dark),
                { paddingVertical: 3, paddingHorizontal: 15 },
              ]}
            >
              {examples.map((item, i) => (
                <Tap
                  key={item.title}
                  label={"Preview " + item.title}
                  onPress={() => play(i)}
                  style={[
                    row,
                    {
                      gap: 12,
                      paddingVertical: 14,
                      borderTopWidth: i ? 0.6 : 0,
                      borderColor: t.line,
                    },
                  ]}
                >
                  <Badge i={item.tint} Icon={item.icon} size={39} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T size={15.5} weight="Bold">
                      {item.title}
                    </T>
                    <T size={13} color={t.muted}>
                      {item.trigger}
                    </T>
                  </View>
                  <ChevronRight size={16} color={t.muted} />
                </Tap>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>
      {opened && (
        <Popup
          m={m}
          language={language}
          setLanguage={(momentLanguage) => patch({ momentLanguage })}
          close={() => {
            quiet();
            show(false);
          }}
        />
      )}
    </View>
  );
}
function useBack(active: boolean, action: () => void) {
  useEffect(() => {
    if (!active) return;
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      action();
      return true;
    });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") action();
    };
    if (web) window.addEventListener("keydown", key);
    return () => {
      handler.remove();
      if (web) window.removeEventListener("keydown", key);
    };
  }, [active, action]);
}
function Popup({
  m,
  language,
  setLanguage,
  close,
}: {
  m: Moment;
  language: Language;
  setLanguage: (v: Language) => void;
  close: () => void;
}) {
  const f = useFrame(),
    t = useT(),
    { quiet } = useVoice();
  const [menu, choose] = useState(false),
    [details, open] = useState(false),
    [leaving, leave] = useState(false);
  const reduced = useReducedMotion(),
    v = useSharedValue(reduced ? 1 : 0);
  const available = f.h - f.top - f.bottom,
    compact = available < 625;
  const width = Math.min(392, f.w - 32);
  const titleSize = Math.min(29, (width - 40) * 0.094);
  const dim = useAnimatedStyle(() => ({ opacity: Math.min(v.get() * 2, 1) }));
  const motion = useAnimatedStyle(() => ({
    opacity: Math.min(1, v.get() * 2),
    transform: [
      { scale: 0.88 + 0.12 * v.get() },
      { translateY: 34 * (1 - v.get()) },
    ],
  }));
  useEffect(() => {
    if (leaving) {
      v.set(withTiming(0, { duration: 150, easing: Easing.in(Easing.quad) }));
      const timer = setTimeout(close, 155);
      return () => clearTimeout(timer);
    }
    if (!reduced)
      v.set(withSpring(1, { damping: 22, stiffness: 315, mass: 0.85 }));
  }, [leaving, reduced]);
  function dismiss() {
    quiet();
    if (reduced) close();
    else leave(true);
  }
  function back() {
    if (menu) choose(false);
    else if (details) open(false);
    else dismiss();
  }
  useBack(!leaving, back);
  return (
    <View
      style={[absolute, center, { paddingTop: f.top, paddingBottom: f.bottom }]}
      accessibilityViewIsModal
    >
      <Animated.View
        style={[
          absolute,
          dim,
          { backgroundColor: t.dark ? "#090510aa" : "#291d3296" },
          web && ({ backdropFilter: "blur(5px)" } as any),
        ]}
      >
        <Pressable
          style={absolute}
          accessibilityLabel="Close preview"
          onPress={back}
        />
      </Animated.View>
      <Animated.View
        style={[
          motion,
          {
            width,
            maxHeight: available - 12,
            borderRadius: 34,
            boxShadow: "0 22px 55px #180d323d",
            backgroundColor: t.bg,
          },
        ]}
      >
        <View
          style={{
            borderRadius: 34,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: t.dark ? "#ffffff38" : "#ffffffdb",
            flexShrink: 1,
          }}
        >
          <Atmosphere active={false} listening={false} />
          <LinearGradient
            pointerEvents="none"
            colors={
              t.dark
                ? ["#472d4759", "#6c4d8640", "#24202ccf"]
                : ["#ffdecb60", "#e8dcff40", "#fffaff79"]
            }
            style={absolute}
          />
          <ScrollView
            key={details ? "details" : "message"}
            showsVerticalScrollIndicator={false}
            bounces={false}
            contentContainerStyle={{
              padding: compact ? 15 : 19,
              paddingBottom: compact ? 16 : 20,
            }}
          >
            <View style={between}>
              {details ? (
                <IconButton
                  label="Back to moment"
                  icon={ChevronLeft}
                  onPress={() => open(false)}
                  size={39}
                />
              ) : (
                <Tap
                  label="Moment language"
                  onPress={() => choose(!menu)}
                  style={[
                    row,
                    glaze(t.dark),
                    {
                      height: 39,
                      borderRadius: 24,
                      paddingHorizontal: 13,
                      gap: 6,
                    },
                  ]}
                >
                  <Globe2 size={16} color={t.ink} strokeWidth={1.7} />
                  <T size={14}>{language}</T>
                  <ChevronDown
                    color={t.muted}
                    style={{
                      transform: [{ rotate: menu ? "180deg" : "0deg" }],
                    }}
                    size={14}
                  />
                </Tap>
              )}
              {details && (
                <T size={15} weight="Bold">
                  {m.category}
                </T>
              )}
              <IconButton
                label="Close moment"
                icon={X}
                onPress={dismiss}
                size={39}
              />
            </View>
            {details ? (
              <Detail m={m} close={dismiss} />
            ) : (
              <>
                <View
                  style={{
                    paddingTop: compact ? 2 : 10,
                    paddingBottom: compact ? 4 : 10,
                  }}
                >
                  <Illustration
                    example={m}
                    size={Math.min(width - 42, compact ? 225 : 310)}
                  />
                </View>
                <Reveal
                  key={language}
                  delay={80}
                  pace={38}
                  size={titleSize}
                  align="center"
                  weight="Bold"
                  style={{
                    lineHeight: Math.ceil(titleSize * 1.14),
                    letterSpacing: -0.045 * titleSize,
                  }}
                >
                  {m[language]}
                </Reveal>
                <Enter
                  delay={170}
                  style={[center, { marginTop: compact ? 13 : 18 }]}
                >
                  <Tap
                    label={"View " + m.category + " details"}
                    onPress={() => {
                      quiet();
                      open(true);
                    }}
                    style={[
                      row,
                      glaze(t.dark),
                      {
                        gap: 9,
                        paddingLeft: 8,
                        paddingRight: 15,
                        height: 46,
                        borderRadius: 28,
                      },
                    ]}
                  >
                    <Badge i={m.tint} size={29} Icon={m.icon} />
                    <T size={15}>{m.category}</T>
                    <View
                      style={{
                        width: 1,
                        height: 17,
                        backgroundColor: t.muted,
                        opacity: 0.23,
                      }}
                    />
                    <T size={16} weight="Bold">
                      {m.amount}
                    </T>
                  </Tap>
                </Enter>
                <Enter
                  delay={225}
                  style={[row, { gap: 9, marginTop: compact ? 22 : 31 }]}
                >
                  <View style={{ flex: 1 }}>
                    <Tap
                      onPress={dismiss}
                      label="Dismiss"
                      style={[
                        center,
                        glaze(t.dark),
                        { borderRadius: 32, height: compact ? 49 : 54 },
                      ]}
                    >
                      <T size={15}>Dismiss</T>
                    </Tap>
                  </View>
                  <View style={{ flex: 1.56 }}>
                    <Tap
                      label={m.action}
                      onPress={() => {
                        quiet();
                        open(true);
                      }}
                      style={[
                        row,
                        center,
                        {
                          height: compact ? 49 : 54,
                          borderRadius: 32,
                          gap: 7,
                          backgroundColor: t.ink,
                          boxShadow: "0 5px 12px #23112a20",
                        },
                      ]}
                    >
                      <T
                        size={width < 320 ? 14 : 15}
                        weight="Bold"
                        color={t.bg}
                      >
                        {m.action}
                      </T>
                      <ArrowRight size={17} color={t.bg} />
                    </Tap>
                  </View>
                </Enter>
              </>
            )}
          </ScrollView>
          {menu && (
            <View style={absolute}>
              <Pressable
                style={absolute}
                accessibilityLabel="Close languages"
                onPress={() => choose(false)}
              />
              <Enter
                style={{
                  position: "absolute",
                  left: compact ? 15 : 19,
                  top: compact ? 60 : 65,
                  borderRadius: 20,
                  width: 151,
                  padding: 5,
                  backgroundColor: t.card,
                  boxShadow: "0 6px 22px #27102e25",
                }}
              >
                {(["Hinglish", "English"] as const).map((l) => (
                  <Tap
                    key={l}
                    label={l}
                    selected={language === l}
                    onPress={() => {
                      setLanguage(l);
                      choose(false);
                    }}
                    style={[
                      ...between,
                      {
                        backgroundColor:
                          language === l ? t.soft : "transparent",
                        height: 44,
                        borderRadius: 16,
                        paddingHorizontal: 12,
                      },
                    ]}
                  >
                    <T size={15}>{l}</T>
                    {language === l && <Check size={17} color={t.green} />}
                  </Tap>
                ))}
              </Enter>
            </View>
          )}
        </View>
      </Animated.View>
    </View>
  );
}
function Detail({ m, close }: { m: Moment; close: () => void }) {
  const t = useT();
  return (
    <Enter style={{ gap: 16, paddingTop: 20 }}>
      <View style={[center, { gap: 6 }]}>
        <Badge i={m.tint} Icon={m.icon} size={42} />
        <T size={34} weight="Heavy">
          {m.amount}
        </T>
        <T size={14} color={t.muted}>
          {m.detail}
        </T>
      </View>
      <View style={[card(t.dark), { paddingVertical: 5 }]}>
        {m.progress !== undefined && (
          <View style={{ paddingVertical: 13 }}>
            <Meter fraction={m.progress} color={palette[m.tint]} />
          </View>
        )}
        {m.rows.map(([name, desc, value], i) => (
          <View
            key={i}
            style={[
              ...between,
              {
                paddingVertical: 11,
                borderTopWidth: i ? 0.6 : 0,
                borderColor: t.line,
              },
            ]}
          >
            <View>
              <T size={15} weight="Bold">
                {name}
              </T>
              <T size={13} color={t.muted}>
                {desc}
              </T>
            </View>
            <T weight="Bold">{value}</T>
          </View>
        ))}
      </View>
      <T align="center" size={13} color={t.muted}>
        Example data · Zeno Moments
      </T>
      <Tap
        label="Done"
        onPress={close}
        style={[
          center,
          { height: 50, backgroundColor: t.ink, borderRadius: 30 },
        ]}
      >
        <T weight="Bold" color={t.bg}>
          Done
        </T>
      </Tap>
    </Enter>
  );
}
