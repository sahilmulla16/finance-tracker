import React, { useState } from "react";
import { View } from "react-native";
import {
  BellRing,
  BadgeCheck,
  ChartNoAxesCombined,
  ScanLine,
  CirclePlus,
  CalendarSync,
  PiggyBank,
  Wallet,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Target,
  ReceiptText,
} from "lucide-react-native";
import { T, Tap, Enter, center, row, useT } from "./ui";
import { Meter, Pair } from "./Widgets";
import { Profile } from "./model";
import { goals } from "./data";
const feature = {
  auto: [
    "Smart Auto-Track",
    "Automatically record supported payment notifications without manually entering every transaction.",
    ScanLine,
  ],
  insights: [
    "Spending Insights",
    "Understand your spending through meaningful summaries.",
    ChartNoAxesCombined,
  ],
  quick: ["Quick Add", "Record an expense in seconds.", CirclePlus],
  alerts: [
    "Budget Alerts",
    "Know when you're approaching your spending limit.",
    BellRing,
  ],
  moments: [
    "Zeno Moments",
    "Receive timely, contextual spending awareness messages.",
    Lightbulb,
  ],
  savings: ["Saving Goals", "Create goals and track your progress.", Target],
  progress: [
    "Savings Progress",
    "Understand how far you've come and what remains.",
    PiggyBank,
  ],
  awareness: [
    "Spending Awareness",
    "Identify spending habits that may leave less room for savings.",
    Wallet,
  ],
  renewals: [
    "Smart Renewals",
    "Keep track of recurring payments.",
    CalendarSync,
  ],
  reminders: [
    "Payment Reminders",
    "Receive reminders before recurring payments are due.",
    BellRing,
  ],
  commitments: [
    "Monthly Commitments",
    "Understand how much of your monthly budget goes towards recurring expenses.",
    ReceiptText,
  ],
  expense: ["Expense tracking", "Keep everyday expenses in one place.", Wallet],
} as const;
type Key = keyof typeof feature;
const variations: {
  title: string;
  desc: string;
  keys: Key[];
  focus: number[];
}[] = [
  {
    title: "Everyday spending, finally in focus.",
    desc: "Capture your everyday expenses and understand where your money goes.",
    keys: ["auto", "insights", "quick"],
    focus: [0, 2, 1, 1, 0],
  },
  {
    title: "Stay in control of your spending.",
    desc: "Understand your spending limits before small purchases become big expenses.",
    keys: ["alerts", "moments", "insights"],
    focus: [1, 0, 2, 0, 1],
  },
  {
    title: "Make room for what matters.",
    desc: "Turn your savings intentions into achievable goals.",
    keys: ["savings", "progress", "awareness"],
    focus: [1, 2, 2, 1, 0],
  },
  {
    title: "Know what's coming before it's due.",
    desc: "Stay aware of upcoming bills, subscriptions and recurring expenses.",
    keys: ["renewals", "reminders", "commitments"],
    focus: [1, 0, 1, 2, 1],
  },
  {
    title: "A simpler way to manage your money.",
    desc: "Everything you need to understand your finances, in one place.",
    keys: ["expense", "auto", "insights", "quick"],
    focus: [3, 2, 0, 1, 0],
  },
];
const charts = [
  ["Food & Drinks", "₹2,400", 1, "#11ac81"],
  ["Shopping", "₹1,800", 0.75, "#8b76d8"],
  ["Travel", "₹950", 0.396, "#f4a444"],
  ["Recharge", "₹499", 0.208, "#589dd1"],
] as const;
function Example({ id }: { id: Key }) {
  const t = useT(),
    [phase, step] = useState(0);
  if (id === "auto" || id === "quick") {
    const frames =
      id === "auto"
        ? [
            "Payment notification · ₹450 paid to Swiggy.",
            "Transaction detected.",
            "Category: Food & Drinks",
            "Expense recorded.",
          ]
        : ["Amount: ₹120", "Category: Food & Drinks", "Transaction saved."];
    const end = phase === frames.length - 1;
    return (
      <View style={{ gap: 10 }}>
        {frames.slice(0, phase + 1).map((v, i) => (
          <Enter key={i} style={[row, { gap: 9 }]}>
            <BadgeCheck color={t.green} size={18} />
            <T size={14} style={{ flex: 1 }} weight="Bold">
              {v}
            </T>
          </Enter>
        ))}
        <Tap
          style={[
            center,
            { backgroundColor: t.button, minHeight: 44, borderRadius: 18 },
          ]}
          onPress={() => step(end ? 0 : phase + 1)}
        >
          <T weight="Bold" size={14} color={t.buttonText}>
            {end
              ? "Replay example"
              : (id === "auto"
                  ? ["Detect transaction", "View category", "Record expense"]
                  : ["Choose category", "Save transaction"])[phase]}
          </T>
        </Tap>
      </View>
    );
  }
  if (id === "insights" || id === "awareness")
    return (
      <>
        {charts.map(([label, value, fraction, color]) => (
          <View key={label} style={{ gap: 5 }}>
            <Pair {...{ label, value }} />
            <Meter {...{ fraction, color }} />
          </View>
        ))}
      </>
    );
  if (id === "alerts")
    return (
      <>
        <Pair label="Monthly budget" value="₹20,000" />
        <T size={26} weight="Heavy">
          80% used
        </T>
        <Meter height={12} fraction={0.8} color="#efa748" />
        <Pair label="Spent" value="₹16,000" />
        <Pair label="Remaining" value="₹4,000" />
      </>
    );
  if (id === "moments")
    return (
      <T weight="Bold">
        Small expenses can add up. You've spent ₹850 on food today.
      </T>
    );
  if (id === "savings" || id === "progress")
    return (
      <>
        <T weight="Heavy" size={19}>
          New laptop
        </T>
        <Pair label="Target" value="₹60,000" />
        <Pair label="Saved" value="₹24,000 · 40%" />
        <Meter fraction={0.4} height={12} />
        <Pair label="Remaining" value="₹36,000" />
      </>
    );
  if (id === "reminders")
    return <T weight="Bold">Netflix renews tomorrow for ₹649.</T>;
  if (id === "expense")
    return (
      <>
        <Pair label="Swiggy · Food & Drinks" value="₹450" />
        <Pair label="Metro · Travel" value="₹60" />
      </>
    );
  return (
    <>
      <Pair label="Netflix" value="₹649" />
      <Pair label="Spotify" value="₹119" />
      <Pair label="Internet" value="₹999" />
      <View style={{ height: 1, backgroundColor: t.line }} />
      <Pair label="Monthly total" value="₹1,767" />
    </>
  );
}
export function Preview({ p }: { p: Profile }) {
  const t = useT(),
    v = variations[p.goal],
    first = v.keys[v.focus[p.challenge] ?? 0],
    [open, set] = useState<Key | null>(first);
  return (
    <View style={{ gap: 13 }}>
      <T weight="Heavy" size={22}>
        {v.title}
      </T>
      <T color={t.muted}>{v.desc}</T>
      {p.challenge >= 0 && (
        <T size={14} weight="Bold" color={t.green}>
          You said “{goals[p.goal].choices[p.challenge]}” Try{" "}
          {feature[first][0]} first.
        </T>
      )}
      {[first, ...v.keys.filter((k) => k !== first)].map((k, i) => {
        const [label, desc, Icon] = feature[k],
          active = open === k,
          C = active ? ChevronUp : ChevronDown;
        return (
          <Enter
            key={k}
            delay={i * 50}
            style={{
              backgroundColor: t.card,
              borderWidth: 1,
              borderColor: active ? t.green : t.line,
              borderRadius: 21,
            }}
          >
            <Tap
              label={label}
              onPress={() => set(active ? null : k)}
              style={{ gap: 7, padding: 15 }}
            >
              <View style={[row, { gap: 10 }]}>
                <Icon size={22} color={t.green} />
                <T weight="Heavy" size={17} style={{ flex: 1 }}>
                  {label}
                </T>
                <C color={t.muted} size={20} />
              </View>
              <T color={t.muted} size={14}>
                {p.goal === 1 && k === "insights"
                  ? "Understand which categories contribute most to your expenses."
                  : desc}
              </T>
            </Tap>
            {active && (
              <Enter
                style={{
                  gap: 10,
                  margin: 10,
                  marginTop: 0,
                  padding: 15,
                  borderRadius: 15,
                  backgroundColor: t.soft,
                }}
              >
                <T
                  size={12}
                  weight="Heavy"
                  color={t.green}
                  style={{ letterSpacing: 1 }}
                >
                  EXAMPLE DATA · INR
                </T>
                <Example id={k} />
              </Enter>
            )}
          </Enter>
        );
      })}
    </View>
  );
}
