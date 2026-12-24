import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import {
  ChevronDown,
  LayoutGrid,
  ArrowUpRight,
  Sparkle,
} from "lucide-react-native";
import { T, Tap, useT, row, center, Enter } from "../../ui";
import { card, glaze } from "../Design";
import { catalog, Insight, Follow } from "./inventory";
import {
  available,
  balance,
  bills,
  budget,
  byCategory,
  cash,
  forecast,
  goalData,
  incoming,
  ledger,
  names,
  payments,
  percent,
  prior,
  purchase,
  safe,
  saving,
  spent,
  subscriptions,
  total,
  wallets,
  week,
} from "./wallet";
import { Spending, findCategory, findMerchant } from "./Spending";
import { Planning } from "./Planning";
import { Savings } from "./Savings";
import { Stories } from "./Stories";
import { Note } from "./Kit";

function response(text: string): Record<Insight, [string, Insight, string]> {
  const categoryIdx = findCategory(text);
  const categoryName = names[categoryIdx] || "Food";
  const categoryTotal = total(ledger.filter((e) => e.cat === categoryIdx));
  const merchant = findMerchant(text) ?? ledger[0]?.merchant ?? "";
  const n = purchase(text);
  const txCount = ledger.length;
  const topCatIdx = byCategory.reduce(
    (best, val, idx) => (val > (byCategory[best] ?? 0) ? idx : best),
    0,
  );
  const topCatName = names[topCatIdx] || "Food";
  const topCatVal = byCategory[topCatIdx] || 0;
  const secondCatIdx = byCategory.reduce(
    (best, val, idx) =>
      idx !== topCatIdx && val > (best >= 0 ? byCategory[best] : -1)
        ? idx
        : best,
    -1,
  );
  const largestTx = [...ledger].sort((a, b) => b.amount - a.amount)[0];
  const now = new Date();
  const monthName = now.toLocaleString("en-US", { month: "long" });
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(0, daysInMonth - now.getDate());
  const budgetPct = budget > 0 ? Math.round((spent / budget) * 100) : 0;
  const todayTotal = total(ledger.filter((e) => e.day === now.getDate()));
  const weekTotal = total(week);
  const subTotal = subscriptions.reduce((s, p) => s + p.amount, 0);
  const topWalletIdx = balance.reduce(
    (best, val, idx) => (val > (balance[best] ?? -Infinity) ? idx : best),
    0,
  );
  const topGoal = goalData[0];
  const topGoalPct =
    topGoal && topGoal.target > 0
      ? Math.round((topGoal.saved / topGoal.target) * 100)
      : 0;
  const eveningCount = ledger.filter((e) => e.hour >= 18).length;

  return {
    spending: [
      txCount > 0
        ? `You spent ${cash(spent)} across ${txCount} payment${txCount === 1 ? "" : "s"} in ${monthName}. ${topCatName} leads at ${percent(topCatVal, spent)}.`
        : `No expenses recorded yet for ${monthName}. Log your first expense to see insights.`,
      "categories",
      "All categories",
    ],
    categories: [
      txCount > 0
        ? `${topCatName} accounts for ${cash(topCatVal)} of your ${cash(spent)} total.${secondCatIdx >= 0 && byCategory[secondCatIdx] > 0 ? ` ${names[secondCatIdx]} came next at ${cash(byCategory[secondCatIdx])}.` : ""}`
        : `No category spending recorded yet in ${monthName}.`,
      "changes",
      "What changed?",
    ],
    transactions: [
      txCount > 0
        ? `You made ${txCount} payment${txCount === 1 ? "" : "s"} this month. Tap a payment for details.`
        : `No transactions recorded this month yet.`,
      "largest",
      "Biggest expenses",
    ],
    largest: [
      largestTx
        ? `Your largest expense was ${cash(largestTx.amount)} for ${largestTx.merchant} on ${monthName} ${largestTx.day}.`
        : `No expenses logged yet this month.`,
      "comparison",
      "Compare months",
    ],
    comparison: [
      prior > 0
        ? `You spent ${cash(spent)} this month versus ${cash(prior)} last month (${percent(Math.abs(spent - prior), prior)} ${spent >= prior ? "more" : "less"}).`
        : `You’ve spent ${cash(spent)} so far in ${monthName}. Keep tracking to unlock month-over-month comparisons.`,
      "changes",
      "See what changed",
    ],
    changes: [
      prior > 0
        ? `${topCatName} led your spending at ${cash(topCatVal)} this month compared to ${cash(prior)} total last month.`
        : `${topCatName} leads your spending at ${cash(topCatVal)} so far this month.`,
      "leaks",
      "Find savings",
    ],
    merchant: [
      merchant
        ? `${merchant} accounts for ${cash(total(ledger.filter((e) => e.merchant.toLowerCase() === merchant.toLowerCase())))} of your ${monthName} spending.`
        : `No matching merchant expenses found in ${monthName}.`,
      "transactions",
      "All transactions",
    ],
    category: [
      `${categoryName} spending totals ${cash(categoryTotal)} so far in ${monthName}.`,
      "categories",
      "All categories",
    ],
    budget: [
      budget > 0
        ? `You’ve used ${budgetPct}% of your ${cash(budget)} budget with ${daysLeft} day${daysLeft === 1 ? "" : "s"} left in ${monthName}.`
        : `You’ve spent ${cash(spent)} in ${monthName}. Set a monthly budget to track your pace.`,
      "safe",
      "Safe to spend",
    ],
    leaks: [
      txCount > 0
        ? `Your top category is ${topCatName} (${cash(topCatVal)}). Try adjusting combinations below to see potential savings.`
        : `Log a few expenses so Zeno can spot savings opportunities.`,
      "advisor",
      "Plan savings",
    ],
    safe: [
      `After upcoming bills (${cash(bills)}), estimated living costs, and planned savings (${cash(saving)}), about ${cash(safe)} is available.`,
      "afford",
      "Try a purchase",
    ],
    forecast: [
      `At your current pace, you could finish ${monthName} with ${cash(forecast)} available.`,
      "cashflow",
      "See cash flow",
    ],
    afford: [
      n <= safe
        ? `${cash(n)} fits within your estimated ${cash(safe)} available balance.`
        : `${cash(n)} would exceed your estimated ${cash(safe)} available balance.`,
      "safe",
      "Check reserves",
    ],
    accounts: [
      `Your ${wallets.length} account${wallets.length === 1 ? "" : "s"} hold ${cash(available)} total.${wallets[topWalletIdx] ? ` Most of it is in ${wallets[topWalletIdx]}.` : ""}`,
      "safe",
      "What can I spend?",
    ],
    goals: [
      topGoal
        ? `You’ve saved ${topGoalPct}% of your ${topGoal.name} goal (${cash(topGoal.saved)} of ${cash(topGoal.target)}).`
        : `You don’t have any active savings goals yet. Create one to track progress here.`,
      "advisor",
      "Boost savings",
    ],
    advisor: [
      `Small trims in ${topCatName} or active subscriptions can boost your monthly savings.`,
      "goals",
      "See my goals",
    ],
    subscriptions: [
      subscriptions.length > 0
        ? `You have ${subscriptions.length} active subscription${subscriptions.length === 1 ? "" : "s"} totaling ${cash(subTotal)} per cycle.`
        : `No active subscriptions tracked yet.`,
      "review",
      "Review plans",
    ],
    renewals: [
      payments.length > 0
        ? `You have ${payments.length} upcoming renewal${payments.length === 1 ? "" : "s"} totaling ${cash(bills)}. Next up is ${payments[0].title}.`
        : `No upcoming subscription renewals found.`,
      "commitments",
      "All payments due",
    ],
    commitments: [
      bills > 0
        ? `Set aside ${cash(bills)} for ${payments.length} upcoming recurring payment${payments.length === 1 ? "" : "s"}.`
        : `You have no upcoming recurring commitments scheduled right now.`,
      "renewals",
      "Next renewals",
    ],
    review: [
      subscriptions.length > 0
        ? `${subscriptions[0].title} is ${cash(subscriptions[0].amount)} (${subscriptions[0].note.toLowerCase()}). Review your plans below.`
        : `Add subscriptions to get personalized renewal reviews.`,
      "subscriptions",
      "All subscriptions",
    ],
    behaviour: [
      txCount > 0
        ? `${eveningCount} of your ${txCount} expenses this month happened after 6 PM.`
        : `Track a few expenses so Zeno can highlight your spending habits.`,
      "memory",
      "Compare past habits",
    ],
    cashflow: [
      `Recorded income in ${monthName}: ${cash(incoming)}. Adjust spending scenarios below to see how your balance shifts.`,
      "forecast",
      "Month-end balance",
    ],
    health: [
      budget > 0
        ? `You’re at ${budgetPct}% of your monthly budget with ${cash(available)} across your accounts.`
        : `Your total account balance is ${cash(available)} with ${cash(spent)} spent so far in ${monthName}.`,
      "budget",
      "Budget health",
    ],
    memory: [
      prior > 0
        ? `${topCatName} is your top category at ${cash(topCatVal)} this month, compared to ${cash(prior)} total last month.`
        : `Keep tracking expenses to build your monthly spending history.`,
      "changes",
      "What changed?",
    ],
    daily: [
      todayTotal > 0
        ? `You spent ${cash(todayTotal)} today.`
        : `No spending recorded today yet.`,
      "weekly",
      "See this week",
    ],
    weekly: [
      weekTotal > 0
        ? `You spent ${cash(weekTotal)} over the last 7 days across ${week.length} payment${week.length === 1 ? "" : "s"}.`
        : `No spending recorded over the last 7 days.`,
      "monthly",
      "Monthly summary",
    ],
    monthly: [
      `In ${monthName}, income is ${cash(incoming)} and expenses total ${cash(spent)}.`,
      "comparison",
      "Compare spending",
    ],
    wrapped: [
      `Here’s your ${monthName} recap across ${txCount} payment${txCount === 1 ? "" : "s"} totaling ${cash(spent)}.`,
      "monthly",
      "Monthly summary",
    ],
  };
}
function getExtraSuggestions(
  kind: Insight,
  group: number,
  primaryNext: Insight,
): [Insight, string][] {
  const pools: Record<number, [Insight, string][]> = {
    0: [
      ["categories", "Top categories"],
      ["comparison", "vs last month"],
      ["largest", "Biggest spends"],
      ["budget", "Budget health"],
    ],
    1: [
      ["safe", "Safe to spend"],
      ["forecast", "Month-end balance"],
      ["budget", "Budget health"],
      ["leaks", "Find leaks"],
    ],
    2: [
      ["subscriptions", "Subscriptions"],
      ["renewals", "Next renewals"],
      ["goals", "Savings goals"],
      ["leaks", "Find savings"],
    ],
    3: [
      ["monthly", "Monthly summary"],
      ["weekly", "This week"],
      ["comparison", "Compare months"],
      ["health", "Health score"],
    ],
  };
  const pool = pools[group] || pools[0];
  return pool
    .filter(([k]) => k !== kind && k !== primaryNext);
}

