package com.sahilmulla.pocketflow.quickadd

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import org.json.JSONArray
import org.json.JSONObject

/** One transactional owner for migrated financial records. Never writes the legacy database. */
object FinancialRepository {
    const val ENABLED = false
    const val VERSION = 1
    const val DATABASE = "zeno_finance_v1.db"
    private const val PREFIX = "@pocketflow/"
    val collections = setOf("transactions", "accounts", "savingsGoals", "recurring_payments")

    fun open(context: Context): SQLiteDatabase {
        val db = context.openOrCreateDatabase(DATABASE, Context.MODE_PRIVATE, null)
        db.execSQL("PRAGMA busy_timeout=10000")
        db.execSQL("CREATE TABLE IF NOT EXISTS meta (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, migrated INTEGER NOT NULL)")
        db.execSQL("INSERT OR IGNORE INTO meta VALUES(1,0,0)")
        db.execSQL("CREATE TABLE IF NOT EXISTS original_json (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
        db.execSQL("CREATE TRIGGER IF NOT EXISTS protect_original_update BEFORE UPDATE ON original_json BEGIN SELECT RAISE(ABORT,'Original backup is immutable'); END")
        db.execSQL("CREATE TRIGGER IF NOT EXISTS protect_original_delete BEFORE DELETE ON original_json BEGIN SELECT RAISE(ABORT,'Original backup is immutable'); END")
        db.execSQL("CREATE TABLE IF NOT EXISTS documents (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
        db.execSQL("CREATE TABLE IF NOT EXISTS records (kind TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, amount REAL, date TEXT, account_id TEXT, occurrence_key TEXT, PRIMARY KEY(kind,id))")
        db.execSQL("CREATE UNIQUE INDEX IF NOT EXISTS tx_occurrence ON records(occurrence_key) WHERE kind='transactions' AND occurrence_key IS NOT NULL")
        db.execSQL("CREATE INDEX IF NOT EXISTS tx_date ON records(kind,date)")
        db.execSQL("CREATE INDEX IF NOT EXISTS tx_account ON records(kind,account_id)")
        db.execSQL("CREATE TABLE IF NOT EXISTS operations (id TEXT PRIMARY KEY, result TEXT NOT NULL)")
        return db
    }

    private fun revision(db: SQLiteDatabase): Long = db.rawQuery("SELECT revision FROM meta WHERE id=1", null).use { it.moveToFirst(); it.getLong(0) }
    private fun migrated(db: SQLiteDatabase): Boolean = db.rawQuery("SELECT migrated FROM meta WHERE id=1", null).use { it.moveToFirst(); it.getInt(0) == 1 }

    /** The SQLite write lock spans import and activation. Other repository users wait. */
    fun initialize(context: Context): String = open(context).use { db ->
        db.beginTransaction()
        try {
            if (!migrated(db)) {
                val original = readLegacy(context)
                val legacyExpenses = JSONArray(original[PREFIX + "expenses"] ?: "[]")
                val convertExpenses = !original.containsKey(PREFIX + "transactions") && legacyExpenses.length() > 0
                for ((key, value) in original) {
                    db.execSQL("INSERT OR IGNORE INTO original_json(key,value) VALUES(?,?)", arrayOf(key, value))
                    val kind = key.removePrefix(PREFIX)
                    if (kind in collections) {
                        val rows = JSONArray(value)
                        for (i in 0 until rows.length()) insertRecord(db, kind, rows.getJSONObject(i))
                    } else if (key != PREFIX + "storage_revision") {
                        db.execSQL("INSERT INTO documents(key,value) VALUES(?,?)", arrayOf(key, value))
                    }
                }
                if (convertExpenses) {
                    if (readCollection(db, "accounts").length() == 0) {
                        insertRecord(db, "accounts", JSONObject().put("id", "main-wallet")
                            .put("name", "Main Wallet").put("type", "CASH")
                            .put("currency", "INR").put("openingBalance", 0)
                            .put("isDefault", true).put("isActive", true))
                    }
                    val accountId = readCollection(db, "accounts").getJSONObject(0).getString("id")
                    for (i in 0 until legacyExpenses.length()) {
                        val expense = legacyExpenses.getJSONObject(i)
                        val rawDate = expense.getString("date")
                        val date = if (rawDate.length >= 10) rawDate.substring(0, 10) else rawDate
                        val row = JSONObject().put("id", expense.getString("id"))
                            .put("type", "EXPENSE").put("amount", expense.getDouble("amount"))
                            .put("description", expense.optString("description"))
                            .put("category", expense.optString("category", "General"))
                            .put("accountId", accountId).put("date", date)
                            .put("createdAt", rawDate).put("updatedAt", rawDate)
                        insertRecord(db, "transactions", row)
                    }
                    val converted = readCollection(db, "transactions")
                    check(converted.length() == legacyExpenses.length()) { "Legacy expense conversion count mismatch" }
                    val originalTotal = (0 until legacyExpenses.length()).sumOf { legacyExpenses.getJSONObject(it).getDouble("amount") }
                    val convertedTotal = (0 until converted.length()).sumOf { converted.getJSONObject(it).getDouble("amount") }
                    check(originalTotal == convertedTotal) { "Legacy expense conversion total mismatch" }
                }
                validateRelationships(db)
                // Compare every original record, including amounts, relationships and all metadata.
                // Exact JSON structural equality is stronger than matching only totals/counts.
                for (kind in collections) {
                    val source = if (convertExpenses && kind == "transactions") readCollection(db, kind)
                        else if (convertExpenses && kind == "accounts" && !original.containsKey(PREFIX + kind)) readCollection(db, kind)
                        else JSONArray(original[PREFIX + kind] ?: "[]")
                    val actual = readCollection(db, kind)
                    check(source.length() == actual.length()) { "Migration count mismatch" }
                    for (i in 0 until source.length()) {
                        val row = source.getJSONObject(i)
                        check(readRecord(db, kind, row.getString("id")) == row.toString()) { "Migration record mismatch" }
                    }
                }
                db.execSQL("UPDATE meta SET migrated=1, revision=1 WHERE id=1")
            }
            val result = snapshot(db).toString()
            db.setTransactionSuccessful()
            result
        } finally { db.endTransaction() }
    }

    private fun readLegacy(context: Context): Map<String, String> {
        for ((file, table) in listOf("RKStorage" to "catalystLocalStorage", "AsyncStorage" to "Storage")) {
            val path = context.getDatabasePath(file)
            if (!path.exists()) continue
            return SQLiteDatabase.openDatabase(path.absolutePath, null, SQLiteDatabase.OPEN_READONLY).use { legacy ->
                val result = linkedMapOf<String, String>()
                legacy.execSQL("BEGIN DEFERRED TRANSACTION")
                try {
                    legacy.rawQuery("SELECT key,value FROM $table WHERE key LIKE ?", arrayOf("@pocketflow/%")).use { cursor ->
                        while (cursor.moveToNext()) {
                            check(!cursor.isNull(1)) { "Unreadable legacy record" }
                            result[cursor.getString(0)] = cursor.getString(1)
                        }
                    }
                    legacy.execSQL("COMMIT")
                } catch (error: Exception) {
                    legacy.execSQL("ROLLBACK")
                    throw error
                }
                result
            }
        }
        return emptyMap()
    }

    private fun insertRecord(db: SQLiteDatabase, kind: String, row: JSONObject) {
        val id = row.getString("id")
        require(id.isNotBlank()) { "Record ID is required" }
        if (kind == "transactions") {
            require(row.getDouble("amount").isFinite()) { "Invalid transaction amount" }
            require(row.getString("type") in setOf("EXPENSE", "INCOME", "TRANSFER")) { "Unsupported transaction type" }
        }
        val occurrence = row.optString("occurrenceKey").takeIf { it.isNotBlank() }
        db.execSQL("INSERT INTO records(kind,id,payload,amount,date,account_id,occurrence_key) VALUES(?,?,?,?,?,?,?)", arrayOf<Any?>(
            kind, id, row.toString(), if (row.has("amount")) row.getDouble("amount") else null,
            row.optString("date"), row.optString("accountId"), occurrence
        ))
    }

    private fun readRecord(db: SQLiteDatabase, kind: String, id: String): String? =
        db.rawQuery("SELECT payload FROM records WHERE kind=? AND id=?", arrayOf(kind, id)).use { if (it.moveToFirst()) it.getString(0) else null }

    fun readCollection(db: SQLiteDatabase, kind: String): JSONArray {
        val rows = JSONArray()
        db.rawQuery("SELECT payload FROM records WHERE kind=? ORDER BY rowid", arrayOf(kind)).use { cursor ->
            while (cursor.moveToNext()) rows.put(JSONObject(cursor.getString(0)))
        }
        return rows
    }

    fun validateRelationships(db: SQLiteDatabase) {
        val accounts = mutableSetOf<String>()
        db.rawQuery("SELECT id FROM records WHERE kind='accounts'", null).use { while (it.moveToNext()) accounts.add(it.getString(0)) }
        val txs = readCollection(db, "transactions")
        for (i in 0 until txs.length()) {
            val tx = txs.getJSONObject(i)
            for (field in listOf("accountId", "fromAccountId", "toAccountId")) {
                if (tx.has(field) && !tx.isNull(field) && tx.optString(field).isNotBlank()) {
                    require(tx.getString(field) in accounts) { "Transaction references a missing account" }
                }
            }
        }
    }

    fun readValue(db: SQLiteDatabase, key: String): String? {
        if (key == PREFIX + "storage_revision") return revision(db).toString()
        val kind = key.removePrefix(PREFIX)
        if (kind in collections) return readCollection(db, kind).toString()
        return db.rawQuery("SELECT value FROM documents WHERE key=?", arrayOf(key)).use { if (it.moveToFirst()) it.getString(0) else null }
    }

    /** Native adapters hold the same SQLite write transaction before reading any rows. */
    fun writeValue(db: SQLiteDatabase, key: String, value: String) {
        check(db.inTransaction()) { "Native financial writes require a transaction" }
        if (key == PREFIX + "storage_revision") return // revision is owned by this repository
        val kind = key.removePrefix(PREFIX)
        if (kind in collections) {
            val rows = JSONArray(value)
            // Parsing/validation failure rolls back the enclosing operation.
            db.execSQL("DELETE FROM records WHERE kind=?", arrayOf(kind))
            for (i in 0 until rows.length()) insertRecord(db, kind, rows.getJSONObject(i))
        } else db.execSQL("INSERT OR REPLACE INTO documents(key,value) VALUES(?,?)", arrayOf(key, value))
        db.execSQL("UPDATE meta SET revision=revision+1 WHERE id=1")
    }

    private fun sameJson(left: Any?, right: Any?): Boolean {
        if (left is Number && right is Number) return left.toDouble() == right.toDouble()
        if (left is JSONObject && right is JSONObject) {
            val keys = left.keys().asSequence().toSet()
            return keys == right.keys().asSequence().toSet() && keys.all { sameJson(left.get(it), right.get(it)) }
        }
        if (left is JSONArray && right is JSONArray) return left.length() == right.length() && (0 until left.length()).all { sameJson(left.get(it), right.get(it)) }
        return left == right
    }

    private fun snapshot(db: SQLiteDatabase): JSONObject {
        val values = JSONObject()
        db.rawQuery("SELECT key,value FROM documents", null).use { while (it.moveToNext()) values.put(it.getString(0), it.getString(1)) }
        for (kind in collections) values.put(PREFIX + kind, readCollection(db, kind).toString())
        return JSONObject().put("revision", revision(db).toString()).put("values", values)
    }

    fun readSnapshot(context: Context): String {
        initialize(context)
        return open(context).use { db ->
            db.beginTransaction()
            try { val value = snapshot(db).toString(); db.setTransactionSuccessful(); value }
            finally { db.endTransaction() }
        }
    }

    /** Each patch names only affected IDs. Unrelated concurrent inserts are never overwritten.
     * Updates/deletes compare the expected record and reject stale edits. Multi-entity patches
     * and their revision commit together; operation IDs make retries safe after bridge failure.
     */
    fun commit(context: Context, commandText: String): String {
        initialize(context)
        val command = JSONObject(commandText)
        val operationId = command.getString("operationId")
        require(operationId.isNotBlank())
        return open(context).use { db ->
            db.beginTransaction()
            try {
                val prior = db.rawQuery("SELECT result FROM operations WHERE id=?", arrayOf(operationId)).use { if (it.moveToFirst()) it.getString(0) else null }
                if (prior != null) {
                    require(sameJson(JSONObject(prior), command)) { "Operation ID was reused with different financial changes" }
                    db.setTransactionSuccessful()
                    return@use snapshot(db).toString()
                }
                if (command.has("expectedRevision")) {
                    check(command.getString("expectedRevision") == revision(db).toString()) { "FINANCIAL_CONFLICT: Financial snapshot changed" }
                }
                val patches = command.getJSONArray("patches")
                for (i in 0 until patches.length()) {
                    val patch = patches.getJSONObject(i)
                    val kind = patch.getString("kind")
                    require(kind in collections) { "Unknown financial collection" }
                    val id = patch.getString("id")
                    val expected = if (patch.isNull("expected")) null else patch.getString("expected")
                    val actual = readRecord(db, kind, id)
                    check(if (actual == null || expected == null) actual == expected else sameJson(JSONObject(actual), JSONObject(expected))) { "FINANCIAL_CONFLICT: Reload and retry the edit" }
                    db.execSQL("DELETE FROM records WHERE kind=? AND id=?", arrayOf(kind, id))
                    if (!patch.isNull("value")) {
                        val row = JSONObject(patch.getString("value"))
                        require(row.getString("id") == id)
                        insertRecord(db, kind, row)
                    }
                }
                val documents = command.optJSONArray("documents") ?: JSONArray()
                for (i in 0 until documents.length()) {
                    val document = documents.getJSONObject(i)
                    val key = document.getString("key")
                    require(key.startsWith(PREFIX) && key.removePrefix(PREFIX) !in collections && key != PREFIX + "storage_revision")
                    if (document.isNull("value")) db.execSQL("DELETE FROM documents WHERE key=?", arrayOf(key))
                    else db.execSQL("INSERT OR REPLACE INTO documents(key,value) VALUES(?,?)", arrayOf(key, document.getString("value")))
                }
                validateRelationships(db)
                if (patches.length() > 0 || documents.length() > 0) db.execSQL("UPDATE meta SET revision=revision+1 WHERE id=1")
                db.execSQL("INSERT INTO operations(id,result) VALUES(?,?)", arrayOf(operationId, command.toString()))
                val result = snapshot(db).toString()
                db.setTransactionSuccessful()
                result
            } finally { db.endTransaction() }
        }
    }

    /** Recovery includes current records so post-migration activity is never discarded. */
    fun recoveryArchive(context: Context): String {
        initialize(context)
        return open(context).use { db ->
            db.beginTransaction()
            try {
                val original = JSONObject()
                db.rawQuery("SELECT key,value FROM original_json", null).use { while (it.moveToNext()) original.put(it.getString(0), it.getString(1)) }
                val result = JSONObject().put("format", "zeno-recovery-v1").put("original", original).put("current", snapshot(db)).toString()
                db.setTransactionSuccessful()
                result
            } finally { db.endTransaction() }
        }
    }
}
