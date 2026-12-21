import React, { useState } from "react";
import { View } from "react-native";
import { ChevronLeft, ChevronRight, History } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { T, Enter, row, center, useT, Buddy } from "../../ui";
import {
  Badge,
  Hero,
  Item,
  Meter,
  Note,
  Pair,
  Ring,
  Tabs,
  Curve,
  Bars,
  Entries,
  between,
} from "./Kit";
import { Insight } from "./inventory";
import {
  cash,
  palette,
  percent,
  total,
  spent,
  prior,
  byCategory,
  ledger,
  week,
  weeks,
  sum,
} from "./wallet";
import { IconButton } from "../Design";
function Wrapped() {
  const t = useT(),
    [i, set] = useState(0);
  const pages = [
    [
      "Your December so far",
      ledger.length + " payments",
      "Across 5 categories",
      1,
    ],
    [
      "Your top category",
      "Food",
      cash(byCategory[0]) +
        " · " +
        percent(byCategory[0], spent) +
        " of spending",
      7,
    ],
    ["A familiar favourite", "Swiggy", "6 orders · ₹3,380", 11],
    ["Your highest-spend day", "December 10", "Amazon and Swiggy · ₹3,130", 4],
  ] as const;
  const [title, value, subtitle, pose] = pages[i];
  return (
    <LinearGradient
      colors={[
        palette[i] + (t.dark ? "42" : "26"),
        t.card,
        palette[(i + 3) % 6] + "1a",
      ]}
      style={{ margin: -9, padding: 16, gap: 16, borderRadius: 19 }}
    >
      <View style={[row, { gap: 4 }]}>
        {pages.map((_, j) => (
          <View key={j} style={{ flex: 1 }}>
            <Meter height={4} fraction={j <= i ? 1 : 0} color={t.ink} />
          </View>
        ))}
      </View>
      <Enter key={i} style={[center, { gap: 9 }]}>
        <T weight="Bold" size={15}>
          {title}
        </T>
        <Buddy pose={pose} size={118} />
        <Hero value={value} label={subtitle} />
      </Enter>
      <View style={between}>
        <IconButton
          label="Previous story"
          icon={ChevronLeft}
          onPress={() => set(i - 1)}
          disabled={!i}
        />
        <Note>{i + 1} of 4</Note>
        <IconButton
          label="Next story"
          primary
          icon={ChevronRight}
          onPress={() => set((i + 1) % 4)}
        />
      </View>
    </LinearGradient>
  );
}
function Health() {
  const [explain, set] = useState(0);
  return (
    <>
      <Ring
        values={[32, 24, 22, 22]}
        colors={[palette[1], palette[5], palette[2], "#cccccc60"]}
        index={-1}
      >
        <T size={34} weight="Heavy">
          78
        </T>
        <Note>out of 100</Note>
      </Ring>
      <Tabs labels={["Score", "How it works"]} index={explain} select={set} />
      {explain ? (
        <Note>
          This illustrative score combines budget pace, savings consistency and
          bill coverage. The points are sample ratings, not a credit score.
        </Note>
      ) : (
        <View style={{ gap: 9 }}>
          {["Budget pace", "Saving regularly", "Bill coverage"].map(
            (name, i) => (
              <View key={i} style={{ gap: 4 }}>
                <Pair
                  name={name}
                  value={["32 / 40", "24 / 30", "22 / 30"][i]}
                />
                <Meter
                  fraction={[0.8, 0.8, 22 / 30][i]}
                  color={palette[[1, 5, 2][i]]}
                />
              </View>
            ),
          )}
        </View>
      )}
    </>
  );
}
function HistoryCard() {
  const [mode, set] = useState(0);
  const vals = mode ? [3800, 5200, 4900, 5400] : [5770, 6020, 6340, 8380],
    months = ["Sep", "Oct", "Nov", "Dec"];
  return (
    <>
      <Tabs labels={["Food", "Groceries"]} index={mode} select={set} />
      <Hero
        value={cash(vals[3])}
        label={mode ? "₹500 above November" : "₹2,040 above November"}
      />
      <Enter key={mode}>
        <Curve values={vals} color={palette[mode]} active={3} />
        <View style={between}>
          {months.map((m) => (
            <Note key={m}>{m}</Note>
          ))}
        </View>
      </Enter>
      <Item
        icon={<Badge Icon={History} i={mode} />}
        title={mode ? "Back above ₹5,000" : "Food spending keeps rising"}
        detail="First 20 days of each month"
        extra={months.map((m, i) => m + " " + cash(vals[i])).join("  ·  ")}
      />
    </>
  );
}
function Period({ kind }: { kind: Insight }) {
  const monthly = kind === "monthly",
    daily = kind === "daily",
    patterns = kind === "behaviour";
  const sets = monthly
    ? [prior, spent]
    : patterns
      ? [0, 12, 17, 21].map((h, i) =>
          total(
            ledger.filter((e) => e.hour >= h && e.hour < [12, 17, 21, 24][i]),
          ),
        )
      : weeks.map((_, i) => total(week.filter((e) => e.day === 14 + i)));
  const [i, set] = useState(monthly ? 1 : patterns ? 2 : 6);
  const income = [42000, 45000][i],
    list = week.filter((e) => e.day === 14 + i);
  if (daily)
    return (
      <>
        <Hero
          value={cash(total(list))}
          label={
            (i === 6 ? "Today" : "Dec " + (14 + i)) +
            " · " +
            list.length +
            (list.length === 1 ? " payment" : " payments")
          }
        />
        <Tabs
          labels={["Dec 18", "Dec 19", "Today"]}
          index={i - 4}
          select={(j) => set(j + 4)}
        />
        <Enter key={i}>
          <Entries list={list} />
        </Enter>
      </>
    );
  if (monthly)
    return (
      <>
        <Tabs labels={["November", "December"]} index={i} select={set} />
        <Hero
          value={cash(income - sets[i])}
          label="Income less spending · Days 1–20"
        />
        <View>
          <Pair name="Income" value={cash(income)} />
          <Meter fraction={1} color={palette[1]} height={15} />
          <Pair name="Spending" value={cash(sets[i])} />
          <Meter fraction={sets[i] / income} color={palette[0]} height={15} />
        </View>
        <Pair name="Income spent" value={percent(sets[i], income)} />
        <Note>
          December’s surplus fell ₹280 versus the same period in November.
        </Note>
      </>
    );
  return (
    <>
      <Hero
        value={cash(sets[i])}
        label={
          patterns
            ? ["Before noon", "Noon to 5 PM", "5 PM to 9 PM", "After 9 PM"][i] +
              " · " +
              percent(sets[i], spent) +
              " of spending"
            : "Dec " +
              (14 + i) +
              " · " +
              list.length +
              (list.length === 1 ? " payment" : " payments")
        }
      />
      <Bars
        labels={patterns ? ["Morning", "Noon", "Evening", "Night"] : weeks}
        values={sets}
        active={i}
        select={set}
        color={patterns ? palette[3] : palette[2]}
      />
      {patterns ? (
        <View>
          <Pair
            name="Top time"
            value={
              ["Morning", "Noon", "Evening", "Night"][
                sets.indexOf(Math.max(...sets))
              ]
            }
          />
          <Pair name="Dinner deliveries" value="8 orders" />
          <Note>
            Evening orders at Swiggy and Zomato account for{" "}
            {cash(
              total(
                ledger.filter((e) => ["Swiggy", "Zomato"].includes(e.merchant)),
              ),
            )}
            .
          </Note>
        </View>
      ) : (
        <>
          <Pair name="Dec 14–20" value={cash(sum(sets))} />
          <Enter key={i}>
            <Entries list={list} />
          </Enter>
        </>
      )}
    </>
  );
}
export function Stories({ kind }: { kind: Insight }) {
  if (kind === "wrapped") return <Wrapped />;
  if (kind === "health") return <Health />;
  if (kind === "memory") return <HistoryCard />;
  return <Period kind={kind} />;
}
