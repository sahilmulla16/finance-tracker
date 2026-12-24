import React, { useState } from "react";
import { View } from "react-native";
import {
  Laptop,
  Palmtree,
  ShieldCheck,
  Music2,
  Tv,
  Cloud,
  Play,
  Zap,
  Wifi,
  ChevronLeft,
  ChevronRight,
} from "lucide-react-native";
import { T, Enter, row, center, useT } from "../../ui";
import { Badge, Hero, Item, Meter, Note, Pair, Tabs, between } from "./Kit";
import { Insight } from "./inventory";
import {
  cash,
  goalData,
  palette,
  percent,
  payments,
  subscriptions,
  sum,
} from "./wallet";
import { IconButton } from "../Design";

function Goals() {
  const [index, set] = useState(0),
    [mode, choose] = useState(0);
  const g = goalData[index],
    extra = [0, 1000, 4000][mode],
    n = g.saved + extra,
    t = useT();
  return (
    <>
      <View style={between}>
        <IconButton
          label="Previous goal"
          icon={ChevronLeft}
          onPress={() => set((index + 2) % 3)}
        />
        <Enter key={index} style={[center, { gap: 7 }]}>
          <Badge
            size={52}
            Icon={[Laptop, Palmtree, ShieldCheck][index]}
            i={[3, 0, 1][index]}
          />
          <T weight="Bold" size={17}>
            {g.name}
          </T>
        </Enter>
        <IconButton
          label="Next goal"
          icon={ChevronRight}
          onPress={() => set((index + 1) % 3)}
        />
      </View>
      <View style={[row, center, { gap: 4 }]}>
        {goalData.map((_, i) => (
          <View
            key={i}
            style={{
              height: 5,
              borderRadius: 3,
              width: i === index ? 14 : 5,
              backgroundColor: i === index ? t.ink : t.line,
            }}
          />
        ))}
      </View>
      <Hero
        value={cash(n)}
        label={"of " + cash(g.target) + " · " + percent(n, g.target) + " saved"}
      />
      <Meter
        fraction={n / g.target}
        color={palette[[3, 0, 1][index]]}
        height={15}
      />
      <Pair name="Remaining" value={cash(g.target - n)} emphasis />
      <Note>Try a one-time contribution</Note>
      <Tabs
        labels={["Current", "+₹1,000", "+₹4,000"]}
        index={mode}
        select={choose}
      />
    </>
  );
}
const costs = sum(subscriptions.map((s) => s.amount));
export function Savings({ kind }: { kind: Insight }) {
  const [mode, set] = useState(0),
    [review, update] = useState<string[]>(["Netflix"]),
    t = useT();
  if (kind === "goals") return <Goals />;
  const annual = kind === "subscriptions" && mode === 1,
    recurring = kind === "commitments",
    audit = kind === "review",
    upcoming = kind === "renewals";
  const list = recurring
    ? payments
    : upcoming
      ? subscriptions.filter((s) => mode || s.day <= 27)
      : audit
        ? [...subscriptions].sort((a, b) => b.amount - a.amount)
        : subscriptions;
  const amount =
    sum(
      list
        .filter((s) => !audit || review.includes(s.title))
        .map((s) => s.amount),
    ) * (annual ? 12 : 1);
  return (
    <>
      <Hero
        value={cash(amount)}
        label={
          audit
            ? "Monthly cost selected for review"
            : recurring
              ? "Due before Dec 31"
              : upcoming
                ? mode
                  ? "Due this month"
                  : "Dec 21–27"
                : "4 active plans · " + (annual ? "per year" : "per month")
        }
      />
      {kind === "subscriptions" && (
        <>
          <Tabs labels={["Monthly", "Annual"]} index={mode} select={set} />
          <Note align="center">
            {cash(costs)} monthly · {cash(costs * 12)} annually at current rates
          </Note>
        </>
      )}
      {upcoming && (
        <Tabs
          labels={["Next week", "Rest of month"]}
          index={mode}
          select={set}
        />
      )}
      {audit && (
        <Note>
          Netflix is your biggest subscription. Select plans to see their
          combined cost.
        </Note>
      )}
      <Enter key={mode}>
        {list.map((p) => {
          const i = [
            "Spotify",
            "Netflix",
            "iCloud+",
            "YouTube Premium",
            "Electricity",
            "Home internet",
          ].indexOf(p.title);
          const date = (
            <View
              style={[
                center,
                {
                  backgroundColor: t.soft,
                  width: 39,
                  height: 44,
                  borderRadius: 13,
                },
              ]}
            >
              <T weight="Bold" color={t.dark ? "#ffb386" : "#ae501e"} size={10}>
                DEC
              </T>
              <T weight="Heavy" size={16}>
                {p.day}
              </T>
            </View>
          );
          return (
            <Item
              key={p.title}
              title={p.title}
              detail={
                audit
                  ? p.note
                  : recurring || upcoming
                    ? "In " + (p.day - 20) + " days"
                    : "Renews Dec " + p.day
              }
              value={cash(p.amount * (annual ? 12 : 1))}
              icon={
                recurring || upcoming ? (
                  date
                ) : (
                  <Badge
                    Icon={[Music2, Tv, Cloud, Play, Zap, Wifi][i]}
                    i={[1, 4, 2, 0, 3, 5][i]}
                  />
                )
              }
              selected={audit ? review.includes(p.title) : undefined}
              action={
                audit
                  ? () =>
                      update(
                        review.includes(p.title)
                          ? review.filter((n) => n !== p.title)
                          : [...review, p.title],
                      )
                  : undefined
              }
              extra={
                audit ? undefined : p.note + " · " + cash(p.amount) + " monthly"
              }
            />
          );
        })}
      </Enter>
      {audit && <Note>Review only. No plan will be canceled.</Note>}
    </>
  );
}
