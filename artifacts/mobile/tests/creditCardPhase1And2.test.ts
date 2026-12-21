import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import type { Account, Transaction } from "../context/FinanceContext";
import {
  computeCreditCardSummary,
  computePortfolioSummary,
  computeEstimatedDueDate,
  isCreditCardAccount,
} from "../services/creditCardEngine";
import {
  parseCreditCardAlert,
  matchCreditCardAccount,
  isDuplicatePairedRepayment,
} from "../services/autoTrack/creditCardAlertParser";
import { evaluateCreditCardMoments } from "../services/creditCardMoments";
import { understandQuery } from "../services/ai/nluEngine";

function makeBank(): Account {
  return {
    id: "bank-1",
    name: "HDFC Bank",
    type: "BANK",
    currency: "INR",
    openingBalance: 50000,
    isDefault: true,
    isActive: true,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
  };
}

function makeCard(overrides: Partial<Account> = {}): Account {
  return {
    id: "cc-1",
    name: "HDFC Millennia",
    type: "CARD",
    cardType: "CREDIT",
    currency: "INR",
    openingBalance: 0,
    isDefault: false,
    isActive: true,
    cardLast4: "8921",
    creditLimit: 50000,
    statementDay: 15,
    paymentDueDay: 5,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
    ...overrides,
  };
}

test("credit card purchase, partial repayment, and portfolio liquidity separation", () => {
  const bank = makeBank();
  const card = makeCard();
  const txs: Transaction[] = [
    {
      id: "tx-1",
      type: "EXPENSE",
      amount: 7500,
      description: "Amazon",
      category: "Shopping",
      accountId: card.id,
      date: "2026-11-20",
      time: "12:00",
      createdAt: "2026-11-20T12:00:00Z",
      updatedAt: "2026-11-20T12:00:00Z",
    },
    {
      id: "tx-2",
      type: "TRANSFER",
      amount: 3000,
      description: "Bill payment",
      fromAccountId: bank.id,
      toAccountId: card.id,
      date: "2026-11-25",
      time: "12:00",
      createdAt: "2026-11-25T12:00:00Z",
      updatedAt: "2026-11-25T12:00:00Z",
    },
  ];

  // Derived ledger balances: bank = 50000 - 3000 = 47000; card = 0 - 7500 + 3000 = -4500
  const getBal = (id: string) => (id === bank.id ? 47000 : -4500);
  const portfolio = computePortfolioSummary([bank, card], getBal);

  assert.equal(portfolio.portfolioLiquidity, 47000);
  assert.equal(portfolio.totalCreditLiability, 4500);
  assert.equal(portfolio.netPosition, 42500);
  assert.equal(portfolio.totalEstimatedAvailableCredit, 45500);

  const summary = computeCreditCardSummary(card, getBal(card.id), txs);
  assert.equal(summary.totalOutstanding, 4500);
  assert.equal(summary.estimatedAvailableCredit, 45500);
  assert.equal(summary.utilizationPercent, 9);
  assert.equal(summary.billStatus, "not_recorded");
});

test("over-limit, overpayment, zero limit, and statement reconciliation", () => {
  const overLimitCard = makeCard({ creditLimit: 50000 });
  const overSummary = computeCreditCardSummary(overLimitCard, -60000, []);
  assert.equal(overSummary.isOverLimit, true);
  assert.equal(overSummary.estimatedAvailableCredit, -10000);
  assert.equal(overSummary.utilizationPercent, 120);

  const overPaidSummary = computeCreditCardSummary(overLimitCard, 500, []);
  assert.equal(overPaidSummary.isOverpaid, true);
  assert.equal(overPaidSummary.totalOutstanding, -500);

  const noLimitCard = makeCard({ creditLimit: 0 });
  const noLimitSummary = computeCreditCardSummary(noLimitCard, -2000, []);
  assert.equal(noLimitSummary.hasCreditLimit, false);
  assert.equal(noLimitSummary.estimatedAvailableCredit, 0);
  assert.equal(noLimitSummary.utilizationPercent, 0);

  const billedCard = makeCard({
    statementDate: "2026-11-15",
    confirmedStatementAmount: 10000,
    actualDueDate: "2026-12-05",
  });
  const txs: Transaction[] = [
    {
      id: "repay-1",
      type: "TRANSFER",
      amount: 4000,
      description: "Part payment",
      fromAccountId: "bank-1",
      toAccountId: billedCard.id,
      date: "2026-11-20",
      time: "10:00",
      createdAt: "2026-11-20T10:00:00Z",
      updatedAt: "2026-11-20T10:00:00Z",
    },
  ];
  const billSummary = computeCreditCardSummary(
    billedCard,
    -8500,
    txs,
    new Date("2026-12-02T10:00:00"),
  );
  assert.equal(billSummary.unpaidStatementAmount, 6000);
  assert.equal(billSummary.unbilledSpending, 2500);
  assert.equal(billSummary.billStatus, "partially_paid");
  assert.equal(billSummary.daysUntilDue, 3);
});

