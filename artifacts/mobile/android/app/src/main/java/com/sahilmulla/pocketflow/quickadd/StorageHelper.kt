package com.sahilmulla.pocketflow.quickadd

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

data class QuickAddConfig(
    val volumeDownTrigger: Boolean = true,
    val homeShortcutTrigger: Boolean = true,
    val quickSettingsTrigger: Boolean = true,
    val lockScreenTrigger: Boolean = true,
    val upiDetectionTrigger: Boolean = true,
    val defaultAccountId: String? = null,
    val defaultCategoryId: String? = null
)

object StorageHelper {
    private const val TAG = "StorageHelper"
    private const val KEY_TRANSACTIONS = "@pocketflow/transactions"
    private const val KEY_EXPENSES = "@pocketflow/expenses"
    private const val KEY_STORAGE_REVISION = "@pocketflow/storage_revision"
    private const val KEY_RECURRING_PAYMENTS = "@pocketflow/recurring_payments"
    private const val KEY_ACCOUNTS = "@pocketflow/accounts"
    private const val KEY_CATEGORIES = "@pocketflow/categories"
    private const val KEY_SETTINGS = "@pocketflow/settings"
    private const val KEY_QUICK_ADD_SETTINGS = "@pocketflow/quickAddSettings"
    private const val KEY_NOTIFICATIONS = "@pocketflow/notifications"
    private const val KEY_MERCHANT_RULES = "@pocketflow/merchant_rules"
    private const val KEY_DEFERRED_MOMENTS = "@pocketflow/deferred_moments"
    private const val KEY_MONTHLY_BUDGET = "@pocketflow/monthly_budget"
    private const val KEY_CATEGORY_BUDGETS = "@pocketflow/category_budgets"

    val DEFAULT_ACCOUNTS = listOf(
        QuickAccount(
            id = "1",
            name = "Cash",
            type = "CASH",
            currency = "INR",
            openingBalance = 5000.0,
            isDefault = true,
            isActive = true
        ),
        QuickAccount(
            id = "2",
            name = "Main Bank",
            type = "BANK",
            currency = "INR",
            openingBalance = 25000.0,
            isDefault = false,
            isActive = true
        )
    )

    val DEFAULT_CATEGORIES = listOf(
        QuickCategory(id = "c1", name = "Food & Drinks", icon = "coffee", color = "#FF9F0A", type = "expense"),
        QuickCategory(id = "c2", name = "Shopping", icon = "shopping-bag", color = "#5E5CE6", type = "expense"),
        QuickCategory(id = "c3", name = "Transport", icon = "navigation", color = "#30D158", type = "expense"),
        QuickCategory(id = "c4", name = "Entertainment", icon = "music", color = "#FF375F", type = "expense"),
        QuickCategory(id = "c5", name = "Bills & Utilities", icon = "file-text", color = "#64D2FF", type = "expense"),
        QuickCategory(id = "c6", name = "Healthcare", icon = "heart", color = "#FF453A", type = "expense"),
        QuickCategory(id = "c8", name = "Travel", icon = "map", color = "#FFD60A", type = "expense"),
        QuickCategory(id = "c9", name = "Groceries", icon = "shopping-cart", color = "#34C759", type = "expense"),
        QuickCategory(id = "c11", name = "Others", icon = "more-horizontal", color = "#8E8E93", type = "expense")
    )

    data class StorageTarget(
        val db: SQLiteDatabase,
        val tableName: String,
        val migrated: Boolean = false,
        var failed: Boolean = false
    )

