package com.sahilmulla.pocketflow.moments

import android.content.Context
import android.graphics.ImageDecoder
import android.graphics.drawable.AnimatedImageDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.widget.ImageView
import com.sahilmulla.pocketflow.R
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/**
 * Loads the appropriate Zeno mascot asset (Animated WebP on API 28+ or static drawable fallback).
 */
object ZenoMascotLoader {
    private const val TAG = "ZenoMascotLoader"
    private val mainHandler = Handler(Looper.getMainLooper())

    fun getDrawableResForEmotion(emotion: String): Int {
        return when (emotion.lowercase().trim()) {
            "shocked" -> R.drawable.zeno_mascot_shocked
            "worried" -> R.drawable.zeno_mascot_worried
            "crying", "sad" -> R.drawable.zeno_mascot_sad
            "surprised" -> R.drawable.zeno_mascot_surprised
            "happy" -> R.drawable.zeno_mascot_happy
            "thinking" -> R.drawable.zeno_mascot_thinking
            "celebrating" -> R.drawable.zeno_mascot_celebrating
            "proud" -> R.drawable.zeno_mascot_proud
            "funny" -> R.drawable.zeno_mascot_funny
            "okay" -> R.drawable.zeno_mascot_okay
            "welcome" -> R.drawable.zeno_mascot_welcome
            "privacy" -> R.drawable.zeno_mascot_privacy
            else -> R.drawable.zeno_mascot_shocked
        }
    }

    private fun getAnimatedAssetForMoment(type: ZenoMomentType): String? {
        return when (type) {
            ZenoMomentType.SALARY_CELEBRATION -> "mascots/zeno-new-coin-catch.webp"
            ZenoMomentType.SAVINGS_ACHIEVEMENT -> "mascots/zeno-pet-jumping.webp"
            ZenoMomentType.SPENDING_REALITY_CHECK,
            ZenoMomentType.MONTHLY_WRAPPED -> "mascots/zeno-pet-review.webp"
            ZenoMomentType.BUDGET_EXCEEDED -> "mascots/zeno-pet-disappointed.webp"
            ZenoMomentType.RENEWAL_REMINDER,
            ZenoMomentType.UPCOMING_COMMITMENTS -> "mascots/zeno-new-wallet-card-tuck.webp"
            ZenoMomentType.SUBSCRIPTION_SPENDING_SUMMARY -> "mascots/zeno-new-receipt-stamp.webp"
            ZenoMomentType.MERCHANT_LOYALTY,
            ZenoMomentType.SMALL_EXPENSE_TRAP -> "mascots/zeno-new-magnifier-inspect.webp"
            else -> null
        }
    }

    private fun isReducedMotionEnabled(context: Context): Boolean {
        return try {
            val scale = Settings.Global.getFloat(
                context.contentResolver,
                Settings.Global.ANIMATOR_DURATION_SCALE,
                1.0f
            )
            scale == 0f
        } catch (_: Exception) {
            false
        }
    }

    fun stopAndRelease(imageView: ImageView?) {
        if (imageView == null) return
        val drawable = imageView.drawable
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && drawable is AnimatedImageDrawable) {
            try {
                drawable.stop()
                drawable.clearAnimationCallbacks()
            } catch (_: Exception) {
            }
        }
        imageView.setImageDrawable(null)
    }

    fun loadMomentMascotInto(
        imageView: ImageView,
        type: ZenoMomentType,
        emotion: String
    ) {
        val context = imageView.context.applicationContext
        val animatedAsset = getAnimatedAssetForMoment(type)

        // Set static drawable immediately so there is never a blank frame while decoding
        loadMascotInto(imageView, emotion, preferAnimated = false)

        if (
            animatedAsset != null &&
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
            !isReducedMotionEnabled(context)
        ) {
            imageView.tag = animatedAsset
            CoroutineScope(Dispatchers.IO).launch {
                try {
                    val source = ImageDecoder.createSource(context.assets, animatedAsset)
                    val decoded = ImageDecoder.decodeDrawable(source)
                    mainHandler.post {
                        if (imageView.tag == animatedAsset && imageView.isAttachedToWindow) {
                            stopAndRelease(imageView)
                            imageView.setImageDrawable(decoded)
                            if (decoded is AnimatedImageDrawable) {
                                decoded.start()
                            }
                        } else if (decoded is AnimatedImageDrawable) {
                            decoded.stop()
                            decoded.clearAnimationCallbacks()
                        }
                    }
                } catch (e: Exception) {
                    Log.w(TAG, "Animated WebP decode fallback to static ($animatedAsset): ${e.message}")
                }
            }
        }
    }

    fun loadMascotInto(
        imageView: ImageView,
        emotion: String,
        preferAnimated: Boolean = false
    ) {
        val context = imageView.context

        // Static drawable load
        val resId = getDrawableResForEmotion(emotion)
        try {
            imageView.setImageResource(resId)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to set resource $resId for emotion $emotion", e)
            try {
                val assetName = when (emotion.lowercase().trim()) {
                    "shocked" -> "mascots/No-Money.webp"
                    "worried" -> "mascots/Sad.webp"
                    "crying", "sad" -> "mascots/Sad.webp"
                    "surprised" -> "mascots/income-popup.webp"
                    "happy" -> "mascots/jumping.webp"
                    "thinking" -> "mascots/Thinking.webp"
                    "celebrating" -> "mascots/work-completed.webp"
                    "proud" -> "mascots/Checklist.webp"
                    "funny" -> "mascots/Hii.webp"
                    "welcome" -> "mascots/Welcome.webp"
                    "privacy" -> "mascots/privacy-vault.webp"
                    else -> "mascots/Idle.webp"
                }
                context.assets.open(assetName).use { stream ->
                    val drawable = Drawable.createFromStream(stream, null)
                    imageView.setImageDrawable(drawable)
                }
            } catch (assetEx: Exception) {
                Log.e(TAG, "Failed fallback asset load", assetEx)
            }
        }
    }
}