test("month-end clamping handles 31st in February and April", () => {
  const febDue = computeEstimatedDueDate(15, 31, new Date("2026-02-10T10:00:00"));
  assert.equal(febDue, "2026-02-28");
  const aprDue = computeEstimatedDueDate(15, 31, new Date("2026-04-10T10:00:00"));
  assert.equal(aprDue, "2026-04-30");
});

test("Smart Auto-Track parses purchase, repayment, refund, statement and rejects promos", () => {
  const purchase = parseCreditCardAlert(
    "INR 2,499 spent on HDFC Bank Credit Card ending 8921 at Amazon.",
  );
  assert.equal(purchase.kind, "credit_purchase");
  assert.equal(purchase.amount, 2499);
  assert.equal(purchase.cardLast4, "8921");
  assert.equal(purchase.issuer, "HDFC");
  assert.equal(purchase.merchant, "Amazon");

  const repayment = parseCreditCardAlert(
    "Payment of INR 3,000 received towards your credit card ending 8921.",
  );
  assert.equal(repayment.kind, "credit_repayment");
  assert.equal(repayment.amount, 3000);

  const refund = parseCreditCardAlert(
    "INR 999 refunded to your credit card ending 8921.",
  );
  assert.equal(refund.kind, "credit_refund");
  assert.equal(refund.amount, 999);

  const statement = parseCreditCardAlert(
    "Your credit card statement has been generated. Total amount due is INR 12,850. Payment due on 5 December.",
    new Date("2026-12-02T10:00:00"),
  );
  assert.equal(statement.kind, "credit_statement");
  assert.equal(statement.amount, 12850);
  assert.equal(statement.dueDate, "2026-12-05");

  const promo = parseCreditCardAlert(
    "Earn 5% cashback offer on your HDFC Credit Card ending 8921 today!",
  );
  assert.equal(promo.kind, "ignored");

  const failed = parseCreditCardAlert(
    "INR 1,500 transaction on your HDFC Credit Card ending 8921 was declined.",
  );
  assert.equal(failed.kind, "ignored");
});

test("ambiguous last-4 matching and paired repayment deduplication", () => {
  const hdfc = makeCard({ id: "cc-hdfc", name: "HDFC Regalia", cardLast4: "8921" });
  const icici = makeCard({ id: "cc-icici", name: "ICICI Coral", cardLast4: "8921" });

  const ambig = matchCreditCardAccount({ cardLast4: "8921" }, [hdfc, icici]);
  assert.equal(ambig.ambiguous, true);
  assert.equal(ambig.matchedAccount, undefined);

  const disambiguated = matchCreditCardAccount(
    { cardLast4: "8921", issuer: "ICICI" },
    [hdfc, icici],
  );
  assert.equal(disambiguated.ambiguous, false);
  assert.equal(disambiguated.matchedAccount?.id, "cc-icici");

  const dup = isDuplicatePairedRepayment({
    creditCardId: hdfc.id,
    amount: 3000,
    date: "2026-12-02",
    transactions: [
      {
        id: "tx-rep",
        type: "TRANSFER",
        amount: 3000,
        description: "Repayment",
        fromAccountId: "bank-1",
        toAccountId: hdfc.id,
        date: "2026-12-02",
        time: "11:00",
        createdAt: "2026-12-02T11:00:00Z",
        updatedAt: "2026-12-02T11:00:00Z",
      },
    ],
  });
  assert.equal(dup, true);
});

test("Zeno Moments and Zeno AI credit card integration", () => {
  const card = makeCard({
    creditLimit: 10000,
    statementDate: "2026-11-20",
    confirmedStatementAmount: 8500,
    actualDueDate: "2026-12-02",
  });
  const moments = evaluateCreditCardMoments({
    accounts: [card],
    transactions: [],
    getBalance: () => -8500,
    now: new Date("2026-12-02T09:00:00"),
  });
  assert.ok(moments.some((m) => m.type === "bill_due_today"));
  assert.ok(moments.some((m) => m.type === "credit_usage_alert"));
  assert.equal(isCreditCardAccount(card), true);

  const queries = [
    "How much credit card debt do I have?",
    "How much credit is available?",
    "When is my next credit card bill?",
    "Show my HDFC credit card spending",
    "How much have I repaid this month?",
    "Which credit card has the highest outstanding amount?",
    "Show my credit card transactions",
    "How much did I spend using credit cards this month?",
    "Can I afford to repay my credit card bill?",
  ];
  for (const q of queries) {
    const u = understandQuery(q, { categories: [], accounts: [card] });
    assert.equal(u.intent, "credit_card_status", `Failed for "${q}"`);
  }
});

