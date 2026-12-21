import React, { useState } from "react";
import { View } from "react-native";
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
  cash,
  forecast,
  safe,
  ledger,
  percent,
  spent,
  prior,
  total,
  purchase,
  names,
} from "./wallet";
import { Spending, findCategory, findMerchant } from "./Spending";
import { Planning } from "./Planning";
import { Savings } from "./Savings";
import { Stories } from "./Stories";
import { Note } from "./Kit";

function response(text: string): Record<Insight, [string, Insight, string]> {
  const category = findCategory(text),
    merchant = findMerchant(text) ?? "Swiggy",
    n = purchase(text);
  return {
    spending: [
      "You spent " +
        cash(spent) +
        " across 27 payments. Food led at 35%, mostly on Swiggy and Social.",
      "categories",
      "All categories",
    ],
    categories: [
      "Food accounts for ₹8,380 of your ₹23,920 total. Groceries came next at ₹5,400.",
      "changes",
      "What changed?",
    ],
    transactions: [
      "You made 27 payments this month. Tap a payment for the time and account.",
      "largest",
      "Biggest expenses",
    ],
    largest: [
      "Your largest purchase was ₹2,640 at Amazon on December 10.",
      "comparison",
      "Compare months",
    ],
    comparison: [
      "You spent " +
        percent(spent - prior, prior) +
        " more than at this point in November.",
      "changes",
      "See what changed",
    ],
    changes: [
      "Food and shopping drove the increase. Lower transport spending offset ₹750.",
      "leaks",
      "Find savings",
    ],
    merchant: [
      merchant +
        " accounts for " +
        cash(total(ledger.filter((e) => e.merchant === merchant))) +
        " of your December spending.",
      "transactions",
      "All transactions",
    ],
    category: [
      names[category] +
        " spending totals " +
        cash(total(ledger.filter((e) => e.cat === category))) +
        " so far this month.",
      "categories",
      "All categories",
    ],
    budget: [
      "You’ve used 61% of your budget with 11 days left. Your spending is slightly below pace.",
      "safe",
      "Safe to spend",
    ],
    leaks: [
      "Delivery orders and cab rides offer two ways to cut back. Try different combinations below.",
      "advisor",
      "Plan savings",
    ],
    safe: [
      "After bills, living costs and ₹4,000 in planned savings, about " +
        cash(safe) +
        " is available.",
      "afford",
      "Try a ₹5,000 purchase",
    ],
    forecast: [
      "At typical spending levels, you could finish December with " +
        cash(forecast) +
        " available after savings.",
      "cashflow",
      "See cash flow",
    ],
    afford: [
      cash(n) +
        (n <= safe
          ? " fits within the ₹13,600 you have available after essentials and savings."
          : " would put you over your estimated ₹13,600 limit."),
      "safe",
      "Check reserves",
    ],
    accounts: [
      "Your three accounts hold ₹26,500. Most of it is in HDFC Bank.",
      "safe",
      "What can I spend?",
    ],
    goals: [
      "You’ve saved 40% of your laptop target. Your emergency fund is closest to its goal at 72%.",
      "advisor",
      "Boost savings",
    ],
    advisor: [
      "A few changes could put an extra ₹1,669 toward your laptop. Pick what works for you.",
      "goals",
      "See my goals",
    ],
    subscriptions: [
      "You have four subscriptions. Together they cost ₹992 each month.",
      "review",
      "Review plans",
    ],
    renewals: [
      "Three plans renew next week for ₹843 in total. Spotify is first on December 22.",
      "commitments",
      "All payments due",
    ],
    commitments: [
      "Set aside ₹3,400 for six upcoming payments, including utilities and subscriptions.",
      "renewals",
      "Next week",
    ],
    review: [
      "Netflix costs ₹649 a month with one recent viewing day. Spotify and YouTube Premium also overlap on music.",
      "subscriptions",
      "All subscriptions",
    ],
    behaviour: [
      "Evening spending stands out. You placed eight food delivery orders after 6 PM.",
      "memory",
      "Compare past habits",
    ],
    cashflow: [
      "A ₹2,000 deposit is expected before month-end. Try different spending levels to see how your cash could change.",
      "forecast",
      "Month-end balance",
    ],
    health: [
      "Budget pace is a strength. Setting aside upcoming bills could improve coverage.",
      "budget",
      "Budget health",
    ],
    memory: [
      "Food spending has risen each month since September. The biggest increase came in December.",
      "changes",
      "What changed?",
    ],
    daily: [
      "You spent ₹1,000 today. Swiggy was the largest payment at ₹450.",
      "weekly",
      "See this week",
    ],
    weekly: [
      "You spent ₹10,230 this week. Monday was the highest day at ₹2,440.",
      "monthly",
      "Monthly summary",
    ],
    monthly: [
      "Income rose ₹3,000, but spending rose ₹3,280. That left ₹280 less than in November.",
      "comparison",
      "Compare spending",
    ],
    wrapped: [
      "Here’s your month in four moments. Tap through to see where your money went.",
      "monthly",
      "Monthly summary",
    ],
  };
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
  return (
    <View style={{ gap: 11 }} testID={"insight-" + kind}>
      <View style={{ gap: 5 }}>
        <Tap
          label="About this example"
          onPress={() => toggle(!explain)}
          style={[row, { gap: 6, minHeight: 31, alignSelf: "flex-start" }]}
        >
          <Sparkle size={14} color={t.muted} />
          <Note>
            {group === 0
              ? "Reviewed 27 payments"
              : group === 2
                ? "Reviewed your plans"
                : "December 20"}{" "}
            · Sample data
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
              Illustrative INR wallet as of December 20. Estimates use sample
              amounts. Adjustments stay inside this card.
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
      <View style={[row, { gap: 7, flexWrap: "wrap" }]}>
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
      </View>
    </View>
  );
}
