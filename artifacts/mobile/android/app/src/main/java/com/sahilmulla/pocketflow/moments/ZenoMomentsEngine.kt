package com.sahilmulla.pocketflow.moments

import android.app.KeyguardManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.core.app.NotificationCompat
import com.sahilmulla.pocketflow.R
import com.sahilmulla.pocketflow.quickadd.QuickMerchantRule
import com.sahilmulla.pocketflow.quickadd.QuickTransaction
import com.sahilmulla.pocketflow.quickadd.StorageHelper
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.concurrent.TimeUnit

/**
 * Evaluates financial events and triggers the appropriate Zeno Moment.
 */
object ZenoMomentsEngine {
    private const val TAG = "ZenoMomentsEngine"
    private val mainHandler = Handler(Looper.getMainLooper())

    private val SUBSCRIPTION_KEYWORDS = listOf(
        "netflix", "spotify", "prime", "hotstar", "disney", "youtube", "apple", "google one",
        "gym", "membership", "subscription", "cult", "audible", "icloud"
    )

    fun onTransactionRecorded(context: Context, transaction: QuickTransaction) {
        val appContext = context.applicationContext ?: context
        CoroutineScope(Dispatchers.IO).launch {
            try {
                evaluateAndTrigger(appContext, transaction)
            } catch (e: Exception) {
                Log.e(TAG, "Error in ZenoMomentsEngine evaluation", e)
            }
        }
    }

