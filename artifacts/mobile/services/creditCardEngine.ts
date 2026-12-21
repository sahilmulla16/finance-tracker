import type { Account, Transaction } from "@/context/FinanceContext";

export type CreditCardBillStatus =
  | "paid"
  | "partially_paid"
  | "unpaid"
  | "overdue"
  | "not_recorded";

export interface CreditCardSummary {
  totalOutstanding: number;
  creditLimit: number;
  hasCreditLimit: boolean;
  estimatedAvailableCredit: number;
  utilizationPercent: number;
  isOverLimit: boolean;
  isOverpaid: boolean;
  confirmedStatementAmount?: number;
  unpaidStatementAmount?: number;
  unbilledSpending?: number;
  recordedRepayments: number;
  recordedRefunds: number;
  billStatus: CreditCardBillStatus;
  statementDate?: string;
  effectiveDueDate?: string;
  isActualDueDate: boolean;
  daysUntilDue?: number;
}

export interface PortfolioSummary {
  portfolioLiquidity: number;
  totalCreditLiability: number;
  netPosition: number;
  totalCreditLimit: number;
  totalEstimatedAvailableCredit: number;
}

function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

export function isCreditCardAccount(
  account?: Pick<Account, "type" | "cardType"> | null,
): boolean {
  if (!account) return false;
  return (
    account.type === "CREDIT" ||
    (account.type === "CARD" && account.cardType === "CREDIT")
  );
}

/**
 * Derives signed outstanding liability from the account's ledger balance.
 * Positive = amount owed; Negative = overpayment / credit balance.
 */
export function getCreditCardOutstanding(
  account: Pick<Account, "type" | "cardType">,
  ledgerBalance: number,
): number {
  if (!isCreditCardAccount(account)) return 0;
  const val = -Number(ledgerBalance || 0);
  return round2(val === 0 ? 0 : val);
}

/**
 * Clamps a day-of-month (1..31) to the last valid day of the given year/month.
 */
export function buildClampedDate(
  year: number,
  monthIndexZeroBased: number,
  day: number,
): Date {
  const daysInMonth = new Date(year, monthIndexZeroBased + 1, 0).getDate();
  const safeDay = Math.max(1, Math.min(Math.round(day), daysInMonth));
  return new Date(year, monthIndexZeroBased, safeDay);
}