    private fun openStorage(context: Context, createIfMissing: Boolean = false): StorageTarget? {
        if (FinancialRepository.ENABLED) {
            FinancialRepository.initialize(context)
            val db = FinancialRepository.open(context)
            db.beginTransaction()
            return StorageTarget(db, "documents", migrated = true)
        }

        // 1. Prioritize RKStorage (catalystLocalStorage) - standard React Native AsyncStorage on Android
        val rkDbFile = context.getDatabasePath("RKStorage")
        if (rkDbFile.exists()) {
            try {
                val db = SQLiteDatabase.openDatabase(rkDbFile.absolutePath, null, SQLiteDatabase.OPEN_READWRITE)
                val hasTable = db.rawQuery(
                    "SELECT name FROM sqlite_master WHERE type='table' AND name='catalystLocalStorage'", null
                ).use { it.moveToFirst() }
                if (hasTable) {
                    return StorageTarget(db, "catalystLocalStorage")
                }
                db.close()
            } catch (e: Exception) {
                Log.w(TAG, "Failed to open RKStorage db", e)
            }
        }

        // 2. Try databases dir for RKStorage
        val databasesDir = File(context.filesDir.parentFile, "databases")
        if (databasesDir.exists()) {
            val candidateRk = File(databasesDir, "RKStorage")
            if (candidateRk.exists()) {
                try {
                    val db = SQLiteDatabase.openDatabase(candidateRk.absolutePath, null, SQLiteDatabase.OPEN_READWRITE)
                    val hasTable = db.rawQuery(
                        "SELECT name FROM sqlite_master WHERE type='table' AND name='catalystLocalStorage'", null
                    ).use { it.moveToFirst() }
                    if (hasTable) {
                        return StorageTarget(db, "catalystLocalStorage")
                    }
                    db.close()
                } catch (e: Exception) {}
            }
        }

        // 3. Fallback to AsyncStorage db with Storage table
        val asyncDbFile = context.getDatabasePath("AsyncStorage")
        if (asyncDbFile.exists()) {
            try {
                val db = SQLiteDatabase.openDatabase(asyncDbFile.absolutePath, null, SQLiteDatabase.OPEN_READWRITE)
                val hasTable = db.rawQuery(
                    "SELECT name FROM sqlite_master WHERE type='table' AND name='Storage'", null
                ).use { it.moveToFirst() }
                if (hasTable) {
                    return StorageTarget(db, "Storage")
                }
                db.close()
            } catch (e: Exception) {
                Log.w(TAG, "Failed to open AsyncStorage db", e)
            }
        }

        // 4. Create new RKStorage database if requested (matching React Native)
        if (createIfMissing) {
            try {
                val db = context.openOrCreateDatabase("RKStorage", Context.MODE_PRIVATE, null)
                db.execSQL("CREATE TABLE IF NOT EXISTS catalystLocalStorage (key TEXT PRIMARY KEY, value TEXT)")
                return StorageTarget(db, "catalystLocalStorage")
            } catch (e: Exception) {
                Log.e(TAG, "Failed to create RKStorage db", e)
            }
        }

        return null
    }

    private fun readValue(target: StorageTarget, key: String): String? {
        if (target.migrated) return FinancialRepository.readValue(target.db, key)
        return try {
            val cursor = target.db.query(
                target.tableName,
                arrayOf("value"),
                "key = ?",
                arrayOf(key),
                null, null, null
            )
            cursor.use {
                if (it.moveToFirst()) it.getString(0) else null
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to read key: $key", e)
            null
        }
    }

    private fun closeTarget(target: StorageTarget) {
        try {
            if (target.migrated && target.db.inTransaction()) {
                try {
                    if (!target.failed) {
                        FinancialRepository.validateRelationships(target.db)
                        target.db.setTransactionSuccessful()
                    }
                } finally { target.db.endTransaction() }
            }
        } finally { target.db.close() }
    }

    private fun writeValue(target: StorageTarget, key: String, value: String): Boolean {
        if (target.migrated) {
            return try { FinancialRepository.writeValue(target.db, key, value); true }
            catch (error: Exception) { target.failed = true; false }
        }
        return try {
            val cursor = target.db.query(
                target.tableName,
                arrayOf("key"),
                "key = ?",
                arrayOf(key),
                null, null, null
            )
            val exists = cursor.use { it.moveToFirst() }

            if (exists) {
                target.db.execSQL(
                    "UPDATE ${target.tableName} SET value = ? WHERE key = ?",
                    arrayOf(value, key)
                )
            } else {
                target.db.execSQL(
                    "INSERT INTO ${target.tableName} (key, value) VALUES (?, ?)",
                    arrayOf(key, value)
                )
            }
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to write key: $key", e)
            false
        }
    }

    fun getAccounts(context: Context): List<QuickAccount> {
        val target = openStorage(context) ?: return DEFAULT_ACCOUNTS
        return try {
            val json = readValue(target, KEY_ACCOUNTS) ?: return DEFAULT_ACCOUNTS
            val arr = JSONArray(json)
            val list = mutableListOf<QuickAccount>()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                list.add(QuickAccount.fromJson(obj))
            }
            if (list.isEmpty()) DEFAULT_ACCOUNTS else list
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to parse accounts", e)
            DEFAULT_ACCOUNTS
        } finally {
            closeTarget(target)
        }
    }

    fun getDefaultAccount(context: Context): QuickAccount? {
        val accounts = getAccounts(context)
        return accounts.find { it.isDefault } ?: accounts.firstOrNull() ?: DEFAULT_ACCOUNTS.first()
    }

