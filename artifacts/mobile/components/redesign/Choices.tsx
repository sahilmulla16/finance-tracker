import React, { useState, useEffect, useRef } from "react";
import {
  TextInput,
  Image,
  View,
  GestureResponderEvent,
  Keyboard,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withSequence,
  useReducedMotion,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import {
  Check,
  ChevronDown,
  PencilLine,
  Minus,
  Plus,
  ChevronsLeftRight,
} from "lucide-react-native";
import Svg, { Path, Circle } from "react-native-svg";
import {
  useT,
  T,
  Tap,
  Radio,
  Enter,
  center,
  row,
  Buddy,
  Float,
  absolute,
  web,
} from "./ui";
import { times, goals, currencies } from "./data";
import { Profile, Patch, money, validAmount } from "./model";
import { feel, useVoice } from "./Feedback";
import { Field } from "./Widgets";
import { useFrame } from "./Frame";
import { Spark } from "./Welcome";
const art = [
  require("@/assets/redesign/icon0.png"),
  require("@/assets/redesign/icon1.png"),
  require("@/assets/redesign/icon2.png"),
  require("@/assets/redesign/icon3.png"),
  require("@/assets/redesign/icon4.png"),
  require("@/assets/redesign/icon5.png"),
  require("@/assets/redesign/icon6.png"),
  require("@/assets/redesign/icon7.png"),
  require("@/assets/redesign/icon8.png"),
];
export function Sticker({ i, size = 46 }: { i: number; size?: number }) {
  return (
    <Image
      source={art[i]}
      style={{ width: size, height: size }}
      resizeMode="contain"
    />
  );
}
export function Mood({
  pose,
  icon,
  size = 105,
}: {
  pose: number;
  icon: number;
  size?: number;
}) {
  return (
    <View style={[center, { height: size }]}>
      <Float
        range={5}
        ms={1600}
        style={{ position: "absolute", left: "18%", top: "34%" }}
      >
        <Spark size={19} color="#f8b932" />
      </Float>
      <Float
        range={-4}
        style={{ position: "absolute", right: "14%", top: "59%" }}
      >
        <Spark size={12} color="#23b797" />
      </Float>
      <Enter key={pose + ":" + icon}>
        <Buddy pose={pose} size={size} celebrate={pose !== 2} />
      </Enter>
      <View
        style={{
          position: "absolute",
          right: "21%",
          top: "7%",
          transform: [{ rotate: "14deg" }],
        }}
      >
        <Float range={-4}>
          <Enter key={icon}>
            <Sticker i={icon} size={size * 0.36} />
          </Enter>
        </Float>
      </View>
    </View>
  );
}
const palette = ["#dcf8ec", "#ffede3", "#ffe9f0", "#eceefe", "#def6fd"];
function Goal({
  index,
  selected,
  choose,
}: {
  index: number;
  selected: boolean;
  choose: () => void;
}) {
  const t = useT(),
    { h, w } = useFrame(),
    compact = h < 786 || w < 361;
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withSpring(selected ? 1 : 0, { damping: 14, stiffness: 290 }));
  }, [selected]);
  const ani = useAnimatedStyle(() => ({
    transform: [
      { rotate: v.get() * -12 + "deg" },
      { scale: 1 + v.get() * 0.17 },
    ],
  }));
  const g = goals[index];
  return (
    <Enter delay={355 + index * 53}>
      <Tap
        selected={selected}
        onPress={choose}
        label={g.title}
        style={[
          row,
          {
            backgroundColor: selected
              ? t.dark
                ? t.accent
                : palette[index]
              : t.card,
            paddingHorizontal: 13,
            gap: 11,
            paddingVertical: compact ? 9 : 11,
            minHeight: compact ? 66 : 74,
            borderWidth: 1.6,
            borderColor: selected ? t.green : t.line,
            borderRadius: 22,
            boxShadow: t.dark ? undefined : "0 3px 5px #06221a05",
          },
        ]}
      >
        <Animated.View style={ani}>
          <Sticker i={index} size={compact ? 39 : 46} />
        </Animated.View>
        <View style={{ flex: 1, gap: 2 }}>
          <T size={compact ? 15 : 16} weight="Heavy">
            {g.title}
          </T>
          <T
            size={compact ? 12 : 13}
            color={t.muted}
            style={{ lineHeight: 16 }}
          >
            {g.desc}
          </T>
        </View>
        <Radio active={selected} />
      </Tap>
    </Enter>
  );
}
export function Choices({ p, patch }: { p: Profile; patch: Patch }) {
  const t = useT(),
    { h } = useFrame(),
    goal = p.step === 1;
  const { say } = useVoice();
  if (goal)
    return (
      <View style={{ gap: h < 785 ? 7 : 10 }} accessibilityRole="radiogroup">
        {goals.map((g, i) => (
          <Goal
            key={i}
            index={i}
            selected={p.goal === i}
            choose={() => {
              if (p.goal < 0) say("nice");
              patch({ goal: i, challenge: p.goal === i ? p.challenge : -1 });
            }}
          />
        ))}
      </View>
    );
  return (
    <View style={{ gap: 12 }} accessibilityRole="radiogroup">
      {goals[p.goal].choices.map((title, i) => {
        const active = p.challenge === i;
        return (
          <Enter key={title} delay={395 + 58 * i}>
            <Tap
              label={title}
              selected={active}
              onPress={() => {
                if (p.challenge < 0) say("together");
                patch({ challenge: i });
              }}
              style={[
                row,
                {
                  alignSelf: "flex-end",
                  maxWidth: "98%",
                  gap: 12,
                  paddingVertical: 15,
                  paddingHorizontal: 17,
                  borderRadius: 23,
                  borderBottomRightRadius: 6,
                  minHeight: 57,
                  backgroundColor: active ? t.button : t.card,
                  borderWidth: 1,
                  borderColor: active ? t.button : t.line,
                },
              ]}
            >
              <T
                weight="Bold"
                size={16}
                color={active ? t.buttonText : t.ink}
                style={{ flexShrink: 1 }}
              >
                {title}
              </T>
              {active ? (
                <Check color={t.buttonText} size={19} />
              ) : (
                <View
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 9,
                    borderWidth: 1.5,
                    borderColor: t.muted,
                  }}
                />
              )}
            </Tap>
          </Enter>
        );
      })}
    </View>
  );
}
function Slider({
  value,
  count,
  change,
  label,
}: {
  value: number;
  count: number;
  change: (n: number) => void;
  label: string;
}) {
  const t = useT(),
    [width, measure] = useState(0),
    last = useRef(-1),
    x = useSharedValue(0);
  const usable = Math.max(1, width - 40),
    n = Math.max(0, value);
  useEffect(() => {
    x.set(withTiming((n / count) * usable, { duration: count > 5 ? 55 : 210 }));
  }, [value, width, count]);
  const move = (e: GestureResponderEvent) => {
    const raw = (e.nativeEvent.locationX - 20) / usable;
    const next = Math.round(Math.max(0, Math.min(raw, 1)) * count);
    if (last.current !== next) {
      last.current = next;
      feel("tick");
      change(next);
    }
  };
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const fill = useAnimatedStyle(() => ({ width: x.get() }));
  const adjust = (d: number) => change(Math.max(0, Math.min(count, n + d)));
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: count, now: n }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) =>
        adjust(e.nativeEvent.actionName === "increment" ? 1 : -1)
      }
      {...(web
        ? {
            tabIndex: 0,
            onKeyDown: (e: any) => {
              if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
                e.preventDefault();
                adjust(e.key === "ArrowRight" ? 1 : -1);
              }
            },
          }
        : {})}
      onLayout={(e) => measure(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        last.current = -1;
        move(e);
      }}
      onResponderMove={move}
      onResponderTerminationRequest={() => false}
      style={[
        { height: 54, justifyContent: "center" },
        web && ({ touchAction: "none", cursor: "pointer" } as any),
      ]}
    >
      <View
        pointerEvents="none"
        style={[absolute, { justifyContent: "center" }]}
      >
        <View
          style={{
            marginHorizontal: 20,
            height: 9,
            backgroundColor:
              count > 5 ? "#ffffff3d" : t.dark ? "#485d5a" : "#c8e8dd",
            borderRadius: 9,
          }}
        >
          <Animated.View
            style={[
              {
                backgroundColor: count > 5 ? "#99ffcf" : t.green,
                height: 9,
                borderRadius: 9,
              },
              fill,
            ]}
          />
        </View>
        {count === 3 &&
          [0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={{
                position: "absolute",
                left: 13 + (i * usable) / 3,
                width: 14,
                height: 14,
                borderRadius: 8,
                backgroundColor: i <= value ? t.green : t.muted,
                borderColor: t.card,
                borderWidth: 3,
              }}
            />
          ))}
        <Animated.View
          style={[
            center,
            {
              height: 40,
              width: 40,
              borderRadius: 20,
              backgroundColor: count > 5 ? "#fafefd" : t.button,
              borderColor: count > 5 ? "#9af3c4" : t.card,
              borderWidth: 3,
              boxShadow: "0 3px 8px #00372838",
              position: "absolute",
            },
            a,
          ]}
        >
          <ChevronsLeftRight
            color={count > 5 ? "#063c36" : t.buttonText}
            size={20}
          />
        </Animated.View>
      </View>
    </View>
  );
}
export function Timeline({ p, patch }: { p: Profile; patch: Patch }) {
  const t = useT(),
    { w } = useFrame(),
    v = p.time,
    travel = useSharedValue(0);
  const change = (time: number) => patch({ time });
  const today = new Date();
  const checkIn =
    v === 0
      ? new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate() + ((7 - today.getDay()) % 7),
        )
      : new Date(today.getFullYear(), today.getMonth() + (v === 1 ? 1 : 3), 0);
  const checkDate = checkIn.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  useEffect(
    () =>
      travel.set(withSpring(Math.max(0, v), { damping: 18, stiffness: 220 })),
    [v],
  );
  const a = useAnimatedStyle(() => ({
    transform: [
      { translateX: (travel.get() * (w - 163)) / 3 },
      { translateY: -12 * Math.sin(travel.get() * Math.PI) },
    ],
  }));
  return (
    <View style={{ gap: 15 }}>
      <LinearGradient
        colors={t.dark ? ["#143949", "#234e49"] : ["#cfeffc", "#eaffed"]}
        style={{ borderRadius: 28, overflow: "hidden", paddingTop: 18 }}
      >
        <View style={{ height: 194, overflow: "hidden" }}>
          <View style={absolute}>
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 350 194"
              preserveAspectRatio="none"
            >
              <Circle
                cx={285}
                cy={46}
                r={32}
                fill={t.dark ? "#ccf1e4" : "#ffdb7f"}
              />
              <Path
                d="M-10 158Q55 100 162 143T370 95V200H-10Z"
                fill={t.dark ? "#27594e" : "#a8e7ce"}
              />
              <Path
                d="M-10 173Q85 174 171 140T370 164V200H-10Z"
                fill={t.dark ? "#256452" : "#77d4b4"}
              />
              <Path
                d="M-10 141C112 116 156 210 369 124V200H-10Z"
                fill={t.dark ? "#163f36" : "#3db291"}
              />
              <Path
                d="M-20 164C99 137 149 210 380 144"
                stroke="#fff"
                opacity=".65"
                strokeWidth="2"
                strokeDasharray="5 6"
                fill="none"
              />
            </Svg>
          </View>
          <Enter
            key={v}
            style={{
              alignSelf: "center",
              paddingHorizontal: 15,
              paddingVertical: 7,
              backgroundColor: t.card,
              borderRadius: 17,
            }}
          >
            <T size={16} weight="Heavy" color={t.green}>
              {v < 0 ? "Choose your pace" : times[v]}
            </T>
          </Enter>
          <Animated.View
            style={[{ position: "absolute", top: 51, left: 9 }, a]}
          >
            <Buddy size={104} pose={[4, 3, 1, 2][v] ?? 2} />
          </Animated.View>
        </View>
        <View
          style={{
            backgroundColor: t.soft,
            paddingHorizontal: 12,
            paddingTop: 8,
            paddingBottom: 12,
          }}
        >
          <Slider
            label="Progress timeline"
            value={v}
            count={3}
            change={change}
          />
          <View
            style={[
              row,
              { justifyContent: "space-between", alignItems: "flex-start" },
            ]}
          >
            {[
              "This week",
              "This month",
              "Over the next three months",
              "I'm just exploring",
            ].map((txt, i) => (
              <View key={txt} style={{ flex: i === 2 ? 1.6 : 1 }}>
                <Tap
                  label={times[i]}
                  selected={v === i}
                  onPress={() => change(i)}
                  style={[
                    center,
                    {
                      minHeight: 54,
                      paddingHorizontal: 3,
                      borderRadius: 15,
                      backgroundColor: v === i ? t.accent : "transparent",
                    },
                  ]}
                >
                  <T
                    align="center"
                    size={w < 360 ? 12 : 13}
                    weight="Heavy"
                    color={v === i ? t.green : t.muted}
                  >
                    {txt}
                  </T>
                </Tap>
              </View>
            ))}
          </View>
        </View>
      </LinearGradient>
      <Enter key={v} style={{ gap: 9 }}>
        {v >= 0 && v !== 3 && (
          <View style={[row, center, { gap: 9 }]}>
            <Sticker i={3} size={34} />
            <T size={15} weight="Heavy">
              Suggested check-in · {checkDate}
            </T>
          </View>
        )}
        <T align="center" color={t.muted} size={15}>
          {v < 0
            ? "Drag the slider or tap a time to move Zeno."
            : [
                "Start with a look at this week’s expenses.",
                "Review your spending as this month unfolds.",
                "Check in each month and notice what changes.",
                "Explore at your own pace, without a deadline.",
              ][v]}
        </T>
      </Enter>
    </View>
  );
}
export function Identity({
  p,
  patch,
  next,
}: {
  p: Profile;
  patch: Patch;
  next: () => void;
}) {
  const { h } = useFrame();
  return (
    <View style={{ gap: 24 }}>
      <LinearGradient
        colors={["#126656", "#052b29"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 28,
          overflow: "hidden",
          padding: 22,
          height: h < 680 ? 150 : 192,
          justifyContent: "space-between",
        }}
      >
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={{
              width: 256 + i * 24,
              height: 256 + i * 24,
              borderRadius: 250,
              borderWidth: 1,
              borderColor: "#61f2c53d",
              position: "absolute",
              right: -100 - i * 12,
              top: -98 - i * 12,
            }}
          />
        ))}
        <View
          style={{
            position: "absolute",
            right: 5,
            top: 9,
            transform: [{ rotate: "13deg" }],
          }}
        >
          <Buddy
            size={120}
            pose={p.name.trim() ? 5 : 0}
            celebrate={!!p.name.trim()}
          />
        </View>
        <T color="#fff" size={25} weight="Black">
          Zeno
        </T>
        <View style={{ gap: 5 }}>
          <T
            color="#9fd8c5"
            size={11}
            weight="Heavy"
            style={{ letterSpacing: 2 }}
          >
            MEMBER
          </T>
          <T
            size={24}
            weight="Heavy"
            color="#fff"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {p.name.trim() || "Your name"}
          </T>
        </View>
      </LinearGradient>
      <Field
        title="First name"
        placeholder="Your first name"
        autoCapitalize="words"
        autoComplete="given-name"
        maxLength={32}
        value={p.name}
        onChangeText={(name) => patch({ name })}
        returnKeyType="next"
        onSubmitEditing={() => {
          if (p.name.trim()) next();
        }}
        error={
          p.name && !p.name.trim()
            ? "Enter your first name or skip this step."
            : ""
        }
      />
    </View>
  );
}
function Piggy({ amount, size }: { amount: number; size: number }) {
  const prev = useRef(amount),
    fly = useSharedValue(1),
    reduced = useReducedMotion();
  useEffect(() => {
    if (amount > prev.current && !reduced) {
      fly.set(0);
      fly.set(withTiming(1, { duration: 490 }));
    }
    prev.current = amount;
  }, [amount]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.sin(fly.get() * Math.PI),
    transform: [
      { translateY: (fly.get() - 1) * size * 0.62 },
      { rotate: fly.get() * 320 + "deg" },
      { scale: 1.1 - fly.get() * 0.45 },
    ],
  }));
  return (
    <View style={center}>
      <Buddy size={size} pose={6} />
      <Animated.View
        pointerEvents="none"
        style={[{ position: "absolute", top: size * 0.5 }, style]}
      >
        <Sticker i={8} size={size * 0.27} />
      </Animated.View>
    </View>
  );
}
export function Budget({
  p,
  patch,
  open,
}: {
  p: Profile;
  patch: Patch;
  open: () => void;
}) {
  const t = useT(),
    { w, h } = useFrame(),
    compact = w < 360 || h < 695,
    cur = currencies[p.currency];
  const [editing, focus] = useState(false),
    { say } = useVoice();
  const inc = p.currency === 0 ? 1000 : 100,
    amount = validAmount(p.budget) ? +p.budget : 0;
  const pulse = useSharedValue(1);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.get() }],
  }));
  const change = (n: number) => {
    Keyboard.dismiss();
    const v =
      n > 0 ? Math.min(9999999999.99, Math.round(n * inc * 100) / 100) : 0;
    patch({ budget: v ? String(v) : "" });
  };
  const formatted = money(amount, p.currency);
  const currency = cur[2].trim(),
    font = Math.min(
      compact ? 31 : 38,
      (w - 185) / (0.59 * Math.max(6, formatted.length)),
    );
  const adjust = (n: number) => {
    pulse.set(
      withSequence(
        withTiming(0.96, { duration: 65 }),
        withSpring(1, { stiffness: 340, damping: 16 }),
      ),
    );
    change(n);
  };
  return (
    <View style={{ gap: 14 }}>
      <Tap
        label="Preferred currency"
        onPress={() => {
          Keyboard.dismiss();
          open();
        }}
        style={[
          row,
          {
            paddingVertical: 12,
            paddingHorizontal: 16,
            gap: 13,
            backgroundColor: t.card,
            borderColor: t.line,
            borderWidth: 1,
            borderRadius: 21,
          },
        ]}
      >
        <View
          style={[
            center,
            {
              height: 44,
              width: 44,
              borderRadius: 22,
              backgroundColor: t.accent,
            },
          ]}
        >
          <T
            weight="Black"
            size={currency.length > 1 ? 16 : 23}
            color={t.green}
          >
            {currency}
          </T>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T size={13} color={t.muted}>
            Preferred currency
          </T>
          <T weight="Heavy" size={compact ? 15 : 16}>
            {cur[0]} — {cur[1]}
          </T>
        </View>
        <ChevronDown color={t.ink} size={19} />
      </Tap>
      <LinearGradient
        start={{ x: 0.92, y: 0.04 }}
        end={{ x: 0.18, y: 0.92 }}
        colors={["#268c70", "#095547", "#04372e"]}
        style={{
          borderRadius: 28,
          paddingHorizontal: compact ? 15 : 19,
          paddingTop: 18,
          paddingBottom: 14,
          overflow: "hidden",
          boxShadow: t.dark ? undefined : "0 9px 20px #0236281a",
        }}
      >
        <View pointerEvents="none" style={absolute}>
          {Array.from({ length: 12 }, (_, i) => (
            <View
              key={i}
              style={{
                position: "absolute",
                top: -55 - 10 * i,
                right: -100 - i * 11,
                width: 216 + i * 19,
                height: 166 + i * 22,
                borderRadius: 200,
                borderWidth: 1,
                borderColor: "#c0ffeb21",
                transform: [{ rotate: "-32deg" }],
              }}
            />
          ))}
        </View>
        <View style={[row, { justifyContent: "space-between" }]}>
          <T color="#ecfff8" size={compact ? 14 : 15} weight="Bold">
            Monthly spending budget
          </T>
          <T size={12} color="#c4f1e1">
            Optional
          </T>
        </View>
        <View style={[row, { height: compact ? 103 : 121 }]}>
          <View style={{ flex: 1 }}>
            <Animated.View
              style={[{ height: 55, justifyContent: "center" }, style]}
            >
              {!editing && (
                <View pointerEvents="none" style={[row, { gap: 8 }]}>
                  <T
                    size={Math.max(15, font)}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    color={amount ? "#ffffff" : "#c3e7db"}
                    weight="Heavy"
                    style={{ flexShrink: 1 }}
                  >
                    {amount ? formatted : p.budget || money(25000, p.currency)}
                  </T>
                  <PencilLine size={16} color="#a8ead0" />
                </View>
              )}
              <TextInput
                accessibilityLabel="Monthly spending budget (optional)"
                placeholder={money(25000, p.currency)}
                placeholderTextColor="#abd9c8"
                keyboardType="decimal-pad"
                returnKeyType="done"
                selectTextOnFocus
                maxLength={16}
                selectionColor="#8af6c4"
                value={p.budget}
                onFocus={() => focus(true)}
                onBlur={() => focus(false)}
                onChangeText={(s) =>
                  patch({ budget: s.replace(/,/g, "").replace(/[₹$£€]/g, "") })
                }
                style={[
                  absolute,
                  {
                    padding: 0,
                    fontSize: Math.max(19, font),
                    fontFamily: "Heavy",
                    color: "#fff",
                    opacity: editing ? 1 : 0,
                    borderBottomWidth: 1,
                    borderColor: "#abeace",
                  },
                  web && ({ outlineStyle: "none" } as any),
                ]}
              />
            </Animated.View>
            <T size={compact ? 12 : 13} color="#acf2d5">
              {amount
                ? "≈ " +
                  money(Math.round((amount / 30) * 100) / 100, p.currency) +
                  " a day over 30 days"
                : "No limit set · Tap to edit"}
            </T>
          </View>
          <View style={{ marginRight: -8 }}>
            <Piggy amount={amount} size={compact ? 93 : 119} />
          </View>
        </View>
        <View style={[row, { gap: 3 }]}>
          <Tap
            label="Decrease budget"
            onPress={() => adjust(amount / inc - 1)}
            style={[
              center,
              {
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: "#ffffff1c",
              },
            ]}
          >
            <Minus color="#fff" size={20} />
          </Tap>
          <View style={{ flex: 1 }}>
            <Slider
              count={100}
              value={Math.min(100, amount / inc)}
              label="Monthly budget"
              change={change}
            />
          </View>
          <Tap
            label="Increase budget"
            onPress={() => adjust(amount / inc + 1)}
            style={[
              center,
              {
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: "#ffffff1c",
              },
            ]}
          >
            <Plus color="#fff" size={20} />
          </Tap>
        </View>
        <View style={[row, { gap: 7, marginTop: 7 }]}>
          {[10, 25, 50, 0].map((n) => {
            const active = amount === inc * n && !!amount,
              label = n ? money(inc * n, p.currency) : "Clear";
            return (
              <View key={n} style={{ flex: n ? 1.15 : 1 }}>
                <Tap
                  label={label}
                  onPress={() => {
                    adjust(n);
                    if (n && !amount) say("nice");
                  }}
                  style={[
                    center,
                    {
                      height: 44,
                      borderRadius: 16,
                      backgroundColor: active
                        ? "#b4f7d7"
                        : n
                          ? "#ffffff14"
                          : "transparent",
                      paddingHorizontal: 3,
                    },
                  ]}
                >
                  <T
                    weight="Bold"
                    size={compact ? 12 : 13}
                    adjustsFontSizeToFit
                    numberOfLines={1}
                    color={active ? "#053a32" : "#eefdf6"}
                  >
                    {label}
                  </T>
                </Tap>
              </View>
            );
          })}
        </View>
      </LinearGradient>
      {!!p.budget && !amount && (
        <T size={14} accessibilityLiveRegion="polite" color={t.danger}>
          Enter a positive amount with up to two decimals, or leave it blank.
        </T>
      )}
      <Enter
        delay={220}
        style={[row, { gap: 12, paddingHorizontal: 5, paddingTop: 4 }]}
      >
        <Sticker i={p.goal} size={37} />
        <T size={14} color={t.muted} style={{ flex: 1 }}>
          {goals[p.goal].hint}
        </T>
      </Enter>
    </View>
  );
}
