import AsyncStorage from "@react-native-async-storage/async-storage";
import { currencies } from "./data";
export type Status =
  "Not configured" | "Permission needed" | "Ready" | "Skipped";
export type Feature = { state: Status; methods: number[] };
export type Expense = {
  id: number;
  amount: number;
  note: string;
  category: string;
  currency: number;
};
export type Profile = {
  step: number;
  goal: number;
  challenge: number;
  time: number;
  name: string;
  currency: number;
  budget: string;
  features: Feature[];
  expenses: Expense[];
  complete: boolean;
  dark: boolean | null;
  muted?: boolean;
  momentLanguage?: import("./moments/examples").Language;
};
export const blank: Profile = {
  step: 0,
  goal: -1,
  challenge: -1,
  time: -1,
  name: "",
  currency: 0,
  budget: "",
  features: Array.from({ length: 4 }, () => ({
    state: "Not configured",
    methods: [],
  })),
  expenses: [],
  complete: false,
  dark: null,
};
const key = "zeno-standalone-demo-v1";
let writes = Promise.resolve();
export function save(data: Profile) {
  const next = writes.then(() =>
    AsyncStorage.setItem(key, JSON.stringify(data)),
  );
  writes = next.catch(() => {});
  return next;
}
export async function load(): Promise<Profile> {
  const json = await AsyncStorage.getItem(key);
  if (!json) return blank;
  const data: Profile = JSON.parse(json);
  return {
    ...data,
    step: data.complete ? 11 : data.step === 10 ? 9 : data.step,
  };
}
export const wait = (ms: number) =>
  new Promise<void>((done) => setTimeout(done, ms));
export const simulate = {
  signIn: async () => {
    await wait(450);
    return {
      ...blank,
      name: "Alex",
      goal: 0,
      challenge: 0,
      time: 1,
      budget: "25000",
      step: 10,
    };
  },
  permission: async (allow: boolean) => {
    await wait(300);
    return allow;
  },
};
export const validAmount = (s: string) =>
  /^\d{1,10}(\.\d{1,2})?$/.test(s) && Number(s) > 0;
export function money(n: number, c: number) {
  return (
    currencies[c][2] +
    n.toLocaleString(c === 0 ? "en-IN" : "en-US", { maximumFractionDigits: 2 })
  );
}
export type Patch = (p: Partial<Profile>) => void;
