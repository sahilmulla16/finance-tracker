package com.sahilmulla.pocketflow.moments

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.view.animation.OvershootInterpolator
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.TextView

/**
 * Native Android Floating Popup using WindowManager.
 * Renders centered on the screen (Gravity.CENTER) over other apps.
 */
object ZenoOverlayManager {
    private const val TAG = "ZenoOverlayManager"

    private var activeOverlayView: View? = null
    private var activeMascotView: ImageView? = null
    private var windowManager: WindowManager? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private var autoDismissRunnable: Runnable? = null

    // Track current moment context for in-place language switching
    private var currentType: ZenoMomentType = ZenoMomentType.SPENDING_REALITY_CHECK
    private var currentAmountFormatted: String = "₹2,400"
    private var currentMerchant: String = "Shopping"
    private var currentCategory: String = "Shopping"
    private var currentCount: Int = 5
    private var currentStreakDays: Int = 2
    private var currentSubscriptionId: String? = null
    private var currentDaysUntilDue: Int? = null

    fun isOverlayShowing(): Boolean = activeOverlayView != null

    fun canDrawOverlays(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Settings.canDrawOverlays(context)
        } else {
            true
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    fun showOverlay(
        context: Context,
        type: ZenoMomentType,
        amountFormatted: String = "₹2,400",
        merchant: String = "Shopping",
        category: String = "Shopping",
        count: Int = 5,
        streakDays: Int = 2,
        subscriptionId: String? = null,
        daysUntilDue: Int? = null,
        onResult: ((Boolean) -> Unit)? = null
    ): Boolean {
        val appContext = context.applicationContext ?: context
        if (!canDrawOverlays(appContext)) {
            Log.w(TAG, "Cannot draw overlay: SYSTEM_ALERT_WINDOW permission missing")
            onResult?.invoke(false)
            return false
        }

        // Cache parameters for dynamic language switcher
        currentType = type
        currentAmountFormatted = amountFormatted
        currentMerchant = merchant
        currentCategory = category
        currentCount = count
        currentStreakDays = streakDays
        currentSubscriptionId = subscriptionId
        currentDaysUntilDue = daysUntilDue

        mainHandler.post {
            try {
                // If an overlay is already active, dismiss it first
                dismissOverlayImmediate()

                val wm = appContext.getSystemService(Context.WINDOW_SERVICE) as WindowManager
                windowManager = wm

                val dm = appContext.resources.displayMetrics
                val cardWidth = Math.min((dm.widthPixels * 0.85).toInt(), dpToPx(appContext, 336))

                val layoutType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                } else {
                    @Suppress("DEPRECATION")
                    WindowManager.LayoutParams.TYPE_PHONE
                }

                val params = WindowManager.LayoutParams(
                    cardWidth,
                    WindowManager.LayoutParams.WRAP_CONTENT,
                    layoutType,
                    WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                            WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH or
                            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                    PixelFormat.TRANSLUCENT
                ).apply {
                    // EXACT REQUIREMENT: Middle of the screen
                    gravity = Gravity.CENTER
                }

                val currentLang = ZenoMomentsSettings.getLanguage(appContext)
                val maskAmounts = ZenoMomentsSettings.isMaskAmountsEnabled(appContext)
                var currentContent = ZenoMomentsTranslations.getContent(
                    type = currentType,
                    language = currentLang,
                    amountFormatted = currentAmountFormatted,
                    merchant = currentMerchant,
                    category = currentCategory,
                    count = currentCount,
                    streakDays = currentStreakDays,
                    maskAmounts = maskAmounts,
                    daysUntilDue = currentDaysUntilDue
                )

                // Root Container (use applicationContext so background WindowManager never fails)
                val rootLayout = FrameLayout(appContext).apply {
                    isClickable = true
                    isFocusable = true
                }

                // New Zeno Redesign Card Background (Obsidian emerald glass)
                val cardLayout = LinearLayout(appContext).apply {
                    orientation = LinearLayout.VERTICAL
                    gravity = Gravity.CENTER_HORIZONTAL
                    val pHoriz = dpToPx(appContext, 18)
                    val pVert = dpToPx(appContext, 20)
                    setPadding(pHoriz, pVert, pHoriz, pVert)

                    val bgDrawable = GradientDrawable().apply {
                        setColor(Color.parseColor("#111914")) // New redesign dark emerald surface
                        cornerRadius = dpToPx(appContext, 28).toFloat()
                        setStroke((1.2f * appContext.resources.displayMetrics.density).toInt(), Color.parseColor("#338AE2BB"))
                    }
                    background = bgDrawable
                    elevation = dpToPx(appContext, 18).toFloat()
                }

                // 1. Top Header Row: Language Dropdown (Top-Left) + Spacer + Close X (Top-Right)
                // ZENO MOMENT Header logic: Language switcher on the left, dismiss on the right
                val topRow = LinearLayout(context).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    )
                }

                // Language Selector Button Pill (Top-Left per user request)
                val langButton = TextView(context).apply {
                    val label = when (currentLang) {
                        "hi" -> "🌐 हिंदी ▾"
                        "en" -> "🌐 English ▾"
                        else -> "🌐 Hinglish ▾"
                    }
                    text = label
                    setTextColor(Color.parseColor("#F5F7F3"))
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                    typeface = Typeface.DEFAULT_BOLD
                    val hp = dpToPx(context, 9)
                    val vp = dpToPx(context, 4)
                    setPadding(hp, vp, hp, vp)
                    background = GradientDrawable().apply {
                        setColor(Color.parseColor("#202320")) // Zeno surface recessed
                        cornerRadius = dpToPx(context, 14).toFloat()
                        setStroke(dpToPx(context, 1), Color.parseColor("#303431")) // Zeno divider
                    }
                }
                applyTactileTouch(langButton)
                topRow.addView(langButton)

                // Spacer pushing close button to the right
                val spacer = View(context).apply {
                    layoutParams = LinearLayout.LayoutParams(0, 1, 1f)
                }
                topRow.addView(spacer)

                // Close Button Mini Cross
                val closeBtn = TextView(context).apply {
                    text = "✕"
                    setTextColor(Color.parseColor("#A5AAA3"))
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    typeface = Typeface.DEFAULT_BOLD
                    gravity = Gravity.CENTER
                    val size = dpToPx(context, 28)
                    layoutParams = LinearLayout.LayoutParams(size, size).apply {
                        marginStart = dpToPx(context, 6)
                    }
                    background = GradientDrawable().apply {
                        setColor(Color.parseColor("#202320"))
                        cornerRadius = dpToPx(context, 14).toFloat()
                    }
                    setOnClickListener {
                        dismissOverlay()
                    }
                }
                applyTactileTouch(closeBtn)
                topRow.addView(closeBtn)

                cardLayout.addView(topRow)

                // 2. Mascot Center View (Zeno MascotGuide equivalent)
                val mascotView = ImageView(context).apply {
                    val size = dpToPx(context, 92)
                    layoutParams = LinearLayout.LayoutParams(size, size).apply {
                        topMargin = dpToPx(context, 8)
                        bottomMargin = dpToPx(context, 8)
                        gravity = Gravity.CENTER_HORIZONTAL
                    }
                    scaleType = ImageView.ScaleType.FIT_CENTER
                }
                activeMascotView = mascotView
                ZenoMascotLoader.loadMomentMascotInto(mascotView, currentType, currentContent.mascotEmotion)
                cardLayout.addView(mascotView)

                // 3. Headline Title (Bold Zeno Typography)
                val titleView = TextView(context).apply {
                    text = currentContent.title
                    setTextColor(Color.parseColor("#F5F7F3"))
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
                    typeface = Typeface.DEFAULT_BOLD
                    gravity = Gravity.CENTER
                    setLineSpacing(dpToPx(context, 2).toFloat(), 1f)
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    ).apply {
                        bottomMargin = dpToPx(context, 10)
                    }
                }
                cardLayout.addView(titleView)

