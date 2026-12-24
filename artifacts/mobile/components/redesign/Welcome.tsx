import React from "react";
import { Sparkles } from "lucide-react-native";
import { View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import Svg, {
  Path,
  G,
  Defs,
  Ellipse,
  Circle,
  LinearGradient as Grad,
  RadialGradient,
  Stop,
} from "react-native-svg";
import {
  Buddy,
  Reveal,
  VoiceToggle,
  Float,
  Logo,
  Tap,
  T,
  Button,
  Enter,
  center,
  row,
  useT,
  absolute,
} from "./ui";
import { useVoice } from "./Feedback";
function Gold({ size, angle }: { size: number; angle: number }) {
  const [flip, setFlip] = React.useState(false);
  const turn = useSharedValue(0),
    timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const motion = useAnimatedStyle(() => ({
    transform: [
      { perspective: 420 },
      { rotateY: turn.get() + "deg" },
      { translateY: -Math.sin((turn.get() * Math.PI) / 180) * 13 },
    ],
  }));
  React.useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const { say } = useVoice();
  function spin() {
    say(flip ? "wow" : "spark");
    if (timer.current) clearTimeout(timer.current);
    turn.set(flip ? 180 : 0);
    turn.set(withTiming(flip ? 0 : 180, { duration: 420 }));
    timer.current = setTimeout(() => setFlip((v) => !v), 210);
  }
  return (
    <Tap label="Flip rupee coin" onPress={spin} style={center}>
      <Float range={-7} ms={angle > 0 ? 2120 : 1720}>
        <Animated.View style={motion}>
          <View
            style={{
              transform: [{ rotate: angle + "deg" }, { scaleX: flip ? -1 : 1 }],
            }}
          >
            <Svg width={size} height={size} viewBox="0 0 80 80">
              <Defs>
                {[
                  ["edge", "#ffe290", "#e18a12", "#fdbc42", "#cd6903"],
                  ["rim", "#fff6b8", "#ffd266", "#ffb42f", "#ffd675"],
                  ["face", "#ffcd54", "#ffdf78", "#ffb535", "#f9990c"],
                ].map(([id, ...colors]) => (
                  <Grad key={id} id={id} x1="0%" x2="40%" y1="0%" y2="100%">
                    {colors.map((c, i) => (
                      <Stop key={c} offset={i / 3} stopColor={c} />
                    ))}
                  </Grad>
                ))}
              </Defs>
              <Ellipse cx="36" cy="41" rx="27" ry="35" fill="url(#edge)" />
              <Ellipse
                cx="43"
                cy="40"
                rx="27"
                ry="35"
                fill="url(#rim)"
                stroke="#ffe99b"
                strokeWidth={1.2}
              />
              <Ellipse
                cx="44"
                cy="40"
                rx="21"
                ry="28.5"
                fill="url(#face)"
                stroke="#ffeb95"
                strokeWidth="2"
              />
              <Path
                d="M24 43C22 14 48 0 60 21"
                stroke="#de8314"
                strokeWidth="1.3"
                fill="none"
              />
              {flip ? (
                <Path
                  d="M44 23L48 35 59 39 48 44 44 57 40 44 29 39 40 35Z"
                  fill="#fff1ae"
                />
              ) : (
                [3, 0].map((n) => (
                  <Path
                    key={n}
                    d="M36 26H53 M35 34H53 M40 26C52 26 52 42 36 42L47 55"
                    stroke={n ? "#d68512" : "#fff5ba"}
                    strokeWidth={4.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    translateY={n}
                    fill="none"
                  />
                ))
              )}
            </Svg>
          </View>
        </Animated.View>
      </Float>
    </Tap>
  );
}
export function Spark({ size = 20, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Path
        d="M15 1Q16 -1 17 1C19 11 20 13 30 15Q33 16 30 17C20 19 19 21 17 31Q16 33 15 31C13 21 12 19 2 17Q-1 16 2 15C12 13 13 11 15 1Z"
        fill={color}
      />
    </Svg>
  );
}
export function Scene({ size: s, pose = 0 }: { size: number; pose?: number }) {
  let t = useT();
  return (
    <View style={[center, { width: s, height: s * 0.86 }]}>
      <View style={absolute} pointerEvents="none">
        <Svg viewBox="0 0 380 327" width="100%" height="100%">
          <Defs>
            <RadialGradient id="shadow">
              <Stop offset={0} stopColor="#00865e" stopOpacity=".22" />
              <Stop offset={1} stopColor="#009264" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse cx={190} cy={307} rx={103} ry={12} fill="url(#shadow)" />
          <G transform="rotate(-24 190 160)">
            <Ellipse
              cx={190}
              cy={160}
              rx={184}
              ry={89}
              fill="none"
              stroke={t.dark ? "#81ddae60" : "#6ac5aa88"}
              strokeWidth="1.4"
              strokeDasharray="4 6"
            />
          </G>
          <Circle cx="96" cy="62" r="3" fill="#6fdab0" />
          <Circle cx="339" cy="184" r="3.5" fill="#6cdab4" />
          <Circle cx="117" cy="273" r="2.5" fill="#ffb849" />
          <Circle cx="227" cy="22" r="2.5" fill="white" />
        </Svg>
      </View>
      {[
        [0.118, 0.247, 23, "#ffc24b"],
        [0.2, 0.198, 11, "#fff"],
        [0.71, 0.09, 17, "#30b996"],
        [0.81, 0.74, 24, "#13ba91"],
        [0.88, 0.698, 12, "#ffc64d"],
        [0.45, 0.007, 17, "#fff"],
      ].map(([x, y, n, c], i) => (
        <Float
          key={i}
          style={{ position: "absolute", left: +x * s, top: +y * s * 0.86 }}
          range={4}
          ms={1300 + i * 245}
        >
          <Spark size={(+n * s) / 380} color={String(c)} />
        </Float>
      ))}
      <View style={{ position: "absolute", right: s * 0.052, top: s * 0.105 }}>
        <Gold size={s * 0.157} angle={26} />
      </View>
      <View style={{ position: "absolute", left: s * 0.043, bottom: s * 0.17 }}>
        <Gold size={s * 0.175} angle={-24} />
      </View>
      <Buddy size={s * 0.666} pose={pose} />
    </View>
  );
}
export default function Welcome({
  onStart,
  ai,
  signIn,
  w,
  h,
  top,
  bottom,
  footer,
}: {
  onStart: () => void;
  ai: () => void;
  signIn: () => void;
  w: number;
  h: number;
  top: number;
  bottom: number;
  footer?: React.ReactNode;
}) {
  let t = useT(),
    small = h < 730,
    sz = Math.min(w * 1.01, (h - top - bottom) * 0.49, 466),
    title = Math.min(w * 0.128, h * 0.062, 55);
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: t.bg,
        paddingTop: top + 8,
        paddingBottom: bottom + 8,
      }}
    >
      <LinearGradient
        style={absolute}
        colors={
          t.dark ? ["#144638", "#0e2e2a", t.bg] : ["#c0f5e4", "#e1fcf2", t.bg]
        }
        locations={[0, 0.32, 0.61]}
      />
      <View
        style={[
          { flex: 1, justifyContent: "space-evenly", alignItems: "center" },
        ]}
      >
        <Enter
          style={{
            width: "100%",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View style={{ position: "absolute", left: 18 }}>
            <Tap
              onPress={ai}
              label="Open Zeno AI"
              style={[
                row,
                center,
                {
                  borderRadius: 20,
                  height: 40,
                  paddingHorizontal: 12,
                  gap: 4,
                  backgroundColor: t.dark ? "#ffffff1b" : "#ffffff9a",
                },
              ]}
            >
              <Sparkles size={16} color={t.green} />
              <T weight="Heavy" size={13} color={t.green}>
                AI
              </T>
            </Tap>
          </View>
          <Logo size={small ? 29 : 34} />
          <View style={{ position: "absolute", right: 16 }}>
            <VoiceToggle />
          </View>
        </Enter>
        <Enter delay={60}>
          <Scene size={sz} />
        </Enter>
      </View>
      <View
        style={{
          justifyContent: "space-between",
          gap: small ? 10 : 17,
          paddingHorizontal: Math.max(22, w * 0.065),
          paddingBottom: small ? 14 : Math.min(42, h * 0.041),
        }}
      >
        <Enter delay={100}>
          <Reveal
            delay={125}
            pace={90}
            weight="Black"
            align="center"
            size={title}
            style={{ lineHeight: title * 1.04 }}
          >
            Your money.
          </Reveal>
          <Reveal
            delay={310}
            pace={100}
            weight="Black"
            align="center"
            color={t.green}
            size={title}
            style={{ lineHeight: title * 1.08 }}
          >
            Your clarity.
          </Reveal>
        </Enter>
        <Enter delay={425}>
          <Reveal
            delay={455}
            pace={28}
            align="center"
            color={t.muted}
            size={small ? 15 : 17}
            style={{
              alignSelf: "center",
              maxWidth: 348,
              lineHeight: small ? 21 : 25,
            }}
          >
            Understand your spending, build better money habits, and stay in
            control — without the daily hassle.
          </Reveal>
        </Enter>
      </View>
      <Enter delay={595} style={{ paddingHorizontal: 24, gap: small ? 2 : 9 }}>
        <Button title="Let's get started" arrow onPress={onStart} />
        <Tap
          label="Already have an account? Sign in"
          style={[row, center, { height: 44 }]}
          onPress={signIn}
        >
          <T color={t.muted} size={14}>
            Already have an account?{" "}
            <T size={14} weight="Heavy" color={t.green}>
              Sign in
            </T>
          </T>
        </Tap>
        {footer}
      </Enter>
    </View>
  );
}