export function toIsoDateOnly(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function computeEstimatedDueDate(
  statementDay?: number,
  paymentDueDay?: number,
  now: Date = new Date(),
): string | undefined {
  if (!paymentDueDay || paymentDueDay < 1 || paymentDueDay > 31) {
    return undefined;
  }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let candidate = buildClampedDate(
    today.getFullYear(),
    today.getMonth(),
    paymentDueDay,
  );
  if (candidate.getTime() < today.getTime()) {
    candidate = buildClampedDate(
      today.getFullYear(),
      today.getMonth() + 1,
      paymentDueDay,
    );
  } else if (statementDay && paymentDueDay < statementDay && today.getDate() >= statementDay) {
    candidate = buildClampedDate(
      today.getFullYear(),
      today.getMonth() + 1,
      paymentDueDay,
    );
  }
  return toIsoDateOnly(candidate);
}

export function computeCreditCardSummary(
  account: Account,
  ledgerBalance: number,
  transactions: Transaction[],
  now: Date = new Date(),
): CreditCardSummary {
  const totalOutstanding = getCreditCardOutstanding(account, ledgerBalance);
  const creditLimit = Math.max(0, Number(account.creditLimit) || 0);
  const hasCreditLimit = creditLimit > 0;
  const estimatedAvailableCredit = hasCreditLimit
    ? round2(creditLimit - totalOutstanding)
    : 0;
  const utilizationPercent = hasCreditLimit
    ? round2((Math.max(0, totalOutstanding) / creditLimit) * 100)
    : 0;
  const isOverLimit = hasCreditLimit && totalOutstanding > creditLimit;
  const isOverpaid = totalOutstanding < 0;

  const statementDate = account.statementDate;
  const confirmedStatementAmount =
    account.confirmedStatementAmount !== undefined &&
    Number.isFinite(Number(account.confirmedStatementAmount)) &&
    Number(account.confirmedStatementAmount) >= 0
      ? round2(Number(account.confirmedStatementAmount))
      : undefined;

  let recordedRepayments = 0;
  let recordedRefunds = 0;

  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    const amt = Math.abs(Number(tx.amount)) || 0;
    if (amt <= 0) continue;

    const afterStatement = !statementDate || (tx.date && tx.date >= statementDate);
    if (!afterStatement) continue;

    if (tx.type === "TRANSFER" && tx.toAccountId === account.id) {
      recordedRepayments = round2(recordedRepayments + amt);
    } else if (tx.type === "INCOME" && tx.accountId === account.id) {
      recordedRefunds = round2(recordedRefunds + amt);
    }
  }

  let unpaidStatementAmount: number | undefined;
  let unbilledSpending: number | undefined;
  let billStatus: CreditCardBillStatus = "not_recorded";

  const actualDueDate = account.actualDueDate;
  const estimatedDueDate = computeEstimatedDueDate(
    account.statementDay,
    account.paymentDueDay,
    now,
  );
  const effectiveDueDate = actualDueDate || estimatedDueDate;
  const isActualDueDate = Boolean(actualDueDate);

  let daysUntilDue: number | undefined;
  if (effectiveDueDate) {
    const todayMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const dueParsed = new Date(`${effectiveDueDate}T00:00:00`);
    if (!Number.isNaN(dueParsed.getTime())) {
      daysUntilDue = Math.round(
        (dueParsed.getTime() - todayMidnight.getTime()) / (24 * 60 * 60 * 1000),
      );
    }
  }

  if (confirmedStatementAmount !== undefined) {
    unpaidStatementAmount = Math.max(
      0,
      round2(confirmedStatementAmount - recordedRepayments - recordedRefunds),
    );
    unbilledSpending = Math.max(
      0,
      round2(Math.max(0, totalOutstanding) - unpaidStatementAmount),
    );

    if (confirmedStatementAmount === 0 || unpaidStatementAmount === 0) {
      billStatus = "paid";
    } else if (daysUntilDue !== undefined && daysUntilDue < 0) {
      billStatus = "overdue";
    } else if (recordedRepayments > 0 || recordedRefunds > 0) {
      billStatus = "partially_paid";
    } else {
      billStatus = "unpaid";
    }
  }

  return {
    totalOutstanding,
    creditLimit,
    hasCreditLimit,
    estimatedAvailableCredit,
    utilizationPercent,
    isOverLimit,
    isOverpaid,
    confirmedStatementAmount,
    unpaidStatementAmount,
    unbilledSpending,
    recordedRepayments,
    recordedRefunds,
    billStatus,
    statementDate,
    effectiveDueDate,
    isActualDueDate,
    daysUntilDue,
  };
}

/**
 * Computes portfolio totals keeping liquid cash/bank balances strictly separate
 * from credit card liabilities and borrowing capacity.
 */
export function computePortfolioSummary(
  accounts: Account[],
  getBalance: (accountId: string) => number,
): PortfolioSummary {
  let portfolioLiquidity = 0;
  let totalCreditLiability = 0;
  let totalCreditLimit = 0;
  let totalEstimatedAvailableCredit = 0;

  for (let i = 0; i < accounts.length; i++) {
    const acc = accounts[i];
    if (!acc.isActive) continue;
    const bal = Number(getBalance(acc.id)) || 0;
    if (isCreditCardAccount(acc)) {
      const outstanding = getCreditCardOutstanding(acc, bal);
      totalCreditLiability = round2(
        totalCreditLiability + Math.max(0, outstanding),
      );
      const limit = Math.max(0, Number(acc.creditLimit) || 0);
      totalCreditLimit = round2(totalCreditLimit + limit);
      if (limit > 0) {
        totalEstimatedAvailableCredit = round2(
          totalEstimatedAvailableCredit + (limit - outstanding),
        );
      }
    } else {
      portfolioLiquidity = round2(portfolioLiquidity + bal);
    }
  }

  return {
    portfolioLiquidity,
    totalCreditLiability,
    netPosition: round2(portfolioLiquidity - totalCreditLiability),
    totalCreditLimit,
    totalEstimatedAvailableCredit,
  };
}
