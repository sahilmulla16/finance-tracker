import React, { useEffect } from "react";
import { View, Image, Platform } from "react-native";
import Animated, {
  SharedValue,
  withRepeat,
  withTiming,
  withSpring,
  withDelay,
  withSequence,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  Easing,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, Image as SvgImage, Path, ClipPath } from "react-native-svg";
import { Asset } from "expo-asset";
import { Heart, Sparkle } from "lucide-react-native";
import { useVoice } from "./Feedback";
const poses = [
  require("@/assets/redesign/pose0.png"),
  require("@/assets/redesign/pose1.png"),
  require("@/assets/redesign/pose2.png"),
  require("@/assets/redesign/pose3.png"),
  require("@/assets/redesign/pose4.png"),
  require("@/assets/redesign/pose5.png"),
  require("@/assets/redesign/pose6.png"),
  require("@/assets/redesign/pose7.png"),
  require("@/assets/redesign/pose8.png"),
  require("@/assets/redesign/pose9.png"),
  require("@/assets/redesign/pose10.png"),
  require("@/assets/redesign/pose11.png"),
];

// Anchors are in the 240 unit character artboard. The eyes and mouth move independently.
const lips = [
  [139, 121, 20],
  [132, 119, 21],
  [139, 112, 20],
  [129.5, 108, 20],
  [138, 122, 21],
  [126, 114, 20],
  [135, 121, 20],
  [126.5, 119, 12],
  [132, 126, 23],
  [130, 129, 21],
  [131, 105, 17],
  [108, 108, 29],
];
function Mouth({ size, pose }: { size: number; pose: number }) {
  const { voice } = useVoice(),
    k = size / 240,
    [x, y, w] = lips[pose];
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, voice.get() * 5),
    transform: [
      { scaleX: 1 + voice.get() * 0.12 },
      { scaleY: 0.92 + voice.get() * 0.47 },
    ],
  }));
  if (pose === 5 || pose === 10 || pose === 11) return null;
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          width: (w + 1) * k,
          height: 20 * k,
          left: (x - w / 2 - 0.5) * k,
          top: (y - 10) * k,
          borderTopLeftRadius: k * 4,
          borderTopRightRadius: k * 4,
          borderBottomLeftRadius: k * 13,
          borderBottomRightRadius: k * 13,
          backgroundColor: "#51182a",
          overflow: "hidden",
        },
        style,
      ]}
    >
      <LinearGradient colors={["#390d15", "#8e2332"]} style={{ flex: 1 }} />
      <View
        style={{
          position: "absolute",
          bottom: -5 * k,
          left: k,
          width: w * k,
          height: 15 * k,
          borderRadius: k * 12,
          backgroundColor: "#fa7481",
        }}
      />
    </Animated.View>
  );
}
// Separate the waving hand and the two gesture marks from the torso.
// The pivot is the shoulder, in the same local coordinates as the clip paths.
function Wave({ size }: { size: number }) {
  const angle = useSharedValue(0),
    reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const wave = () =>
      angle.set(
        withSequence(
          withTiming(15, { duration: 185 }),
          withTiming(-6, { duration: 164 }),
          withTiming(11, { duration: 164 }),
          withSpring(0, { stiffness: 180, damping: 13 }),
        ),
      );
    const start = setTimeout(wave, 370);
    const next = setInterval(wave, 6950);
    return () => {
      clearTimeout(start);
      clearInterval(next);
    };
  }, [reduced]);
  const arm = useAnimatedStyle(() => ({
    transform: [{ rotate: angle.get() + "deg" }],
  }));
  const href =
    Platform.OS === "web" ? Asset.fromModule(poses[0]).uri : poses[0];
  return (
    <>
      <Svg width={size} height={size} viewBox="0 0 627 627">
        <Defs>
          <ClipPath id="torso">
            <Path d="M153 0H627V627H0V480H138C139 417 88 360 111 275L137 230L153 218Z" />
          </ClipPath>
        </Defs>
        <SvgImage
          x={0}
          y={0}
          width={627}
          height={627}
          href={href}
          clipPath="url(#torso)"
        />
      </Svg>
      <Animated.View
        style={[
          {
            position: "absolute",
            width: size,
            height: size,
            transformOrigin: "24% 60%",
          },
          arm,
        ]}
      >
        <Svg width={size} height={size} viewBox="0 0 627 627">
          <Defs>
            <ClipPath id="hand">
              <Path d="M10 165H128V252L99 270C130 295 115 342 160 352C178 358 179 407 147 411L119 422H10Z" />
            </ClipPath>
          </Defs>
          <SvgImage
            x={0}
            y={0}
            width={627}
            height={627}
            href={href}
            clipPath="url(#hand)"
          />
        </Svg>
      </Animated.View>
    </>
  );
}

