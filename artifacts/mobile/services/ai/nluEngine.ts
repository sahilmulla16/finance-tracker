/**
 * Zeno AI 2.0 — Lightweight On-Device NLU, Entity Extraction & Conversation Context
 *
 * Supports English, Hindi, and Hinglish financial expressions, Indian numeric formats
 * (5k, 1.5 lakh, dedh hazaar, dhai sau, paanch hazaar), multi-filter queries, and
 * short-term follow-up context resolution.
 */

import type { Account, Category, SavingsGoal } from '@/context/FinanceContext';
import type { RecurringPayment } from '@/utils/recurringPayments';

export type ZenoIntent =
  | 'add_expense'
  | 'add_income'
  | 'incomplete_tx_creation'
  | 'contextual_capability_check'
  | 'modify_pending_tx'
  | 'confirm_pending_tx'
  | 'cancel_pending_tx'
  | 'greeting'
  | 'acknowledgement'
  | 'appreciation'
  | 'small_talk'
  | 'money_architect'
  | 'credit_card_status'
  | 'affordability'
  | 'affordability_prompt'
  | 'safe_to_spend'
  | 'cash_flow_forecast'
  | 'why_spending_increased'
  | 'spending_anomalies'
  | 'money_leaks'
  | 'saving_goal_status'
  | 'subscription_summary'
  | 'subscription_upcoming'
  | 'subscription_savings'
  | 'budget_health'
  | 'financial_rhythm'
  | 'income_salary'
  | 'daily_brief'
  | 'weekly_review'
  | 'monthly_review'
  | 'financial_health'
  | 'annual_savings_calc'
  | 'weekend_vs_weekday'
  | 'safe_daily_limit'
  | 'avg_daily_spend'
  | 'savings_opportunity'
  | 'account_transfers'
  | 'overview'
  | 'mom_comparison'
  | 'category_breakdown'
  | 'merchant_spending'
  | 'category_spending'
  | 'account_balance'
  | 'biggest_expenses'
  | 'time_spending'
  | 'micro_spends'
  | 'recent_transactions'
  | 'show_context_transactions'
  | 'unknown';

export type PeriodKey =
  | 'today'
  | 'yesterday'
  | 'day_before_yesterday'
  | 'this_week'
  | 'last_week'
  | 'this_month'
  | 'last_month'
  | 'next_month'
  | 'next_week'
  | 'last_3_months'
  | 'this_year'
  | 'last_year'
  | 'since_salary';

export interface DateRange {
  period: PeriodKey;
  label: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

export interface ExtractedEntities {
  amount: number | null;
  purchaseItem: string | null;
  merchant: string | null;
  merchants: string[];
  category: Category | null;
  account: Account | null;
  matchedAccounts: Account[];
  goal: SavingsGoal | null;
  subscription: RecurringPayment | null;
  dateRange: DateRange | null;
  excludeSubscriptions: boolean;
  isFollowUp: boolean;
  languageStyle: 'en' | 'hinglish';
}

export interface ConversationContext {
  activeIntent?: ZenoIntent;
  categoryId?: string;
  categoryName?: string;
  merchant?: string;
  accountId?: string;
  accountName?: string;
  goalId?: string;
  subscriptionId?: string;
  dateRange?: DateRange;
  referencedTransactionIds?: string[];
  lastResultType?: string;
  languageStyle?: 'en' | 'hinglish';
  pendingDraft?: import('./aiTypes').AITransactionDraft | null;
  pendingCreation?: {
    type: 'EXPENSE' | 'INCOME';
    amount?: number;
    description?: string;
    date?: string;
  } | null;
  lastUnresolvedQuery?: string;
}

export interface NLUResult {
  intent: ZenoIntent;
  confidence: number;
  entities: ExtractedEntities;
  normalizedQuery: string;
  isAmbiguousAccount?: boolean;
  ambiguousAccountNames?: string[];
}

const HINGLISH_INDICATORS =
  /\b(kharcha|kitna|kitne|kitni|mahine|iss|pichle|agle|kal|parso|aaj|hafte|hua|hu|hai|hain|mein|pe|se|ka|ki|ke|uda|diya|bachat|batao|dikhao|kya|main|kar|sakta|sakti|paisa|paise|rupaye|hazaar|lakh|dedh|dhai|paanch|saadhe)\b/i;

const HINDI_NUMBER_WORDS: Record<string, number> = {
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  chaar: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  bees: 20,
  pachas: 50,
  sau: 100,
  hazaar: 1000,
  hazar: 1000,
  lakh: 100000,
  lac: 100000,
  crore: 10000000,
};

const SPELLING_CORRECTIONS: Array<[RegExp, string]> = [
  [/\brecieved\b/gi, 'received'],
  [/\brecived\b/gi, 'received'],
  [/\bfrelancing\b/gi, 'freelancing'],
  [/\bfreelancng\b/gi, 'freelancing'],
  [/\bexpence\b/gi, 'expense'],
  [/\bincom\b/gi, 'income'],
  [/\bsalery\b/gi, 'salary'],
  [/\byestarday\b/gi, 'yesterday'],
  [/\bdeductd\b/gi, 'deducted'],
  [/\bpaymnt\b/gi, 'payment'],
  [/\bcant\b/gi, "can't"],
  [/\bnp\b/gi, 'no problem'],
  [/\bpls\b/gi, 'please'],
  [/\bplz\b/gi, 'please'],
  [/\bu\b/gi, 'you'],
];

/**
 * Normalize query text, common typos, abbreviations, and attached currency suffixes
 * (e.g. "10000rs" -> "10000 rs") while preserving merchant and account names.
 */
export function normalizeQueryText(raw: string): string {
  let out = raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[?!]+$/g, '')
    .replace(/(\d)(rs|inr)\b/gi, '$1 $2')
    .replace(/\b(rs|inr)(\d)/gi, '$1 $2');

