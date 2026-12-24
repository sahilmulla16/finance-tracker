import {
  ShoppingBag,
  ChartPie,
  Gauge,
  Zap,
  PiggyBank,
  PartyPopper,
  type LucideIcon,
} from "lucide-react-native";
import type { Line } from "../lines";

export type Language = "Hinglish" | "English";
export type Moment = {
  title: string;
  trigger: string;
  category: string;
  amount: string;
  Hinglish: string;
  English: string;
  pose: number;
  icon: LucideIcon;
  tint: number;
  sound: Line;
  prop: number;
  action: string;
  detail: string;
  rows: [string, string, string][];
  progress?: number;
};
// Each preview is a self-contained example, independent of the user's wallet.
export const examples: Moment[] = [
  {
    title: "Spending spree",
    trigger: "A few purchases in a row",
    category: "Shopping",
    amount: "₹2,400",
    Hinglish: "Bhai, spending ki\nspeed toh dekh!",
    English: "Whoa, that cart\nfilled up fast!",
    pose: 7,
    icon: ShoppingBag,
    tint: 3,
    sound: "wow",
    prop: -1,
    action: "View spending",
    detail: "Three purchases in 35 minutes",
    rows: [
      ["Myntra", "4:42 PM", "₹1,250"],
      ["Nykaa", "4:28 PM", "₹700"],
      ["Amazon", "4:07 PM", "₹450"],
    ],
  },
  {
    title: "Budget warning",
    trigger: "80% of a category budget",
    category: "Food & drinks",
    amount: "80%",
    Hinglish: "Budget ka thoda\nkhayal rakhein?",
    English: "A little room left\nfor a treat.",
    pose: 2,
    icon: ChartPie,
    tint: 0,
    sound: "peek",
    prop: 0,
    action: "View budget",
    detail: "Food & drinks this month",
    rows: [
      ["Budget", "Monthly limit", "₹5,000"],
      ["Spent", "So far", "₹4,000"],
      ["Remaining", "This month", "₹1,000"],
    ],
    progress: 0.8,
  },
  {
    title: "Budget exceeded",
    trigger: "Spending crosses a limit",
    category: "Travel",
    amount: "₹350 over",
    Hinglish: "Oops, travel budget\npaar ho gaya!",
    English: "Travel went over\nbudget this month.",
    pose: 7,
    icon: Gauge,
    tint: 4,
    sound: "wobble",
    prop: 7,
    action: "View budget",
    detail: "Travel this month",
    rows: [
      ["Budget", "Monthly limit", "₹3,000"],
      ["Spent", "So far", "₹3,350"],
      ["Over budget", "This month", "₹350"],
    ],
    progress: 1,
  },
  {
    title: "UPI machine",
    trigger: "Five UPI payments in a day",
    category: "5 payments",
    amount: "₹850",
    Hinglish: "Aaj toh UPI ko\nbreak hi nahi mila!",
    English: "Five UPI taps\nand counting!",
    pose: 3,
    icon: Zap,
    tint: 2,
    sound: "bounce",
    prop: 8,
    action: "View payments",
    detail: "Five UPI payments today",
    rows: [
      ["Chai Point", "9:10 AM", "₹70"],
      ["Metro", "9:35 AM", "₹80"],
      ["Swiggy", "1:20 PM", "₹350"],
      ["Blinkit", "5:30 PM", "₹250"],
      ["Metro", "6:00 PM", "₹100"],
    ],
  },
  {
    title: "Savings milestone",
    trigger: "Halfway to a savings goal",
    category: "Laptop fund",
    amount: "50%",
    Hinglish: "Aadha safar done,\nlaptop loading!",
    English: "Halfway to your\nnew laptop!",
    pose: 6,
    icon: PiggyBank,
    tint: 1,
    sound: "yay",
    prop: 5,
    action: "View goal",
    detail: "New laptop",
    rows: [
      ["Target", "Laptop fund", "₹60,000"],
      ["Saved", "So far", "₹30,000"],
      ["Remaining", "To reach your goal", "₹30,000"],
    ],
    progress: 0.5,
  },
  {
    title: "Weekly win",
    trigger: "A week under budget",
    category: "Under budget",
    amount: "₹620",
    Hinglish: "Kya baat hai,\n₹620 bach gaye!",
    English: "You ended the week\nunder budget!",
    pose: 1,
    icon: PartyPopper,
    tint: 5,
    sound: "spark",
    prop: 5,
    action: "View week",
    detail: "This week’s spending",
    rows: [
      ["Budget", "This week", "₹6,000"],
      ["Spent", "Seven days", "₹5,380"],
      ["Under budget", "This week", "₹620"],
    ],
    progress: 5380 / 6000,
  },
];
