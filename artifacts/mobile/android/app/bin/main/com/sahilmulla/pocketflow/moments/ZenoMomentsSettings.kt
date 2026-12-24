package com.sahilmulla.pocketflow.moments

import android.content.Context
import android.content.SharedPreferences
import java.util.Calendar

/**
 * Manages user preferences, cooldowns, and quiet hours for Zeno Moments.
 */
object ZenoMomentsSettings {
    private const val PREFS_NAME = "zeno_moments_prefs"

    private const val KEY_ENABLED = "moments_enabled"
    private const val KEY_FLOATING_OVERLAY_ENABLED = "floating_overlay_enabled"
    private const val KEY_LANGUAGE = "moments_language"
    private const val KEY_PERSONALITY = "moments_personality"
    private const val KEY_MASK_AMOUNTS = "mask_amounts"
    private const val KEY_QUIET_HOURS_ENABLED = "quiet_hours_enabled"
    private const val KEY_QUIET_HOURS_START = "quiet_hours_start"
    private const val KEY_QUIET_HOURS_END = "quiet_hours_end"
    private const val KEY_FREQUENCY = "moments_frequency"
    private const val KEY_LAST_MOMENT_TIME = "last_moment_time"
    private const val KEY_LAST_MOMENT_TYPE = "last_moment_type"
    private const val KEY_SHOWN_TXN_IDS = "shown_txn_ids"
    private const val KEY_SHOWN_SUB_MOMENT_KEYS = "shown_sub_moment_keys"

