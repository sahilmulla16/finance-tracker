import { SafetyClassification } from "./types";

/**
 * Validates whether an incoming SMS or notification represents an actual completed financial transaction
 * or an OTP, promotional offer, referral marketing, pending payment, failed payment,
 * balance inquiry only, bill due notice, or mandate registration.
 */
export function validateTransactionSafety(text: string): SafetyClassification {
  if (!text || text.trim().length === 0) {
    return {
      isTransaction: false,
      isOtp: false,
      isPromotional: false,
      isBalanceInquiryOnly: false,
      isFailedOrCancelled: false,
      isMandateSetupOnly: false,
      rejectionReason: "Empty text",
    };
  }

  const lower = text.toLowerCase().trim();

  // 1. Check for OTP / Security verification codes
  const isOtp =
    /\b(?:is\s+(?:your\s+)?otp|otp\s+(?:for|is)|use\s+otp|enter\s+otp|otp\s*[:#-]?\s*\d+|your\s+otp\s+for|verification\s+code|login\s+code|one\s*time\s*password|secret\s+otp|auth\s+code|do\s+not\s+share\s+(?:your\s+)?otp)\b/i.test(
      lower,
    ) ||
    (/\b(?:otp|code)\b/i.test(lower) && /\b(?:valid\s+for|expire|mins?|seconds?|confidential)\b/i.test(lower));

  if (isOtp) {
    return {
      isTransaction: false,
      isOtp: true,
      isPromotional: false,
      isBalanceInquiryOnly: false,
      isFailedOrCancelled: false,
      isMandateSetupOnly: false,
      rejectionReason: "One-Time Password (OTP) or authentication code",
    };
  }

  // 2. Check for Completed Cashback Credit vs Promotional Cashback Offer
  // A completed cashback credit has explicit past-tense credit evidence AND lacks promotional/conditional language.
  const hasCompletedCashbackEvidence =
    /\bcashback\b/i.test(lower) &&
    /\b(?:credited\s+(?:to|in|with|back)|has\s+been\s+credited|is\s+credited|received\s+in\s+(?:your\s+)?(?:account|wallet)|added\s+to\s+(?:your\s+)?(?:account|wallet))\b/i.test(
      lower,
    );

  const hasPromotionalConditionalTriggers =
    /\b(?:get\s+(?:up\s*to|upto)|up\s*to|upto|earn|win|grab|avail|claim|eligible|refer|stand\s+to|chance\s+to|could\s+earn|can\s+earn|on\s+(?:your\s+)?next|on\s+next|on\s+first|scratch\s*card|spin\s+and\s+win|use\s+code)\b/i.test(
      lower,
    );

  const isCompletedCashbackCredit =
    hasCompletedCashbackEvidence && !hasPromotionalConditionalTriggers;

  // 3. Strict Rule-Based Exclusion Layer for Promotional & Conditional Offers
  const isPromotional =
    !isCompletedCashbackCredit &&
    (// (a) "Up to" / "Upto" amounts
    /\b(?:get|earn|win|enjoy|grab|avail|claim|receive|stand\s+to\s+win)?\s*(?:up\s*to|upto)\s*(?:rs\.?|inr|₹)?\s*[\d,]+/i.test(
      lower,
    ) ||
      // (b) Earn/Get/Win/Claim/Avail/Enjoy cashback, rewards, vouchers, scratch cards
      /\b(?:earn|get|win|grab|avail|claim|enjoy|eligible\s+for|chance\s+to\s+win|could\s+earn|can\s+earn)\s+(?:a\s+)?(?:flat\s+)?(?:assured\s+)?(?:extra\s+)?(?:instant\s+)?(?:upto\s+|up\s*to\s+)?(?:rs\.?|inr|₹)?\s*[\d,]*\s*(?:cashback|rewards?|scratch\s*card|voucher|discount|coupon|points?)\b/i.test(
        lower,
      ) ||
      // (c) Cashback / reward / voucher offers
      /\b(?:cashback|rewards?|voucher|scratch\s*card|bonus)\s+(?:offer|upto|up\s*to|worth|of\s+upto|of\s+up\s*to|alert)\b/i.test(
        lower,
      ) ||
      // (d) Referral rewards & invitations
      /\b(?:refer\s+and\s+earn|refer\s+(?:a\s+)?friend|for\s+(?:every|each)\s+referral|referral\s+(?:reward|bonus|earning|cashback)|invite\s+(?:friends?|and\s+earn))\b/i.test(
        lower,
      ) ||
      // (e) Win / Claim rewards
      /\b(?:win\s+rewards?|claim\s+your\s+reward|claim\s+(?:now|your|cashback|voucher|bonus)|win\s+(?:cashback|rewards?|scratch\s*card|bumper|prizes?)|unlock\s+rewards?)\b/i.test(
        lower,
      ) ||
      // (f) Special / Limited-time offers
      /\b(?:special\s+offer|limited[- ]time\s+offer|festive\s+offer|exclusive\s+offer|mega\s+offer|bumper\s+offer|promotional\s+offer)\b/i.test(
        lower,
      ) ||
      // (g) Avail / Eligible for cashback or loans
      /\b(?:avail\s+cashback|eligible\s+for\s+(?:cashback|reward|offer|loan)|you\s+could\s+earn|you\s+can\s+earn|stand\s+a\s+chance)\b/i.test(
        lower,
      ) ||
      // (h) Rewards / Cashback worth ₹X
      /\b(?:rewards?|cashback|voucher|gift\s+card|coupons?|prizes?|bonus)\s+worth\s+(?:rs\.?|inr|₹)?\s*[\d,]+/i.test(
        lower,
      ) ||
      // (i) Conditional on next/first transaction or spend threshold
      /\b(?:on\s+(?:your\s+)?(?:next|first)\s+(?:transaction|order|recharge|payment|purchase|bill|transfer))\b/i.test(
        lower,
      ) ||
      /\b(?:on\s+orders?\s+(?:above|of|worth)|on\s+minimum\s+(?:spend|order|transaction|recharge|payment)\s+of)\b/i.test(
        lower,
      ) ||
      /\b(?:use\s+code|promo\s+code|coupon\s+code|apply\s+coupon)\b/i.test(
        lower,
      ) ||
      // (j) Loan / Pre-approved marketing
      /\b(?:pre[- ]?approved|personal\s+loan|apply\s+now|credit\s+limit\s+increase|instant\s+loan|zero\s+processing\s+fee|interest\s+rate\s+starting|congratulations!\s*you\s+are\s+eligible|flat\s+\d+%\s+off\s+on\s+cards?|reward\s+points?\s+expiring)\b/i.test(
        lower,
      ));

  if (isPromotional) {
    return {
      isTransaction: false,
      isOtp: false,
      isPromotional: true,
      isBalanceInquiryOnly: false,
      isFailedOrCancelled: false,
      isMandateSetupOnly: false,
      rejectionReason: "Promotional or conditional marketing offer",
    };
  }

  // 4. Check for Failed / Declined / Cancelled transactions
  const isFailedOrCancelled =
    /\b(?:failed|decline|declined|unsuccessful|cancelled|canceled|timed?\s*out|insufficient\s+funds?|transaction\s+not\s+permitted|payment\s+declined|txn\s+declined|transaction\s+declined|expired)\b/i.test(
      lower,
    ) ||
    /\b(?:payment\s+of\s+.*?failed|failed\s+payment|could\s+not\s+be\s+processed|has\s+not\s+been\s+debited|not\s+debited|not\s+credited)\b/i.test(
      lower,
    );

  if (isFailedOrCancelled) {
    return {
      isTransaction: false,
      isOtp: false,
      isPromotional: false,
      isBalanceInquiryOnly: false,
      isFailedOrCancelled: true,
      isMandateSetupOnly: false,
      rejectionReason: "Transaction failed, declined, or cancelled",
    };
  }

  // 5. Check for Pending / Processing transactions (no completed financial movement yet)
  const isPendingOrProcessing =
    /\b(?:payment\s+(?:is\s+)?pending|transaction\s+(?:is\s+)?pending|pending\s+with\s+bank|processing|under\s+processing|in-process|initiated|under\s+review|auth\s+hold|hold\s+placed)\b/i.test(
      lower,
    );

  if (isPendingOrProcessing) {
    return {
      isTransaction: false,
      isOtp: false,
      isPromotional: false,
      isBalanceInquiryOnly: false,
      isFailedOrCancelled: false,
      isMandateSetupOnly: false,
      rejectionReason: "Transaction is pending or processing (not completed)",
    };
  }

  // 6. Check for Mandate / Standing Instruction Registration Only (not debit)
  const isMandateSetupOnly =
    (/\b(?:e-mandate|mandate|autopay|standing\s+instruction|si)\s+(?:of\s+(?:rs\.?|inr|₹)?\s*[\d,]+\s+)?(?:created|registered|setup|initiated|active|enabled)\b/i.test(
      lower,
    ) ||
      /\b(?:si|standing\s+instruction|mandate|e-mandate)\s+(?:registered|created|setup|initiated)\b/i.test(
        lower,
      )) &&
    !/\b(?:debited|paid|charged|deducted)\b/i.test(lower);

  if (isMandateSetupOnly) {
    return {
      isTransaction: false,
      isOtp: false,
      isPromotional: false,
      isBalanceInquiryOnly: false,
      isFailedOrCancelled: false,
      isMandateSetupOnly: true,
      rejectionReason: "Mandate or AutoPay registration notification (no financial debit)",
    };
  }

  // 7. Check for Non-transaction Informational Notices (limit notice, bill due reminders without debit)
  const isInformationalOnly =
    (/\b(?:daily\s+(?:upi\s+)?(?:transfer\s+)?limit|transfer\s+limit|credit\s+limit\s+is|available\s+limit|card\s+limit)\b/i.test(
      lower,
    ) ||
      /\b(?:bill\s+(?:generated|due|statement)|due\s+date|due\s+on|minimum\s+amount\s+due|statement\s+generated)\b/i.test(
        lower,
      ) ||
      /\b(?:pay\s+(?:rs\.?|inr|₹)?\s*[\d,]+\s+(?:before|by|due)|due\s+amount|bill\s+amount)\b/i.test(
        lower,
      )) &&
    !/\b(?:debited|paid|charged|deducted|credited|received)\b/i.test(lower);

  if (isInformationalOnly) {
    return {
      isTransaction: false,
      isOtp: false,
      isPromotional: false,
      isBalanceInquiryOnly: false,
      isFailedOrCancelled: false,
      isMandateSetupOnly: false,
      rejectionReason: "Informational notice or bill due reminder without completed payment",
    };
  }

  // 8. Check for Balance Inquiry Only
  // Message mentions balance or inquiry, but has no debit/credit/paid/spent/transferred words
  const hasDebitCredit =
    /\b(?:debited|credited|paid|spent|sent|transferred|withdrawn|refunded|charged|deducted|received|deposited|approved|authorized|used|salary\s+credited|payment\s+to|payment\s+(?:of\s+.*?\s+)?(?:was\s+)?successful|order\s+(?:of\s+.*?\s+)?(?:was\s+)?successful)\b/i.test(
      lower,
    ) || isCompletedCashbackCredit;

  const isBalanceInquiryOnly =
    !hasDebitCredit &&
    /\b(?:avail(?:able)?\s*bal(?:ance)?|clear\s*bal(?:ance)?|ledger\s*bal(?:ance)?|current\s*bal(?:ance)?|bal\s+in\s+a\/?c)\b/i.test(
      lower,
    );

  if (isBalanceInquiryOnly) {
    return {
      isTransaction: false,
      isOtp: false,
      isPromotional: false,
      isBalanceInquiryOnly: true,
      isFailedOrCancelled: false,
      isMandateSetupOnly: false,
      rejectionReason: "Balance inquiry or balance notification without transaction debit/credit",
    };
  }

  // 9. Final Validation: must have affirmative completed transaction evidence
  return {
    isTransaction: hasDebitCredit,
    isOtp: false,
    isPromotional: false,
    isBalanceInquiryOnly: false,
    isFailedOrCancelled: false,
    isMandateSetupOnly: false,
    rejectionReason: hasDebitCredit
      ? undefined
      : "No completed transaction action detected in text",
  };
}
