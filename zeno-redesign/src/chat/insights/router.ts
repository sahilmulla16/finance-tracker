import { catalog, keys, Insight } from "./inventory";
import { merchants, names } from "./wallet";
const rules: [Insight, RegExp][] = [
  ["afford", /afford|can i (buy|purchase|spend)|buy .+ for/],
  ["wrapped", /wrapped|year in review|recap/],
  ["health", /health score|financial health|money score/],
  ["budget", /budget|monthly limit/],
  ["safe", /safe|discretionary|free to spend|spendable/],
  ["cashflow", /cash ?flow|predict.*income|expected income/],
  [
    "forecast",
    /month.end|end of (the |this )?month|left this month|balance forecast|projected|will i have left/,
  ],
  [
    "accounts",
    /account balance|wallet|how much (money |cash )?(do i )?have|balance|my accounts/,
  ],
  [
    "review",
    /review.*sub|sub.*review|cancel|unused|worth keeping|subscription intelligence|expensive sub|biggest sub/,
  ],
  ["renewals", /renew|next week.*sub|sub.*next week/],
  [
    "commitments",
    /commitment|payments.*(upcoming|coming|due)|upcoming (payments|bills)|bills.*(due|upcoming)|recurring/,
  ],
  ["subscriptions", /subscr|streaming/],
  ["goals", /goals?|how much .*saved|saving progress/],
  ["advisor", /save more|savings?|save money|can i save|contribut/],
  ["leaks", /leak|reduc|cut (back|down)|wast|avoid|overspend|trim/],
  ["memory", /memory|remember|historical|past (spending|patterns)/],
  ["behaviour", /behavio|habit|pattern|tend to|time of day/],
  [
    "changes",
    /why.*(spend|spent|expens|cost)|increas|decreas|change breakdown|what changed/,
  ],
  ["comparison", /compar|last month|previous month| vs\.? |versus/],
  ["daily", /daily|today/],
  ["weekly", /week/],
  [
    "monthly",
    /monthly (financial )?(summary|report)|month.*(summary|performance|trend)|income and expenses/,
  ],
  [
    "largest",
    /biggest|largest|highest|top (\d+ )?(expenses|transactions)|most expensive/,
  ],
  [
    "categories",
    /where.*(go|spend|spent)|categor(y.wise|ies)|by category|breakdown/,
  ],
  ["merchant", /merchant/],
  ["category", /category/],
  ["transactions", /transaction|list.*expenses|recent|all expenses/],
  [
    "spending",
    /spending|spent|spend|expenses|this month|summary|insight|report/,
  ],
];
export function route(s: string): Insight | undefined {
  const exact = keys.find((k) =>
    catalog[k].slice(0, 2).some((n) => String(n).toLowerCase() === s),
  );
  if (exact) return exact;
  const rule = rules.find(([, r]) => r.test(s))?.[0];
  if (rule && rule !== "spending" && rule !== "transactions") return rule;
  if (merchants.some((m) => s.includes(m.toLowerCase()))) return "merchant";
  if (names.some((n) => s.includes(n.toLowerCase())) || /travel|dining/.test(s))
    return "category";
  return rule;
}