export function InsightReply({
  kind,
  text,
  follow,
  browse,
}: {
  kind: Insight;
  text: string;
  follow: Follow;
  browse: () => void;
}) {
  const [explain, toggle] = useState(false),
    t = useT();
  const [answer, next, label] = response(text)[kind],
    [title, , group] = catalog[kind];
  const extras = getExtraSuggestions(kind, group, next);
  return (
    <View style={{ gap: 11 }} testID={"insight-" + kind}>
      <View style={{ gap: 5 }}>
        <Tap
          label="About this insight"
          onPress={() => toggle(!explain)}
          style={[row, { gap: 6, minHeight: 31, alignSelf: "flex-start" }]}
        >
          <Sparkle size={14} color={t.muted} />
          <Note>
            {group === 0
              ? "Reviewed your spending"
              : group === 2
                ? "Reviewed your plans"
                : "Reviewed your wallet"}
          </Note>
          <ChevronDown
            color={t.muted}
            size={13}
            style={{ transform: [{ rotate: explain ? "180deg" : "0deg" }] }}
          />
        </Tap>
        {explain && (
          <Enter>
            <Note>
              Calculated locally on your device from your latest Zeno
              transactions, budgets, accounts, and subscriptions.
            </Note>
          </Enter>
        )}
        <T style={{ lineHeight: 23 }}>{answer}</T>
      </View>
      <Enter delay={80} style={[card(t.dark), { gap: 12 }]}>
        <T align="center" weight="Bold" color={t.muted} size={14}>
          {title}
        </T>
        {group === 0 ? (
          <Spending kind={kind} text={text} follow={follow} />
        ) : group === 1 || kind === "advisor" || kind === "cashflow" ? (
          <Planning kind={kind} text={text} />
        ) : group === 2 ? (
          <Savings kind={kind} />
        ) : (
          <Stories kind={kind} />
        )}
      </Enter>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -17 }}
        contentContainerStyle={{
          flexDirection: "row",
          alignItems: "center",
          gap: 7,
          paddingHorizontal: 17,
        }}
      >
        <Tap
          label={label}
          onPress={() => follow(next)}
          style={[
            row,
            center,
            glaze(t.dark),
            { gap: 5, minHeight: 40, borderRadius: 22, paddingHorizontal: 13 },
          ]}
        >
          <T size={13}>{label}</T>
          <ArrowUpRight color={t.ink} size={15} />
        </Tap>
        {extras.map(([extraKind, extraLabel]) => (
          <Tap
            key={extraKind}
            label={extraLabel}
            onPress={() => follow(extraKind)}
            style={[
              row,
              center,
              glaze(t.dark),
              { gap: 5, minHeight: 40, borderRadius: 22, paddingHorizontal: 13 },
            ]}
          >
            <T size={13}>{extraLabel}</T>
            <ArrowUpRight color={t.muted} size={14} />
          </Tap>
        ))}
        <Tap
          label="Explore cards"
          onPress={browse}
          style={[
            row,
            center,
            glaze(t.dark),
            { gap: 6, minHeight: 40, borderRadius: 22, paddingHorizontal: 13 },
          ]}
        >
          <LayoutGrid size={14} color={t.ink} />
          <T size={13}>Explore cards</T>
        </Tap>
      </ScrollView>
    </View>
  );
}
