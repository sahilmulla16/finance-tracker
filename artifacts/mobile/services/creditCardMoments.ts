import type { Account, Transaction } from "@/context/FinanceContext";
import {
  computeCreditCardSummary,
  isCreditCardAccount,
} from "@/services/creditCardEngine";

export type CreditCardMomentType =
  | "bill_due_soon"
  | "bill_due_today"
  | "credit_usage_alert"
  | "bill_cleared"
  | "statement_detected";

export interface CreditCardMomentCandidate {
  type: CreditCardMomentType;
  accountId: string;
  title: string;
  message: string;
  deepLinkRoute: string;
  params: { id: string };
}

export function evaluateCreditCardMoments(params: {
  accounts: Account[];
  transactions: Transaction[];
  getBalance: (accountId: string) => number;
  utilizationThresholdPercent?: number;
  now?: Date;
}): CreditCardMomentCandidate[] {
  const {
    accounts,
    transactions,
    getBalance,
    utilizationThresholdPercent = 80,
    now = new Date(),
  } = params;

  const moments: CreditCardMomentCandidate[] = [];

  for (const acc of accounts) {
    if (!acc.isActive || !isCreditCardAccount(acc)) continue;
    const summary = computeCreditCardSummary(
      acc,
      getBalance(acc.id),
      transactions,
      now,
    );

    if (
      summary.unpaidStatementAmount !== undefined &&
      summary.unpaidStatementAmount > 0 &&
      summary.daysUntilDue !== undefined
    ) {
      if (summary.daysUntilDue === 0) {
        moments.push({
          type: "bill_due_today",
          accountId: acc.id,
          title: `${acc.name} Bill Due Today`,
          message: `Your ${acc.name} bill of ${summary.unpaidStatementAmount.toLocaleString()} is due today.`,
          deepLinkRoute: "/credit-card",
          params: { id: acc.id },
        });
      } else if (summary.daysUntilDue > 0 && summary.daysUntilDue <= 3) {
        moments.push({
          type: "bill_due_soon",
          accountId: acc.id,
          title: `${acc.name} Bill Due Soon`,
          message: `Your ${acc.name} bill of ${summary.unpaidStatementAmount.toLocaleString()} is due in ${summary.daysUntilDue} ${summary.daysUntilDue === 1 ? "day" : "days"}.`,
          deepLinkRoute: "/credit-card",
          params: { id: acc.id },
        });
      }
    }

    if (
      summary.hasCreditLimit &&
      summary.utilizationPercent >= utilizationThresholdPercent
    ) {
      moments.push({
        type: "credit_usage_alert",
        accountId: acc.id,
        title: "Credit Usage Alert",
        message: `${acc.name} utilization is at ${summary.utilizationPercent}%.`,
        deepLinkRoute: "/credit-card",
        params: { id: acc.id },
      });
    }

    if (
      summary.confirmedStatementAmount !== undefined &&
      summary.confirmedStatementAmount > 0 &&
      summary.billStatus === "paid"
    ) {
      moments.push({
        type: "bill_cleared",
        accountId: acc.id,
        title: "Bill Cleared",
        message: `Your ${acc.name} statement of ${summary.confirmedStatementAmount.toLocaleString()} is fully paid.`,
        deepLinkRoute: "/credit-card",
        params: { id: acc.id },
      });
    }
  }

  return moments;
}
