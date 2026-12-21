import type { Account, Transaction } from "@/context/FinanceContext";
import { isCreditCardAccount } from "@/services/creditCardEngine";

export type CreditCardAlertKind =
  | "credit_purchase"
  | "credit_repayment"
  | "credit_refund"
  | "credit_statement"
  | "ignored";

export interface ParsedCreditCardAlert {
  kind: CreditCardAlertKind;
  amount?: number;
  merchant?: string;
  issuer?: string;
  cardLast4?: string;
  dueDate?: string;
  reason?: string;
}

export interface CreditCardMatchResult {
  matchedAccount?: Account;
  ambiguous: boolean;
  candidates: Account[];
}

const PROMO_OR_NON_TX_PATTERN =
  /\b(pre-?approved|upgrade your|cashback offer|reward points|earn \d+%|avail\s+now|apply now|limit increase|available credit limit is|credit limit of .* is available|declined|failed|unsuccessful|could not be processed|otp|one time password)\b/i;

const KNOWN_ISSUERS = [
  "HDFC",
  "ICICI",
  "SBI",
  "AXIS",
  "KOTAK",
  "AMEX",
  "AMERICAN EXPRESS",
  "CITI",
  "RBL",
  "INDUSIND",
  "YES BANK",
  "IDFC",
  "HSBC",
  "SCB",
  "STANDARD CHARTERED",
  "ONE CARD",
  "ONECARD",
];

