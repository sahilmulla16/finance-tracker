package com.sahilmulla.pocketflow.moments

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/**
 * Background AlarmManager receiver that evaluates Smart Renewals Zeno Moments
 * even when the main React Native application is closed.
 */
class ZenoSubscriptionMomentReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action
        if (action == Intent.ACTION_BOOT_COMPLETED) {
            schedulePeriodicEvaluation(context)
        }

        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                ZenoMomentsEngine.evaluateSubscriptionMoments(context.applicationContext)
            } catch (e: Exception) {
                Log.e(TAG, "Background subscription moment evaluation failed", e)
            } finally {
                pendingResult.finish()
            }
        }
    }

    companion object {
        private const val TAG = "ZenoSubMomentReceiver"
        const val ACTION_EVALUATE = "com.sahilmulla.pocketflow.ACTION_EVALUATE_SUBSCRIPTION_MOMENTS"
        private const val REQUEST_CODE = 9412

        fun schedulePeriodicEvaluation(context: Context) {
            try {
                val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
                val intent = Intent(context, ZenoSubscriptionMomentReceiver::class.java).apply {
                    action = ACTION_EVALUATE
                }
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                    (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)
                val pendingIntent = PendingIntent.getBroadcast(context, REQUEST_CODE, intent, flags)

                val firstTriggerAt = System.currentTimeMillis() + 15 * 60 * 1000L
                alarmManager.setInexactRepeating(
                    AlarmManager.RTC_WAKEUP,
                    firstTriggerAt,
                    AlarmManager.INTERVAL_HALF_DAY,
                    pendingIntent
                )
            } catch (e: Exception) {
                Log.e(TAG, "Failed to schedule periodic subscription moment alarm", e)
            }
        }
    }
}
