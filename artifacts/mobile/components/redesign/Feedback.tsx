import React, { createContext, useContext, useEffect, useRef } from "react";
import { Platform, AppState } from "react-native";
import { useAudioPlayer } from "expo-audio";
import { browserClips } from "./browserClips";
import * as Haptics from "expo-haptics";
import {
  SharedValue,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { lines, Line } from "./lines";

const alternatives: Partial<Record<Line, Line[]>> = {
  hello: ["hello", "hi", "hello3", "hello4"],
  spark: ["spark", "sparkle", "wow2"],
  peek: ["peek", "peek2"],
  nice: ["nice", "nice2"],
  ready: ["ready", "done2"],
  go: ["go", "go2"],
  pace: ["pace", "pace2"],
  name: ["name", "name2"],
  yay: ["yay", "yay2"],
  ear: ["ear", "ear2"],
  check: ["check", "check2"],
  chat: ["chat", "chat2"],
  receipt: ["receipt", "found"],
};
export type Feeling = "tick" | "tap" | "pop" | "success";
let lastTick = 0;
export function feel(kind: Feeling = "tick") {
  const now = Date.now();
  if (kind === "tick" && now - lastTick < 65) return;
  lastTick = now;
  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && navigator.vibrate)
      navigator.vibrate(
        kind === "success"
          ? [12, 44, 18]
          : kind === "pop"
            ? 16
            : kind === "tap"
              ? 10
              : 5,
      );
    return;
  }
  const feedback =
    kind === "tick"
      ? Haptics.selectionAsync()
      : kind === "success"
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        : Haptics.impactAsync(
            kind === "pop"
              ? Haptics.ImpactFeedbackStyle.Medium
              : Haptics.ImpactFeedbackStyle.Light,
          );
  feedback.catch(() => {});
}
type Feedback = {
  muted: boolean;
  toggle: () => void;
  say: (line: Line) => void;
  voice: SharedValue<number>;
  quiet: () => void;
};
const Voice = createContext<Feedback | null>(null);
export function useVoice() {
  return useContext(Voice)!;
}
export function FeedbackProvider({
  children,
  muted,
  onChange,
}: {
  children: React.ReactNode;
  muted: boolean;
  onChange: (v: boolean) => void;
}) {
  const cursor = useRef<Partial<Record<Line, number>>>({});
  const player = useAudioPlayer(null);
  const voice = useSharedValue(0);
  const browser = useRef<HTMLAudioElement | null>(null);
  const quiet = () => {
    if (Platform.OS === "web") {
      if (browser.current) {
        browser.current.onplaying = null;
        browser.current.pause();
        browser.current = null;
      }
    } else player.pause();
    voice.set(0);
  };
  function speak(line: Line) {
    quiet();
    const { clip, levels } = lines[line];
    function animate() {
      const frames = levels.map((l) => withTiming(l / 100, { duration: 60 }));
      voice.set(
        withSequence(
          frames[0],
          ...frames.slice(1),
          withTiming(0, { duration: 90 }),
        ),
      );
    }
    if (Platform.OS === "web") {
      const el = (browser.current = new Audio(browserClips[line]));
      el.volume = 0.72;
      el.onplaying = () => {
        if (browser.current === el) animate();
      };
      el.play().catch(() => {
        if (browser.current === el) quiet();
      });
    } else {
      player.replace(clip);
      player.volume = 0.72;
      player.play();
      animate();
    }
  }
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") quiet();
    });
    return () => {
      sub.remove();
      if (browser.current) browser.current.pause();
    };
  }, [player]);
  return (
    <Voice.Provider
      value={{
        muted,
        quiet,
        voice,
        say: (line) => {
          if (muted) return;
          const options = alternatives[line];
          if (!options) {
            speak(line);
            return;
          }
          const index = cursor.current[line] ?? 0;
          cursor.current[line] = (index + 1) % options.length;
          speak(options[index]);
        },
        toggle: () => {
          if (muted) speak("hello2");
          else quiet();
          onChange(!muted);
        },
      }}
    >
      {children}
    </Voice.Provider>
  );
}