                // 4. Amount & Category Pill (Signature Zeno Design)
                val amountPillLayout = LinearLayout(context).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER
                    val hp = dpToPx(context, 12)
                    val vp = dpToPx(context, 5)
                    setPadding(hp, vp, hp, vp)
                    background = GradientDrawable().apply {
                        setColor(Color.parseColor("#202320"))
                        cornerRadius = dpToPx(context, 14).toFloat()
                        setStroke(dpToPx(context, 1), Color.parseColor("#303431"))
                    }
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    ).apply {
                        bottomMargin = dpToPx(context, 16)
                    }
                }

                val amountTextView = TextView(context).apply {
                    text = currentAmountFormatted
                    setTextColor(Color.parseColor("#F5F7F3"))
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                    typeface = Typeface.DEFAULT_BOLD
                }
                amountPillLayout.addView(amountTextView)

                val pillDivider = View(context).apply {
                    val w = dpToPx(context, 1)
                    val h = dpToPx(context, 12)
                    layoutParams = LinearLayout.LayoutParams(w, h).apply {
                        marginEnd = dpToPx(context, 7)
                        marginStart = dpToPx(context, 7)
                    }
                    background = GradientDrawable().apply {
                        setColor(Color.parseColor("#303431"))
                    }
                }
                amountPillLayout.addView(pillDivider)

                val categoryTextView = TextView(context).apply {
                    text = if (currentCategory.isNotBlank()) currentCategory else currentMerchant
                    setTextColor(Color.parseColor("#3DDC97"))
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    typeface = Typeface.DEFAULT_BOLD
                }
                amountPillLayout.addView(categoryTextView)

                cardLayout.addView(amountPillLayout)

                // 5. Action Buttons Row: Dismiss + Primary CTA (Pill Buttons matching ExpenseCelebrationModal)
                val actionRow = LinearLayout(context).apply {
                    orientation = LinearLayout.HORIZONTAL
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        dpToPx(context, 46)
                    )
                }

                // Dismiss Button
                val dismissBtn = TextView(context).apply {
                    text = currentContent.dismissLabel
                    setTextColor(Color.parseColor("#A5AAA3"))
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                    typeface = Typeface.DEFAULT_BOLD
                    gravity = Gravity.CENTER
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f).apply {
                        marginEnd = dpToPx(context, 8)
                    }
                    background = GradientDrawable().apply {
                        setColor(Color.parseColor("#202320"))
                        cornerRadius = dpToPx(context, 23).toFloat() // Full pill radius
                        setStroke(dpToPx(context, 1), Color.parseColor("#303431"))
                    }
                    setOnClickListener {
                        dismissOverlay()
                    }
                }
                applyTactileTouch(dismissBtn)
                actionRow.addView(dismissBtn)

                // Primary CTA (View Budget / View Renewal / Ask Zeno AI)
                val primaryCtaBtn = TextView(appContext).apply {
                    text = "${currentContent.primaryCta} →"
                    setTextColor(Color.parseColor("#082B22")) // Contrast dark green
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                    typeface = Typeface.DEFAULT_BOLD
                    gravity = Gravity.CENTER
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1.4f)
                    background = GradientDrawable().apply {
                        setColor(Color.parseColor("#95F1C9")) // New redesign mint primary CTA
                        cornerRadius = dpToPx(appContext, 23).toFloat()
                    }
                    setOnClickListener {
                        dismissOverlay()
                        launchZenoApp(appContext)
                    }
                }
                applyTactileTouch(primaryCtaBtn)
                actionRow.addView(primaryCtaBtn)

                cardLayout.addView(actionRow)

                // Language Dropdown Popup Menu Interaction
                langButton.setOnClickListener { view ->
                    resetAutoDismissTimer() // Don't dismiss while user is selecting
                    val popup = PopupMenu(context, view)
                    popup.menu.add(0, 1, 0, "🌐 Hinglish")
                    popup.menu.add(0, 2, 1, "English")
                    popup.menu.add(0, 3, 2, "हिन्दी (Hindi)")

                    popup.setOnMenuItemClickListener { menuItem ->
                        val selectedLang = when (menuItem.itemId) {
                            2 -> "en"
                            3 -> "hi"
                            else -> "hinglish"
                        }
                        ZenoMomentsSettings.setLanguage(context, selectedLang)

                        // Update language button label
                        langButton.text = when (selectedLang) {
                            "hi" -> "🌐 हिंदी ▾"
                            "en" -> "🌐 English ▾"
                            else -> "🌐 Hinglish ▾"
                        }

                        // Re-fetch translations and update UI in place
                        currentContent = ZenoMomentsTranslations.getContent(
                            type = currentType,
                            language = selectedLang,
                            amountFormatted = currentAmountFormatted,
                            merchant = currentMerchant,
                            category = currentCategory,
                            count = currentCount,
                            streakDays = currentStreakDays,
                            maskAmounts = ZenoMomentsSettings.isMaskAmountsEnabled(context),
                            daysUntilDue = currentDaysUntilDue
                        )
                        titleView.text = currentContent.title
                        dismissBtn.text = currentContent.dismissLabel
                        primaryCtaBtn.text = "${currentContent.primaryCta} →"
                        activeMascotView = mascotView
                ZenoMascotLoader.loadMomentMascotInto(mascotView, currentType, currentContent.mascotEmotion)

                        scheduleAutoDismiss(10000) // Give user 10s to read after switching
                        true
                    }
                    popup.show()
                }

                // Add card to root
                rootLayout.addView(cardLayout, FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.WRAP_CONTENT
                ))

                // Outside touch detection to dismiss
                rootLayout.setOnTouchListener { _, event ->
                    if (event.action == MotionEvent.ACTION_OUTSIDE) {
                        dismissOverlay()
                        true
                    } else {
                        resetAutoDismissTimer()
                        false
                    }
                }

                // Attach to WindowManager
                wm.addView(rootLayout, params)
                activeOverlayView = rootLayout

                // Entrance Animation (Apple Spring Pop-in)
                cardLayout.scaleX = 0.85f
                cardLayout.scaleY = 0.85f
                cardLayout.alpha = 0f
                cardLayout.animate()
                    .scaleX(1f)
                    .scaleY(1f)
                    .alpha(1f)
                    .setDuration(260)
                    .setInterpolator(OvershootInterpolator(1.10f))
                    .start()

                // Auto Dismiss after 8.5 seconds
                scheduleAutoDismiss(8500)
                onResult?.invoke(true)
            } catch (e: Exception) {
                Log.e(TAG, "Failed to show WindowManager overlay", e)
                onResult?.invoke(false)
            }
        }
        return true
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun applyTactileTouch(view: View) {
        view.setOnTouchListener { v, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    v.animate().scaleX(0.96f).scaleY(0.96f).setDuration(70).start()
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    v.animate().scaleX(1.0f).scaleY(1.0f).setDuration(110).start()
                }
            }
            false
        }
    }

    private fun scheduleAutoDismiss(delayMs: Long) {
        resetAutoDismissTimer()
        val runnable = Runnable {
            dismissOverlay()
        }
        autoDismissRunnable = runnable
        mainHandler.postDelayed(runnable, delayMs)
    }

    private fun resetAutoDismissTimer() {
        autoDismissRunnable?.let {
            mainHandler.removeCallbacks(it)
            autoDismissRunnable = null
        }
    }

    fun dismissOverlay() {
        mainHandler.post {
            val view = activeOverlayView ?: return@post
            resetAutoDismissTimer()

            val card = (view as? FrameLayout)?.getChildAt(0)
            if (card != null) {
                card.animate()
                    .scaleX(0.88f)
                    .scaleY(0.88f)
                    .alpha(0f)
                    .setDuration(180)
                    .setInterpolator(DecelerateInterpolator())
                    .setListener(object : AnimatorListenerAdapter() {
                        override fun onAnimationEnd(animation: Animator) {
                            dismissOverlayImmediate()
                        }
                    })
                    .start()
            } else {
                dismissOverlayImmediate()
            }
        }
    }

    private fun dismissOverlayImmediate() {
        resetAutoDismissTimer()
        ZenoMascotLoader.stopAndRelease(activeMascotView)
        activeMascotView = null
        activeOverlayView?.let { v ->
            try {
                windowManager?.removeView(v)
            } catch (e: Exception) {
                Log.w(TAG, "Error removing view: ${e.message}")
            }
            activeOverlayView = null
        }
    }

    private fun getAiQueryForMoment(type: ZenoMomentType, merchant: String): String {
        return when (type) {
            ZenoMomentType.SPENDING_REALITY_CHECK -> "Where is my money going?"
            ZenoMomentType.BUDGET_WARNING,
            ZenoMomentType.BUDGET_EXCEEDED -> "How healthy is my budget?"
            ZenoMomentType.UPI_MACHINE -> "Show my recent transactions"
            ZenoMomentType.SALARY_CELEBRATION -> "How much did I save this month?"
            ZenoMomentType.SALARY_VANISHING -> "How much did I spend this month?"
            ZenoMomentType.SMALL_EXPENSE_TRAP -> "Find leaks in my spending"
            ZenoMomentType.SUBSCRIPTION_REMINDER,
            ZenoMomentType.RENEWAL_REMINDER,
            ZenoMomentType.UPCOMING_COMMITMENTS,
            ZenoMomentType.SUBSCRIPTION_SPENDING_SUMMARY -> "Show my recurring subscriptions"
            ZenoMomentType.SAVINGS_ACHIEVEMENT -> "See my savings goals"
            ZenoMomentType.NO_SPEND_CHAMPION -> "How healthy is my budget?"
            ZenoMomentType.MERCHANT_LOYALTY ->
                if (merchant.isNotBlank()) "How much did I spend at $merchant?" else "Biggest expenses"
            ZenoMomentType.MONTHLY_WRAPPED -> "Monthly summary"
            else -> "Where is my money going?"
        }
    }

    private fun launchZenoApp(context: Context) {
        try {
            val deepLinkUri = when (currentType) {
                ZenoMomentType.RENEWAL_REMINDER -> {
                    val subId = currentSubscriptionId
                    if (!subId.isNullOrBlank()) "zeno://subscriptions/$subId" else "zeno://subscriptions"
                }
                ZenoMomentType.UPCOMING_COMMITMENTS,
                ZenoMomentType.SUBSCRIPTION_SPENDING_SUMMARY -> "zeno://subscriptions"
                ZenoMomentType.BUDGET_WARNING,
                ZenoMomentType.BUDGET_EXCEEDED -> "zeno://budgets"
                else -> {
                    val query = Uri.encode(getAiQueryForMoment(currentType, currentMerchant))
                    "zeno://ai?query=$query&autoSubmit=true"
                }
            }

            val fallbackRoute = when (currentType) {
                ZenoMomentType.RENEWAL_REMINDER,
                ZenoMomentType.UPCOMING_COMMITMENTS,
                ZenoMomentType.SUBSCRIPTION_SPENDING_SUMMARY -> "/subscriptions"
                ZenoMomentType.BUDGET_WARNING,
                ZenoMomentType.BUDGET_EXCEEDED -> "/(tabs)/budgets"
                else -> "/(tabs)/ai"
            }

            // First try explicit deep link into Zeno
            val deepLinkIntent = Intent(Intent.ACTION_VIEW, Uri.parse(deepLinkUri)).apply {
                setPackage(context.packageName)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            if (deepLinkIntent.resolveActivity(context.packageManager) != null) {
                context.startActivity(deepLinkIntent)
                return
            }

            // Fallback to launch intent with route + query extras
            val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("route", fallbackRoute)
                if (fallbackRoute == "/(tabs)/ai") {
                    putExtra("query", getAiQueryForMoment(currentType, currentMerchant))
                    putExtra("autoSubmit", "true")
                }
            }
            if (launchIntent != null) {
                context.startActivity(launchIntent)
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to launch Zeno app", e)
        }
    }

    private fun dpToPx(context: Context, dp: Int): Int {
        return (dp * context.resources.displayMetrics.density).toInt()
    }
}