test("New purchases after statementDate do not inflate unpaidStatementAmount", () => {
  const card = makeCard({
    creditLimit: 50000,
    statementDate: "2026-11-15",
    confirmedStatementAmount: 6000,
  });
  const postStatementPurchase: Transaction = {
    id: "tx-post-stmt-1",
    type: "EXPENSE",
    amount: 2500,
    categoryId: "cat-1",
    categoryName: "Dining",
    accountId: "cc-1",
    date: "2026-11-20",
    time: "19:30",
    note: "Dinner",
    createdAt: "2026-11-20T19:30:00Z",
    updatedAt: "2026-11-20T19:30:00Z",
  };
  const summary = computeCreditCardSummary(card, -8500, [postStatementPurchase], new Date("2026-11-25T10:00:00"));
  assert.equal(summary.totalOutstanding, 8500);
  assert.equal(summary.unpaidStatementAmount, 6000);
  assert.equal(summary.unbilledSpending, 2500);
});

test("Credit card INCOME refund reduces totalOutstanding and unpaidStatementAmount", () => {
  const card = makeCard({
    creditLimit: 50000,
    statementDate: "2026-11-15",
    confirmedStatementAmount: 5000,
  });
  const refundTx: Transaction = {
    id: "tx-refund-1",
    type: "INCOME",
    amount: 1200,
    categoryId: "cat-refund",
    categoryName: "Refund",
    accountId: "cc-1",
    date: "2026-11-18",
    time: "14:00",
    note: "Merchant refund",
    createdAt: "2026-11-18T14:00:00Z",
    updatedAt: "2026-11-18T14:00:00Z",
  };
  const summary = computeCreditCardSummary(card, -3800, [refundTx], new Date("2026-11-20T10:00:00"));
  assert.equal(summary.totalOutstanding, 3800);
  assert.equal(summary.unpaidStatementAmount, 3800);
  assert.equal(summary.unbilledSpending, 0);
});

test("computeEstimatedDueDate handles leap years and Dec-Jan transitions", () => {
  const leapFeb = computeEstimatedDueDate(20, 31, new Date("2024-02-22T10:00:00"));
  assert.equal(leapFeb, "2024-02-29");

  const nonLeapFeb = computeEstimatedDueDate(20, 31, new Date("2026-02-22T10:00:00"));
  assert.equal(nonLeapFeb, "2026-02-28");

  const decToJan = computeEstimatedDueDate(15, 5, new Date("2026-12-20T10:00:00"));
  assert.equal(decToJan, "2027-01-05");
});

test("BackupAccountSchema-compatible round-trip preserves credit card metadata", () => {
  const schema = z.object({
    id: z.string().min(1).max(100),
    name: z.string().min(1).max(100),
    displayName: z.string().max(100).optional(),
    type: z.enum(["CASH", "BANK", "UPI", "SAVINGS", "CARD", "CREDIT", "OTHER"]),
    cardType: z.enum(["DEBIT", "CREDIT"]).optional(),
    currency: z.string().max(20),
    openingBalance: z.number().finite(),
    isDefault: z.boolean(),
    isActive: z.boolean(),
    colorThemeIndex: z.number().int().optional(),
    accountNumberLast4: z.string().max(10).optional(),
    cardLast4: z.string().max(10).optional(),
    creditLimit: z.number().finite().min(0).optional(),
    statementDay: z.number().int().min(1).max(31).optional(),
    paymentDueDay: z.number().int().min(1).max(31).optional(),
    statementDate: z.string().max(40).optional(),
    confirmedStatementAmount: z.number().finite().min(0).optional(),
    actualDueDate: z.string().max(40).optional(),
    lastStatementRef: z.string().max(100).optional(),
  });

  const card = makeCard({
    displayName: "Sahil",
    colorThemeIndex: 3,
    accountNumberLast4: "8921",
    statementDate: "2026-11-15",
    confirmedStatementAmount: 7200,
    actualDueDate: "2026-12-05",
    lastStatementRef: "stmt-2026-11",
  });
  const parsed = schema.parse(JSON.parse(JSON.stringify(card)));
  assert.equal(parsed.cardType, "CREDIT");
  assert.equal(parsed.creditLimit, 50000);
  assert.equal(parsed.statementDay, 15);
  assert.equal(parsed.paymentDueDay, 5);
  assert.equal(parsed.statementDate, "2026-11-15");
  assert.equal(parsed.confirmedStatementAmount, 7200);
  assert.equal(parsed.actualDueDate, "2026-12-05");
  assert.equal(parsed.colorThemeIndex, 3);
  assert.equal(parsed.cardLast4, "8921");
  assert.equal(parsed.lastStatementRef, "stmt-2026-11");
});
