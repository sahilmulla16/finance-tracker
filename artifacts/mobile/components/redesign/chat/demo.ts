import { Insight, prompts } from "./insights/inventory";
import { route } from "./insights/router";
import { cash, names } from "./insights/wallet";
import type { OwedEntry } from "./owedStore";
export type Kind = Insight | "expense" | "bills" | "owed" | "help";
export type Request = { kind: Kind; text: string; voice?: boolean };
export type Turn = Request & {
  id: number;
  status: "working" | "done" | "approved" | "declined";
  stage: number;
  owedMode?: "prompt" | "list" | "added";
  owedAdded?: { name: string; amount: number; note?: string };
  owedSnapshot?: OwedEntry[];
  logged?: boolean;
};
export const examples: Record<Kind, string> = {
  expense: "Spent 320 on lunch",
  ...prompts,
  bills: "Log the bills in my email",
  owed: "Owed to me",

  help: "What can you do?",
};
export const accounts = ["Cash", "Bank", "UPI", "Credit card"];
export const categories = names;
export function classify(text: string): Kind {
  const s = text.toLowerCase().trim();
  if (/email|inbox|gmail/.test(s)) return "bills";
  if (/owe|debt|split|paid me|lent /.test(s)) return "owed";
  if (
    /^(?:i )?(?:spent|paid|add|log|record|received|got|earned|salary|deposited|credited|bought)\b/.test(
      s,
    ) ||
    /\b(?:salary|income|bonus|refund|freelance|cashback|received|earned|got paid)\b/.test(
      s,
    )
  ) {
    return "expense";
  }
  return (
    route(s) ??
    (/bills?/.test(s)
      ? "commitments"
      : /\d|lunch|dinner|coffee|expense/.test(s)
        ? "expense"
        : "help")
  );
}
export function usd(n: number) {
  return cash(n);
}
export function parseExample(text: string, availableAccounts?: string[]) {
  const s = text.toLowerCase();
  const isIncome =
    /\b(?:income|salary|received|got|earned|bonus|refund|freelance|cashback|credited|deposited)\b/.test(
      s,
    );
  const amountMatch = s.replace(/,/g, "").match(/(\d+(?:\.\d{1,2})?)\s*(k|lakh|lac)?/i);
  let n = Number(amountMatch?.[1] || 0);
  if (amountMatch?.[2]?.toLowerCase() === "k") n *= 1000;
  else if (amountMatch?.[2]) n *= 100000;

  const merchant =
    s.match(
      /(?:on|for|at|from)\s+(.+?)(?:\s+(?:with|using|in|into|via|@)|[.!?]|$)/i,
    )?.[1] ||
    s.match(
      /salary|bonus|refund|freelance|coffee|lunch|dinner|pizza|uber|taxi|groceries|breakfast/,
    )?.[0] ||
    (isIncome ? "Income" : "Expense");

  const category = isIncome
    ? /salary/.test(s)
      ? "Salary"
      : /refund|cashback/.test(s)
        ? "Refund"
        : "Income"
    : categories.find((c) => s.includes(c.toLowerCase())) ||
      (/taxi|uber|ola|rapido|bus|metro|fuel|petrol/.test(s)
        ? "Transport"
        : /grocer|milk|veg|blinkit|zepto|instamart/.test(s)
          ? "Groceries"
          : /movie|netflix|concert|game/.test(s)
            ? "Entertainment"
            : /shop|amazon|flipkart|myntra|clothes/.test(s)
              ? "Shopping"
              : "Food");

  const accountPool =
    availableAccounts && availableAccounts.length > 0
      ? availableAccounts
      : accounts;
  const matchedAccount =
    accountPool.find((a) => s.includes(a.toLowerCase())) ||
    accountPool[0] ||
    "Cash";

  return {
    type: isIncome ? ("INCOME" as const) : ("EXPENSE" as const),
    amount: n > 0 && n < 1e8 ? n : 0,
    merchant: merchant[0].toUpperCase() + merchant.slice(1),
    category,
    account: matchedAccount,
  };
}
export const billSteps = [
  ["Search my Gmail", "38 emails"],
  ["Find bills and receipts", "5 bills"],
  ["Remove duplicates", "1 duplicate"],
  ["Read amounts and dates", "$205.30"],
  ["Log the expenses", "4 bills"],
  ["Show upcoming bills", "Done"],
];
export const expenses = [
  ["Éxito order", "Groceries · Dec 3", 117.7],
  ["Rappi", "Food · Dec 8", 35.1],
  ["Uber", "Transport · Dec 12", 12.5],
  ["Cine Colombia", "Entertainment · Dec 15", 40],
] as const;