    fun evaluateAndTrigger(context: Context, transaction: QuickTransaction) {
        val appContext = context.applicationContext ?: context
        if (!ZenoMomentsSettings.isEnabled(appContext)) {
            Log.d(TAG, "Zeno Moments is disabled")
            return
        }

        if (ZenoMomentsSettings.isTxnAlreadyHandled(context, transaction.id)) {
            Log.d(TAG, "Transaction ${transaction.id} already handled for Zeno Moments")
            return
        }

        val allTxns = StorageHelper.getTransactions(context)
        val currencySymbol = StorageHelper.getCurrencySymbol(context)
        val amountFormatted = "$currencySymbol${"%.2f".format(transaction.amount).replace(".00", "")}"
        val merchant = if (transaction.description.isNotBlank()) transaction.description else "Shopping"
        val category = transaction.category ?: "Expenses"

        // 1. Evaluate Moment Candidate
        var candidateType: ZenoMomentType? = null
        var candidateCount = 1
        var candidateStreakDays = 1
        var isBudgetAlert = false

        // Rule A: Salary Celebration
        if (transaction.type.equals("INCOME", ignoreCase = true)) {
            if (transaction.amount >= 15000.0 ||
                transaction.category?.contains("Salary", ignoreCase = true) == true ||
                transaction.description.contains("salary", ignoreCase = true)
            ) {
                candidateType = ZenoMomentType.SALARY_CELEBRATION
            }
        } else if (transaction.type.equals("EXPENSE", ignoreCase = true)) {
            // Rule 0: Immediate Budget Checks (Category & Monthly)
            val cal = Calendar.getInstance()
            val currentYear = cal.get(Calendar.YEAR)
            val currentMonth = cal.get(Calendar.MONTH) + 1
            val monthPrefix = String.format("%04d-%02d", currentYear, currentMonth)

            val currentMonthExpenses = allTxns.filter {
                it.type.equals("EXPENSE", ignoreCase = true) && it.date.startsWith(monthPrefix)
            }
            val totalMonthSpent = currentMonthExpenses.sumOf { it.amount }

            // Category Budget Check
            val catBudgets = StorageHelper.getCategoryBudgets(context)
            val txCatId = transaction.categoryId
            val txCatName = transaction.category ?: ""
            val matchedCatLimit = (if (!txCatId.isNullOrBlank()) catBudgets[txCatId] else null)
                ?: catBudgets[txCatName]
                ?: catBudgets.entries.firstOrNull { it.key.equals(txCatName, ignoreCase = true) }?.value

            if (matchedCatLimit != null && matchedCatLimit > 0.0) {
                val catSpent = currentMonthExpenses.filter {
                    (!txCatId.isNullOrBlank() && it.categoryId == txCatId) ||
                    it.category.equals(txCatName, ignoreCase = true)
                }.sumOf { it.amount }

                if (catSpent >= matchedCatLimit) {
                    candidateType = ZenoMomentType.BUDGET_EXCEEDED
                    isBudgetAlert = true
                } else if (catSpent >= matchedCatLimit * 0.8) {
                    candidateType = ZenoMomentType.BUDGET_WARNING
                    isBudgetAlert = true
                }
            }

            // Monthly Overall Budget Check (if not already triggered by category)
            if (!isBudgetAlert) {
                val monthlyBudget = StorageHelper.getMonthlyBudget(context)
                if (monthlyBudget != null && monthlyBudget > 0.0) {
                    if (totalMonthSpent >= monthlyBudget) {
                        candidateType = ZenoMomentType.BUDGET_EXCEEDED
                        isBudgetAlert = true
                    } else if (totalMonthSpent >= monthlyBudget * 0.8) {
                        candidateType = ZenoMomentType.BUDGET_WARNING
                        isBudgetAlert = true
                    }
                }
            }

            // Rule B: Subscription Detection
            if (candidateType == null) {
                val descLower = transaction.description.lowercase()
                if (SUBSCRIPTION_KEYWORDS.any { descLower.contains(it) }) {
                    candidateType = ZenoMomentType.SUBSCRIPTION_REMINDER
                }
            }

            // Rule C: UPI Machine (4+ transactions in same day)
            if (candidateType == null) {
                val todayTxns = allTxns.filter { it.date == transaction.date }
                if (todayTxns.size >= 4) {
                    candidateType = ZenoMomentType.UPI_MACHINE
                    candidateCount = todayTxns.size
                }
            }

            // Rule D: Small Expense Trap (Multiple snacks / chai between 20 and 150)
            if (candidateType == null && transaction.amount in 20.0..150.0) {
                val smallTxns = allTxns.filter { it.amount in 20.0..150.0 }.take(10)
                if (smallTxns.size >= 3) {
                    candidateType = ZenoMomentType.SMALL_EXPENSE_TRAP
                    candidateCount = smallTxns.size
                }
            }

            // Rule E: Merchant Loyalty (4+ visits to same merchant)
            if (candidateType == null) {
                val normMerchant = QuickMerchantRule.normalize(transaction.description)
                if (normMerchant.isNotBlank()) {
                    val sameMerchantCount = allTxns.count {
                        QuickMerchantRule.normalize(it.description) == normMerchant
                    }
                    if (sameMerchantCount >= 4) {
                        candidateType = ZenoMomentType.MERCHANT_LOYALTY
                        candidateCount = sameMerchantCount
                    }
                }
            }

            // Rule F: Spending Reality Check (Rapid or large spending)
            if (candidateType == null) {
                if (transaction.amount >= 2500.0) {
                    candidateType = ZenoMomentType.SPENDING_REALITY_CHECK
                } else {
                    val recentTotal = allTxns.take(5).sumOf { it.amount }
                    if (recentTotal >= 2000.0) {
                        candidateType = ZenoMomentType.SPENDING_REALITY_CHECK
                    }
                }
            }
        }

        if (candidateType == null) {
            // No qualifying moment detected for this transaction
            return
        }

        // If it is a budget alert, ALWAYS dispatch immediate Android status bar heads-up notification
        if (isBudgetAlert) {
            dispatchBudgetNotification(context, candidateType, category, amountFormatted)
        }

        // 2. Check Constraints for Floating Pop-up
        val keyguardManager = context.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
        val isLocked = keyguardManager?.isKeyguardLocked ?: false
        val isInQuietHours = ZenoMomentsSettings.isInQuietHours(context)
        // High-priority budget alerts bypass comedic cooldown
        val isCooldownActive = if (isBudgetAlert) false else ZenoMomentsSettings.isCooldownActive(context)
        val canDrawOverlays = ZenoOverlayManager.canDrawOverlays(context)
        val floatingEnabled = ZenoMomentsSettings.isFloatingOverlayEnabled(context)

        // Moment JSON for deferred consumption
        val momentJson = JSONObject().apply {
            put("id", "moment-${System.currentTimeMillis()}")
            put("type", candidateType.key)
            put("amountFormatted", amountFormatted)
            put("merchant", merchant)
            put("category", category)
            put("count", candidateCount)
            put("streakDays", candidateStreakDays)
            put("timestamp", System.currentTimeMillis())
            put("transactionId", transaction.id)
        }

        // Privacy rule: Never show floating popup over lock screen or during quiet hours.
        // Only defer when locked or waiting for permission (avoid stale popups piling up on app reopen).
        if (isLocked || isInQuietHours || isCooldownActive || !floatingEnabled || !canDrawOverlays) {
            Log.i(TAG, "Moment qualified (${candidateType.key}) skipped for live overlay: isLocked=$isLocked, quiet=$isInQuietHours, cooldown=$isCooldownActive, floating=$floatingEnabled, canDraw=$canDrawOverlays")
            if (isBudgetAlert && (isLocked || !canDrawOverlays)) {
                StorageHelper.saveDeferredMoment(context, momentJson.toString())
            }
            return
        }

        // 3. Trigger Native Floating Overlay using applicationContext
        Log.i(TAG, "Triggering native floating overlay for ${candidateType.key}")
        val capturedType = candidateType
        ZenoOverlayManager.showOverlay(
            context = appContext,
            type = capturedType,
            amountFormatted = amountFormatted,
            merchant = merchant,
            category = category,
            count = candidateCount,
            streakDays = candidateStreakDays,
            onResult = { shown ->
                if (shown) {
                    ZenoMomentsSettings.recordMomentShown(appContext, capturedType, transaction.id)
                } else {
                    Log.w(TAG, "Native overlay presentation failed (${capturedType.key}); deferring moment")
                    CoroutineScope(Dispatchers.IO).launch {
                        StorageHelper.saveDeferredMoment(appContext, momentJson.toString())
                    }
                }
            }
        )
    }

