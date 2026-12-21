// Illustrative snapshot as of Saturday, December 20. All figures here are in INR.
export const cash = (n: number) =>
  (n < 0 ? "−" : "") +
  "₹" +
  Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const percent = (part: number, total: number) =>
  Math.round((100 * part) / total) + "%";
export const signed = (n: number) => (n > 0 ? "+" : "") + cash(n);
export const sum = (a: number[]) => a.reduce((s, n) => s + n, 0);
export const palette = [
  "#ff7b22",
  "#16b783",
  "#4886ef",
  "#a86ae5",
  "#eb548d",
  "#149ba9",
];
export const names = [
  "Food",
  "Groceries",
  "Transport",
  "Shopping",
  "Entertainment",
];
export const wallets = ["HDFC Bank", "SBI", "Cash"];
export const balance = [18250, 6450, 1800],
  available = sum(balance);
type Item = [number, string, number, number, number, number];
const entries: Item[] = [
  [20, "Swiggy", 0, 450, 19, 0],
  [20, "Uber", 2, 320, 14, 1],
  [20, "Blue Tokai", 0, 230, 9, 2],
  [19, "Blinkit", 1, 1190, 21, 1],
  [19, "Swiggy", 0, 520, 20, 0],
  [18, "PVR", 4, 850, 18, 0],
  [18, "Metro", 2, 500, 8, 1],
  [17, "Myntra", 3, 2100, 22, 0],
  [16, "Zomato", 0, 620, 20, 0],
  [16, "Blue Tokai", 0, 230, 9, 2],
  [15, "D-Mart", 1, 1980, 17, 0],
  [15, "Uber", 2, 460, 9, 1],
  [14, "Swiggy", 0, 780, 19, 0],
  [13, "Social", 0, 1920, 21, 0],
  [12, "BookMyShow", 4, 1090, 18, 1],
  [11, "Metro", 2, 500, 10, 2],
  [10, "Amazon", 3, 2640, 13, 0],
  [10, "Swiggy", 0, 490, 20, 1],
  [9, "Blinkit", 1, 980, 11, 0],
  [8, "Uber", 2, 370, 8, 1],
  [7, "Swiggy", 0, 660, 19, 0],
  [6, "BigBasket", 1, 1250, 12, 0],
  [5, "Bistro 12", 0, 1450, 21, 0],
  [4, "PVR", 4, 810, 18, 1],
  [3, "Metro", 2, 500, 8, 2],
  [2, "Zomato", 0, 550, 20, 0],
  [1, "Swiggy", 0, 480, 19, 1],
];
export const ledger = entries.map(
  ([day, merchant, cat, amount, hour, account], id) => ({
    day,
    merchant,
    cat,
    amount,
    hour,
    account,
    id,
  }),
);
export type Entry = (typeof ledger)[number];
export const total = (list: Entry[]) => sum(list.map((e) => e.amount));
export const merchants = [...new Set(ledger.map((e) => e.merchant))];
export const byCategory = names.map((_, i) =>
  total(ledger.filter((e) => e.cat === i)),
);
export const spent = total(ledger),
  budget = 39000,
  previous = [6340, 4900, 3400, 3400, 2600],
  prior = sum(previous);
export const subscriptions = [
  {
    title: "Spotify",
    day: 22,
    amount: 119,
    note: "Played on 16 days this month",
  },
  {
    title: "Netflix",
    day: 24,
    amount: 649,
    note: "One viewing day in 30 days",
  },
  { title: "iCloud+", day: 27, amount: 75, note: "Using 41 of 50 GB" },
  {
    title: "YouTube Premium",
    day: 30,
    amount: 149,
    note: "Includes music streaming",
  },
];
export const payments = [
  ...subscriptions,
  {
    title: "Electricity",
    day: 23,
    amount: 1408,
    note: "Estimated utility bill",
  },
  {
    title: "Home internet",
    day: 29,
    amount: 1000,
    note: "Monthly broadband plan",
  },
].sort((a, b) => a.day - b.day);
export const bills = sum(payments.map((p) => p.amount)),
  living = 5500,
  saving = 4000,
  safe = available - bills - living - saving;
export const incoming = 2000,
  discretionary = 6500,
  forecast = safe + incoming - discretionary;
export const week = ledger.filter((e) => e.day >= 14);
export const weeks = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const opportunities = [
  {
    title: "Delivery orders",
    detail: "Replace two ₹450 orders with home meals at ₹200 each.",
    amount: 500,
  },
  {
    title: "Short cab rides",
    detail: "Swap two ₹320 trips for ₹60 metro rides.",
    amount: 520,
  },
  {
    title: "Video streaming",
    detail: "Pause Netflix for one month if you rarely watch.",
    amount: 649,
  },
];
export const goalData = [
  { name: "New laptop", target: 60000, saved: 24000 },
  { name: "Goa trip", target: 30000, saved: 18600 },
  { name: "Emergency fund", target: 100000, saved: 72000 },
];
export const purchase = (s: string) => {
  const m = s.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k|lakh)?/i);
  return m
    ? Math.min(
        99999999,
        Math.round(
          +m[1] * (m[2]?.toLowerCase() === "k" ? 1000 : m[2] ? 100000 : 1),
        ),
      )
    : 5000;
};