function extractAmount(text: string): number | undefined {
  const m = text.match(/(?:inr|rs\.?|₹|\$|usd|eur|gbp)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i);
  if (!m) return undefined;
  const num = Number(m[1].replace(/,/g, ""));
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

function extractLast4(text: string): string | undefined {
  const m =
    text.match(/(?:ending(?:\s+with)?|xx+|x{2,}|\*{2,}|card\s*(?:no\.?|number)?\s*[:#]?)\s*(\d{4})\b/i) ||
    text.match(/\b(?:ending|last\s*4)\s*(\d{4})\b/i);
  return m?.[1];
}

function extractIssuer(text: string): string | undefined {
  const upper = text.toUpperCase();
  for (const issuer of KNOWN_ISSUERS) {
    if (upper.includes(issuer)) return issuer;
  }
  return undefined;
}

function extractMerchant(text: string): string | undefined {
  const m = text.match(/\bat\s+([A-Za-z0-9][A-Za-z0-9 &._'-]{1,40}?)(?:\s+on\b|\.|,|$)/i);
  return m?.[1]?.trim();
}

const MONTH_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

function extractDueDate(text: string, now: Date = new Date()): string | undefined {
  const m = text.match(
    /(?:due\s+(?:on|by)|payment\s+due\s+on)\s+(\d{1,2})\s+([A-Za-z]{3,9})(?:\s+(\d{4}))?/i,
  );
  if (!m) return undefined;
  const day = parseInt(m[1], 10);
  const monthIdx = MONTH_MAP[m[2].toLowerCase()];
  if (monthIdx === undefined || day < 1 || day > 31) return undefined;
  let year = m[3] ? parseInt(m[3], 10) : now.getFullYear();
  if (!m[3] && monthIdx < now.getMonth() && now.getMonth() - monthIdx > 6) {
    year += 1;
  }
  return `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function parseCreditCardAlert(
  rawText: string,
  now: Date = new Date(),
): ParsedCreditCardAlert {
  const text = rawText.trim();
  if (!text) return { kind: "ignored", reason: "empty" };

  if (PROMO_OR_NON_TX_PATTERN.test(text)) {
    return { kind: "ignored", reason: "promotional_or_failed" };
  }

  const hasCreditCardSignal = /\bcredit\s*card\b/i.test(text);
  if (!hasCreditCardSignal) {
    return { kind: "ignored", reason: "not_credit_card" };
  }

  const amount = extractAmount(text);
  const cardLast4 = extractLast4(text);
  const issuer = extractIssuer(text);

  // 1. Statement notification
  if (
    /\b(statement\s+(?:has\s+been\s+|is\s+)?generated|e-?statement|total\s+amount\s+due|min(?:imum)?\s+amount\s+due)\b/i.test(
      text,
    )
  ) {
    if (!amount) return { kind: "ignored", reason: "missing_statement_amount" };
    return {
      kind: "credit_statement",
      amount,
      issuer,
      cardLast4,
      dueDate: extractDueDate(text, now),
    };
  }

  // 2. Credit card refund
  if (/\b(refunded|refund\s+of|reversed\s+to|credited\s+back)\b/i.test(text)) {
    if (!amount) return { kind: "ignored", reason: "missing_refund_amount" };
    return {
      kind: "credit_refund",
      amount,
      merchant: extractMerchant(text),
      issuer,
      cardLast4,
    };
  }

  // 3. Credit card repayment
  if (
    /\b(payment\s+(?:of\s+)?.*received\s+towards|received\s+towards\s+your\s+credit\s+card|bill\s+payment\s+(?:of\s+)?.*received)\b/i.test(
      text,
    )
  ) {
    if (!amount) return { kind: "ignored", reason: "missing_repayment_amount" };
    return {
      kind: "credit_repayment",
      amount,
      issuer,
      cardLast4,
    };
  }

  // 4. Credit card purchase
  if (/\b(spent|debited|charged|used|purchase\s+of|txn\s+of)\b/i.test(text)) {
    if (!amount) return { kind: "ignored", reason: "missing_purchase_amount" };
    return {
      kind: "credit_purchase",
      amount,
      merchant: extractMerchant(text),
      issuer,
      cardLast4,
    };
  }

  return { kind: "ignored", reason: "unclassified" };
}

/**
 * Matches a credit card alert against existing Credit Card accounts only.
 * Never auto-creates accounts and flags ambiguity when multiple cards match.
 */
export function matchCreditCardAccount(
  alert: Pick<ParsedCreditCardAlert, "issuer" | "cardLast4">,
  accounts: Account[],
): CreditCardMatchResult {
  const creditCards = accounts.filter(
    (a) => a.isActive && isCreditCardAccount(a),
  );
  if (creditCards.length === 0) {
    return { ambiguous: false, candidates: [] };
  }

  let candidates = creditCards;
  if (alert.cardLast4) {
    const byLast4 = candidates.filter(
      (a) =>
        a.cardLast4 === alert.cardLast4 ||
        a.accountNumberLast4 === alert.cardLast4,
    );
    if (byLast4.length === 0) {
      return { ambiguous: false, candidates: [] };
    }
    candidates = byLast4;
  }

  if (alert.issuer && candidates.length > 1) {
    const issuerLower = alert.issuer.toLowerCase();
    const byIssuer = candidates.filter((a) =>
      a.name.toLowerCase().includes(issuerLower),
    );
    if (byIssuer.length > 0) {
      candidates = byIssuer;
    }
  }

  if (candidates.length === 1 && (alert.cardLast4 || alert.issuer)) {
    return {
      matchedAccount: candidates[0],
      ambiguous: false,
      candidates,
    };
  }

  return {
    ambiguous: candidates.length > 1,
    candidates,
  };
}

/**
 * Checks whether a repayment alert already matches a recorded TRANSFER to the
 * same credit card on the same day (or within +/- 1 day) for the same amount,
 * preventing bank-debit + card-payment double counting.
 */
export function isDuplicatePairedRepayment(params: {
  creditCardId: string;
  amount: number;
  date: string;
  transactions: Transaction[];
}): boolean {
  const { creditCardId, amount, date, transactions } = params;
  const targetMs = Date.parse(`${date}T12:00:00`);
  return transactions.some((tx) => {
    if (tx.type !== "TRANSFER" || tx.toAccountId !== creditCardId) return false;
    if (Math.abs(tx.amount - amount) >= 0.01) return false;
    const txMs = Date.parse(`${tx.date}T12:00:00`);
    if (Number.isNaN(targetMs) || Number.isNaN(txMs)) return tx.date === date;
    return Math.abs(targetMs - txMs) <= 24 * 60 * 60 * 1000;
  });
}
