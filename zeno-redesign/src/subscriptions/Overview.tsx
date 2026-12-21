import React, { useState } from "react";
import { View, ScrollView, PanResponder } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  CalendarDays,
  CalendarClock,
  ArrowUpDown,
  ChevronRight,
  Info,
  Plus,
  Repeat2,
  UserRound,
} from "lucide-react-native";
import { useFrame } from "../Frame";
import { T, Tap, row, center, useT, Enter } from "../ui";
import {
  Actions,
  Backdrop,
  between,
  swipeStyle,
  Cluster,
  Glow,
  Logo,
  orange,
  Rows,
  useUnit,
} from "./Common";
import {
  now,
  sum,
  monthly,
  money,
  byDate,
  forMonth,
  when,
  Plan,
  tint,
  Sort,
  bySort,
  monthStart,
} from "./data";

type Props = Actions & {
  plans: Plan[];
  sort: Sort;
  chooseSort: () => void;
  profile: () => void;
  info: () => void;
  list: () => void;
  calendar: (month: Date) => void;
};
export function Overview({
  plans,
  sort,
  chooseSort,
  profile,
  add,
  open,
  list,
  info,
  calendar,
}: Props) {
  const t = useT(),
    f = useFrame(),
    u = useUnit(),
    [annual, flip] = useState(false);
  const active = plans.filter((p) => p.active);
  const avg = active.reduce((s, p) => s + monthly(p), 0);
  const due = sum(forMonth(active, monthStart(now, annual ? 1 : 0)));
  const card = {
    borderRadius: u(26),
    backgroundColor: "#ffffff0e",
    overflow: "hidden" as const,
    height: u(179),
  };
  const swipe = React.useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) =>
          Math.abs(g.dx) > 15 && Math.abs(g.dy) < 10,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) > 24) flip(g.dx < 0);
        },
      }),
    [],
  );
  return (
    <View style={{ flex: 1, backgroundColor: "#000", paddingTop: f.top }}>
      <Backdrop />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: u(16),
          paddingBottom: f.bottom + 28,
        }}
      >
        <View style={[...between, { marginTop: u(11), marginBottom: u(11) }]}>
          <T weight="Bold" size={u(36)} style={{ letterSpacing: -1 }}>
            Overview
          </T>
          <Tap
            label="Subscription profile"
            onPress={profile}
            style={[
              center,
              {
                width: u(47),
                height: u(47),
                minWidth: 40,
                minHeight: 40,
                borderRadius: 28,
                borderWidth: 1,
                borderColor: "#ffc79c27",
                backgroundColor: "#ffffff08",
              },
            ]}
          >
            <UserRound
              size={u(28)}
              fill="#fff"
              strokeWidth={1.5}
              color="#fff"
            />
          </Tap>
        </View>
        <View style={[row, { gap: u(12) }]}>
          <View
            {...swipe.panHandlers}
            style={[
              card,
              swipeStyle,
              {
                flex: 1.78,
                paddingHorizontal: u(17),
                justifyContent: "space-evenly",
              },
            ]}
          >
            <View style={{ gap: u(2) }}>
              <View style={between}>
                <Tap
                  label="Switch average period"
                  onPress={() => flip(!annual)}
                  style={[row, { gap: u(7), minHeight: u(26) }]}
                >
                  <CalendarDays size={u(18)} color={orange} />
                  <T size={u(16)} color="#d1c1ba">
                    {annual ? "Yearly total" : "Monthly average"}
                  </T>
                </Tap>
                <Tap
                  label="How totals work"
                  onPress={info}
                  style={[center, { width: u(27), height: u(28) }]}
                >
                  <Info size={u(16)} color="#daccc8" />
                </Tap>
              </View>
              <Tap
                label="Toggle monthly and yearly"
                onPress={() => flip(!annual)}
              >
                <Enter key={String(annual)}>
                  <T
                    weight="Bold"
                    size={u(36)}
                    style={{ letterSpacing: -0.85 }}
                    adjustsFontSizeToFit
                    numberOfLines={1}
                  >
                    {money(avg * (annual ? 12 : 1))}
                  </T>
                </Enter>
              </Tap>
            </View>
            <View style={{ height: 0.7, backgroundColor: "#ffffff13" }} />
            <View style={[...between, { alignItems: "flex-end" }]}>
              <Tap
                label="Open billing calendar"
                onPress={() => calendar(monthStart(now, annual ? 1 : 0))}
                style={{ gap: u(4) }}
              >
                <View style={[row, { gap: 6 }]}>
                  <CalendarClock size={u(19)} color="#c8b5ae" />
                  <T color="#d1c1ba" size={u(16)}>
                    Due {annual ? "next" : "this"} month
                  </T>
                </View>
                <T size={u(20)}>{money(due)}</T>
              </Tap>
              <Tap
                label="Next summary"
                onPress={() => flip(!annual)}
                style={[row, center, { gap: 5, width: 29, height: 29 }]}
              >
                {[false, true].map((page) => (
                  <View
                    key={String(page)}
                    style={{
                      width: u(6),
                      height: u(6),
                      borderRadius: 5,
                      backgroundColor: annual === page ? orange : "#ffffff40",
                    }}
                  />
                ))}
              </Tap>
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Tap
              label="Active subscriptions"
              onPress={list}
              style={[
                card,
                swipeStyle,
                {
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingTop: u(6),
                  paddingBottom: u(9),
                },
              ]}
            >
              <Cluster size={u(111)} plans={active} />
              <View style={[row, { alignItems: "baseline", gap: 6 }]}>
                <T size={u(36)} weight="Bold">
                  {active.length}
                </T>
                <T size={u(16)} color="#d1c1ba">
                  Active
                </T>
              </View>
            </Tap>
          </View>
        </View>
        <Tap
          label="Add subscription"
          onPress={() => add()}
          style={[
            row,
            center,
            {
              gap: 6,
              borderRadius: 30,
              height: Math.max(45, u(52)),
              marginTop: u(11),
              backgroundColor: "#ffffff0c",
              borderColor: "#ffffff18",
              borderWidth: 1,
            },
          ]}
        >
          <Plus size={20} strokeWidth={1.4} color="#ddd" />
          <T size={Math.max(16, u(18))}>Add</T>
        </Tap>
        {!!active.length && (
          <>
            <T
              size={Math.max(19, u(23))}
              weight="Bold"
              style={{ marginTop: u(25), marginBottom: u(9) }}
            >
              Up next
            </T>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={u(225) + u(12)}
              decelerationRate="fast"
              style={{ marginHorizontal: -u(16) }}
              contentContainerStyle={{ paddingHorizontal: u(16), gap: u(12) }}
            >
              {[...active].sort(byDate).map((p) => (
                <Tap
                  key={p.id}
                  label={"Upcoming " + p.name}
                  onPress={() => open(p)}
                  style={{
                    width: u(225),
                    height: u(151),
                    overflow: "hidden",
                    borderRadius: u(24),
                    paddingHorizontal: u(17),
                    paddingTop: u(16),
                    paddingBottom: u(14),
                    justifyContent: "space-between",
                    backgroundColor: t.card,
                  }}
                >
                  <Glow color={tint(p)} x={13} y={5} r={82} alpha={0.27} />
                  <LinearGradient
                    colors={["#16161600", "#161616"]}
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      bottom: 0,
                      height: "70%",
                    }}
                  />
                  <View style={[...between, { alignItems: "flex-start" }]}>
                    <Logo p={p} size={u(47)} />
                    <View style={[row, { gap: 8 }]}>
                      <View
                        style={{
                          height: u(12),
                          width: u(12),
                          borderRadius: 12,
                          backgroundColor: when(p).soon ? orange : "#777",
                        }}
                      />
                      <T size={u(18)}>{when(p).short}</T>
                    </View>
                  </View>
                  <View style={{ gap: 1 }}>
                    <T size={u(21)} numberOfLines={1}>
                      {p.name}
                    </T>
                    <View style={[row, { gap: 5 }]}>
                      <Repeat2 size={u(16)} color={t.muted} />
                      <T size={u(14)} color={t.muted} numberOfLines={1}>
                        {p.cycle} for {money(p.cents)}
                      </T>
                    </View>
                  </View>
                </Tap>
              ))}
            </ScrollView>
          </>
        )}
        <View style={[...between, { marginTop: u(16), marginBottom: u(3) }]}>
          <Tap
            label="Subscriptions"
            onPress={list}
            style={[row, { gap: 4, minHeight: 44 }]}
          >
            <T size={Math.max(19, u(23))} weight="Bold">
              Subscriptions
            </T>
            <ChevronRight size={u(26)} strokeWidth={3.1} color="#888" />
          </Tap>
          <Tap
            label="Sort subscriptions"
            onPress={chooseSort}
            style={[row, { gap: 8, minHeight: 44 }]}
          >
            <T size={u(17)} color={t.muted}>
              {sort}
            </T>
            <ArrowUpDown color={t.muted} size={u(17)} />
          </Tap>
        </View>
        <Rows plans={[...active].sort(bySort(sort))} open={open} />
        <Tap
          label="Renewal calendar"
          onPress={() => calendar(now)}
          style={[row, center, { gap: 8, height: 54, marginTop: 10 }]}
        >
          <CalendarDays color={orange} size={20} />
          <T>Renewal calendar</T>
        </Tap>
      </ScrollView>
    </View>
  );
}
