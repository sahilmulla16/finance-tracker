package com.sahilmulla.pocketflow.moments

/**
 * 12 Canonical Zeno Moment Types matching user specifications
 */
enum class ZenoMomentType(val key: String, val defaultMascot: String) {
    SPENDING_REALITY_CHECK("spending_reality_check", "shocked"),
    BUDGET_WARNING("budget_warning", "worried"),
    BUDGET_EXCEEDED("budget_exceeded", "crying"),
    UPI_MACHINE("upi_machine", "surprised"),
    SALARY_CELEBRATION("salary_celebration", "happy"),
    SALARY_VANISHING("salary_vanishing", "shocked"),
    SMALL_EXPENSE_TRAP("small_expense_trap", "thinking"),
    SUBSCRIPTION_REMINDER("subscription_reminder", "worried"),
    SAVINGS_ACHIEVEMENT("savings_achievement", "celebrating"),
    NO_SPEND_CHAMPION("no_spend_champion", "proud"),
    MERCHANT_LOYALTY("merchant_loyalty", "funny"),
    MONTHLY_WRAPPED("monthly_wrapped", "celebrating"),
    BILL_DUE_SOON("bill_due_soon", "worried"),
    BILL_DUE_TODAY("bill_due_today", "worried"),
    CREDIT_USAGE_ALERT("credit_usage_alert", "shocked"),
    BILL_CLEARED("bill_cleared", "celebrating"),
    STATEMENT_DETECTED("statement_detected", "happy"),
    RENEWAL_REMINDER("renewal_reminder", "worried"),
    UPCOMING_COMMITMENTS("upcoming_commitments", "thinking"),
    SUBSCRIPTION_SPENDING_SUMMARY("subscription_spending_summary", "celebrating");

    companion object {
        fun fromKey(key: String): ZenoMomentType {
            return values().find { it.key.equals(key, ignoreCase = true) }
                ?: SPENDING_REALITY_CHECK
        }
    }
}
