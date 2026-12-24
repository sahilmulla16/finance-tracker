import React from "react";
import { Image, View } from "react-native";
import Svg, {
  Defs,
  Path,
  LinearGradient,
  RadialGradient,
  Stop,
  Ellipse,
} from "react-native-svg";
import { Buddy, Float, center, absolute, useT } from "../ui";
import { Moment } from "./examples";

const props = [
  require("@/assets/redesign/icon0.png"),
  null,
  null,
  null,
  null,
  require("@/assets/redesign/icon5.png"),
  null,
  require("@/assets/redesign/icon7.png"),
  require("@/assets/redesign/icon8.png"),
];
function Bag({ size }: { size: number }) {
  const id = React.useId().replace(/[^a-z0-9]/gi, "");
  return (
    <Svg width={size} height={size} viewBox="0 0 64 68">
      <Defs>
        <LinearGradient id={id + "front"} x1="5%" y1="0%" x2="80%" y2="100%">
          <Stop offset="0" stopColor="#fff3ff" />
          <Stop offset=".25" stopColor="#d9b9ff" />
          <Stop offset=".78" stopColor="#a679ef" />
          <Stop offset="1" stopColor="#8663e7" />
        </LinearGradient>
        <LinearGradient id={id + "edge"} x1="60%" y1="0%" x2="10%" y2="100%">
          <Stop offset="0" stopColor="#b288ef" />
          <Stop offset=".9" stopColor="#6040b9" />
        </LinearGradient>
      </Defs>
      <Path
        d="M15 18L43 13Q53 12 54 20L61 49Q63 55 53 59L45 62L13 49Z"
        fill={"url(#" + id + "edge)"}
      />
      <Path
        d="M6 25Q6 18 14 18H40Q47 18 48 25L52 54Q53 62 44 63H10Q2 63 3 54Z"
        fill={"url(#" + id + "front)"}
        stroke="#b798f7"
        strokeWidth=".6"
      />
      <Path
        d="M10 21L41 21"
        stroke="#fff"
        opacity=".45"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <Path
        d="M17 26V16C17 0 37 0 37 16V26"
        stroke="#7c55ba"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M16 25V15C16 0 36 0 36 15V25"
        stroke="#fff0fd"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M27 33Q29 42 38 44Q29 45 27 55Q25 45 16 44Q25 42 27 33"
        fill="white"
      />
    </Svg>
  );
}
export function Illustration({
  example: m,
  size,
}: {
  example: Moment;
  size: number;
}) {
  const t = useT(),
    id = "a" + React.useId().replace(/[^a-z0-9]/gi, ""),
    s = size;
  return (
    <View style={[center, { width: s, height: s * 0.62, alignSelf: "center" }]}>
      <View pointerEvents="none" style={absolute}>
        <Svg width="100%" height="100%" viewBox="0 0 300 186">
          <Defs>
            <RadialGradient id={id}>
              <Stop
                offset="0"
                stopColor={t.dark ? "#1f101f" : "#715780"}
                stopOpacity={0.24}
              />
              <Stop offset="1" stopColor="#866589" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx="150" cy="173" rx="58" ry="8" fill={"url(#" + id + ")"} />
          {m.pose === 7 && (
            <Path
              d="M191 25L197 11 M202 33L216 22 M210 44L222 41"
              fill="none"
              stroke={t.dark ? "#ffbb82" : "#ff8c50"}
              strokeWidth="5"
              strokeLinecap="round"
            />
          )}
        </Svg>
        {[
          [57, 49, 16, "#ffa04a"],
          [94, 21, 12, "#fff"],
          [237, 125, 21, "#b689ff"],
          [262, 111, 10, "#fff"],
          [77, 145, 12, "#fff"],
        ].map(([x, y, n, c], i) => (
          <Float
            key={i}
            range={3}
            ms={1260 + 210 * i}
            style={{
              position: "absolute",
              left: s * (+x / 300),
              top: s * (+y / 300),
            }}
          >
            <Svg
              width={(+n * s) / 300}
              height={(+n * s) / 300}
              viewBox="0 0 24 24"
            >
              <Path
                d="M12 0 Q14 10 24 12 Q14 14 12 24 Q10 14 0 12 Q10 10 12 0"
                fill={String(c)}
              />
            </Svg>
          </Float>
        ))}
        <Float
          range={5}
          ms={1730}
          style={{ position: "absolute", left: s * 0.073, top: s * 0.315 }}
        >
          <View style={{ transform: [{ rotate: "-19deg" }] }}>
            {m.prop === -1 ? (
              <Bag size={s * 0.155} />
            ) : (
              <Image
                source={props[m.prop]}
                style={{ width: s * 0.16, height: s * 0.16 }}
              />
            )}
          </View>
        </Float>
        <Float
          range={6}
          ms={1350}
          style={{ position: "absolute", right: s * 0.064, top: s * 0.179 }}
        >
          <Image
            source={props[8]}
            style={{
              width: s * 0.14,
              height: s * 0.14,
              transform: [{ rotate: "23deg" }],
            }}
          />
        </Float>
      </View>
      <View style={{ marginBottom: s * 0.041 }}>
        <Buddy
          size={s * 0.536}
          pose={m.pose}
          celebrate={m.tint === 1 || m.tint === 5}
        />
      </View>
    </View>
  );
}
