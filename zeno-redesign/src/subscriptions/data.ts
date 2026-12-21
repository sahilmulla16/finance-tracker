// The two screenshots use different dates. Use fixed demo snapshots and local dates.
export const now = new Date(2026, 5, 3);
export const calendarDate = new Date(2026, 11, 9);
export const services = {
  Spotify: [require("../../assets/services/spotify.png"), "#1ed768", "#fff"],
  Disney: [
    require("../../assets/services/disneyplus.png"),
    "#089ba5",
    "#041c2b",
  ],
  Netflix: [
    require("../../assets/services/netflix.png"),
    "#ed3615",
    "#020203",
    0.72,
  ],
  Canva: [require("../../assets/services/canva.jpg"), "#2fc3d1", "#704ee3"],
  Duolingo: [
    require("../../assets/services/duolingo.png"),
    "#8fd000",
    "#78c900",
  ],
  "Prime Video": [
    require("../../assets/services/primevideo.png"),
    "#148cfd",
    "#148cfd",
  ],
  "YouTube Premium": [
    require("../../assets/services/youtube.png"),
    "#ff3931",
    "#fff",
    0.76,
  ],
  Figma: [require("../../assets/services/figma.png"), "#bc79ff", "#050505"],
  "iCloud+": [require("../../assets/services/icloud.png"), "#68baff", "#fff"],
  ChatGPT: [
    require("../../assets/services/openai.png"),
    "#777777",
    "#fff",
    0.85,
  ],
  Notion: [
    require("../../assets/services/notion.png"),
    "#afa689",
    "#fff",
    0.79,
  ],
  Headspace: [
    require("../../assets/services/headspace.png"),
    "#ff8a29",
    "#fff",
    0.86,
  ],
  Slack: [require("../../assets/services/slack.png"), "#ce6089", "#fff", 0.78],
  Dropbox: [require("../../assets/services/dropbox.png"), "#255afa", "#1464ff"],
  Adobe: [require("../../assets/services/adobe.png"), "#fa3518", "#ed2011"],
  Surfshark: [
    require("../../assets/services/surfshark.png"),
    "#20baa9",
    "#fff",
    0.85,
  ],
} satisfies Record<string, [number, string, string, number?]>;
export type Brand = keyof typeof services;
export type Cycle = "Monthly" | "Yearly";
export type Plan = {
  id: number;
  name: string;
  brand?: Brand;
  cents: number;
  cycle: Cycle;
  day: number;
  month: number;
  active: boolean;
  start?: number;
  shift?: number;
};
export type Page = "overview" | "calendar";
export type Sort = "Price" | "Renewal" | "Name";
export const seed: Plan[] = (
  [
    ["Spotify", 1699, 8, null, 10],
    ["Disney", 1599, 12, null, 16],
    ["Netflix", 1549, 5],
    ["Canva", 17988, 22, 11],
    ["Duolingo", 11999, 4, 6],
    ["Prime Video", 899, 27],
    ["YouTube Premium", 1399, 18],
    ["Figma", 15122, 24, 6],
    ["iCloud+", 299, 2],
    ["ChatGPT", 15999, 12, 12],
    ["Notion", 1000, 22],
    ["Headspace", 4999, 27, 8],
    ["Slack", 875, 27],
    ["Dropbox", 15592, 16, 12],
    ["Adobe", 13603, 8, 11],
    ["Surfshark", 3962, 25, 9],
  ] as [Brand, number, number, (number | null)?, number?][]
).map(([name, cents, day, m, shift], id) => ({
  name,
  brand: name,
  cents,
  id,
  day,
  month: (m ?? 1) - 1,
  cycle: m ? "Yearly" : "Monthly",
  active: true,
  shift,
}));
export const months =
  "January February March April May June July August September October November December".split(
    " ",
  );
export const money = (cents: number, digits = 2) =>
  "$ " + (cents / 100).toFixed(digits).replace(".", ",");
export const sum = (items: Plan[]) => items.reduce((a, p) => a + p.cents, 0);
export const monthly = (p: Plan) => p.cents / (p.cycle === "Yearly" ? 12 : 1);
export const monthStart = (date: Date, by = 0) =>
  new Date(date.getFullYear(), date.getMonth() + by, 1);
export const daysIn = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
export const dateLabel = (date: Date) =>
  date.getDate() + " " + months[date.getMonth()].slice(0, 3);
export const sameMonth = (a: Date, b: Date) =>
  a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
export function dueDate(p: Plan, month: Date) {
  // Two sample plans move their billing date in the second half of 2026.
  const day = p.shift && month >= new Date(2026, 6, 1) ? p.shift : p.day;
  return new Date(
    month.getFullYear(),
    month.getMonth(),
    Math.min(day, daysIn(month)),
  );
}
export function forMonth(plans: Plan[], date: Date) {
  return plans.filter(
    (p) =>
      p.active &&
      (p.cycle === "Monthly" || p.month === date.getMonth()) &&
      (!p.start || +dueDate(p, date) >= p.start),
  );
}
export function next(p: Plan) {
  const base = p.start && p.start > +now ? new Date(p.start) : now;
  const m =
    p.cycle === "Yearly"
      ? new Date(base.getFullYear(), p.month, 1)
      : monthStart(base);
  const day = dueDate(p, m);
  return day >= base
    ? day
    : dueDate(p, monthStart(m, p.cycle === "Yearly" ? 12 : 1));
}
export const byDate = (a: Plan, b: Plan) => +next(a) - +next(b);
export function when(p: Plan) {
  const d = next(p),
    left = Math.round((+d - +now) / 86400000);
  return {
    soon: left <= 5,
    short:
      left === 0
        ? "Today"
        : left === 1
          ? "Tomorrow"
          : left <= 6
            ? "in " + left + " days"
            : dateLabel(d),
    long:
      "Renews " +
      (left === 0
        ? "today"
        : left === 1
          ? "tomorrow"
          : left <= 6
            ? "in " + left + " days"
            : "on " + dateLabel(d)),
  };
}
export const tint = (p: Plan) => (p.brand ? services[p.brand][1] : "#eb784a");
export const bySort = (sort: Sort) =>
  sort === "Price"
    ? (a: Plan, b: Plan) => monthly(b) - monthly(a)
    : sort === "Name"
      ? (a: Plan, b: Plan) => a.name.localeCompare(b.name)
      : byDate;