    private fun dispatchBudgetNotification(
        context: Context,
        type: ZenoMomentType,
        category: String,
        amountFormatted: String
    ) {
        try {
            val notificationManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
            val channelId = "budget_alerts"

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(
                    channelId,
                    "Budget Alerts",
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "Alerts when your spending reaches 80% or 100% of a budget limit"
                    enableLights(true)
                    enableVibration(true)
                    vibrationPattern = longArrayOf(0, 250, 250, 250)
                }
                notificationManager.createNotificationChannel(channel)
            }

            val lang = ZenoMomentsSettings.getLanguage(context)
            val content = ZenoMomentsTranslations.getContent(
                type = type,
                language = lang,
                amountFormatted = amountFormatted,
                category = category
            )

            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("zeno://budgets")).apply {
                setPackage(context.packageName)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val pendingIntent = PendingIntent.getActivity(
                context,
                type.ordinal + 4000,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)
            )

            val notification = NotificationCompat.Builder(context, channelId)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(content.title)
                .setContentText(content.description)
                .setStyle(NotificationCompat.BigTextStyle().bigText("${content.title}\n${content.description}"))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)
                .build()

            val notifId = 8800 + type.ordinal
            notificationManager.notify(notifId, notification)

            StorageHelper.saveNotification(context, content.title, content.description)
            Log.i(TAG, "Dispatched immediate background budget alert notification for ${type.key}")
        } catch (e: Exception) {
            Log.e(TAG, "Failed to dispatch budget notification", e)
        }
    }

    /**
     * Explicit trigger for testing or manual display (e.g. from Settings or in-app button).
     */
    fun triggerExplicitMoment(
        context: Context,
        type: ZenoMomentType,
        amountFormatted: String = "₹2,400",
        merchant: String = "Shopping",
        category: String = "Shopping",
        count: Int = 5,
        streakDays: Int = 2,
        forceOverlay: Boolean = true
    ): Boolean {
        if (forceOverlay && ZenoOverlayManager.canDrawOverlays(context)) {
            mainHandler.post {
                ZenoOverlayManager.showOverlay(
                    context = context,
                    type = type,
                    amountFormatted = amountFormatted,
                    merchant = merchant,
                    category = category,
                    count = count,
                    streakDays = streakDays
                )
            }
            return true
        }

        // If overlay cannot be drawn, save as deferred
        val momentJson = JSONObject().apply {
            put("id", "moment-test-${System.currentTimeMillis()}")
            put("type", type.key)
            put("amountFormatted", amountFormatted)
            put("merchant", merchant)
            put("category", category)
            put("count", count)
            put("streakDays", streakDays)
            put("timestamp", System.currentTimeMillis())
        }
        return StorageHelper.saveDeferredMoment(context, momentJson.toString())
    }

    /**
     * Evaluates Smart Renewals moments (Renewal Reminder > Upcoming Commitments > Subscription Spending Summary).
     * Safe to invoke from native background AlarmManager/BroadcastReceiver or React Native.
     */
    fun evaluateSubscriptionMoments(context: Context): Boolean {
        if (!ZenoMomentsSettings.isEnabled(context)) return false

        val activeSubs = StorageHelper.getActiveRecurringPayments(context)
        val allSubIds = StorageHelper.getAllRecurringPaymentIds(context)
        val allTxns = StorageHelper.getTransactions(context)
        val defaultSymbol = StorageHelper.getCurrencySymbol(context)

        val todayCal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }

        var chosenType: ZenoMomentType? = null
        var dedupKey: String? = null
        var amountFormatted = "${defaultSymbol}0"
        var merchant = "Subscriptions"
        var count = 1
        var subscriptionId: String? = null
        var daysUntilDue: Int? = null

        // Priority 1: Renewal Reminder
        val reminderCandidates = activeSubs.mapNotNull { sub ->
            val dueStr = sub.nextDueDate ?: return@mapNotNull null
            if (!sub.reminderEnabled || sub.amount <= 0.0) return@mapNotNull null
            val days = diffDaysFromToday(todayCal, dueStr) ?: return@mapNotNull null
            if (days < 0 || days > sub.reminderDaysBefore) return@mapNotNull null

            val occKey = "${sub.id}:$dueStr"
            val alreadyPaid = sub.paidOccurrenceKeys.contains(occKey) || allTxns.any { tx ->
                tx.type.equals("EXPENSE", ignoreCase = true) &&
                    tx.subscriptionId == sub.id &&
                    (tx.occurrenceKey == occKey || (tx.date == dueStr && kotlin.math.abs(tx.amount - sub.amount) < 0.01))
            }
            if (alreadyPaid) return@mapNotNull null

            val key = "renewal_reminder:${sub.id}:$dueStr:${sub.amount}"
            if (ZenoMomentsSettings.isSubscriptionMomentShown(context, key)) return@mapNotNull null

            Triple(sub, days, key)
        }.sortedWith(compareBy<Triple<com.sahilmulla.pocketflow.quickadd.QuickRecurringPayment, Int, String>> { it.second }.thenByDescending { it.first.amount })

        if (reminderCandidates.isNotEmpty()) {
            val top = reminderCandidates.first()
            chosenType = ZenoMomentType.RENEWAL_REMINDER
            dedupKey = top.third
            amountFormatted = formatCurrencyAmount(top.first.amount, currencySymbolForCode(top.first.currency, defaultSymbol))
            merchant = top.first.name
            count = 1
            subscriptionId = top.first.id
            daysUntilDue = top.second
        }

        // Priority 2: Upcoming Commitments (next 7 days, >= 2 active unpaid renewals in same currency)
        if (chosenType == null) {
            val upcomingByCurrency = mutableMapOf<String, MutableList<com.sahilmulla.pocketflow.quickadd.QuickRecurringPayment>>()
            for (sub in activeSubs) {
                val dueStr = sub.nextDueDate ?: continue
                if (sub.amount <= 0.0) continue
                val days = diffDaysFromToday(todayCal, dueStr) ?: continue
                if (days < 0 || days > 7) continue

                val occKey = "${sub.id}:$dueStr"
                val alreadyPaid = sub.paidOccurrenceKeys.contains(occKey) || allTxns.any { tx ->
                    tx.type.equals("EXPENSE", ignoreCase = true) &&
                        tx.subscriptionId == sub.id &&
                        (tx.occurrenceKey == occKey || (tx.date == dueStr && kotlin.math.abs(tx.amount - sub.amount) < 0.01))
                }
                if (alreadyPaid) continue

                val cur = sub.currency.uppercase(Locale.US)
                upcomingByCurrency.getOrPut(cur) { mutableListOf() }.add(sub)
            }

            val chosenGroup = upcomingByCurrency.entries
                .filter { it.value.size >= 2 }
                .maxByOrNull { it.value.size }

            if (chosenGroup != null) {
                val cur = chosenGroup.key
                val subs = chosenGroup.value
                val sig = subs.map { "${it.id}:${it.nextDueDate}:${it.amount}" }.sorted().joinToString("|")
                val key = "upcoming_commitments:$cur:$sig"
                if (!ZenoMomentsSettings.isSubscriptionMomentShown(context, key)) {
                    val total = subs.sumOf { it.amount }
                    chosenType = ZenoMomentType.UPCOMING_COMMITMENTS
                    dedupKey = key
                    amountFormatted = formatCurrencyAmount(total, currencySymbolForCode(cur, defaultSymbol))
                    merchant = "Subscriptions"
                    count = subs.size
                }
            }
        }

        // Priority 3: Subscription Spending Summary (month-end or first 3 days of next month)
        if (chosenType == null && allSubIds.isNotEmpty()) {
            val nowCal = Calendar.getInstance()
            val day = nowCal.get(Calendar.DAY_OF_MONTH)
            val daysInMonth = nowCal.getActualMaximum(Calendar.DAY_OF_MONTH)
            val targetCal = Calendar.getInstance()
            var inWindow = false
            if (day >= daysInMonth - 1) {
                inWindow = true
            } else if (day <= 3) {
                targetCal.add(Calendar.MONTH, -1)
                inWindow = true
            }

            if (inWindow) {
                val periodKey = String.format(
                    Locale.US,
                    "%04d-%02d",
                    targetCal.get(Calendar.YEAR),
                    targetCal.get(Calendar.MONTH) + 1
                )
                val key = "subscription_spending_summary:$periodKey"
                if (!ZenoMomentsSettings.isSubscriptionMomentShown(context, key)) {
                    val seenTxIds = mutableSetOf<String>()
                    val seenOccKeys = mutableSetOf<String>()
                    val paidSubIds = mutableSetOf<String>()
                    var totalSpent = 0.0

                    for (tx in allTxns) {
                        if (!tx.type.equals("EXPENSE", ignoreCase = true)) continue
                        if (!tx.date.startsWith(periodKey)) continue
                        val subId = tx.subscriptionId ?: continue
                        if (!allSubIds.contains(subId)) continue
                        if (tx.amount <= 0.0) continue
                        val catLower = (tx.category ?: "").lowercase(Locale.US)
                        val descLower = tx.description.lowercase(Locale.US)
                        if (catLower.contains("credit card payment") || descLower.contains("credit card bill")) continue

                        if (!seenTxIds.add(tx.id)) continue
                        val occ = tx.occurrenceKey
                        if (!occ.isNullOrBlank() && !seenOccKeys.add(occ)) continue

                        totalSpent += tx.amount
                        paidSubIds.add(subId)
                    }

                    if (totalSpent > 0.0 && paidSubIds.isNotEmpty()) {
                        chosenType = ZenoMomentType.SUBSCRIPTION_SPENDING_SUMMARY
                        dedupKey = key
                        amountFormatted = formatCurrencyAmount(totalSpent, defaultSymbol)
                        merchant = "Subscriptions"
                        count = paidSubIds.size
                    }
                }
            }
        }

        val finalType = chosenType ?: return false

        val keyguardManager = context.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
        val isLocked = keyguardManager?.isKeyguardLocked ?: false
        val isInQuietHours = ZenoMomentsSettings.isInQuietHours(context)
        val isCooldownActive = ZenoMomentsSettings.isCooldownActive(context)
        val canDrawOverlays = ZenoOverlayManager.canDrawOverlays(context)
        val floatingEnabled = ZenoMomentsSettings.isFloatingOverlayEnabled(context)

        val momentJson = JSONObject().apply {
            put("id", "moment-sub-${System.currentTimeMillis()}")
            put("type", finalType.key)
            put("amountFormatted", amountFormatted)
            put("merchant", merchant)
            put("category", "Subscriptions")
            put("count", count)
            put("streakDays", 1)
            put("timestamp", System.currentTimeMillis())
            if (!subscriptionId.isNullOrBlank()) put("subscriptionId", subscriptionId)
            if (daysUntilDue != null) put("daysUntilDue", daysUntilDue)
        }

        if (isLocked || isInQuietHours || isCooldownActive || !floatingEnabled || !canDrawOverlays) {
            Log.i(TAG, "Subscription moment (${finalType.key}) deferred: isLocked=$isLocked, quiet=$isInQuietHours, cooldown=$isCooldownActive, canDraw=$canDrawOverlays")
            StorageHelper.saveDeferredMoment(context, momentJson.toString())
            ZenoMomentsSettings.recordSubscriptionMomentShown(context, finalType, dedupKey)
            return true
        }

        val appContext = context.applicationContext ?: context
        ZenoOverlayManager.showOverlay(
            context = appContext,
            type = finalType,
            amountFormatted = amountFormatted,
            merchant = merchant,
            category = "Subscriptions",
            count = count,
            streakDays = 1,
            subscriptionId = subscriptionId,
            daysUntilDue = daysUntilDue,
            onResult = { shown ->
                if (shown) {
                    ZenoMomentsSettings.recordSubscriptionMomentShown(appContext, finalType, dedupKey)
                } else {
                    Log.w(TAG, "Subscription overlay presentation failed (${finalType.key}); deferring moment")
                    CoroutineScope(Dispatchers.IO).launch {
                        StorageHelper.saveDeferredMoment(appContext, momentJson.toString())
                    }
                }
            }
        )
        return true
    }

    private fun diffDaysFromToday(todayMidnight: Calendar, dateStr: String): Int? {
        return try {
            val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { isLenient = false }
            val parsed = fmt.parse(dateStr.take(10)) ?: return null
            val targetCal = Calendar.getInstance().apply {
                time = parsed
                set(Calendar.HOUR_OF_DAY, 0)
                set(Calendar.MINUTE, 0)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            TimeUnit.MILLISECONDS.toDays(targetCal.timeInMillis - todayMidnight.timeInMillis).toInt()
        } catch (_: Exception) {
            null
        }
    }

    private fun currencySymbolForCode(code: String?, fallback: String): String {
        return when (code?.uppercase(Locale.US)) {
            "INR" -> "₹"
            "USD" -> "$"
            "EUR" -> "€"
            "GBP" -> "£"
            "AED" -> "AED "
            "CAD" -> "CA$"
            "AUD" -> "A$"
            "JPY" -> "¥"
            else -> fallback
        }
    }

    private fun formatCurrencyAmount(amount: Double, symbol: String): String {
        val rounded = if (kotlin.math.abs(amount - kotlin.math.round(amount)) < 0.005) {
            NumberFormat.getNumberInstance(Locale("en", "IN")).format(kotlin.math.round(amount).toLong())
        } else {
            String.format(Locale.US, "%,.2f", amount)
        }
        return "$symbol$rounded"
    }
}
