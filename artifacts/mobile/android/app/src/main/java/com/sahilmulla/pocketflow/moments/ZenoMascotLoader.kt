package com.sahilmulla.pocketflow.moments

import android.content.Context
import android.graphics.ImageDecoder
import android.graphics.drawable.AnimatedImageDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import android.util.Log
import android.widget.ImageView
import com.sahilmulla.pocketflow.R
import java.io.InputStream

/**
 * Loads the appropriate Zeno mascot asset (WebP / PNG / Animated GIF) based on emotion.
 */
object ZenoMascotLoader {
    private const val TAG = "ZenoMascotLoader"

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

    fun loadMascotInto(
        imageView: ImageView,
        emotion: String,
        preferAnimated: Boolean = false
    ) {
        val context = imageView.context

        // If animated is requested and supported (API 28+)
        if (preferAnimated && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                val assetSource = ImageDecoder.createSource(context.assets, "mascots/spending-insights.gif")
                val drawable = ImageDecoder.decodeDrawable(assetSource)
                imageView.setImageDrawable(drawable)
                if (drawable is AnimatedImageDrawable) {
                    drawable.start()
                }
                return
            } catch (e: Exception) {
                Log.w(TAG, "Animated mascot load fallback to static: ${e.message}")
            }
        }

        // Static drawable load
        val resId = getDrawableResForEmotion(emotion)
        try {
            imageView.setImageResource(resId)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to set resource $resId for emotion $emotion", e)
            // Fallback to loading from assets directly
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
