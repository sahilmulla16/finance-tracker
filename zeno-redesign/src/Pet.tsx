import React, { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, Platform, Pressable } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
  useReducedMotion,
} from "react-native-reanimated";
import { Character } from "./Character";
import { useVoice, feel } from "./Feedback";
import type { Line } from "./lines";

const taps: [number, Line][] = [
  [4, "hello"],
  [5, "love"],
  [11, "boop"],
  [3, "bounce"],
  [1, "star"],
  [6, "pocket"],
  [7, "snack"],
  [10, "friend"],
  [2, "peek"],
];
const cuddle: [number, Line][] = [
  [5, "hug"],
  [10, "hug2"],
  [5, "hug3"],
  [10, "hug4"],
];
const stroke: [number, Line][] = [
  [10, "pat"],
  [10, "cozy"],
  [11, "again"],
  [10, "soft"],
  [5, "friend"],
  [10, "happy"],
];
const tickle: [number, Line][] = [
  [11, "tickle"],
  [11, "boop2"],
  [3, "again"],
  [11, "boop"],
];
const lift: [number, Line][] = [
  [7, "woo"],
  [3, "fly"],
  [7, "up"],
  [3, "cloud"],
  [7, "wobble"],
];
type Kind = "tap" | "pet" | "tickle" | "hug" | "lift";
const pools = { tap: taps, pet: stroke, tickle, hug: cuddle, lift };

export function Pet({
  size = 90,
  pose = 0,
  celebrate = false,
}: {
  size?: number;
  pose?: number;
  celebrate?: boolean;
}) {
  const { say } = useVoice(),
    speak = useRef(say);
  speak.current = say;
  const [reaction, react] = useState<{
    id: number;
    pose: number;
    kind: Kind;
  } | null>(null);
  const counts = useRef({
    tap: size > 140 ? 0 : pose === 8 ? 2 : pose + 1,
    pet: 0,
    tickle: 0,
    hug: 0,
    lift: 0,
  });
  const liftSound = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const seq = useRef(0),
    handled = useRef(false),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const x = useSharedValue(0),
    y = useSharedValue(0),
    press = useSharedValue(1),
    lean = useSharedValue(0),
    reduced = useReducedMotion();
  const reset = (delay = 1250) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => react(null), delay);
  };
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(liftSound.current);
    },
    [],
  );
  function respond(kind: Kind) {
    clearTimeout(timer.current);
    const list = pools[kind],
      [face, line] = list[counts.current[kind]++ % list.length];
    react({ id: ++seq.current, pose: face, kind });
    feel(kind === "pet" ? "tick" : "pop");
    // A stroke starts as a drag. Give the finger time to reverse before playing a lift sound.
    clearTimeout(liftSound.current);
    if (kind === "lift")
      liftSound.current = setTimeout(() => speak.current(line), 230);
    else speak.current(line);
    if (kind === "hug") press.set(withSpring(0.91));
    if (kind === "tickle")
      lean.set(
        withSequence(
          withTiming(-11, { duration: 75 }),
          withTiming(11, { duration: 110 }),
          withTiming(-9, { duration: 110 }),
          withSpring(0),
        ),
      );
    if (kind === "tap") reset(1530);
  }
  const pan = useMemo(() => {
    let peak = 0,
      prev = 0,
      direction = 0,
      turns = 0,
      kind: Kind = "lift",
      last = 0;
    const home = () => {
      x.set(withSpring(0, { stiffness: 185, damping: 14 }));
      y.set(withSpring(0, { stiffness: 175, damping: 14 }));
      lean.set(withSpring(0));
      press.set(withSpring(1));
      reset(kind === "lift" ? 410 : 1320);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        Math.abs(g.dx) + Math.abs(g.dy) > 6,
      onPanResponderGrant: () => {
        handled.current = true;
        peak = prev = direction = turns = 0;
        kind = "lift";
        last = Date.now();
        respond("lift");
      },
      onPanResponderMove: (_, g) => {
        const limit = Math.min(75, size * 0.41);
        if (kind === "lift") {
          x.set(limit * Math.tanh(g.dx / limit));
          y.set(limit * 0.8 * Math.tanh(g.dy / limit));
        }
        const pos = Math.abs(g.dx) >= Math.abs(g.dy) ? g.dx : g.dy;
        const delta = pos - prev;
        if (Math.abs(delta) < 2) return;
        prev = pos;
        if (!direction) direction = Math.sign(delta);
        if ((pos - peak) * direction >= 0) peak = pos;
        else if (Math.abs(peak - pos) > Math.max(7, size * 0.065)) {
          direction = -direction;
          peak = pos;
          turns++;
          const next = turns >= 3 ? "tickle" : "pet";
          if (kind !== next || Date.now() - last > 1450) {
            kind = next;
            last = Date.now();
            respond(kind);
            x.set(withSpring(0));
            y.set(withSpring(0));
            press.set(withSpring(0.96));
          } else feel("tick");
        }
        if (kind === "pet") lean.set(Math.max(-10, Math.min(10, g.dx * 0.28)));
      },
      onPanResponderRelease: home,
      onPanResponderTerminate: home,
      onPanResponderTerminationRequest: () => false,
    });
  }, [size]);
  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() },
      { translateY: y.get() },
      { rotate: (reduced ? 0 : lean.get() + x.get() * 0.14) + "deg" },
      { scale: reduced ? 1 : press.get() },
    ],
  }));
  return (
    <Animated.View
      {...pan.panHandlers}
      style={[
        { width: size, height: size },
        motion,
        Platform.OS === "web" &&
          ({ touchAction: "none", userSelect: "none" } as any),
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Play with Zeno"
        accessibilityHint="Tap to play, hold to hug, or stroke back and forth to pet Zeno."
        delayLongPress={470}
        onPressIn={() => {
          handled.current = false;
          press.set(withTiming(0.945, { duration: 120 }));
        }}
        onLongPress={() => {
          if (!handled.current) {
            handled.current = true;
            respond("hug");
          }
        }}
        onPressOut={() => {
          press.set(withSpring(1));
          if (handled.current) reset(1400);
        }}
        onPress={() => {
          if (!handled.current) respond("tap");
        }}
      >
        <Character
          size={size}
          pose={reaction?.pose ?? pose}
          reaction={reaction?.id ?? 0}
          celebrate={celebrate}
        />
      </Pressable>
    </Animated.View>
  );
}
