import React, { useState } from "react";
import { View, ScrollView } from "react-native";
import { T, Tap, Enter, useT, row, center } from "../../ui";
import {
  Badge,
  Entries,
  Hero,
  Item,
  Meter,
  Note,
  Pair,
  Ring,
  Tabs,
  between,
} from "./Kit";
import { Insight, Follow } from "./inventory";
import {
  ledger,
  merchants,
  names,
  byCategory,
  cash,
  total,
  percent,
  palette,
  spent,
  prior,
  previous,
  signed,
} from "./wallet";

export function findCategory(text: string) {
  const s = text.toLowerCase();
  return /travel/.test(s)
    ? 2
    : Math.max(
        0,
        names.findIndex((n) => s.includes(n.toLowerCase())),
      );
}
export function findMerchant(text: string) {
  return merchants.find((m) => text.toLowerCase().includes(m.toLowerCase()));
}
function Filter({
  options,
  value,
  choose,
}: {
  options: string[];
  value: string;
  choose: (s: string) => void;
}) {
  const t = useT();
  return (
    <ScrollView
      style={{ flexGrow: 0 }}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 5 }}
    >
      {options.map((n) => (
        <Tap
          key={n}
          label={n}
          selected={n === value}
          onPress={() => choose(n)}
          style={[
            center,
            {
              minHeight: 36,
              paddingHorizontal: 13,
              borderRadius: 19,
              backgroundColor: value === n ? t.ink : t.soft,
            },
          ]}
        >
          <T size={13} color={n === value ? t.bg : t.ink}>
            {n}
          </T>
        </Tap>
      ))}
    </ScrollView>
  );
}
function Breakdown({ mode, follow }: { mode: Insight; follow: Follow }) {
  const [index, set] = useState(0),
    t = useT(),
    active = names[index],
    list = ledger.filter((x) => x.cat === index);
  const vendors = [...new Set(list.map((x) => x.merchant))]
    .map((title) => ({
      title,
      items: list.filter((e) => e.merchant === title),
    }))
    .sort((a, b) => total(b.items) - total(a.items));
  return (
    <>
      <Ring
        values={byCategory}
        index={index}
        next={() => set((index + 1) % names.length)}
      >
        <Enter key={index} style={[center, { gap: 1 }]}>
          <Badge i={index} size={26} />
          <T weight="Heavy" size={20}>
            {cash(byCategory[index])}
          </T>
          <Note>{active}</Note>
        </Enter>
      </Ring>
      {mode === "spending" ? (
        <>
          <View style={[row, center, { gap: 6 }]}>
            {names.map((n, i) => (
              <Tap
                key={n}
                label={n}
                selected={index === i}
                onPress={() => set(i)}
                style={[
                  center,
                  {
                    height: 41,
                    width: 41,
                    borderRadius: 22,
                    borderWidth: 1.4,
                    borderColor: index === i ? palette[i] : "transparent",
                  },
                ]}
              >
                <Badge i={i} size={31} />
              </Tap>
            ))}
          </View>
          <Enter key={active}>
            {vendors.map(({ title, items }) => (
              <Item
                key={title}
                title={title}
                icon={<Badge i={index} />}
                value={cash(total(items))}
                detail={
                  items.length === 1 ? "1 payment" : items.length + " payments"
                }
                action={() =>
                  follow("merchant", "What did I spend at " + title + "?")
                }
              />
            ))}
          </Enter>
        </>
      ) : (
        <View>
          {names.map((n, i) => (
            <Tap
              label={n}
              key={n}
              selected={i === index}
              onPress={() => set(i)}
              style={[row, { gap: 10, minHeight: 47 }]}
            >
              <Badge i={i} size={31} />
              <View style={{ flex: 1, gap: 5 }}>
                <View style={between}>
                  <T weight={i === index ? "Bold" : "Book"} size={14}>
                    {n}
                  </T>
                  <T size={13} color={t.muted}>
                    {percent(byCategory[i], spent)}
                  </T>
                </View>
                <Meter
                  height={4}
                  color={palette[i]}
                  fraction={byCategory[i] / spent}
                />
              </View>
              <T size={14} weight="Bold" align="right" style={{ width: 59 }}>
                {cash(byCategory[i])}
              </T>
            </Tap>
          ))}
        </View>
      )}
      <Tap
        label="Open category transactions"
        onPress={() =>
          follow(
            "category",
            "Show my " + active.toLowerCase() + " transactions",
          )
        }
        style={[
          center,
          { backgroundColor: t.soft, borderRadius: 24, minHeight: 40 },
        ]}
      >
        <T weight="Bold" size={14}>
          View {list.length} {active.toLowerCase()} payments
        </T>
      </Tap>
    </>
  );
}
export function Spending({
  kind,
  text,
  follow,
}: {
  kind: Insight;
  text: string;
  follow: Follow;
}) {
  const t = useT(),
    [mode, select] = useState(0),
    [filter, choose] = useState(
      kind === "merchant"
        ? (findMerchant(text) ?? "Swiggy")
        : kind === "category"
          ? names[findCategory(text)]
          : "All",
    );
  if (kind === "spending" || kind === "categories")
    return <Breakdown mode={kind} follow={follow} />;
  if (kind === "comparison" || kind === "changes") {
    const changes = byCategory
      .map((n, i) => ({ i, d: n - previous[i] }))
      .sort((a, b) => b.d - a.d);
    return (
      <>
        <Hero
          value={signed(spent - prior)}
          label={percent(spent - prior, prior) + " more · Dec 1–20 vs Nov 1–20"}
        />
        {kind === "comparison" ? (
          <>
            <Tabs
              labels={["Total", "Daily average"]}
              index={mode}
              select={select}
            />
            <Enter key={mode} style={{ gap: 8 }}>
              {[spent, prior].map((n, i) => (
                <View key={i} style={{ gap: 5 }}>
                  <Pair
                    name={i ? "November" : "December"}
                    value={cash(n / (mode ? 20 : 1))}
                  />
                  <Meter
                    fraction={n / spent}
                    height={20}
                    color={i ? palette[3] : palette[0]}
                  />
                </View>
              ))}
            </Enter>
            <Note>
              Both periods cover the first 20 days. The daily average rose by{" "}
              {cash((spent - prior) / 20)}.
            </Note>
          </>
        ) : (
          <View>
            {changes.map(({ i, d }) => (
              <Item
                key={i}
                icon={<Badge i={i} />}
                title={names[i]}
                detail={d > 0 ? "Increased" : "Decreased"}
                value={signed(d)}
                extra={
                  "Nov " +
                  cash(previous[i]) +
                  "  →  Dec " +
                  cash(byCategory[i]) +
                  "   ·   " +
                  percent(Math.abs(d), previous[i]) +
                  (d < 0 ? " less" : " more")
                }
              />
            ))}
          </View>
        )}
      </>
    );
  }
  if (kind === "largest") {
    const sorted = [...ledger]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, mode ? 10 : 5);
    return (
      <>
        <Tabs labels={["Top 5", "Top 10"]} index={mode} select={select} />
        <Hero
          value={cash(total(sorted))}
          label={percent(total(sorted), spent) + " of December spending"}
        />
        <Entries key={mode} list={sorted} rank />
      </>
    );
  }
  const merchant = kind === "merchant",
    options = merchant
      ? merchants
      : kind === "transactions"
        ? ["All", ...names]
        : names;
  const list = ledger.filter(
    (e) =>
      filter === "All" || (merchant ? e.merchant : names[e.cat]) === filter,
  );
  return (
    <>
      <Hero
        value={cash(total(list))}
        label={
          (filter === "All" ? "December" : filter) +
          " · " +
          list.length +
          (list.length === 1 ? " payment" : " payments")
        }
      />
      <Filter options={options} value={filter} choose={choose} />
      {merchant && (
        <View
          style={{
            backgroundColor: t.soft,
            paddingHorizontal: 12,
            borderRadius: 12,
            paddingVertical: 4,
          }}
        >
          <Pair name="Average order" value={cash(total(list) / list.length)} />
        </View>
      )}
      <Enter key={filter}>
        <Entries list={list} />
      </Enter>
    </>
  );
}
