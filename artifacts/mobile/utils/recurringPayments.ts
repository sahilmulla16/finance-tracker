export type RecurrenceFrequency = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

export type RecurringPaymentStatus = "ACTIVE" | "PAUSED" | "COMPLETED" | "CANCELLED";

export type SubscriptionKind = "subscription" | "bill" | "emi" | "other";

export type SubscriptionPaymentType = "recurring" | "one_time";

export interface SubscriptionBillingRecord {
  id: string;
  occurrenceKey: string; // `${subscriptionId}:${scheduledBillingDate}`
  date: string; // YYYY-MM-DD
  amount: number;
  transactionId?: string;
  accountId?: string;
  status: "PAID" | "PENDING" | "SKIPPED" | "FAILED" | "REFUNDED";
  note?: string;
  recordedAt?: string;
}

export function createOccurrenceKey(subscriptionId: string, billingDate: string): string {
  return `${subscriptionId}:${billingDate}`;
}

export interface RecurringPayment {
  id: string;
  name: string;
  amount: number;
  currency: string;
  category: string;
  categoryId?: string;
  accountId?: string;
  frequency: RecurrenceFrequency;
  startDate: string; // YYYY-MM-DD
  nextDueDate: string; // YYYY-MM-DD
  endDate?: string; // optional YYYY-MM-DD
  status: RecurringPaymentStatus;
  notes?: string;
  autoLog?: boolean;
  kind?: SubscriptionKind;
  paymentType?: SubscriptionPaymentType;
  serviceId?: string;
  logoKey?: string;
  visualId?: string;
  brandColor?: string;
  website?: string;
  reminderEnabled?: boolean;
  reminderDaysBefore?: number;
  cancelledAt?: string;
  billingHistory?: SubscriptionBillingRecord[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Format Date to YYYY-MM-DD string in local time
 */
export function formatToDateString(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parse YYYY-MM-DD string to Date at local midnight
 */
export function parseDateString(dateStr: string): Date {
  const parts = dateStr.split("-").map(Number);
  if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
    return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
  }
  const fallback = new Date(dateStr);
  fallback.setHours(0, 0, 0, 0);
  return fallback;
}

/**
 * Safely adds months to a date preserving the intended day of the month where possible,
 * clamping to the last valid day of shorter months (e.g. Jan 31 -> Feb 28 in non-leap year).
 */
export function addMonthsClamped(date: Date, months: number, originalDayOfMonth?: number): Date {
  const targetDay = originalDayOfMonth ?? date.getDate();
  const result = new Date(date.getTime());

  // Set to day 1 first to prevent automatic overflow when month changes
  result.setDate(1);
  result.setMonth(result.getMonth() + months);

  const year = result.getFullYear();
  const month = result.getMonth();
  // Day 0 of next month is the last day of target month
  const daysInTargetMonth = new Date(year, month + 1, 0).getDate();

  result.setDate(Math.min(targetDay, daysInTargetMonth));
  return result;
}

/**
 * Calculates the next due date based on recurrence frequency.
 * Handles month-end date clamping (31st -> 28/30th) and leap years.
 */
export function computeNextDueDate(
  currentDueDateStr: string,
  frequency: RecurrenceFrequency,
  referenceDate: Date = new Date(),
  advanceUntilFuture: boolean = false
): string {
  const start = parseDateString(currentDueDateStr);
  const originalDay = start.getDate();
  let next = new Date(start.getTime());

  const stepForward = (d: Date): Date => {
    switch (frequency) {
      case "DAILY": {
        const res = new Date(d.getTime());
        res.setDate(res.getDate() + 1);
        return res;
      }
      case "WEEKLY": {
        const res = new Date(d.getTime());
        res.setDate(res.getDate() + 7);
        return res;
      }
      case "MONTHLY": {
        return addMonthsClamped(d, 1, originalDay);
      }
      case "YEARLY": {
        const res = new Date(d.getTime());
        const isLeapDay = res.getMonth() === 1 && res.getDate() === 29;
        const targetYear = res.getFullYear() + 1;
        if (isLeapDay) {
          const isTargetLeap = (targetYear % 4 === 0 && targetYear % 100 !== 0) || (targetYear % 400 === 0);
          res.setFullYear(targetYear, 1, isTargetLeap ? 29 : 28);
        } else {
          res.setFullYear(targetYear);
        }
        return res;
      }
    }
  };

  next = stepForward(next);

  if (advanceUntilFuture) {
    const today = new Date(referenceDate.getTime());
    today.setHours(0, 0, 0, 0);
    let iterations = 0;
    while (next < today && iterations < 500) {
      next = stepForward(next);
      iterations++;
    }
  }

  return formatToDateString(next);
}

/**
 * Normalizes all active subscriptions to an average monthly expenditure.
 */
export function computeMonthlyAverage(payments: RecurringPayment[]): number {
  const activeSubs = payments.filter(
    (p) => (p.status === "ACTIVE" || !p.status) && p.paymentType !== "one_time"
  );

  let totalMonthly = 0;
  for (const p of activeSubs) {
    const amt = Math.abs(Number(p.amount)) || 0;
    switch (p.frequency) {
      case "MONTHLY":
        totalMonthly += amt;
        break;
      case "YEARLY":
        totalMonthly += amt / 12;
        break;
      case "WEEKLY":
        totalMonthly += (amt * 52) / 12;
        break;
      case "DAILY":
        totalMonthly += amt * 30.416;
        break;
      default:
        totalMonthly += amt;
    }
  }

  return Math.round(totalMonthly * 100) / 100;
}

export interface DueIn30DaysItem {
  payment: RecurringPayment;
  dueDate: string;
}

/**
 * Calculates all scheduled payment occurrences due within the next 30 days.
 */
export function computeDueIn30Days(
  payments: RecurringPayment[],
  referenceDate: Date = new Date()
): { total: number; count: number; payments: DueIn30DaysItem[] } {
  const today = new Date(referenceDate.getTime());
  today.setHours(0, 0, 0, 0);

  const windowEnd = new Date(today.getTime());
  windowEnd.setDate(windowEnd.getDate() + 30);
  windowEnd.setHours(23, 59, 59, 999);

  const active = payments.filter((p) => p.status === "ACTIVE" || !p.status);
  const items: DueIn30DaysItem[] = [];

  for (const p of active) {
    if (p.paymentType === "one_time") {
      const due = parseDateString(p.nextDueDate);
      if (due >= today && due <= windowEnd) {
        items.push({ payment: p, dueDate: p.nextDueDate });
      }
      continue;
    }

    // Step occurrences forward starting from nextDueDate
    let current = parseDateString(p.nextDueDate);
    const end = p.endDate ? parseDateString(p.endDate) : null;
    let safety = 0;

    // If nextDueDate is in the past, advance it
    while (current < today && safety < 500) {
      const nextStr = computeNextDueDate(formatToDateString(current), p.frequency);
      current = parseDateString(nextStr);
      safety++;
    }

    // Collect occurrences within window
    safety = 0;
    while (current <= windowEnd && safety < 100) {
      if (end && current > end) break;
      if (current >= today) {
        items.push({
          payment: p,
          dueDate: formatToDateString(current),
        });
      }
      const nextStr = computeNextDueDate(formatToDateString(current), p.frequency);
      current = parseDateString(nextStr);
      safety++;
    }
  }

  // Sort by earliest due date
  items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const total = items.reduce(
    (sum, item) => sum + (Math.abs(Number(item.payment.amount)) || 0),
    0
  );

  return {
    total: Math.round(total * 100) / 100,
    count: items.length,
    payments: items,
  };
}

/**
 * Calculates renewal progress cycle information (e.g. "Day 9 of 30", last billed date, progress ratio).
 */
export function calculateRenewalProgress(
  payment: RecurringPayment,
  referenceDate: Date = new Date()
): {
  lastBilledDate: string;
  nextDueDate: string;
  totalDays: number;
  currentDay: number;
  progressRatio: number;
} {
  const today = new Date(referenceDate.getTime());
  today.setHours(0, 0, 0, 0);

  const nextDue = parseDateString(payment.nextDueDate);

  // Compute previous cycle start by stepping backward
  let lastBilled: Date;
  switch (payment.frequency) {
    case "DAILY":
      lastBilled = new Date(nextDue.getTime());
      lastBilled.setDate(lastBilled.getDate() - 1);
      break;
    case "WEEKLY":
      lastBilled = new Date(nextDue.getTime());
      lastBilled.setDate(lastBilled.getDate() - 7);
      break;
    case "MONTHLY":
      lastBilled = addMonthsClamped(nextDue, -1);
      break;
    case "YEARLY":
      lastBilled = new Date(nextDue.getTime());
      lastBilled.setFullYear(lastBilled.getFullYear() - 1);
      break;
    default:
      lastBilled = addMonthsClamped(nextDue, -1);
  }

  // If lastBilled is earlier than startDate, clamp to startDate
  const start = payment.startDate ? parseDateString(payment.startDate) : null;
  if (start && lastBilled < start) {
    lastBilled = start;
  }

  const msPerDay = 1000 * 60 * 60 * 24;
  const totalDays = Math.max(1, Math.round((nextDue.getTime() - lastBilled.getTime()) / msPerDay));
  const elapsedDays = Math.round((today.getTime() - lastBilled.getTime()) / msPerDay);
  const currentDay = Math.max(1, Math.min(totalDays, elapsedDays));
  const progressRatio = Math.min(1, Math.max(0, currentDay / totalDays));

  return {
    lastBilledDate: formatToDateString(lastBilled),
    nextDueDate: payment.nextDueDate,
    totalDays,
    currentDay,
    progressRatio,
  };
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

/**
 * Format renewal date relative to reference date (e.g. "Renews tomorrow", "Renews on Dec 1, 2026").
 */
export function formatRenewalDate(
  dateStr: string,
  referenceDate: Date = new Date()
): string {
  const today = new Date(referenceDate.getTime());
  today.setHours(0, 0, 0, 0);

  const target = parseDateString(dateStr);
  const diffMs = target.getTime() - today.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Renews today";
  if (diffDays === 1) return "Renews tomorrow";
  if (diffDays === -1) return "Due yesterday";
  if (diffDays < 0) return `Overdue by ${Math.abs(diffDays)}d`;
  if (diffDays <= 7) return `Renews in ${diffDays} days`;

  const m = MONTH_NAMES[target.getMonth()];
  const d = target.getDate();
  const y = target.getFullYear();
  return `Renews on ${m} ${d}, ${y}`;
}

/**
 * Projections of all active subscription occurrences across a specific calendar month.
 * Returns a map of `YYYY-MM-DD` -> Array of RecurringPayment.
 */
export function getSubscriptionOccurrencesForMonth(
  payments: RecurringPayment[],
  year: number,
  monthIndex: number // 0-indexed (0 = Jan, 11 = Dec)
): Map<string, RecurringPayment[]> {
  const map = new Map<string, RecurringPayment[]>();

  const firstDay = new Date(year, monthIndex, 1, 0, 0, 0, 0);
  const lastDay = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999);

  const active = payments.filter((p) => p.status === "ACTIVE" || !p.status);

  for (const p of active) {
    const start = parseDateString(p.startDate || p.nextDueDate);
    const end = p.endDate ? parseDateString(p.endDate) : null;

    if (p.paymentType === "one_time") {
      const due = parseDateString(p.nextDueDate);
      if (due >= firstDay && due <= lastDay) {
        const key = formatToDateString(due);
        const list = map.get(key) || [];
        list.push(p);
        map.set(key, list);
      }
      continue;
    }

    // Step through occurrences from the initial schedule anchor
    let current = parseDateString(p.nextDueDate);
    let safety = 0;

    // Step backward if nextDueDate is after month end
    while (current > firstDay && safety < 500) {
      let prev: Date;
      switch (p.frequency) {
        case "DAILY":
          prev = new Date(current.getTime());
          prev.setDate(prev.getDate() - 1);
          break;
        case "WEEKLY":
          prev = new Date(current.getTime());
          prev.setDate(prev.getDate() - 7);
          break;
        case "MONTHLY":
          prev = addMonthsClamped(current, -1);
          break;
        case "YEARLY":
          prev = new Date(current.getTime());
          prev.setFullYear(prev.getFullYear() - 1);
          break;
      }
      if (prev < start) break;
      current = prev;
      safety++;
    }

    // Step forward through month
    safety = 0;
    while (current <= lastDay && safety < 100) {
      if (end && current > end) break;
      if (current >= firstDay && current >= start) {
        const key = formatToDateString(current);
        const list = map.get(key) || [];
        list.push(p);
        map.set(key, list);
      }
      const nextStr = computeNextDueDate(formatToDateString(current), p.frequency);
      current = parseDateString(nextStr);
      safety++;
    }
  }

  return map;
}