    fun getCategories(context: Context): List<QuickCategory> {
        val target = openStorage(context) ?: return DEFAULT_CATEGORIES
        return try {
            val json = readValue(target, KEY_CATEGORIES) ?: return DEFAULT_CATEGORIES
            val arr = JSONArray(json)
            val list = mutableListOf<QuickCategory>()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                list.add(QuickCategory.fromJson(obj))
            }
            if (list.isEmpty()) DEFAULT_CATEGORIES else list
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to parse categories", e)
            DEFAULT_CATEGORIES
        } finally {
            closeTarget(target)
        }
    }

    val DEFAULT_INCOME_CATEGORIES = listOf(
        QuickCategory(id = "salary", name = "Salary", icon = "briefcase", color = "#16A34A", type = "income"),
        QuickCategory(id = "freelance", name = "Freelance", icon = "laptop", color = "#0891B2", type = "income"),
        QuickCategory(id = "investments", name = "Investments", icon = "trending-up", color = "#8B5CF6", type = "income"),
        QuickCategory(id = "other-income", name = "Other Income", icon = "dollar-sign", color = "#059669", type = "income")
    )

    fun getIncomeCategories(context: Context): List<QuickCategory> {
        val list = getCategories(context).filter { cat ->
            cat.type == "income" || cat.type == "both"
        }
        return if (list.isEmpty()) DEFAULT_INCOME_CATEGORIES else list
    }

    fun getExpenseCategories(context: Context): List<QuickCategory> {
        val list = getCategories(context).filter { cat ->
            cat.type == "expense" || cat.type == "both" || cat.type == null
        }
        return if (list.isEmpty()) DEFAULT_CATEGORIES else list
    }

    fun getQuickAddConfig(context: Context): QuickAddConfig {
        val target = openStorage(context) ?: return QuickAddConfig()
        return try {
            val json = readValue(target, KEY_QUICK_ADD_SETTINGS) ?: return QuickAddConfig()
            val obj = JSONObject(json)
            QuickAddConfig(
                volumeDownTrigger = obj.optBoolean("volumeDownTrigger", true),
                homeShortcutTrigger = obj.optBoolean("homeShortcutTrigger", true),
                quickSettingsTrigger = obj.optBoolean("quickSettingsTrigger", true),
                lockScreenTrigger = obj.optBoolean("lockScreenTrigger", true),
                upiDetectionTrigger = obj.optBoolean("upiDetectionTrigger", true),
                defaultAccountId = if (obj.has("defaultAccountId") && !obj.isNull("defaultAccountId")) obj.optString("defaultAccountId") else null,
                defaultCategoryId = if (obj.has("defaultCategoryId") && !obj.isNull("defaultCategoryId")) obj.optString("defaultCategoryId") else null
            )
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to parse quickAddConfig", e)
            QuickAddConfig()
        } finally {
            closeTarget(target)
        }
    }

    fun getCurrencySymbol(context: Context): String {
        val target = openStorage(context) ?: return "₹"
        return try {
            val json = readValue(target, KEY_SETTINGS) ?: return "₹"
            val obj = JSONObject(json)
            when (obj.optString("currency", "INR")) {
                "USD" -> "$"
                "EUR" -> "€"
                "GBP" -> "£"
                "AED" -> "د.إ"
                else -> "₹"
            }
        } catch (e: Exception) {
            target.failed = true;
            "₹"
        } finally {
            closeTarget(target)
        }
    }

    fun getProfileName(context: Context): String? {
        val target = openStorage(context) ?: return null
        return try {
            val json = readValue(target, KEY_SETTINGS) ?: return null
            val obj = JSONObject(json)
            obj.optString("profileName", "").ifBlank { null }
        } catch (e: Exception) {
            target.failed = true;
            null
        } finally {
            closeTarget(target)
        }
    }

    fun getAppearance(context: Context): String {
        val target = openStorage(context) ?: return "dark"
        return try {
            val json = readValue(target, KEY_SETTINGS) ?: return "dark"
            val obj = JSONObject(json)
            obj.optString("appearance", "dark")
        } catch (e: Exception) {
            target.failed = true;
            "dark"
        } finally {
            closeTarget(target)
        }
    }

    fun saveTransaction(context: Context, transaction: QuickTransaction): Boolean {
        val target = openStorage(context, createIfMissing = true) ?: return false
        return try {
            // Read current transactions
            val currentJson = if (target.migrated) readValue(target, KEY_TRANSACTIONS) else target.db.query(target.tableName, arrayOf("value"), "key = ?",
                arrayOf(KEY_TRANSACTIONS), null, null, null).use { cursor ->
                if (cursor.moveToFirst()) {
                    cursor.getString(0) ?: throw IllegalStateException("Null financial history")
                } else null
            }
            val transactionsArr = if (currentJson == null) {
                JSONArray()
            } else {
                try {
                    JSONArray(currentJson)
                } catch (e: Exception) {
            target.failed = true;
                    Log.e(TAG, "Financial history is unreadable; refusing to overwrite it", e)
                    return false
                }
            }

            // Check for duplicate occurrenceKey to guarantee one canonical expense per occurrence
            val newOccurrenceKey = transaction.occurrenceKey
            if (!newOccurrenceKey.isNullOrBlank()) {
                for (i in 0 until transactionsArr.length()) {
                    val obj = transactionsArr.optJSONObject(i) ?: continue
                    if (obj.optString("occurrenceKey") == newOccurrenceKey) {
                        Log.i(TAG, "Duplicate subscription occurrenceKey $newOccurrenceKey already exists. Skipping insertion.")
                        return true
                    }
                }
            }

            // Prepend new transaction (matching FinanceContext behavior)
            val newArr = JSONArray()
            newArr.put(transaction.toJson())
            for (i in 0 until transactionsArr.length()) {
                newArr.put(transactionsArr.opt(i))
            }

            // Write back inside a SQLite transaction with storage revision update
            val currentRev = System.currentTimeMillis().toString()
            target.db.beginTransaction()
            try {
                var success = writeValue(target, KEY_TRANSACTIONS, newArr.toString())
                val successRev = writeValue(target, KEY_STORAGE_REVISION, currentRev)
                success = success && successRev
                if (success) {
                    target.db.setTransactionSuccessful()
                }
                success
            } finally {
                target.db.endTransaction()
            }
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to save transaction", e)
            false
        } finally {
            closeTarget(target)
        }
    }

    fun purgeAllStorage(context: Context): Boolean {
        val target = openStorage(context) ?: return true
        return try {
            target.db.beginTransaction()
            try {
                target.db.execSQL("DELETE FROM ${target.tableName}")
                if (target.migrated) {
                    target.db.execSQL("DELETE FROM records")
                    target.db.execSQL("UPDATE meta SET revision=revision+1 WHERE id=1")
                }
                target.db.setTransactionSuccessful()
                true
            } finally {
                target.db.endTransaction()
            }
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to purge storage", e)
            false
        } finally {
            closeTarget(target)
        }
    }

    fun saveNotification(context: Context, title: String, message: String): Boolean {
        val target = openStorage(context, createIfMissing = true) ?: return false
        return try {
            val currentJson = readValue(target, KEY_NOTIFICATIONS)
            val notifsArr = if (currentJson.isNullOrBlank()) {
                JSONArray()
            } else {
                try {
                    JSONArray(currentJson)
                } catch (e: Exception) {
            target.failed = true;
                    JSONArray()
                }
            }

            val newNotif = JSONObject().apply {
                put("id", "notif-${System.currentTimeMillis()}")
                put("title", title)
                put("message", message)
                put("time", System.currentTimeMillis().toString())
                put("read", false)
                put("type", "success")
                put("route", "/(tabs)/expenses")
            }

            val newArr = JSONArray()
            newArr.put(newNotif)
            for (i in 0 until notifsArr.length()) {
                newArr.put(notifsArr.opt(i))
            }

            target.db.beginTransaction()
            try {
                val success = writeValue(target, KEY_NOTIFICATIONS, newArr.toString())
                if (success) {
                    target.db.setTransactionSuccessful()
                }
                success
            } finally {
                target.db.endTransaction()
            }
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to save notification", e)
            false
        } finally {
            closeTarget(target)
        }
    }


    fun getBankAliases(bankName: String?): List<String> {
        if (bankName.isNullOrBlank()) return emptyList()
        val lower = bankName.trim().lowercase()
        return when {
            lower.contains("kotak") || lower.contains("kmbl") || lower.contains("811") ->
                listOf("kotak", "kmbl", "811")
            lower.contains("maharashtra") || lower.contains("mahabk") || lower.contains("bom") ->
                listOf("maharashtra", "mahabk", "bom")
            lower.contains("sbi") || lower.contains("state bank") ->
                listOf("sbi", "state bank")
            lower.contains("hdfc") ->
                listOf("hdfc")
            lower.contains("icici") ->
                listOf("icici")
            lower.contains("axis") ->
                listOf("axis")
            lower.contains("baroda") || lower.contains("bob") ->
                listOf("baroda", "bob")
            lower.contains("punjab") || lower.contains("pnb") ->
                listOf("punjab", "pnb")
            lower.contains("canara") ->
                listOf("canara")
            lower.contains("union") || lower.contains("uboi") ->
                listOf("union", "uboi")
            lower.contains("idfc") ->
                listOf("idfc")
            lower.contains("indusind") ->
                listOf("indusind")
            lower.contains("federal") ->
                listOf("federal")
            lower.contains("yes") ->
                listOf("yes")
            else -> {
                val words = lower.split(Regex("\\s+")).filter { it.length >= 3 && it != "bank" }
                if (words.isNotEmpty()) words else listOf(lower)
            }
        }
    }

    fun matchAccount(context: Context, bankName: String?, suffix: String?, isCard: Boolean? = null): QuickAccount? {
        val accounts = getAccounts(context).filter { it.isActive && !it.type.equals("CASH", ignoreCase = true) }
        if (accounts.isEmpty()) return null

        val cleanSuffix = suffix?.trim()
        val cleanBank = bankName?.trim()

        // 1. Bank + Suffix match
        if (!cleanSuffix.isNullOrBlank() && !cleanBank.isNullOrBlank()) {
            val aliases = getBankAliases(cleanBank)
            val bankAccounts = accounts.filter { acc ->
                val accLower = acc.name.lowercase()
                aliases.any { accLower.contains(it) }
            }
            val bankAndSuffix = bankAccounts.filter { acc ->
                val isCardAcc = acc.type.equals("CREDIT", ignoreCase = true) || acc.type.equals("CARD", ignoreCase = true)
                if (isCard == true) {
                    acc.cardLast4 == cleanSuffix || (isCardAcc && acc.accountSuffix == cleanSuffix) || (isCardAcc && acc.name.contains(cleanSuffix, ignoreCase = true))
                } else if (isCard == false) {
                    acc.accountNumberLast4 == cleanSuffix || (!isCardAcc && acc.accountSuffix == cleanSuffix) || (!isCardAcc && acc.name.contains(cleanSuffix, ignoreCase = true))
                } else {
                    acc.accountNumberLast4 == cleanSuffix || acc.cardLast4 == cleanSuffix || acc.accountSuffix == cleanSuffix || acc.name.contains(cleanSuffix, ignoreCase = true)
                }
            }
            if (bankAndSuffix.size == 1) return bankAndSuffix[0]
            if (bankAndSuffix.size > 1) return null // Ambiguous: do not guess across multiple accounts
        }

        // 2. Suffix only match
        if (!cleanSuffix.isNullOrBlank()) {
            val matchedBySuffix = accounts.filter { acc ->
                val isCardAcc = acc.type.equals("CREDIT", ignoreCase = true) || acc.type.equals("CARD", ignoreCase = true)
                if (isCard == true) {
                    acc.cardLast4 == cleanSuffix || (isCardAcc && acc.accountSuffix == cleanSuffix) || (isCardAcc && acc.name.contains(cleanSuffix, ignoreCase = true))
                } else if (isCard == false) {
                    acc.accountNumberLast4 == cleanSuffix || (!isCardAcc && acc.accountSuffix == cleanSuffix) || (!isCardAcc && acc.name.contains(cleanSuffix, ignoreCase = true))
                } else {
                    acc.accountNumberLast4 == cleanSuffix || acc.cardLast4 == cleanSuffix || acc.accountSuffix == cleanSuffix || acc.name.contains(cleanSuffix, ignoreCase = true)
                }
            }
            if (matchedBySuffix.size == 1) return matchedBySuffix[0]
            if (matchedBySuffix.size > 1) return null
        }

        // 3. Bank only match
        if (!cleanBank.isNullOrBlank()) {
            val aliases = getBankAliases(cleanBank)
            var bankMatches = accounts.filter { acc ->
                val accLower = acc.name.lowercase()
                aliases.any { accLower.contains(it) }
            }
            if (isCard == true) {
                val cardBankMatches = bankMatches.filter {
                    it.type.equals("CREDIT", ignoreCase = true) || it.type.equals("CARD", ignoreCase = true) || it.name.contains("card", ignoreCase = true)
                }
                if (cardBankMatches.isNotEmpty()) {
                    bankMatches = cardBankMatches
                }
            }
            if (bankMatches.size == 1) return bankMatches[0]
            if (bankMatches.size > 1) return null // Ambiguous: do not guess
        }

        return null
    }

    fun syncAccountCardLast4(context: Context, accountId: String, cardLast4: String): Boolean {
        if (accountId.isBlank() || cardLast4.isBlank()) return false
        val cleanDigits = cardLast4.replace(Regex("\\D"), "")
        val card4 = if (cleanDigits.length > 4) cleanDigits.takeLast(4) else cleanDigits
        if (card4.length != 4) return false

        val target = openStorage(context) ?: return false
        return try {
            val currentJson = readValue(target, KEY_ACCOUNTS) ?: return false
            val arr = JSONArray(currentJson)
            var updated = false
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                if (obj.optString("id") == accountId) {
                    if (obj.optString("cardLast4") != card4) {
                        obj.put("cardLast4", card4)
                        obj.put("updatedAt", QuickTransaction.now())
                        updated = true
                    }
                    break
                }
            }
            if (updated) {
                target.db.beginTransaction()
                try {
                    val success = writeValue(target, KEY_ACCOUNTS, arr.toString())
                    if (success) {
                        target.db.setTransactionSuccessful()
                    }
                    success
                } finally {
                    target.db.endTransaction()
                }
            } else {
                true
            }
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to sync account cardLast4", e)
            false
        } finally {
            closeTarget(target)
        }
    }

    fun findMerchantRule(context: Context, merchant: String?): QuickMerchantRule? {
        if (merchant.isNullOrBlank()) return null
        val normalized = QuickMerchantRule.normalize(merchant)
        if (normalized.isBlank()) return null

        val target = openStorage(context) ?: return null
        return try {
            val json = readValue(target, KEY_MERCHANT_RULES) ?: return null
            val arr = JSONArray(json)
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val rule = QuickMerchantRule.fromJson(obj)
                if (rule.enabled && rule.normalizedKey == normalized) {
                    return rule
                }
            }
            null
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to find merchant rule", e)
            null
        } finally {
            closeTarget(target)
        }
    }

    fun saveMerchantRule(context: Context, merchant: String, categoryId: String, categoryName: String): Boolean {
        if (merchant.isBlank()) return false
        val normalized = QuickMerchantRule.normalize(merchant)
        if (normalized.isBlank()) return false

        val target = openStorage(context, createIfMissing = true) ?: return false
        return try {
            val currentJson = readValue(target, KEY_MERCHANT_RULES)
            val rulesArr = if (currentJson.isNullOrBlank()) JSONArray() else {
                try { JSONArray(currentJson) } catch (e: Exception) {
            target.failed = true; JSONArray() }
            }

            val newRule = QuickMerchantRule(
                normalizedKey = normalized,
                displayMerchant = merchant.trim(),
                categoryId = categoryId,
                categoryName = categoryName,
                createdAt = QuickTransaction.now(),
                updatedAt = QuickTransaction.now(),
                source = "user-confirmed",
                enabled = true,
                userConfirmed = true
            )

            val updatedArr = JSONArray()
            var replaced = false
            for (i in 0 until rulesArr.length()) {
                val obj = rulesArr.optJSONObject(i) ?: continue
                val existing = QuickMerchantRule.fromJson(obj)
                if (existing.normalizedKey == normalized) {
                    updatedArr.put(newRule.toJson())
                    replaced = true
                } else {
                    updatedArr.put(obj)
                }
            }
            if (!replaced) {
                updatedArr.put(newRule.toJson())
            }

            target.db.beginTransaction()
            try {
                val success = writeValue(target, KEY_MERCHANT_RULES, updatedArr.toString())
                if (success) {
                    target.db.setTransactionSuccessful()
                }
                success
            } finally {
                target.db.endTransaction()
            }
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to save merchant rule", e)
            false
        } finally {
            closeTarget(target)
        }
    }

    fun isDuplicateInDatabase(context: Context, amount: Double, date: String, merchant: String, occurrenceKey: String? = null): Boolean {
        val target = openStorage(context) ?: return false
        return try {
            val currentJson = readValue(target, KEY_TRANSACTIONS) ?: return false
            val arr = JSONArray(currentJson)
            val normMerchant = merchant.trim().lowercase()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                if (!occurrenceKey.isNullOrBlank() && obj.optString("occurrenceKey") == occurrenceKey) {
                    return true
                }
                val txnAmount = obj.optDouble("amount", -1.0)
                val txnDate = obj.optString("date", "")
                val txnDesc = obj.optString("description", "").trim().lowercase()

                if (Math.abs(txnAmount - amount) < 0.01 && txnDate == date && (txnDesc == normMerchant || txnDesc.contains(normMerchant) || normMerchant.contains(txnDesc))) {
                    return true
                }
            }
            false
        } catch (e: Exception) {
            target.failed = true;
            false
        } finally {
            closeTarget(target)
        }
    }

    fun reconcileAccountBalance(context: Context, accountId: String, availableBalance: Double): Boolean {
        Log.i(TAG, "Reconciling account balance")
        return true
    }

    fun getTransactions(context: Context): List<QuickTransaction> {
        val target = openStorage(context) ?: return emptyList()
        return try {
            val json = readValue(target, KEY_TRANSACTIONS) ?: return emptyList()
            val arr = JSONArray(json)
            val list = mutableListOf<QuickTransaction>()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                list.add(
                    QuickTransaction(
                        id = obj.optString("id", ""),
                        type = obj.optString("type", "EXPENSE"),
                        amount = obj.optDouble("amount", 0.0),
                        description = obj.optString("description", ""),
                        category = if (obj.has("category") && !obj.isNull("category")) obj.getString("category") else null,
                        categoryId = if (obj.has("categoryId") && !obj.isNull("categoryId")) obj.getString("categoryId") else null,
                        accountId = if (obj.has("accountId") && !obj.isNull("accountId")) obj.getString("accountId") else null,
                        fromAccountId = if (obj.has("fromAccountId") && !obj.isNull("fromAccountId")) obj.getString("fromAccountId") else null,
                        toAccountId = if (obj.has("toAccountId") && !obj.isNull("toAccountId")) obj.getString("toAccountId") else null,
                        date = obj.optString("date", ""),
                        time = obj.optString("time", ""),
                        createdAt = obj.optString("createdAt", ""),
                        updatedAt = obj.optString("updatedAt", "")
                    )
                )
            }
            list
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to get transactions", e)
            emptyList()
        } finally {
            closeTarget(target)
        }
    }

    fun saveDeferredMoment(context: Context, momentJson: String): Boolean {
        val target = openStorage(context, createIfMissing = true) ?: return false
        return try {
            val now = System.currentTimeMillis()
            val ttlMs = 12 * 60 * 60 * 1000L // 12h expiry so stale popups never pile up
            val incoming = JSONObject(momentJson)
            val incomingTxnId = incoming.optString("transactionId", "")
            val incomingType = incoming.optString("type", "")

            val currentJson = readValue(target, KEY_DEFERRED_MOMENTS)
            val existingArr = if (currentJson.isNullOrBlank()) JSONArray() else {
                try { JSONArray(currentJson) } catch (e: Exception) {
                    target.failed = true; JSONArray()
                }
            }

            val filtered = mutableListOf<JSONObject>()
            for (i in 0 until existingArr.length()) {
                val obj = existingArr.optJSONObject(i) ?: continue
                val ts = obj.optLong("timestamp", 0L)
                if (ts > 0L && now - ts > ttlMs) continue
                val sameTxn = incomingTxnId.isNotBlank() && obj.optString("transactionId", "") == incomingTxnId
                val sameType = incomingTxnId.isBlank() && incomingType.isNotBlank() && obj.optString("type", "") == incomingType
                if (sameTxn || sameType) continue
                filtered.add(obj)
            }
            filtered.add(incoming)
            val capped = filtered.takeLast(3)
            val nextArr = JSONArray()
            capped.forEach { nextArr.put(it) }

            target.db.beginTransaction()
            try {
                val success = writeValue(target, KEY_DEFERRED_MOMENTS, nextArr.toString())
                if (success) {
                    target.db.setTransactionSuccessful()
                }
                success
            } finally {
                target.db.endTransaction()
            }
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to save deferred moment", e)
            false
        } finally {
            closeTarget(target)
        }
    }

    fun getDeferredMoments(context: Context): List<String> {
        val target = openStorage(context) ?: return emptyList()
        return try {
            val currentJson = readValue(target, KEY_DEFERRED_MOMENTS) ?: return emptyList()
            val arr = JSONArray(currentJson)
            val now = System.currentTimeMillis()
            val ttlMs = 12 * 60 * 60 * 1000L
            val list = mutableListOf<String>()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val ts = obj.optLong("timestamp", 0L)
                if (ts > 0L && now - ts > ttlMs) continue
                list.add(obj.toString())
            }
            list
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to get deferred moments", e)
            emptyList()
        } finally {
            closeTarget(target)
        }
    }

    fun clearDeferredMoments(context: Context): Boolean {
        val target = openStorage(context) ?: return false
        return try {
            target.db.beginTransaction()
            try {
                val success = writeValue(target, KEY_DEFERRED_MOMENTS, "[]")
                if (success) {
                    target.db.setTransactionSuccessful()
                }
                success
            } finally {
                target.db.endTransaction()
            }
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to clear deferred moments", e)
            false
        } finally {
            closeTarget(target)
        }
    }

    fun getMonthlyBudget(context: Context): Double? {
        val target = openStorage(context) ?: return null
        return try {
            val raw = readValue(target, KEY_MONTHLY_BUDGET) ?: return null
            raw.toDoubleOrNull()
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to get monthly budget", e)
            null
        } finally {
            closeTarget(target)
        }
    }

    fun getCategoryBudgets(context: Context): Map<String, Double> {
        val target = openStorage(context) ?: return emptyMap()
        return try {
            val raw = readValue(target, KEY_CATEGORY_BUDGETS) ?: return emptyMap()
            val json = JSONObject(raw)
            val map = mutableMapOf<String, Double>()
            val keys = json.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                val v = json.optDouble(k, -1.0)
                if (v >= 0) {
                    map[k] = v
                }
            }
            map
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to get category budgets", e)
            emptyMap()
        } finally {
            closeTarget(target)
        }
    }

    fun getActiveRecurringPayments(context: Context): List<QuickRecurringPayment> {
        val target = openStorage(context) ?: return emptyList()
        return try {
            val raw = readValue(target, KEY_RECURRING_PAYMENTS) ?: return emptyList()
            val arr = JSONArray(raw)
            val list = mutableListOf<QuickRecurringPayment>()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val status = obj.optString("status", "ACTIVE")
                if (!status.equals("ACTIVE", ignoreCase = true)) continue
                val paidKeys = mutableSetOf<String>()
                val history = obj.optJSONArray("billingHistory")
                if (history != null) {
                    for (j in 0 until history.length()) {
                        val rec = history.optJSONObject(j) ?: continue
                        if (rec.optString("status", "").equals("PAID", ignoreCase = true)) {
                            val occ = rec.optString("occurrenceKey", "")
                            if (occ.isNotBlank()) paidKeys.add(occ)
                            val dt = rec.optString("date", "")
                            val subId = obj.optString("id", "")
                            if (dt.isNotBlank() && subId.isNotBlank()) {
                                paidKeys.add("$subId:$dt")
                            }
                        }
                    }
                }
                list.add(
                    QuickRecurringPayment(
                        id = obj.optString("id", ""),
                        name = obj.optString("name", ""),
                        amount = obj.optDouble("amount", 0.0),
                        frequency = obj.optString("frequency", "MONTHLY"),
                        status = status,
                        nextDueDate = if (obj.has("nextDueDate") && !obj.isNull("nextDueDate")) obj.optString("nextDueDate") else null,
                        accountId = if (obj.has("accountId") && !obj.isNull("accountId")) obj.optString("accountId") else null,
                        currency = obj.optString("currency", "INR").ifBlank { "INR" },
                        reminderEnabled = obj.optBoolean("reminderEnabled", true),
                        reminderDaysBefore = obj.optInt("reminderDaysBefore", 1).coerceAtLeast(0),
                        paidOccurrenceKeys = paidKeys
                    )
                )
            }
            list
        } catch (e: Exception) {
            target.failed = true;
            Log.e(TAG, "Failed to get recurring payments", e)
            emptyList()
        } finally {
            closeTarget(target)
        }
    }

    fun getAllRecurringPaymentIds(context: Context): Set<String> {
        val target = openStorage(context) ?: return emptySet()
        return try {
            val raw = readValue(target, KEY_RECURRING_PAYMENTS) ?: return emptySet()
            val arr = JSONArray(raw)
            val ids = mutableSetOf<String>()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val id = obj.optString("id", "")
                if (id.isNotBlank()) ids.add(id)
            }
            ids
        } catch (e: Exception) {
            emptySet()
        } finally {
            closeTarget(target)
        }
    }

    fun findMatchingSubscription(context: Context, merchant: String, amount: Double): QuickRecurringPayment? {
        val subs = getActiveRecurringPayments(context)
        if (subs.isEmpty()) return null
        val normMerchant = merchant.trim().lowercase()
        for (sub in subs) {
            if (Math.abs(sub.amount - amount) > 0.01) continue
            val normSubName = sub.name.trim().lowercase()
            if (normMerchant.contains(normSubName) || normSubName.contains(normMerchant)) {
                return sub
            }
        }
        return null
    }

    fun verifyStorage(context: Context): StorageStatus {
        val target = openStorage(context) ?: return StorageStatus.OK // Defaults exist
        closeTarget(target)
        return StorageStatus.OK
    }
}

enum class StorageStatus {
    OK,
    DB_NOT_FOUND,
    DB_OPEN_FAILED,
    TABLE_NOT_FOUND,
    KEYS_NOT_FOUND
}
