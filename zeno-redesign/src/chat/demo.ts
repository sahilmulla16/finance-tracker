import { Insight, prompts } from "./insights/inventory";
import { route } from "./insights/router";
import { names } from "./insights/wallet";
export type Kind = Insight | "expense" | "bills" | "owed" | "help";
export type Request = { kind: Kind; text: string; voice?: boolean };
export type Turn = Request & {
  id: number;
  status: "working" | "done" | "approved" | "declined";
  stage: number;
};
export const examples: Record<Kind, string> = {
  expense: "Spent $32 on lunch with Nequi",
  ...prompts,
  bills: "Log the bills in my email",
  owed: "Who owes me money?",

  help: "What can you do?",
};
export const accounts = ["Nequi", "Main wallet", "Credit card", "Cash"];
export const categories = names;
export function classify(text: string): Kind {
  const s = text.toLowerCase().trim();
  if (/email|inbox|gmail/.test(s)) return "bills";
  if (/owe|debt|split|paid me/.test(s)) return "owed";
  if (/^(?:i )?(?:spent|paid|add|log|record)\b/.test(s)) return "expense";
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
  return (
    "$" +
    n.toLocaleString("en-US", {
      minimumFractionDigits: n % 1 ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}
export function parseExample(text: string) {
  const s = text.toLowerCase(),
    n = Number(s.replace(/,/g, "").match(/\d+(?:\.\d{1,2})?/)?.[0]);
  const merchant =
    s.match(
      /(?:on|for|at)\s+(.+?)(?:\s+(?:with|using|from|@)|[.!?]|$)/i,
    )?.[1] ||
    s.match(/coffee|lunch|dinner|pizza|uber|taxi|groceries|breakfast/)?.[0] ||
    "Lunch";
  const category =
    categories.find((c) => s.includes(c.toLowerCase())) ||
    (/taxi|uber|bus/.test(s) ? "Transport" : "Food");
  return {
    amount: n > 0 && n < 1e8 ? n : 32,
    merchant: merchant[0].toUpperCase() + merchant.slice(1),
    category,
    account: accounts.find((a) => s.includes(a.toLowerCase())) || "Nequi",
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