  for (const [pattern, replacement] of SPELLING_CORRECTIONS) {
    out = out.replace(pattern, replacement);
  }
  return out.trim();
}

/**
 * Parse English & Indian/Hinglish numeric expressions:
 * "5k", "10K", "1.5 lakh", "10000rs", "Rs10000", "dedh hazaar", "dhai sau", "paanch hazaar", "₹5,999"
 */
export function extractIndianAmount(query: string): number | null {
  const qLower = normalizeQueryText(query).toLowerCase();

  // Special Hinglish fractions
  if (/\bdedh\s*(hazaar|hazar)\b/i.test(qLower)) return 1500;
  if (/\bdedh\s*(lakh|lac)\b/i.test(qLower)) return 150000;
  if (/\bdhai\s*(sau)\b/i.test(qLower)) return 250;
  if (/\bdhai\s*(hazaar|hazar)\b/i.test(qLower)) return 2500;
  if (/\bsaadhe\s+([a-z]+)\s*(sau|hazaar|hazar|lakh|lac)\b/i.test(qLower)) {
    const m = qLower.match(/\bsaadhe\s+([a-z]+)\s*(sau|hazaar|hazar|lakh|lac)\b/i);
    if (m) {
      const base = HINDI_NUMBER_WORDS[m[1]] ?? 0;
      const mult = HINDI_NUMBER_WORDS[m[2]] ?? 1;
      if (base > 0) return Math.round((base + 0.5) * mult);
    }
  }

  // Word + multiplier (e.g., "paanch hazaar", "do lakh", "teen sau")
  const wordMatch = qLower.match(
    /\b(ek|do|teen|char|chaar|paanch|panch|chhe|saat|aath|nau|das|bees|pachas)\s+(sau|hazaar|hazar|lakh|lac|crore)\b/i,
  );
  if (wordMatch) {
    const n = HINDI_NUMBER_WORDS[wordMatch[1].toLowerCase()] ?? 0;
    const m = HINDI_NUMBER_WORDS[wordMatch[2].toLowerCase()] ?? 1;
    if (n > 0) return n * m;
  }

  // Numeric with optional k / lakh / lac / crore (supports attached rs/inr via normalized query)
  const numMatch = qLower.match(
    /(?:₹|rs\.?|inr|\$)?\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]+)?|[0-9]+(?:\.[0-9]+)?)\s*(k|lakh|lac|crore)?(?:\s*(?:rs|inr|rupees?))?\b/i,
  );
  if (!numMatch) return null;

  const rawNum = numMatch[1].replace(/,/g, '');
  let val = parseFloat(rawNum);
  if (isNaN(val) || val <= 0) return null;

  const suffix = (numMatch[2] || '').toLowerCase();
  if (suffix === 'k') val *= 1000;
  else if (suffix === 'lakh' || suffix === 'lac') val *= 100000;
  else if (suffix === 'crore') val *= 10000000;

  return val;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Resolve English & Hinglish date/period expressions into concrete YYYY-MM-DD ranges.
 */
