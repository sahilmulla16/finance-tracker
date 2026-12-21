import React, { useState, useMemo } from "react";
import { View, ScrollView, PanResponder } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  ChartColumn,
  Plus,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react-native";
import { useFrame } from "../Frame";
import { T, Tap, Enter, center, row, useT } from "../ui";
import {
  Actions,
  Backdrop,
  between,
  Logo,
  Round,
  Rows,
  swipeStyle,
} from "./Common";
import {
  Plan,
  Cycle,
  monthStart,
  months,
  daysIn,
  tint,
  forMonth,
  money,
  sum,
  dueDate,
  dateLabel,
} from "./data";
export type Filter = Cycle | "All";
type Props = Actions & {
  plans: Plan[];
  day: Date;
  pick: (d: Date) => void;
  filter: Filter;
  choose: () => void;
  overview: () => void;
  jump: () => void;
};
function Tile({
  date,
  chosen,
  items,
  select,
  unit,
}: {
  date: Date | null;
  chosen: boolean;
  items: Plan[];
  select: () => void;
  unit: number;
}) {
  const t = useT();
  const has = items.length > 0,
    first = items[0];
  const top = has ? tint(first) + "19" : "#f7f7f7";
  const color = chosen ? t.ink : has ? "#555" : "#777";
  return (
    <View style={{ width: "14.285714%", paddingHorizontal: unit * 3.5 }}>
      <Tap
        label={
          date
            ? dateLabel(date) + " · " + items.length + " renewals"
            : "Outside month"
        }
        disabled={!date}
        selected={chosen}
        onPress={select}
      >
        <LinearGradient
          colors={
            chosen
              ? ["#aca5ff", "#dddbef", "#ffe5c7", "#f5a99f"]
              : ["#ffffff00", "#ffffff00", "#ffffff00", "#ffffff00"]
          }
          start={{ x: 0.04, y: 0.5 }}
          end={{ x: 1, y: 0.8 }}
          style={{
            padding: chosen ? 1.8 : 0,
            borderRadius: 13 * unit,
            height: Math.max(52, 61 * unit),
            boxShadow: chosen ? "0 3px 10px #ac7a672b" : "none",
          }}
        >
          <View
            style={{
              flex: 1,
              borderRadius: unit * (chosen ? 11.5 : 13),
              backgroundColor: chosen ? "#fff" : top,
              opacity: date ? 1 : 0.4,
              justifyContent: "center",
              alignItems: "center",
              paddingBottom: unit * 12,
            }}
          >
            {!!items.length && (
              <View
                style={[
                  row,
                  center,
                  {
                    flexDirection: "row-reverse",
                    paddingRight: items.length > 1 ? 4 : 0,
                  },
                ]}
              >
                {items
                  .slice(0, 2)
                  .reverse()
                  .map((p, i) => (
                    <View key={p.id} style={{ marginRight: i ? -6 : 0 }}>
                      <Logo
                        p={p}
                        size={unit * (items.length > 1 ? 22 : 27)}
                        shadow
                      />
                    </View>
                  ))}
              </View>
            )}
            {date && (
              <T
                size={Math.max(10, 11 * unit)}
                color={color}
                weight={chosen ? "Heavy" : "Book"}
                style={{
                  position: "absolute",
                  bottom: unit * 4,
                  right: unit * 6,
                }}
              >
                {date.getDate()}
              </T>
            )}
            {items.length > 2 && (
              <T size={10} style={{ position: "absolute", left: 4, bottom: 4 }}>
                +{items.length - 2}
              </T>
            )}
          </View>
        </LinearGradient>
      </Tap>
    </View>
  );
}
export function Calendar({
  plans,
  day,
  pick,
  open,
  add,
  filter,
  choose,
  overview,
  jump,
}: Props) {
  const f = useFrame(),
    t = useT(),
    unit = Math.min(1.14, f.w / 376),
    u = (n: number) => Math.round(unit * n);
  const [focused, focus] = useState(false);
  const valid = plans.filter((p) => filter === "All" || p.cycle === filter);
  const thisMonth = forMonth(valid, day).sort(
    (a, b) => +dueDate(a, day) - +dueDate(b, day),
  );
  const previous = monthStart(day, -1),
    total = sum(thisMonth),
    delta = total - sum(forMonth(valid, previous));
  const start = (monthStart(day).getDay() + 6) % 7,
    count = Math.ceil((start + daysIn(day)) / 7) * 7;
  const month = months[day.getMonth()] + " " + day.getFullYear();
  function change(n: number) {
    const d = monthStart(day, n);
    d.setDate(Math.min(day.getDate(), daysIn(d)));
    pick(d);
    focus(false);
  }
  const gesture = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) =>
          Math.abs(g.dx) > 18 && Math.abs(g.dx) > 2 * Math.abs(g.dy),
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) > 40) change(g.dx < 0 ? 1 : -1);
        },
      }),
    [day],
  );
  const selected = thisMonth.filter(
    (p) => dueDate(p, day).getDate() === day.getDate(),
  );
  return (
    <View style={{ flex: 1, paddingTop: f.top, backgroundColor: "#fff" }}>
      <Backdrop />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: u(19),
          paddingBottom: f.bottom + 26,
        }}
      >
        <View style={[...between, { marginTop: u(17), marginBottom: u(13) }]}>
          <Round icon={Plus} label="Add subscription" press={() => add(day)} />
          <Tap
            label="Filter calendar"
            onPress={choose}
            style={[
              row,
              center,
              {
                backgroundColor: "#ffffffad",
                borderRadius: 28,
                paddingHorizontal: 15,
                minWidth: u(66),
                height: 40,
                gap: 4,
                borderWidth: 1,
                borderColor: "#ffffff99",
                boxShadow: "0 2px 8px #24102413, 0 1px 2px #0000000d",
              },
            ]}
          >
            <T size={16} weight="Bold">
              {filter}
            </T>
            <ChevronsUpDown size={14} color={t.muted} />
          </Tap>
          <Round icon={ChartColumn} label="Open overview" press={overview} />
        </View>
        <View {...gesture.panHandlers} style={swipeStyle}>
          <View style={[row, center, { gap: 5 }]}>
            <Tap
              label="Previous month"
              onPress={() => change(-1)}
              style={[center, { width: 40, height: u(34) }]}
            >
              <ChevronLeft color="#aaa" size={16} />
            </Tap>
            <Tap
              label="Select month"
              onPress={jump}
              style={[center, { minHeight: u(34) }]}
            >
              <T size={u(14)} color="#777">
                {month}
              </T>
            </Tap>
            <Tap
              label="Next month"
              onPress={() => change(1)}
              style={[center, { width: 40, height: u(34) }]}
            >
              <ChevronRight color="#aaa" size={16} />
            </Tap>
          </View>
          <Enter
            key={month + filter + total}
            style={[center, { gap: u(8), marginTop: -u(5) }]}
          >
            <T
              weight="Heavy"
              size={u(45)}
              style={{ letterSpacing: -u(2) }}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {money(total, 3).replace("$ ", "$")}
            </T>
            <View
              style={{
                borderRadius: 24,
                backgroundColor: "#5951460e",
                paddingVertical: u(5),
                paddingHorizontal: u(12),
              }}
            >
              <T size={Math.max(12, u(13))}>
                {delta
                  ? money(Math.abs(delta)) +
                    (delta > 0 ? " more" : " less") +
                    " than " +
                    months[previous.getMonth()]
                  : "Same as " + months[previous.getMonth()]}
              </T>
            </View>
          </Enter>
          <View
            style={[
              row,
              { marginTop: u(21), marginHorizontal: -u(3), marginBottom: u(7) },
            ]}
          >
            {"MTWTFSS".split("").map((d, i) => (
              <T
                key={i}
                align="center"
                size={u(12)}
                color="#929292"
                style={{ flex: 1 }}
              >
                {d}
              </T>
            ))}
          </View>
          <Enter
            key={month}
            style={[
              row,
              { flexWrap: "wrap", marginHorizontal: -u(3), rowGap: u(9) },
            ]}
          >
            {Array.from({ length: count }, (_, i) => {
              const n = i - start + 1,
                date =
                  n < 1 || n > daysIn(day)
                    ? null
                    : new Date(day.getFullYear(), day.getMonth(), n);
              return (
                <Tile
                  key={i}
                  unit={unit}
                  date={date}
                  chosen={day.getDate() === n}
                  select={() => {
                    if (date) {
                      pick(date);
                      focus(true);
                    }
                  }}
                  items={thisMonth.filter(
                    (p) => dueDate(p, day).getDate() === n,
                  )}
                />
              );
            })}
          </Enter>
        </View>
        <View style={[...between, { marginTop: 21, marginBottom: 11 }]}>
          <T weight="Bold" size={19}>
            {focused ? dateLabel(day) : "Renewals"}
          </T>
          <Tap
            label="Toggle day and month"
            style={{ paddingVertical: 8 }}
            onPress={() => focus(!focused)}
          >
            <T color={t.muted} size={14}>
              {focused ? "Show month" : dateLabel(day) + " only"}
            </T>
          </Tap>
        </View>
        {focused && !selected.length ? (
          <Tap
            label="Add on this day"
            onPress={() => add(day)}
            style={[
              center,
              {
                backgroundColor: t.soft,
                padding: 19,
                borderRadius: 22,
                gap: 5,
              },
            ]}
          >
            <T color={t.muted} size={14}>
              No renewals on {dateLabel(day)}
            </T>
            <T weight="Bold" size={15}>
              + Add subscription
            </T>
          </Tap>
        ) : (
          <Rows
            plans={focused ? selected : thisMonth}
            month={focused ? undefined : day}
            calendar
            open={open}
          />
        )}
      </ScrollView>
    </View>
  );
}