    private fun getPrefs(context: Context): SharedPreferences {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    fun isEnabled(context: Context): Boolean =
        getPrefs(context).getBoolean(KEY_ENABLED, true)

    fun setEnabled(context: Context, enabled: Boolean) {
        getPrefs(context).edit().putBoolean(KEY_ENABLED, enabled).apply()
    }

    fun isFloatingOverlayEnabled(context: Context): Boolean =
        getPrefs(context).getBoolean(KEY_FLOATING_OVERLAY_ENABLED, true)

    fun setFloatingOverlayEnabled(context: Context, enabled: Boolean) {
        getPrefs(context).edit().putBoolean(KEY_FLOATING_OVERLAY_ENABLED, enabled).apply()
    }

    fun getLanguage(context: Context): String =
        getPrefs(context).getString(KEY_LANGUAGE, "hinglish") ?: "hinglish"

    fun setLanguage(context: Context, language: String) {
        val clean = when (language.lowercase().trim()) {
            "hi", "hindi" -> "hi"
            "en", "english" -> "en"
            else -> "hinglish"
        }
        getPrefs(context).edit().putString(KEY_LANGUAGE, clean).apply()
    }

    fun getPersonality(context: Context): String =
        getPrefs(context).getString(KEY_PERSONALITY, "funny") ?: "funny"

    fun setPersonality(context: Context, personality: String) {
        getPrefs(context).edit().putString(KEY_PERSONALITY, personality).apply()
    }

    fun isMaskAmountsEnabled(context: Context): Boolean =
        getPrefs(context).getBoolean(KEY_MASK_AMOUNTS, false)

    fun setMaskAmountsEnabled(context: Context, mask: Boolean) {
        getPrefs(context).edit().putBoolean(KEY_MASK_AMOUNTS, mask).apply()
    }

    fun isQuietHoursEnabled(context: Context): Boolean =
        getPrefs(context).getBoolean(KEY_QUIET_HOURS_ENABLED, true)

    fun setQuietHoursEnabled(context: Context, enabled: Boolean) {
        getPrefs(context).edit().putBoolean(KEY_QUIET_HOURS_ENABLED, enabled).apply()
    }

    fun getQuietHoursStart(context: Context): Int =
        getPrefs(context).getInt(KEY_QUIET_HOURS_START, 22) // 10 PM

    fun setQuietHoursStart(context: Context, hour: Int) {
        getPrefs(context).edit().putInt(KEY_QUIET_HOURS_START, hour.coerceIn(0, 23)).apply()
    }

    fun getQuietHoursEnd(context: Context): Int =
        getPrefs(context).getInt(KEY_QUIET_HOURS_END, 8) // 8 AM

    fun setQuietHoursEnd(context: Context, hour: Int) {
        getPrefs(context).edit().putInt(KEY_QUIET_HOURS_END, hour.coerceIn(0, 23)).apply()
    }

    fun getFrequency(context: Context): String =
        getPrefs(context).getString(KEY_FREQUENCY, "once_daily") ?: "once_daily"

    fun setFrequency(context: Context, frequency: String) {
        getPrefs(context).edit().putString(KEY_FREQUENCY, frequency).apply()
    }

    fun getLastMomentTime(context: Context): Long =
        getPrefs(context).getLong(KEY_LAST_MOMENT_TIME, 0L)

    fun getLastMomentType(context: Context): String? =
        getPrefs(context).getString(KEY_LAST_MOMENT_TYPE, null)

    fun isInQuietHours(context: Context, calendar: Calendar = Calendar.getInstance()): Boolean {
        if (!isQuietHoursEnabled(context)) return false
        val startHour = getQuietHoursStart(context)
        val endHour = getQuietHoursEnd(context)
        val currentHour = calendar.get(Calendar.HOUR_OF_DAY)

        return if (startHour > endHour) {
            // Crosses midnight, e.g., 22:00 to 08:00
            currentHour >= startHour || currentHour < endHour
        } else {
            currentHour in startHour until endHour
        }
    }

    fun isCooldownActive(context: Context, nowMs: Long = System.currentTimeMillis()): Boolean {
        val freq = getFrequency(context)
        val cooldownDurationMs = when (freq) {
            "every_event" -> 0L
            "twice_daily" -> 12 * 60 * 60 * 1000L
            else -> 24 * 60 * 60 * 1000L // default once_daily = 24h
        }
        if (cooldownDurationMs <= 0L) return false

        val lastTime = getLastMomentTime(context)
        return (nowMs - lastTime) < cooldownDurationMs
    }

    fun isTxnAlreadyHandled(context: Context, txnId: String?): Boolean {
        if (txnId.isNullOrBlank()) return false
        val set = getPrefs(context).getStringSet(KEY_SHOWN_TXN_IDS, emptySet()) ?: emptySet()
        return set.contains(txnId)
    }

    fun recordMomentShown(context: Context, type: ZenoMomentType, txnId: String?) {
        val prefs = getPrefs(context)
        val editor = prefs.edit()
        editor.putLong(KEY_LAST_MOMENT_TIME, System.currentTimeMillis())
        editor.putString(KEY_LAST_MOMENT_TYPE, type.key)

        if (!txnId.isNullOrBlank()) {
            val currentSet = prefs.getStringSet(KEY_SHOWN_TXN_IDS, emptySet()) ?: emptySet()
            val newSet = currentSet.toMutableSet()
            newSet.add(txnId)
            // Limit set size to last 100 txn ids to prevent unbounded growth
            if (newSet.size > 100) {
                val trimmed = newSet.toList().takeLast(80).toSet()
                editor.putStringSet(KEY_SHOWN_TXN_IDS, trimmed)
            } else {
                editor.putStringSet(KEY_SHOWN_TXN_IDS, newSet)
            }
        }
        editor.apply()
    }

    fun resetCooldown(context: Context) {
        getPrefs(context).edit().putLong(KEY_LAST_MOMENT_TIME, 0L).apply()
    }

    fun isSubscriptionMomentShown(context: Context, dedupKey: String?): Boolean {
        if (dedupKey.isNullOrBlank()) return false
        val set = getPrefs(context).getStringSet(KEY_SHOWN_SUB_MOMENT_KEYS, emptySet()) ?: emptySet()
        return set.contains(dedupKey)
    }

    fun recordSubscriptionMomentShown(context: Context, type: ZenoMomentType, dedupKey: String?) {
        val prefs = getPrefs(context)
        val editor = prefs.edit()
        editor.putLong(KEY_LAST_MOMENT_TIME, System.currentTimeMillis())
        editor.putString(KEY_LAST_MOMENT_TYPE, type.key)
        if (!dedupKey.isNullOrBlank()) {
            val currentSet = prefs.getStringSet(KEY_SHOWN_SUB_MOMENT_KEYS, emptySet()) ?: emptySet()
            val newSet = currentSet.toMutableSet()
            newSet.add(dedupKey)
            if (newSet.size > 150) {
                editor.putStringSet(KEY_SHOWN_SUB_MOMENT_KEYS, newSet.toList().takeLast(120).toSet())
            } else {
                editor.putStringSet(KEY_SHOWN_SUB_MOMENT_KEYS, newSet)
            }
        }
        editor.apply()
    }
}
