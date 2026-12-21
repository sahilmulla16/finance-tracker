package com.sahilmulla.pocketflow.quickadd

import android.test.AndroidTestCase
import android.test.RenamingDelegatingContext
import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** Uses uniquely named test databases; never opens the installed user's financial database. */
@Suppress("DEPRECATION")
class FinancialRepositoryTest : AndroidTestCase() {
    private lateinit var isolated: Context
    override fun setUp() {
        super.setUp()
        isolated = RenamingDelegatingContext(context, "repository_test_${System.nanoTime()}_")
    }
    override fun tearDown() {
        isolated.deleteDatabase("RKStorage")
        isolated.deleteDatabase(FinancialRepository.DATABASE)
        super.tearDown()
    }
    private fun source(value: String) {
        isolated.openOrCreateDatabase("RKStorage", 0, null).use { db ->
            db.execSQL("CREATE TABLE catalystLocalStorage(key TEXT PRIMARY KEY,value TEXT)")
            db.execSQL("INSERT INTO catalystLocalStorage VALUES(?,?)", arrayOf("@pocketflow/transactions", value))
            db.execSQL("INSERT INTO catalystLocalStorage VALUES(?,?)", arrayOf("@pocketflow/accounts", "[{\"id\":\"account\",\"openingBalance\":1000}]"))
        }
    }
    private fun tx(id: String, amount: Int) = JSONObject().put("id", id).put("type", "EXPENSE")
        .put("accountId", "account").put("amount", amount).put("date", "2026-11-29")
    private fun command(id: String, row: JSONObject, expected: String? = null): String = JSONObject()
        .put("operationId", id).put("patches", JSONArray().put(JSONObject().put("kind", "transactions")
            .put("id", row.getString("id")).put("expected", expected ?: JSONObject.NULL)
            .put("value", row.toString()))).toString()

    fun testMigrationAndRecoveryKeepOriginalAndNewRecords() {
        val original = JSONArray().put(tx("old", 100)).toString()
        source(original)
        val first = FinancialRepository.initialize(isolated)
        assertEquals(first, FinancialRepository.initialize(isolated))
        val add = command("add-new", tx("new", 200))
        FinancialRepository.commit(isolated, add)
        FinancialRepository.commit(isolated, add)
        val archive = JSONObject(FinancialRepository.recoveryArchive(isolated))
        assertEquals(original, archive.getJSONObject("original").getString("@pocketflow/transactions"))
        val current = JSONArray(archive.getJSONObject("current").getJSONObject("values").getString("@pocketflow/transactions"))
        assertEquals(2, current.length())
        assertEquals(300.0, (0 until current.length()).sumOf { current.getJSONObject(it).getDouble("amount") })
    }

    fun testCorruptSourceNeverActivatesOrOverwritesHistory() {
        source("[{truncated")
        repeat(2) {
            try { FinancialRepository.initialize(isolated); fail("Corruption must reject activation") } catch (_: Exception) {}
        }
        isolated.openOrCreateDatabase("RKStorage", 0, null).use { db ->
            db.rawQuery("SELECT value FROM catalystLocalStorage WHERE key=?", arrayOf("@pocketflow/transactions")).use {
                assertTrue(it.moveToFirst()); assertEquals("[{truncated", it.getString(0))
            }
        }
    }

    fun testStaleEditRollsBackWithoutChangingRevision() {
        val row = tx("old", 100)
        source(JSONArray().put(row).toString())
        FinancialRepository.initialize(isolated)
        FinancialRepository.commit(isolated, command("edit-1", tx("old", 200), row.toString()))
        val before = FinancialRepository.readSnapshot(isolated)
        try {
            FinancialRepository.commit(isolated, command("edit-stale", tx("old", 300), row.toString()))
            fail("Stale edit must fail")
        } catch (_: IllegalStateException) {}
        assertEquals(before, FinancialRepository.readSnapshot(isolated))
    }
    fun testExpenseOnlyHistoryConvertsWithoutTouchingOriginal() {
        isolated.openOrCreateDatabase("RKStorage", 0, null).use { db ->
            db.execSQL("CREATE TABLE catalystLocalStorage(key TEXT PRIMARY KEY,value TEXT)")
            db.execSQL("INSERT INTO catalystLocalStorage VALUES(?,?)", arrayOf("@pocketflow/expenses",
                "[{\"id\":\"old-expense\",\"amount\":125.5,\"description\":\"Groceries\",\"category\":\"Food\",\"date\":\"2026-11-29T10:00:00Z\"}]"))
        }
        val migrated = JSONObject(FinancialRepository.initialize(isolated)).getJSONObject("values")
        val rows = JSONArray(migrated.getString("@pocketflow/transactions"))
        assertEquals(1, rows.length())
        assertEquals("old-expense", rows.getJSONObject(0).getString("id"))
        assertEquals(125.5, rows.getJSONObject(0).getDouble("amount"))
        val archive = JSONObject(FinancialRepository.recoveryArchive(isolated)).getJSONObject("original")
        assertTrue(archive.has("@pocketflow/expenses"))
        assertEquals(1, JSONArray(archive.getString("@pocketflow/expenses")).length())
        assertEquals(migrated.toString(), JSONObject(FinancialRepository.initialize(isolated)).getJSONObject("values").toString())
    }
}
