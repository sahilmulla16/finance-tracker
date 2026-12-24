package com.sahilmulla.pocketflow.quickadd

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.concurrent.Executors

/** Native capability is present before cutover; incomplete writer integration fails closed. */
class FinancialRepositoryModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val executor = Executors.newSingleThreadExecutor()
    override fun getName() = "ZenoFinancialRepository"
    override fun getConstants(): MutableMap<String, Any> = mutableMapOf("version" to FinancialRepository.VERSION, "enabled" to FinancialRepository.ENABLED)

    private fun execute(promise: Promise, action: () -> String) {
        // Remove this gate only after every writer has been migrated and verified.
        if (getConstants()["enabled"] != true) {
            promise.reject("MIGRATION_NOT_READY", "Financial repository cutover is not enabled.")
            return
        }
        executor.execute {
            try { promise.resolve(action()) }
            catch (error: Exception) {
                val code = if (error.message?.startsWith("FINANCIAL_CONFLICT") == true) "FINANCIAL_CONFLICT" else "FINANCIAL_VALIDATION"
                promise.reject(code, "Financial operation could not be committed. Refresh and retry; existing records are preserved.")
            }
        }
    }
    @ReactMethod fun initialize(promise: Promise) = execute(promise) { FinancialRepository.initialize(context) }
    @ReactMethod fun snapshot(promise: Promise) = execute(promise) { FinancialRepository.readSnapshot(context) }
    @ReactMethod fun commit(command: String, promise: Promise) = execute(promise) { FinancialRepository.commit(context, command) }
    @ReactMethod fun recoveryArchive(promise: Promise) = execute(promise) { FinancialRepository.recoveryArchive(context) }
    override fun invalidate() { executor.shutdown(); super.invalidate() }
}
