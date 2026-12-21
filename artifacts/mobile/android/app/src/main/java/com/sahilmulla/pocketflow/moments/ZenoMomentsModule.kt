package com.sahilmulla.pocketflow.moments

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.sahilmulla.pocketflow.quickadd.StorageHelper
import org.json.JSONObject

class ZenoMomentsModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "ZenoMomentsModule"

    @ReactMethod
    fun isOverlayPermissionGranted(promise: Promise) {
        try {
            val granted = ZenoOverlayManager.canDrawOverlays(reactContext)
            promise.resolve(granted)
        } catch (e: Exception) {
            promise.reject("ERR_PERMISSION_CHECK", e.message)
        }
    }

    @ReactMethod
    fun requestOverlayPermission(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                if (Settings.canDrawOverlays(reactContext)) {
                    promise.resolve(true)
                    return
                }
                val pkgUri = Uri.parse("package:${reactContext.packageName}")
                val primaryIntent = Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    pkgUri
                ).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                try {
                    reactContext.startActivity(primaryIntent)
                    promise.resolve(true)
                } catch (_: Exception) {
                    try {
                        val listIntent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION).apply {
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        }
                        reactContext.startActivity(listIntent)
                        promise.resolve(true)
                    } catch (_: Exception) {
                        val detailsIntent = Intent(
                            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            pkgUri
                        ).apply {
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        }
                        reactContext.startActivity(detailsIntent)
                        promise.resolve(true)
                    }
                }
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("ERR_REQUEST_OVERLAY", e.message)
        }
    }

    @ReactMethod
    fun showFloatingMoment(
        typeStr: String,
        amount: String?,
        merchant: String?,
        category: String?,
        promise: Promise
    ) {
        try {
            val type = ZenoMomentType.fromKey(typeStr)
            val amt = amount ?: "₹2,400"
            val m = merchant ?: "Shopping"
            val c = category ?: "Shopping"

            val success = ZenoOverlayManager.showOverlay(
                context = reactContext,
                type = type,
                amountFormatted = amt,
                merchant = m,
                category = c
            )
            promise.resolve(success)
        } catch (e: Exception) {
            promise.reject("ERR_SHOW_OVERLAY", e.message)
        }
    }

    @ReactMethod
    fun dismissFloatingMoment(promise: Promise) {
        try {
            ZenoOverlayManager.dismissOverlay()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERR_DISMISS_OVERLAY", e.message)
        }
    }

    @ReactMethod
    fun testFloatingMoment(typeStr: String?, promise: Promise) {
        try {
            val type = if (typeStr.isNullOrBlank()) {
                val types = ZenoMomentType.values()
                types.random()
            } else {
                ZenoMomentType.fromKey(typeStr)
            }

            val demoAmount = when (type) {
                ZenoMomentType.SALARY_CELEBRATION -> "₹85,000"
                ZenoMomentType.BUDGET_EXCEEDED -> "₹14,500"
                ZenoMomentType.SMALL_EXPENSE_TRAP -> "₹40"
                ZenoMomentType.SUBSCRIPTION_REMINDER -> "₹649"
                else -> "₹2,400"
            }

            val demoMerchant = when (type) {
                ZenoMomentType.SALARY_CELEBRATION -> "Acme Corp Tech"
                ZenoMomentType.SUBSCRIPTION_REMINDER -> "Netflix"
                ZenoMomentType.SMALL_EXPENSE_TRAP -> "Chai Point"
                ZenoMomentType.UPI_MACHINE -> "Blinkit"
                else -> "Amazon India"
            }

            val demoCategory = when (type) {
                ZenoMomentType.SALARY_CELEBRATION -> "Salary"
                ZenoMomentType.SUBSCRIPTION_REMINDER -> "Entertainment"
                ZenoMomentType.SMALL_EXPENSE_TRAP -> "Food & Drinks"
                else -> "Shopping"
            }

            val success = ZenoMomentsEngine.triggerExplicitMoment(
                context = reactContext,
                type = type,
                amountFormatted = demoAmount,
                merchant = demoMerchant,
                category = demoCategory,
                count = 6,
                streakDays = 3,
                forceOverlay = true
            )
            promise.resolve(success)
        } catch (e: Exception) {
            promise.reject("ERR_TEST_MOMENT", e.message)
        }
    }

    @ReactMethod
    fun getSettings(promise: Promise) {
        try {
            val map = Arguments.createMap().apply {
                putBoolean("enabled", ZenoMomentsSettings.isEnabled(reactContext))
                putBoolean("floatingOverlayEnabled", ZenoMomentsSettings.isFloatingOverlayEnabled(reactContext))
                putBoolean("hasOverlayPermission", ZenoOverlayManager.canDrawOverlays(reactContext))
                putString("language", ZenoMomentsSettings.getLanguage(reactContext))
                putString("personality", ZenoMomentsSettings.getPersonality(reactContext))
                putBoolean("maskAmounts", ZenoMomentsSettings.isMaskAmountsEnabled(reactContext))
                putBoolean("quietHoursEnabled", ZenoMomentsSettings.isQuietHoursEnabled(reactContext))
                putInt("quietHoursStart", ZenoMomentsSettings.getQuietHoursStart(reactContext))
                putInt("quietHoursEnd", ZenoMomentsSettings.getQuietHoursEnd(reactContext))
                putString("frequency", ZenoMomentsSettings.getFrequency(reactContext))
                putDouble("lastMomentTime", ZenoMomentsSettings.getLastMomentTime(reactContext).toDouble())
                putString("lastMomentType", ZenoMomentsSettings.getLastMomentType(reactContext) ?: "")
            }
            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("ERR_GET_SETTINGS", e.message)
        }
    }

    @ReactMethod
    fun updateSettings(settings: ReadableMap, promise: Promise) {
        try {
            if (settings.hasKey("enabled")) {
                ZenoMomentsSettings.setEnabled(reactContext, settings.getBoolean("enabled"))
            }
            if (settings.hasKey("floatingOverlayEnabled")) {
                ZenoMomentsSettings.setFloatingOverlayEnabled(reactContext, settings.getBoolean("floatingOverlayEnabled"))
            }
            if (settings.hasKey("language")) {
                ZenoMomentsSettings.setLanguage(reactContext, settings.getString("language") ?: "hinglish")
            }
            if (settings.hasKey("personality")) {
                ZenoMomentsSettings.setPersonality(reactContext, settings.getString("personality") ?: "funny")
            }
            if (settings.hasKey("maskAmounts")) {
                ZenoMomentsSettings.setMaskAmountsEnabled(reactContext, settings.getBoolean("maskAmounts"))
            }
            if (settings.hasKey("quietHoursEnabled")) {
                ZenoMomentsSettings.setQuietHoursEnabled(reactContext, settings.getBoolean("quietHoursEnabled"))
            }
            if (settings.hasKey("quietHoursStart")) {
                ZenoMomentsSettings.setQuietHoursStart(reactContext, settings.getInt("quietHoursStart"))
            }
            if (settings.hasKey("quietHoursEnd")) {
                ZenoMomentsSettings.setQuietHoursEnd(reactContext, settings.getInt("quietHoursEnd"))
            }
            if (settings.hasKey("frequency")) {
                ZenoMomentsSettings.setFrequency(reactContext, settings.getString("frequency") ?: "once_daily")
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERR_UPDATE_SETTINGS", e.message)
        }
    }

    @ReactMethod
    fun getPendingDeferredMoments(promise: Promise) {
        try {
            val list = StorageHelper.getDeferredMoments(reactContext)
            val array = Arguments.createArray()
            for (item in list) {
                array.pushString(item)
            }
            promise.resolve(array)
        } catch (e: Exception) {
            promise.reject("ERR_GET_DEFERRED", e.message)
        }
    }

    @ReactMethod
    fun clearDeferredMoments(promise: Promise) {
        try {
            val success = StorageHelper.clearDeferredMoments(reactContext)
            promise.resolve(success)
        } catch (e: Exception) {
            promise.reject("ERR_CLEAR_DEFERRED", e.message)
        }
    }

    @ReactMethod
    fun evaluateSubscriptionMoments(promise: Promise) {
        try {
            val triggered = ZenoMomentsEngine.evaluateSubscriptionMoments(reactContext)
            promise.resolve(triggered)
        } catch (e: Exception) {
            promise.reject("ERR_EVAL_SUBSCRIPTION_MOMENTS", e.message)
        }
    }

    @ReactMethod
    fun scheduleSubscriptionMomentCheck(promise: Promise) {
        try {
            ZenoSubscriptionMomentReceiver.schedulePeriodicEvaluation(reactContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERR_SCHEDULE_SUBSCRIPTION_MOMENTS", e.message)
        }
    }
}