export function extractDateRange(query: string, now: Date = new Date()): DateRange | null {
  const qLower = query.toLowerCase();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (/\b(today|aaj)\b/i.test(qLower)) {
    const iso = toIsoDate(today);
    return { period: 'today', label: 'Today', startDate: iso, endDate: iso };
  }

  if (/\b(yesterday|kal)\b/i.test(qLower)) {
    // Disambiguate "kal" if future/upcoming context ("kal kya bill", "kal renew")
    if (/\bkal\b/i.test(qLower) && /\b(renew|bill|due|aayega|hoga|upcoming)\b/i.test(qLower)) {
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const iso = toIsoDate(tomorrow);
      return { period: 'next_week', label: 'Tomorrow', startDate: iso, endDate: iso };
    }
    const yest = new Date(today);
    yest.setDate(yest.getDate() - 1);
    const iso = toIsoDate(yest);
    return { period: 'yesterday', label: 'Yesterday', startDate: iso, endDate: iso };
  }

  if (/\bparso\b/i.test(qLower)) {
    const d = new Date(today);
    const isFuture = /\b(renew|bill|due|aayega|hoga|upcoming)\b/i.test(qLower);
    d.setDate(d.getDate() + (isFuture ? 2 : -2));
    const iso = toIsoDate(d);
    return {
      period: 'day_before_yesterday',
      label: isFuture ? 'Day after tomorrow' : 'Day before yesterday',
      startDate: iso,
      endDate: iso,
    };
  }

  if (/\b(this week|iss hafte|is hafte)\b/i.test(qLower)) {
    const start = new Date(today);
    const day = start.getDay();
    const diff = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - diff);
    return { period: 'this_week', label: 'This Week', startDate: toIsoDate(start), endDate: toIsoDate(today) };
  }

  if (/\b(last week|previous week|pichle hafte|past week)\b/i.test(qLower)) {
    const startOfThisWeek = new Date(today);
    const day = startOfThisWeek.getDay();
    const diff = day === 0 ? 6 : day - 1;
    startOfThisWeek.setDate(startOfThisWeek.getDate() - diff);
    const end = new Date(startOfThisWeek);
    end.setDate(end.getDate() - 1);
    const start = new Date(end);
    start.setDate(start.getDate() - 6);
    return { period: 'last_week', label: 'Last Week', startDate: toIsoDate(start), endDate: toIsoDate(end) };
  }

  if (/\b(next week|agle hafte)\b/i.test(qLower)) {
    const end = new Date(today);
    end.setDate(end.getDate() + 7);
    return { period: 'next_week', label: 'Next 7 Days', startDate: toIsoDate(today), endDate: toIsoDate(end) };
  }

  if (/\b(last 3 months|last three months|past 3 months|pichle 3 mahine|3 months)\b/i.test(qLower)) {
    const start = new Date(today.getFullYear(), today.getMonth() - 2, 1);
    return { period: 'last_3_months', label: 'Last 3 Months', startDate: toIsoDate(start), endDate: toIsoDate(today) };
  }

  if (/\b(last month|previous month|pichle mahine|pichla mahina)\b/i.test(qLower)) {
    const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const end = new Date(today.getFullYear(), today.getMonth(), 0);
    return { period: 'last_month', label: 'Last Month', startDate: toIsoDate(start), endDate: toIsoDate(end) };
  }

  if (/\b(next month|agle mahine|agla mahina)\b/i.test(qLower)) {
    const start = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 2, 0);
    return { period: 'next_month', label: 'Next Month', startDate: toIsoDate(start), endDate: toIsoDate(end) };
  }

  if (/\b(this month|iss mahine|is mahine|monthly)\b/i.test(qLower)) {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    return { period: 'this_month', label: 'This Month', startDate: toIsoDate(start), endDate: toIsoDate(today) };
  }

  if (/\b(last year|previous year|pichle saal|past year)\b/i.test(qLower)) {
    const start = new Date(today.getFullYear() - 1, 0, 1);
    const end = new Date(today.getFullYear() - 1, 11, 31);
    return { period: 'last_year', label: `Last Year (${today.getFullYear() - 1})`, startDate: toIsoDate(start), endDate: toIsoDate(end) };
  }

  if (/\b(this year|iss saal|is saal|year expense|yearly|annual|annually|saal bhar)\b/i.test(qLower)) {
    const start = new Date(today.getFullYear(), 0, 1);
    return { period: 'this_year', label: `This Year (${today.getFullYear()})`, startDate: toIsoDate(start), endDate: toIsoDate(today) };
  }

  if (/\b(since.*salary|after.*salary|after.*payday|salary aane ke baad)\b/i.test(qLower)) {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    return { period: 'since_salary', label: 'Since Latest Salary', startDate: toIsoDate(start), endDate: toIsoDate(today) };
  }

  return null;
}

