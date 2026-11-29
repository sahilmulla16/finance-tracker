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
    MONTHLY_WRAPPED("monthly_wrapped", "celebrating");

    companion object {
        fun fromKey(key: String): ZenoMomentType {
            return values().find { it.key.equals(key, ignoreCase = true) }
                ?: SPENDING_REALITY_CHECK
        }
    }
}
