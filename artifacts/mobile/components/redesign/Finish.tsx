import React, { useEffect, useState } from "react";
import { Image, View, ScrollView } from "react-native";
import {
  ArrowUpRight,
  CalendarDays,
  Settings2,
  Trash2,
  ReceiptText,
  Moon,
  Sun,
} from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { goals, currencies, times } from "./data";
import { Profile, Patch, money, wait, save, validAmount } from "./model";
import { features } from "./Setup";
import {
  T,
  Tap,
  Button,
  Enter,
  Buddy,
  center,
  row,
  useT,
  Logo,
  VoiceToggle,
  Reveal,
} from "./ui";
import { useVoice } from "./Feedback";
import { Scene } from "./Welcome";
import { Field, Pair, Sheet, Meter, LinkButton } from "./Widgets";
import { useFrame } from "./Frame";
export function Summary({ p }: { p: Profile }) {
  const t = useT(),
    enabled = features
      .filter((f, i) => p.features[i].state === "Ready")
      .map((f) => f.label);
  const pairs = [
    ["Your goal", goals[p.goal].title],
    ["Your challenge", goals[p.goal].choices[p.challenge] ?? "Skipped"],
    ["Your timeline", times[p.time]],
    ["Your currency", currencies[p.currency].slice(0, 2).join(" · ")],
    ...(p.budget
      ? [["Your monthly budget", money(+p.budget, p.currency)]]
      : []),
    ["Enabled features", enabled.join(", ") || "None yet"],
  ];
  return (
    <View style={{ gap: 19 }}>
      <View
        style={{
          backgroundColor: t.soft,
          borderRadius: 23,
          paddingHorizontal: 17,
        }}
      >
        {pairs.map(([label, value], i) => (
          <Enter
            key={label}
            delay={i * 40}
            style={{
              paddingVertical: 13,
              borderTopColor: t.line,
              borderTopWidth: i ? 1 : 0,
            }}
          >
            <Pair label={label} value={value} />
          </Enter>
        ))}
      </View>
      <T size={17} align="center" weight="Heavy" color={t.green}>
        {goals[p.goal].end}
      </T>
    </View>
  );
}
const messages = [
  "Preparing your personal finance space.",
  "Applying your preferences.",
  "Getting your features ready.",
  "You're ready to go!",
];
export function Launch({
  p,
  finish,
}: {
  p: Profile;
  finish: (v: Profile) => void;
}) {
  const t = useT(),
    [phase, advance] = useState(0),
    [failed, fail] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    async function run() {
      try {
        // Demo pacing. Replace delays with the corresponding awaited integration work.
        await wait(380);
        if (!active) return;
        advance(1);
        await Promise.all([save(p), wait(380)]);
        if (!active) return;
        advance(2);
        const done = { ...p, step: 11, complete: true };
        await Promise.all([save(done), wait(380)]);
        if (!active) return;
        advance(3);
        await wait(360);
        if (active) finish(done);
      } catch {
        if (active) fail(true);
      }
    }
    run();
    return () => {
      active = false;
    };
  }, [attempt]);
  return (
    <View style={[center, { flex: 1, padding: 27, gap: 19 }]}>
      <Scene size={256} pose={[2, 4, 1, 3][phase]} />
      <Reveal weight="Black" align="center" size={30}>
        Making Zeno yours...
      </Reveal>
      <View style={{ width: "78%" }}>
        <Meter fraction={(phase + 1) / 4} />
      </View>
      {failed ? (
        <>
          <T color={t.danger}>Couldn't save your preferences on this device.</T>
          <Button
            title="Try again"
            onPress={() => {
              fail(false);
              advance(0);
              retry((n) => n + 1);
            }}
          />
        </>
      ) : (
        <Enter key={phase}>
          <T accessibilityLiveRegion="polite" align="center" color={t.muted}>
            {messages[phase]}
          </T>
        </Enter>
      )}
    </View>
  );
}
export function Home({
  subscriptions,
  moments,
  ai,
  p,
  open,
  toggle,
}: {
  p: Profile;
  open: (which: string) => void;
  toggle: () => void;
  ai: () => void;
  moments: () => void;
  subscriptions: () => void;
}) {
  const f = useFrame(),
    t = useT(),
    now = new Date();
  const expenses = p.expenses.filter(
    (e) =>
      e.currency === p.currency &&
      new Date(e.id).getMonth() === now.getMonth() &&
      new Date(e.id).getFullYear() === now.getFullYear(),
  );
  const spent = expenses.reduce((a, e) => a + e.amount, 0),
    amt = (n: number) => money(n, p.currency);
  return (
    <View style={{ flex: 1, paddingTop: f.top }}>
      <View
        style={[
          row,
          { paddingHorizontal: 22, justifyContent: "space-between" },
        ]}
      >
        <Logo size={29} />
        <View style={row}>
          <VoiceToggle />
          <Tap
            label="Switch theme"
            onPress={toggle}
            style={[center, { width: 44, height: 44 }]}
          >
            {t.dark ? (
              <Sun color={t.ink} size={21} />
            ) : (
              <Moon color={t.ink} size={21} />
            )}
          </Tap>
          <Tap
            label="Preferences"
            onPress={() => open("settings")}
            style={[
              center,
              {
                width: 44,
                height: 44,
                backgroundColor: t.soft,
                borderRadius: 24,
              },
            ]}
          >
            <Settings2 color={t.ink} size={22} />
          </Tap>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 22, gap: 18 }}>
        <View style={[row, { justifyContent: "space-between" }]}>
          <View style={{ flex: 1, gap: 3 }}>
            <T size={30} weight="Black">
              Hi{p.name ? ", " + p.name : ""}!
            </T>
            <T color={t.muted}>Your demo wallet</T>
          </View>
          <Buddy size={87} />
        </View>
        <LinearGradient
          colors={["#126d56", "#05372f"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: 25, padding: 23, gap: 11 }}
        >
          <T color="#cbf8e7" size={15}>
            Spent this month
          </T>
          <T
            weight="Black"
            color="#fff"
            size={38}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {amt(spent)}
          </T>
          {!!p.budget ? (
            <>
              <Meter fraction={spent / +p.budget} color="#54d6a4" />
              <T color="#fff" size={14}>
                {amt(Math.abs(+p.budget - spent))}{" "}
                {spent > +p.budget ? "over budget" : "left"} · {amt(+p.budget)}{" "}
                budget
              </T>
            </>
          ) : (
            <T color="#fff" size={14}>
              {currencies[p.currency][0]} · No budget set
            </T>
          )}
        </LinearGradient>
        <Tap label="Open Zeno AI" onPress={ai}>
          <LinearGradient
            colors={t.dark ? ["#483444", "#2c2844"] : ["#fff0e1", "#efe6fa"]}
            start={{ x: 0.05, y: 0 }}
            end={{ x: 0.95, y: 0.8 }}
            style={[row, { gap: 11, padding: 12, borderRadius: 23 }]}
          >
            <Image
              source={require("@/assets/redesign/pose8.png")}
              style={{ width: 49, height: 49 }}
            />
            <View style={{ flex: 1 }}>
              <T weight="Heavy">Zeno AI</T>
              <T size={14} color={t.muted}>
                Ask about your spending
              </T>
            </View>
            <ArrowUpRight color={t.ink} size={20} />
          </LinearGradient>
        </Tap>
        <Tap
          label="Open Zeno Moments"
          onPress={moments}
          style={[
            row,
            {
              gap: 11,
              padding: 12,
              borderRadius: 23,
              backgroundColor: t.dark ? "#342d43" : "#f3edf9",
            },
          ]}
        >
          <Image
            source={require("@/assets/redesign/pose7.png")}
            style={{ width: 49, height: 49 }}
          />
          <View style={{ flex: 1 }}>
            <T weight="Heavy">Zeno Moments</T>
            <T color={t.muted} size={14}>
              Preview alerts and celebrations
            </T>
          </View>
          <ArrowUpRight color={t.ink} size={20} />
        </Tap>
        <Tap
          label="Open subscription tracker"
          onPress={subscriptions}
          style={[
            row,
            {
              gap: 11,
              padding: 12,
              borderRadius: 23,
              backgroundColor: t.dark ? "#36221e" : "#ffede3",
            },
          ]}
        >
          <View style={[center, { width: 49, height: 49 }]}>
            <CalendarDays size={31} color="#ea681e" />
          </View>
          <View style={{ flex: 1 }}>
            <T weight="Heavy">Subscriptions</T>
            <T color={t.muted} size={14}>
              Track plans and renewals
            </T>
          </View>
          <ArrowUpRight color={t.ink} size={20} />
        </Tap>
        <Button title="Add expense" onPress={() => open("add")} />
        <T weight="Heavy" size={21}>
          Recent expenses
        </T>
        {p.expenses.length === 0 ? (
          <View
            style={[
              center,
              {
                padding: 19,
                gap: 9,
                backgroundColor: t.soft,
                borderRadius: 21,
              },
            ]}
          >
            <ReceiptText color={t.green} size={25} />
            <T size={15} align="center" color={t.muted}>
              Your first expense will appear here.
            </T>
          </View>
        ) : (
          p.expenses.map((e) => (
            <View key={e.id} style={[row, { gap: 8 }]}>
              <View style={{ flex: 1 }}>
                <T weight="Bold">{e.note || e.category}</T>
                <T color={t.muted} size={13}>
                  {e.category} · {new Date(e.id).toLocaleDateString()}
                </T>
              </View>
              <T weight="Heavy" style={{ maxWidth: "44%" }}>
                {money(e.amount, e.currency)}
              </T>
              <Tap
                label="Delete expense"
                onPress={() => open("delete" + e.id)}
                style={[center, { width: 44, height: 44 }]}
              >
                <Trash2 size={18} color={t.muted} />
              </Tap>
            </View>
          ))
        )}
        <LinkButton label="Manage features" action={() => open("manage")} />
      </ScrollView>
    </View>
  );
}
export function Add({
  p,
  patch,
  close,
}: {
  p: Profile;
  patch: Patch;
  close: () => void;
}) {
  const { say } = useVoice();
  const t = useT(),
    [amount, set] = useState(""),
    [note, describe] = useState(""),
    [category, select] = useState("Food & Drinks");
  return (
    <Sheet title="Add expense" close={close}>
      <Field
        title={"Amount in " + currencies[p.currency][0]}
        value={amount}
        onChangeText={(v) => set(v.replace(/,/g, ""))}
        keyboardType="decimal-pad"
        error={
          amount && !validAmount(amount)
            ? "Enter a positive amount with up to two decimals."
            : ""
        }
        placeholder="0.00"
      />
      <Field
        title="Note (optional)"
        value={note}
        onChangeText={describe}
        maxLength={50}
        placeholder="What was it for?"
      />
      <T weight="Bold">Category</T>
      <View style={[row, { gap: 8, flexWrap: "wrap" }]}>
        {["Food & Drinks", "Shopping", "Travel", "Bills", "Other"].map((c) => (
          <Tap
            selected={c === category}
            onPress={() => select(c)}
            key={c}
            style={[
              center,
              {
                backgroundColor: category === c ? t.button : t.soft,
                height: 44,
                paddingHorizontal: 15,
                borderRadius: 23,
              },
            ]}
          >
            <T
              size={14}
              weight="Bold"
              color={category === c ? t.buttonText : t.ink}
            >
              {c}
            </T>
          </Tap>
        ))}
      </View>
      <Button
        title="Save expense"
        disabled={!validAmount(amount)}
        onPress={() => {
          say("saved");
          patch({
            expenses: [
              {
                id: Date.now(),
                amount: +amount,
                note: note.trim(),
                category,
                currency: p.currency,
              },
              ...p.expenses,
            ],
          });
          close();
        }}
      />
    </Sheet>
  );
}