function Eye({
  right,
  k,
  gaze,
  blink,
}: {
  right?: boolean;
  k: number;
  gaze: SharedValue<number>;
  blink: SharedValue<number>;
}) {
  const pupil = useAnimatedStyle(() => ({
    transform: [
      { translateX: k * (gaze.get() * 5 + (right ? -3 : 3)) },
      { translateY: 1.6 * k * Math.abs(gaze.get()) },
      { scaleY: 1 / Math.max(0.16, 1 - blink.get()) },
    ],
  }));
  const open = useAnimatedStyle(() => ({
    transform: [{ scaleY: 1 - blink.get() }],
    opacity: 1 - Math.max(0, blink.get() - 0.82) * 5,
  }));
  const closed = useAnimatedStyle(() => ({
    opacity: Math.max(0, blink.get() - 0.58) * 2.4,
  }));
  return (
    <View
      style={{
        position: "absolute",
        top: (right ? 77 : 84) * k,
        left: (right ? 147 : 87.5) * k,
        width: k * 39,
        height: k * 45,
      }}
    >
      <LinearGradient
        colors={right ? ["#b9efcf", "#f5eaca"] : ["#69dace", "#c9d3c7"]}
        style={{ flex: 1, borderRadius: 23 * k }}
      />
      <Animated.View
        style={[
          {
            position: "absolute",
            width: "100%",
            height: "100%",
            borderRadius: k * 23,
            overflow: "hidden",
            boxShadow: "0 1px 3px #13433744",
          },
          open,
        ]}
      >
        <LinearGradient
          colors={["#ffffff", "#fffdf7", right ? "#e7d7c3" : "#d0c9c7"]}
          start={{ x: 0.6, y: 0 }}
          end={{ x: 0.1, y: 1 }}
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <Animated.View
            style={[
              {
                borderRadius: k * 16,
                overflow: "hidden",
                width: k * 23,
                height: k * 28,
              },
              pupil,
            ]}
          >
            <Image
              source={poses[0]}
              fadeDuration={0}
              style={{
                position: "absolute",
                width: k * 240,
                height: k * 240,
                left: -(right ? 150 : 99.5) * k,
                top: -(right ? 87 : 93.5) * k,
              }}
            />
          </Animated.View>
        </LinearGradient>
      </Animated.View>
      <Animated.View
        style={[
          {
            position: "absolute",
            left: k,
            top: k * 17,
            width: k * 37,
            height: k * 24,
            borderRadius: k * 20,
            borderTopColor: "#161c21",
            borderTopWidth: k * 6,
          },
          closed,
        ]}
      />
    </View>
  );
}
function Burst({
  size,
  index,
  heart,
}: {
  size: number;
  index: number;
  heart: boolean;
}) {
  const flight = useSharedValue(0),
    Icon = heart ? Heart : Sparkle;
  useEffect(() => {
    flight.set(
      withDelay(
        index * 39,
        withTiming(1, { duration: 800, easing: Easing.out(Easing.quad) }),
      ),
    );
  }, []);
  const style = useAnimatedStyle(() => {
    const f = flight.get(),
      dir = index % 2 === 0 ? 1 : -1;
    return {
      opacity: Math.min(1, f * 9, (1 - f) * 4),
      transform: [
        { translateX: dir * size * (0.21 + f * (index < 2 ? 0.3 : 0.16)) },
        { translateY: -size * (0.04 + f * (index < 2 ? 0.27 : 0.54)) },
        { scale: 0.5 + f * 0.85 },
        { rotate: dir * 30 * f + "deg" },
      ],
    };
  });
  const c = heart
    ? index < 2
      ? "#fa6182"
      : "#ff95ac"
    : index < 2
      ? "#ffa932"
      : "#ffcf39";
  return (
    <Animated.View style={[{ position: "absolute" }, style]}>
      <Icon
        size={Math.min(20, Math.max(10, size * 0.105))}
        color={c}
        fill={c}
      />
    </Animated.View>
  );
}
export function Character({
  size,
  pose,
  reaction,
  celebrate,
}: {
  size: number;
  pose: number;
  reaction: number;
  celebrate: boolean;
}) {
  const reduced = useReducedMotion(),
    { voice } = useVoice();
  const breathe = useSharedValue(0),
    blink = useSharedValue(0),
    gaze = useSharedValue(0),
    jump = useSharedValue(0);
  const hero = pose === 0 && size > 140;
  useEffect(() => {
    if (reduced) return;
    breathe.set(
      withRepeat(
        withTiming(1, { duration: 1850, easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      ),
    );
  }, [reduced]);
  useEffect(() => {
    if (reduced || !hero) return;
    blink.set(0);
    const blinkNow = () =>
      blink.set(
        withSequence(
          withTiming(1, { duration: 86 }),
          withTiming(1, { duration: 56 }),
          withTiming(0, { duration: 112 }),
        ),
      );
    const first = setTimeout(blinkNow, 1650);
    const ongoing = setInterval(blinkNow, 4090);
    const look = setInterval(
      () =>
        gaze.set(
          withSequence(
            withTiming(Math.random() > 0.5 ? 1 : -1, { duration: 210 }),
            withDelay(720, withTiming(0, { duration: 300 })),
          ),
        ),
      3200,
    );
    return () => {
      clearTimeout(first);
      clearInterval(ongoing);
      clearInterval(look);
    };
  }, [hero, reduced]);
  useEffect(() => {
    if (reduced) return;
    jump.set(
      withSequence(
        withTiming(-0.28, { duration: 70 }),
        withSpring(reaction ? 1 : 0.55, { damping: 16, stiffness: 360 }),
        withSpring(0, { damping: 12, stiffness: 220 }),
      ),
    );
  }, [pose, reaction, reduced]);
  const movement = useAnimatedStyle(() => {
    const rise = breathe.get() - 0.5,
      hop = jump.get(),
      speech = reduced ? 0 : voice.get();
    return {
      transform: [
        { translateY: -size * (rise * 0.052 + hop * 0.089 + speech * 0.015) },
        {
          rotate:
            rise * 4 + hop * (reaction % 2 ? -10 : 9) + speech * 2 + "deg",
        },
        { scale: 1 + rise * 0.026 + hop * 0.055 },
      ],
    };
  });
  const follow = (x: number) => {
    if (hero && !reduced)
      gaze.set(
        withTiming(Math.max(-1, Math.min(1, (x / size) * 2 - 1)), {
          duration: 125,
        }),
      );
  };
  return (
    <View
      style={{
        width: size,
        height: size,
        justifyContent: "center",
        alignItems: "center",
      }}
      onTouchStart={(e) => follow(e.nativeEvent.locationX)}
      {...(Platform.OS === "web"
        ? {
            onMouseMove: (e: any) => follow(e.nativeEvent.offsetX),
            onMouseLeave: () => follow(size / 2),
          }
        : {})}
    >
      <Animated.View
        pointerEvents="none"
        style={[{ height: size, width: size }, movement]}
      >
        {hero ? (
          <Wave size={size} />
        ) : (
          <Image
            source={poses[pose]}
            fadeDuration={0}
            style={{ width: size, height: size }}
          />
        )}
        {hero && (
          <>
            <Eye k={size / 240} {...{ gaze, blink }} />
            <Eye right k={size / 240} {...{ gaze, blink }} />
          </>
        )}
        <Mouth size={size} pose={pose} />
      </Animated.View>
      {!reduced && (celebrate || reaction > 0) && (
        <View
          key={reaction}
          pointerEvents="none"
          style={{
            position: "absolute",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {[0, 1, 2, 3].map((i) => (
            <Burst
              key={i}
              index={i}
              size={size}
              heart={pose === 5 || pose === 4 || pose === 10 || pose === 11}
            />
          ))}
        </View>
      )}
    </View>
  );
}