const KNOWN_MERCHANTS = [
  'swiggy', 'zomato', 'uber', 'ola', 'amazon', 'flipkart', 'blinkit',
  'zepto', 'starbucks', 'mcdonalds', 'kfc', 'netflix', 'spotify',
  'apple', 'google', 'airtel', 'jio', 'dunzo', 'myntra', 'nykaa',
  'bigbasket', 'instamart', 'rapido', 'dominos', 'eatclub', 'blue tokai',
  'chaayos', 'chai point', 'youtube', 'chatgpt', 'hotstar', 'prime video',
  'petrol', 'fuel', 'diesel', 'coffee', 'chai', 'tea', 'groceries', 'medicine',
];

export function extractMerchants(query: string, learnedAliases: Record<string, string> = {}): string[] {
  const qLower = query.toLowerCase();
  const found: string[] = [];

  for (const [alias, canonical] of Object.entries(learnedAliases)) {
    if (alias.length >= 2 && new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(qLower)) {
      if (!found.includes(canonical)) found.push(canonical);
    }
  }

  for (const m of KNOWN_MERCHANTS) {
    if (new RegExp(`\\b${m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(qLower)) {
      if (!found.includes(m)) found.push(m);
    }
  }
  return found;
}

export function extractAccounts(
  query: string,
  accounts: Account[],
  learnedAccountAliases: Record<string, string> = {},
): Account[] {
  const qLower = query.toLowerCase();
  const matched: Account[] = [];

  // Check learned account aliases first (e.g. "salary account" -> accountId)
  for (const [alias, accId] of Object.entries(learnedAccountAliases)) {
    if (qLower.includes(alias.toLowerCase())) {
      const acc = accounts.find((a) => a.id === accId);
      if (acc && !matched.some((m) => m.id === acc.id)) matched.push(acc);
    }
  }

  for (const acc of accounts) {
    const nameLower = acc.name.toLowerCase();
    const tokens = nameLower.split(/\s+/).filter((t) => t.length >= 3);
    if (
      qLower.includes(nameLower) ||
      tokens.some((tok) => new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(qLower))
    ) {
      if (!matched.some((m) => m.id === acc.id)) matched.push(acc);
    }
  }

  if (matched.length === 0 && /\bcash\b/i.test(qLower)) {
    const cashAcc = accounts.find((a) => a.type === 'CASH' || a.name.toLowerCase().includes('cash'));
    if (cashAcc) matched.push(cashAcc);
  }

  return matched;
}

export function extractGoal(query: string, goals: SavingsGoal[]): SavingsGoal | null {
  const qLower = query.toLowerCase();
  for (const g of goals) {
    const nameLower = g.name.toLowerCase();
    const words = nameLower.split(/\s+/).filter((w) => w.length >= 3);
    if (qLower.includes(nameLower) || words.some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(qLower))) {
      return g;
    }
  }
  return null;
}

export function extractSubscription(query: string, subscriptions: RecurringPayment[]): RecurringPayment | null {
  const qLower = query.toLowerCase();
  for (const s of subscriptions) {
    const nameLower = s.name.toLowerCase();
    if (qLower.includes(nameLower)) return s;
  }
  return null;
}

const FOLLOW_UP_PATTERN =
  /^(what about|how about|and\s+(?:last|this|for|in)|why\s+so\s+much|why\s+did\s+it|show\s+(?:me\s+)?those|compare\s+with|aur\s+pichle|aur\s+last|woh\s+dikhao)\b/i;

/**
 * Primary NLU Intent & Entity Classifier
 */
export function understandQuery(
  rawQuery: string,
  opts: {
    categories: Category[];
    accounts: Account[];
    goals?: SavingsGoal[];
    subscriptions?: RecurringPayment[];
    prevContext?: ConversationContext;
    learnedMerchantAliases?: Record<string, string>;
    learnedAccountAliases?: Record<string, string>;
  },
): NLUResult {
  const normalizedQuery = normalizeQueryText(rawQuery);
  const qLower = normalizedQuery.toLowerCase();
  const isFollowUp = FOLLOW_UP_PATTERN.test(qLower);
  const languageStyle: 'en' | 'hinglish' = HINGLISH_INDICATORS.test(qLower) ? 'hinglish' : 'en';

  const amount = extractIndianAmount(normalizedQuery);
  const dateRange = extractDateRange(normalizedQuery);
  const merchants = extractMerchants(normalizedQuery, opts.learnedMerchantAliases);
  const matchedAccounts = extractAccounts(normalizedQuery, opts.accounts, opts.learnedAccountAliases);
  const goal = opts.goals ? extractGoal(normalizedQuery, opts.goals) : null;
  const subscription = opts.subscriptions ? extractSubscription(normalizedQuery, opts.subscriptions) : null;
  const excludeSubscriptions = /\b(exclud(?:ing|e)|without|bina)\s+(subscriptions?|recurring)\b/i.test(qLower);

  // Category detection (word-boundary safe)
  let category: Category | null = null;
  const catAliases: Record<string, string> = {
    food: 'Food',
    dining: 'Food',
    khana: 'Food',
    groceries: 'Groceries',
    grocery: 'Groceries',
    ration: 'Groceries',
    transport: 'Transport',
    cab: 'Transport',
    cabs: 'Transport',
    petrol: 'Transport',
    fuel: 'Transport',
    travel: 'Travel',
    shopping: 'Shopping',
    entertainment: 'Entertainment',
    movies: 'Entertainment',
    bills: 'Bills',
    utilities: 'Bills',
    rent: 'Housing',
    health: 'Health',
    medical: 'Health',
    fitness: 'Fitness',
    gym: 'Fitness',
    workout: 'Fitness',
    internet: 'Internet',
    wifi: 'Internet',
    'wi-fi': 'Internet',
    broadband: 'Internet',
    goals: 'Goals',
    goal: 'Goals',
  };

  const isGeneralKnowledge =
    /^(who invented|who discovered|who wrote|who built|who is|what is the capital|when was .* invented|how does .* work)\b/i.test(qLower) &&
    !/\b(spend|spent|spending|expense|expenses|kharcha|budget|balance|transaction|transactions|subscription|goal|afford|save|saving)\b/i.test(qLower);

  if (!isGeneralKnowledge && !/\b(budget|healthy|pacing|balance|balances|transfer|transfers)\b/i.test(qLower)) {
    for (const cat of opts.categories) {
      const esc = cat.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`\\b${esc}\\b`, 'i').test(qLower)) {
        category = cat;
        break;
      }
    }
    if (!category) {
      for (const cat of opts.categories) {
        const tokens = cat.name.toLowerCase().split(/[\s&/]+/).filter((t) => t.length >= 3);
        if (tokens.some((tok) => new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(qLower))) {
          category = cat;
          break;
        }
      }
    }
    if (!category) {
      for (const [alias, target] of Object.entries(catAliases)) {
        if (new RegExp(`\\b${alias}\\b`, 'i').test(qLower)) {
          const found = opts.categories.find((c) => c.name.toLowerCase().includes(target.toLowerCase()));
          if (found) {
            category = found;
            break;
          }
        }
      }
    }
  }

function extractPurchaseItem(query: string): string | null {
  // Pattern 1: "Can I afford a ₹10,000 phone?" -> "Phone"
  const afterAmount = query.match(
    /(?:₹|rs\.?|inr|\$)?\s*(?:[0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]+)?|[0-9]+(?:\.[0-9]+)?)\s*(?:k|lakh|lac|crore)?\s+([a-zA-Z][a-zA-Z\s]{1,24})$/i,
  );
  if (afterAmount && afterAmount[1]) {
    const candidate = afterAmount[1].replace(/\b(today|now|this month|please|bro|zeno)\b/gi, '').trim();
    if (candidate.length >= 2) {
      return candidate.charAt(0).toUpperCase() + candidate.slice(1);
    }
  }
  // Pattern 2: "Headphones worth ₹5,999" / "Laptop for ₹50,000" / "Shoes costing 3k"
  const beforeAmount = query.match(
    /(?:can i afford|can i buy|buy|purchase|get)?\s*(?:a|an|the)?\s*([a-zA-Z][a-zA-Z\s]{1,24}?)\s+(?:worth|for|costing|of|at)\s+(?:₹|rs\.?|inr|\$|dedh|dhai|paanch)?/i,
  );
  if (beforeAmount && beforeAmount[1]) {
    const candidate = beforeAmount[1].replace(/\b(can i afford|can i buy|i|my|new)\b/gi, '').trim();
    if (candidate.length >= 2) {
      return candidate.charAt(0).toUpperCase() + candidate.slice(1);
    }
  }
  return null;
}

  // Intent Resolution
  let intent: ZenoIntent = 'unknown';
  let confidence = 0.5;
  const purchaseItem = extractPurchaseItem(normalizedQuery);
  const isPureNumber = /^(?:₹|rs\.?|inr|\$)?\s*(?:[0-9]{1,3}(?:,[0-9]{3})*|[0-9]+)(?:\.[0-9]+)?\s*(?:k|lakh|lac)?(?:\s*(?:rs|inr|rupees?))?$/i.test(qLower);
  const isCategorySpendingSyntax =
    /\b(spending in|expenses? in|transactions? in|spent in|spent on|show my)\b/i.test(qLower) &&
    !!category;

  const hasPendingDraft = opts.prevContext?.pendingDraft?.status === 'pending_verification';
  const hasPendingCreation = !!opts.prevContext?.pendingCreation;

  const isQuestion =
    /\b(how much|kitna|kitne|did i|have i|was i|can i afford|can i spend|kya main|should i|check|when|where|what|which|why)\b/i.test(qLower);
  const isFutureExpected =
    /\b(will pay|will receive|will get|expected|tomorrow|kal aayega|agle)\b/i.test(qLower);

  const hasIncomeSignal =
    /\b(income|received|receive|earned|earn|credited|credit|salary|freelancing|freelance|client payment|wages|commission|bonus|paid me|got|aayi|aaye|mila|receive hua)\b/i.test(qLower);
  const hasExpenseActionVerb =
    /\b(add|record|log|deduct|deducted|spent|spend|kharch|kharcha|spend kiya|pay kiya|deduct kar|paid|pay|bought|buy)\b/i.test(qLower);
  const hasImplicitExpenseContext =
    !hasIncomeSignal &&
    (merchants.length > 0 || !!category || !!dateRange || /\b(bill|chai|petrol|google|zomato|swiggy|uber|ola)\b/i.test(qLower));

  const isAddIncomeCommand =
    amount !== null &&
    !isQuestion &&
    !isFutureExpected &&
    hasIncomeSignal &&
    !/\b(refund|transfer|borrowed)\b/i.test(qLower);

  const isAddExpenseCommand =
    amount !== null &&
    !isQuestion &&
    !isFutureExpected &&
    !hasIncomeSignal &&
    (hasExpenseActionVerb || hasImplicitExpenseContext) &&
    !/\b(refund|transfer)\b/i.test(qLower);

  const isIncompleteCreation =
    amount === null &&
    !isQuestion &&
    /\b(add|record|log)\b/i.test(qLower) &&
    /\b(income|salary|expense|spending|transaction)\b/i.test(qLower);

  if (/^(hi|hello|hey|good morning|good afternoon|good evening|namaste)(\s+(zeno|bro|bhai|buddy|man))?$/i.test(qLower)) {
    intent = 'greeting';
    confidence = 0.98;
  } else if (/^(what you upto|what's up|whats up|wassup|wyd|how are you|kaise ho|kya chal raha hai)(\s+(zeno|bro|bhai))?$/i.test(qLower)) {
    intent = 'small_talk';
    confidence = 0.97;
  } else if (/^(can't you do it|can you do it|can you help me|can you add it|why can't you)(\s+(zeno|bro|please))?$/i.test(qLower)) {
    intent = 'contextual_capability_check';
    confidence = 0.95;
  } else if (
    /^(ok|okay|thik hai|theek hai|sahi hai|got it|cool|alright|fine|haan|hmm|accha|achha|koi baat nahi|no problem)(\s+(no problem|zeno|bro|bhai|buddy|man))?(\s+sahi hai)?$/i.test(qLower)
  ) {
    intent = 'acknowledgement';
    confidence = 0.97;
  } else if (/^(thank you|thanks|thank you so much|shukriya|dhanyawad)(\s+(zeno|bro|buddy|bhai|man))?$/i.test(qLower)) {
    intent = 'appreciation';
    confidence = 0.98;
  } else if (
    hasPendingDraft &&
    /^(confirm this transaction|verify and add( it)?|yes,? add this (expense|income)|confirm (expense|income))$/i.test(qLower)
  ) {
    intent = 'confirm_pending_tx';
    confidence = 0.96;
  } else if (
    hasPendingDraft &&
    /^(cancel( this| it| draft)?|discard( this| it)?|never mind|mat add kar|rehne de)$/i.test(qLower)
  ) {
    intent = 'cancel_pending_tx';
    confidence = 0.96;
  } else if (
    hasPendingDraft &&
    /\b(make it|change( the)? (amount|category|date|account)?\s*to|use\s+.+\s+instead|it was\s+(yesterday|today|kal)|add it as\s+(income|expense)\s+instead)\b/i.test(qLower)
  ) {
    intent = 'modify_pending_tx';
    confidence = 0.94;
  } else if (hasPendingCreation) {
    intent = 'incomplete_tx_creation';
    confidence = 0.93;
  } else if (isAddIncomeCommand) {
    intent = 'add_income';
    confidence = 0.95;
  } else if (isAddExpenseCommand) {
    intent = 'add_expense';
    confidence = 0.95;
  } else if (isIncompleteCreation) {
    intent = 'incomplete_tx_creation';
    confidence = 0.92;
  } else if (isPureNumber && amount !== null) {
    intent = opts.prevContext?.activeIntent === 'affordability' ? 'affordability' : 'affordability_prompt';
    confidence = 0.9;
  } else if (
    /\b(money architect|money architecture|financial architecture|four pillars|4 pillars|financial safety)\b/i.test(qLower) ||
    /\b(my|mera|meri|review(?:\s+my)?|show(?:\s+my)?|open)\s+financial\s+plan\b/i.test(qLower) ||
    /\bfinancial\s+plan\s+dikhao\b/i.test(qLower) ||
    /\b(financial\s+runway|how\s+much\s+(?:financial\s+)?runway|runway\s+do\s+i\s+have)\b/i.test(qLower) ||
    (/\bburn\b/i.test(qLower) && /\brunway\b/i.test(qLower) && /\b(build|play)\b/i.test(qLower))
  ) {
    intent = 'money_architect';
    confidence = 0.98;
  } else if (/\b(show\s*(me\s*)?those|woh\s*dikhao|those transactions)\b/i.test(qLower) && opts.prevContext?.referencedTransactionIds?.length) {
    intent = 'show_context_transactions';
    confidence = 0.95;
  } else if (
    /\b(credit\s*cards?|credit\s+debt|credit\s+(?:is\s+)?available|available\s+credit|credit\s+limit|highest\s+outstanding|repaid\s+this\s+month|repay\s+my\s+credit\s+card)\b/i.test(qLower)
  ) {
    intent = 'credit_card_status';
    confidence = 0.96;
  } else if (
    /\b(can i afford|can i buy|can i spend|afford|kya main.*spend kar|kar sakta hu)\b/i.test(qLower) &&
    amount !== null
  ) {
    intent = 'affordability';
    confidence = 0.95;
  } else if (/\b(safe to spend|safe-to-spend|discretionary funds|how much can i comfortably spend)\b/i.test(qLower)) {
    intent = 'safe_to_spend';
    confidence = 0.94;
  } else if (
    /\b(forecast|finish this month|left this month|month-end|month end|cash flow projection|projected balance|kitna bachega)\b/i.test(qLower)
  ) {
    intent = 'cash_flow_forecast';
    confidence = 0.92;
  } else if (
    /\b(why did.*increas|why.*spending.*up|why so much|why.*higher|spending increase|zyada kharcha kyu|kyu badha)\b/i.test(qLower)
  ) {
    intent = 'why_spending_increased';
    confidence = 0.93;
  } else if (/\b(anomal|unusual|weird|spike|abnormal|unexpected.*spend)\b/i.test(qLower)) {
    intent = 'spending_anomalies';
    confidence = 0.92;
  } else if (
    /\b(money leak|small frequent|coffee.*habit|tea.*habit|frequent small|review.*expenses|reduce.*(spending|expenses)|save more|wasting money|kharcha kaise kam|kam karu)\b/i.test(qLower)
  ) {
    intent = 'money_leaks';
    confidence = 0.91;
  } else if (isCategorySpendingSyntax) {
    intent = 'category_spending';
    confidence = 0.93;
  } else if (
    goal ||
    /\b(saving goal|savings goal|on track for|kitna save karna|reach my goal|goal progress|how is my.*goal)\b/i.test(qLower)
  ) {
    intent = 'saving_goal_status';
    confidence = 0.93;
  } else if (
    /\b(cancel.*subscription|save if i cancel|if i cancelled)\b/i.test(qLower) &&
    (subscription || merchants.length > 0)
  ) {
    intent = 'subscription_savings';
    confidence = 0.92;
  } else if (
    /\b(renew|renewing|renewal|upcoming.*(bill|bills|subscription|subscriptions|event)|next\s+.*\s+(payment|bill)|when is my.*due|agle mahine.*bills|next week.*subscriptions)\b/i.test(qLower)
  ) {
    intent = 'subscription_upcoming';
    confidence = 0.92;
  } else if (/\b(subscription|subscriptions|recurring|most expensive subscription|annual.*subscription)\b/i.test(qLower)) {
    intent = 'subscription_summary';
    confidence = 0.92;
  } else if (/\b(daily brief|today.*summary|know about my finances today|aaj ka hisab)\b/i.test(qLower)) {
    intent = 'daily_brief';
    confidence = 0.92;
  } else if (/\b(weekly review|this week.*review|week.*summary)\b/i.test(qLower)) {
    intent = 'weekly_review';
    confidence = 0.92;
  } else if (/\b(monthly review|month.*review|monthly summary)\b/i.test(qLower)) {
    intent = 'monthly_review';
    confidence = 0.92;
  } else if (/\b(financial health|habit indicator|financial score)\b/i.test(qLower)) {
    intent = 'financial_health';
    confidence = 0.9;
  } else if (/\b(highest-spending day|no-spend day|no spend day|after payday|after.*salary|rhythm|which day do i.*spend)\b/i.test(qLower)) {
    intent = 'financial_rhythm';
    confidence = 0.91;
  } else if (/\b(salary|income source|income.*consist|when.*salary|payday|how much.*earn)\b/i.test(qLower)) {
    intent = 'income_salary';
    confidence = 0.9;
  } else if (/\b(budget|budgets|budget healthy|budget limit)\b/i.test(qLower)) {
    intent = 'budget_health';
    confidence = 0.92;
  } else if (/\b(balance|balances|net worth|how much money do i have|kitna balance|kitne paise)\b/i.test(qLower)) {
    intent = 'account_balance';
    confidence = 0.94;
  } else if (/\b(weekend.*weekday|weekends compared|spend more on weekends)\b/i.test(qLower)) {
    intent = 'weekend_vs_weekday';
    confidence = 0.91;
  } else if (/\b(which account did i use most|most used account)\b/i.test(qLower)) {
    intent = 'account_balance';
    confidence = 0.88;
  } else if (/\b(biggest|largest|top\s*(5|five|\d+)?\s*expenses|above\s*₹?\s*\d|over\s*₹?\s*\d)\b/i.test(qLower)) {
    intent = 'biggest_expenses';
    confidence = 0.9;
  } else if (/\b(compare|last three months|last 3 months|vs last month|versus last month)\b/i.test(qLower)) {
    intent = 'mom_comparison';
    confidence = 0.88;
  } else if (/\b(where.*money going|where did i spend the most|most of my money|category breakdown)\b/i.test(qLower)) {
    intent = 'category_breakdown';
    confidence = 0.9;
  } else if (merchants.length > 0) {
    intent = 'merchant_spending';
    confidence = 0.9;
  } else if (category) {
    intent = 'category_spending';
    confidence = 0.88;
  } else if (/\b(recent transactions|latest transactions|show transactions|dikhao)\b/i.test(qLower)) {
    intent = 'recent_transactions';
    confidence = 0.88;
  } else if (/\b(spend|spent|spending|expense|expenses|kharcha|uda)\b/i.test(qLower)) {
    intent = 'time_spending';
    confidence = 0.86;
  } else if (isFollowUp && opts.prevContext?.activeIntent) {
    intent = opts.prevContext.activeIntent;
    confidence = 0.82;
  }

  // Carry forward context on follow-ups if user omitted entity
  const resolvedCategory =
    category || (isFollowUp && opts.prevContext?.categoryId ? opts.categories.find((c) => c.id === opts.prevContext?.categoryId) || null : null);
  const resolvedMerchant =
    merchants[0] || (isFollowUp ? opts.prevContext?.merchant || null : null);
  const resolvedAccount =
    matchedAccounts[0] || (isFollowUp && opts.prevContext?.accountId ? opts.accounts.find((a) => a.id === opts.prevContext?.accountId) || null : null);

  return {
    intent,
    confidence,
    normalizedQuery,
    entities: {
      amount,
      purchaseItem,
      merchant: resolvedMerchant,
      merchants: merchants.length > 0 ? merchants : resolvedMerchant ? [resolvedMerchant] : [],
      category: resolvedCategory,
      account: resolvedAccount,
      matchedAccounts,
      goal,
      subscription,
      dateRange,
      excludeSubscriptions,
      isFollowUp,
      languageStyle,
    },
    isAmbiguousAccount: matchedAccounts.length > 1 && /\b(balance|account|kitna balance)\b/i.test(qLower),
    ambiguousAccountNames: matchedAccounts.length > 1 ? matchedAccounts.map((a) => a.name) : undefined,
  };
}
