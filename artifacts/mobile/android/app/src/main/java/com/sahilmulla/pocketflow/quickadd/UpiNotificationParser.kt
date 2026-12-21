package com.sahilmulla.pocketflow.quickadd

import java.util.regex.Pattern

data class UpiPaymentInfo(
    val amount: Double,
    val merchant: String,
    val reference: String?,
    val timestamp: Long,
    val packageName: String,
    val bankName: String? = null,
    val accountSuffix: String? = null,
    val cardLast4: String? = null,
    val direction: String = "EXPENSE", // "EXPENSE", "INCOME", "REFUND", "TRANSFER"
    val dateText: String? = null,
    val status: String = "POSTED",
    val availableBalance: Double? = null,
    val toBankName: String? = null,
    val toAccountSuffix: String? = null
)

object UpiNotificationParser {

    // Supported UPI, Payment, App Store, and Banking applications
    val SUPPORTED_PACKAGES = setOf(
        "com.google.android.apps.nbu.paisa.user", // Google Pay (India)
        "com.google.android.apps.walletnfcrel",  // Google Wallet / Pay
        "com.android.vending",                   // Google Play Store
        "com.phonepe.app",                       // PhonePe
        "net.one97.paytm",                       // Paytm
        "in.org.npci.upiapp",                    // BHIM
        "com.dreamplug.androidapp",              // CRED
        "in.amazon.mShop.android.shopping",      // Amazon Pay (India)
        "com.amazon.mShop.android.shopping",     // Amazon Pay (Global)
        "com.navi.finance",                      // Navi UPI
        "money.super",                           // Super.money
        "com.fampay.in",                         // FamPay
        "com.snapwork.hdfc",                     // HDFC Bank Mobile
        "com.csam.icici.bank.imobile",           // ICICI iMobile
        "com.sbi.lotusintouch",                  // SBI Yono
        "com.sbi.upi",                           // SBI BHIM Pay
        "com.axis.mobile",                       // Axis Mobile
        "com.axis.open",                         // Axis Open
        "com.msf.kbank.mobile",                  // Kotak Mobile
        "com.kotak.kotakbank",                   // Kotak 811
        "com.bankofbaroda.mconnect",             // bob World
        "com.canarabank.mobility",               // Canara ai1
        "com.pnb.one",                           // PNB One
        "com.indusind.indusmobile",              // IndusMobile
        "com.fedmobile",                         // FedMobile
        "com.infrasofttech.uboi",                // Union Bank of India (Vyom)
        "com.boimobile",                         // Bank of India
        "com.infrasoft.indianbank",              // Indian Bank IndOASIS
        "com.yesbank",                           // YES Bank iris
        "com.idfcfirstbank.optimus",             // IDFC FIRST Bank
        "com.myairtelapp",                       // Airtel Payments Bank
        "com.jio.myjio",                         // Jio Payments Bank
        "com.mobikwik_new",                      // MobiKwik
        "money.jupiter",                         // Jupiter
        "money.fi"                               // Fi Money
    )

    // Supported SMS notification applications (Google Messages, Samsung Messages, OEM MMS apps)
    val SUPPORTED_SMS_PACKAGES = setOf(
        "com.google.android.apps.messaging", // Google Messages / Android Messages
        "com.samsung.android.messaging",    // Samsung Messages
        "com.android.mms",                  // AOSP / Xiaomi MIUI MMS
        "com.xiaomi.mms",                   // Xiaomi Messages
        "com.oneplus.mms",                  // OnePlus Messages
        "com.coloros.mms",                  // ColorOS Messages
        "com.oppo.mms",                     // OPPO Messages
        "com.vivo.mms",                     // Vivo Messages
        "com.nothing.mms",                  // Nothing OS Messages
        "com.microsoft.android.smsorganizer",// Microsoft SMS Organizer
        "com.truecaller"                    // Truecaller
    )

    // Rejection keywords: Failed / Cancelled / Declined
    val FAILED_PATTERNS = listOf(
        Pattern.compile("\\b(failed|decline|declined|unsuccessful|cancelled|canceled|timed?\\s*out|payment\\s+declined|txn\\s+declined|transaction\\s+declined|expired|not\\s+permitted|insufficient\\s+funds?)\\b", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(?:payment\\s+of\\s+.*?failed|failed\\s+payment|could\\s+not\\s+be\\s+processed|has\\s+not\\s+been\\s+debited|not\\s+debited|not\\s+credited)\\b", Pattern.CASE_INSENSITIVE)
    )

    // Rejection keywords: Pending / Processing (no completed financial movement yet)
    val PENDING_PATTERNS = listOf(
        Pattern.compile("\\b(?:payment\\s+(?:is\\s+)?pending|transaction\\s+(?:is\\s+)?pending|pending\\s+with\\s+bank|processing|under\\s+processing|in-process|initiated|under\\s+review|auth\\s+hold|hold\\s+placed)\\b", Pattern.CASE_INSENSITIVE)
    )

    // Rejection keywords: Collect requests / Reminders / Pre-debit alerts
    val REQUEST_PATTERNS = listOf(
        Pattern.compile("\\b(collect\\s+request|payment\\s+requested|money\\s+requested|request\\s+from|mandate\\s+created|reminder\\s*:|reminder\\b|pre[- ]?debit\\s+(?:alert|notice|notification)|autopay\\s+reminder|will\\s+be\\s+debited\\s+on|scheduled\\s+to\\s+be\\s+debited|mandate\\s+autopay\\s+scheduled)\\b", Pattern.CASE_INSENSITIVE)
    )

    // Rejection keywords: Promotional, Conditional & Marketing offers (Configurable rule-based exclusion layer)
    val PROMOTIONAL_PATTERNS = listOf(
        // Up to / Upto amounts
        Pattern.compile("\\b(?:get|earn|win|enjoy|grab|avail|claim|receive|stand\\s+to\\s+win)?\\s*(?:up\\s*to|upto)\\s*(?:rs\\.?|inr|₹)?\\s*[\\d,]+", Pattern.CASE_INSENSITIVE),
        // Earn/Get/Win/Claim/Avail cashback or rewards
        Pattern.compile("\\b(?:earn|get|win|grab|avail|claim|enjoy|eligible\\s+for|chance\\s+to\\s+win|could\\s+earn|can\\s+earn)\\s+(?:a\\s+)?(?:flat\\s+)?(?:assured\\s+)?(?:extra\\s+)?(?:instant\\s+)?(?:upto\\s+|up\\s*to\\s+)?(?:rs\\.?|inr|₹)?\\s*[\\d,]*\\s*(?:cashback|rewards?|scratch\\s*card|voucher|discount|coupon|points?)\\b", Pattern.CASE_INSENSITIVE),
        // Cashback / reward / voucher offers
        Pattern.compile("\\b(?:cashback|rewards?|voucher|scratch\\s*card|bonus)\\s+(?:offer|upto|up\\s*to|worth|of\\s+upto|of\\s+up\\s*to|alert)\\b", Pattern.CASE_INSENSITIVE),
        // Refer and earn / referral rewards
        Pattern.compile("\\b(?:refer\\s+and\\s+earn|refer\\s+(?:a\\s+)?friend|for\\s+(?:every|each)\\s+referral|referral\\s+(?:reward|bonus|earning|cashback)|invite\\s+(?:friends?|and\\s+earn))\\b", Pattern.CASE_INSENSITIVE),
        // Win / Claim rewards
        Pattern.compile("\\b(?:win\\s+rewards?|claim\\s+your\\s+reward|claim\\s+(?:now|your|cashback|voucher|bonus)|win\\s+(?:cashback|rewards?|scratch\\s*card|bumper|prizes?)|unlock\\s+rewards?)\\b", Pattern.CASE_INSENSITIVE),
        // Special / Limited-time offers
        Pattern.compile("\\b(?:special\\s+offer|limited[- ]time\\s+offer|festive\\s+offer|exclusive\\s+offer|mega\\s+offer|bumper\\s+offer|promotional\\s+offer)\\b", Pattern.CASE_INSENSITIVE),
        // Avail / Eligible for cashback
        Pattern.compile("\\b(?:avail\\s+cashback|eligible\\s+for\\s+(?:cashback|reward|offer|loan)|you\\s+could\\s+earn|you\\s+can\\s+earn|stand\\s+a\\s+chance)\\b", Pattern.CASE_INSENSITIVE),
        // Rewards / Cashback worth
        Pattern.compile("\\b(?:rewards?|cashback|voucher|gift\\s+card|coupons?|prizes?|bonus)\\s+worth\\s+(?:rs\\.?|inr|₹)?\\s*[\\d,]+", Pattern.CASE_INSENSITIVE),
        // Conditional triggers: next / first transaction or order
        Pattern.compile("\\b(?:on\\s+(?:your\\s+)?(?:next|first)\\s+(?:transaction|order|recharge|payment|purchase|bill|transfer))\\b", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(?:on\\s+orders?\\s+(?:above|of|worth)|on\\s+minimum\\s+(?:spend|order|transaction|recharge|payment)\\s+of)\\b", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(?:use\\s+code|promo\\s+code|coupon\\s+code|apply\\s+coupon)\\b", Pattern.CASE_INSENSITIVE),
        // Loans / Pre-approved marketing
        Pattern.compile("\\b(?:apply\\s+now|pre[- ]approved|personal\\s+loan|instant\\s+loan|credit\\s+limit\\s+increase|low\\s+emi|interest\\s+rate|zero\\s+processing\\s+fee|congratulations!\\s*you\\s+are\\s+eligible)\\b", Pattern.CASE_INSENSITIVE)
    )

    // Rejection keywords: Non-transaction informational notices (limit notices, bill due reminders without debit/credit)
    val INFORMATIONAL_PATTERNS = listOf(
        Pattern.compile("\\b(?:daily\\s+(?:upi\\s+)?(?:transfer\\s+)?limit|transfer\\s+limit|credit\\s+limit\\s+is|available\\s+limit|card\\s+limit)\\b", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(?:bill\\s+(?:generated|due|statement)|due\\s+date|due\\s+on|minimum\\s+amount\\s+due|statement\\s+generated)\\b", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(?:pay\\s+(?:rs\\.?|inr|₹)?\\s*[\\d,]+\\s+(?:before|by|due)|due\\s+amount|bill\\s+amount)\\b", Pattern.CASE_INSENSITIVE)
    )

    // Rejection keywords: Authentication / OTP messages
    val OTP_PATTERNS = listOf(
        Pattern.compile("\\b(?:is\\s+(?:your\\s+)?otp|otp\\s+(?:for|is)|use\\s+otp|enter\\s+otp|otp\\s*[:#-]?\\s*\\d+|your\\s+otp\\s+for|verification\\s+code|login\\s+code|one\\s*time\\s*password)\\b", Pattern.CASE_INSENSITIVE)
    )

    // Refund / Reversal / Cashback keywords
    private val REFUND_PATTERNS = listOf(
        Pattern.compile("\\b(?:refund(?:ed)?|cashback|reversal|reversed|credited\\s+back|returned|credited\\s+as\\s+refund|money\\s+refunded)\\b", Pattern.CASE_INSENSITIVE)
    )

    // Transfer between own accounts keywords (strict: never match payments to individuals)
    private val TRANSFER_PATTERNS = listOf(
        Pattern.compile("\\b(?:transfer(?:red)?\\s+(?:from\\s+([A-Za-z0-9\\s&.-]+?)\\s+to\\s+([A-Za-z0-9\\s&.-]+?)|to\\s+own\\s+a/?c|between\\s+accounts))", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(?:self\\s+transfer|own\\s+a/?c\\s+transfer|transfer\\s+to\\s+own\\s+account|transferred\\s+to\\s+own\\s+account)\\b", Pattern.CASE_INSENSITIVE)
    )

    // Incoming credit keywords (used when not a refund or debit)
    private val CREDIT_PATTERNS = listOf(
        Pattern.compile("\\b(?:credited\\s+(?:to|with|in|by|for)|has\\s+been\\s+credited|is\\s+credited|credited|amount\\s+credited|money\\s+received|payment\\s+received|amount\\s+received|funds?\\s+received|received\\s+(?:rs\\.?|inr|₹)|(?:rs\\.?|inr|₹)?\\s*[\\d,.]+\\s+received|received\\s+in|received\\s+into|received\\s+from|you(?:'ve|\\s+have)?\\s+received|deposited\\s+(?:in|into|to)|deposited|salary\\s+credited|salary|added\\s+to\\s+(?:your\\s+)?(?:account|wallet)|sent\\s+you|sent\\s+to\\s+you|sent\\s+by|transfer\\s+from|by\\s+transfer\\s+from|inward\\s+transfer)\\b", Pattern.CASE_INSENSITIVE)
    )

    // Confirmation of outgoing debit
    private val DEBIT_PATTERNS = listOf(
        Pattern.compile("\\b(debited\\s+by|debited\\s+for|debited\\s+with|debited\\s+from|debited|has\\s+been\\s+debited|is\\s+debited|a/c\\s+.*debited|acct?\\s+.*debited|account\\s+.*debited|paid|spent|sent\\s+to|sent\\s+(?:rs\\.?|inr|₹)?\\s*[\\d,]+.*?\\bto\\b|transferred\\s+to|transfer\\s+to|payment\\s+of|purchase|purchased|order\\s+of|order\\s+successful|was\\s+successful|UPI\\s+payment\\s+to|withdrawn|withdrew|charged|billed|deducted)\\b", Pattern.CASE_INSENSITIVE)
    )

    // Available balance extraction: e.g. "Avail Bal: Rs 15,400.50", "Avl Bal Rs 25,000", "Available balance in A/c ... is Rs 15,400"
    private val BALANCE_PATTERNS = listOf(
        Pattern.compile("\\b(?:bal(?:ance)?|avl(?:\\.?)?\\s*bal(?:ance)?|avail(?:able)?\\s*bal(?:ance)?)\\s*(?:is|:)?\\s*(?:rs\\.?|inr|₹)?\\s*([\\d,]+(?:\\.\\d{1,2})?)", Pattern.CASE_INSENSITIVE),
        Pattern.compile("(?:avail(?:able)?|avl\\.?)?\\s*balance\\s+(?:in\\s+a/?c\\s+[^\\s]+\\s+)?is\\s*(?:rs\\.?|inr|₹)?\\s*([\\d,]+(?:\\.\\d{1,2})?)", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(?:total\\s+bal(?:ance)?)\\s*(?:is|:)?\\s*(?:rs\\.?|inr|₹)?\\s*([\\d,]+(?:\\.\\d{1,2})?)", Pattern.CASE_INSENSITIVE)
    )

    // Amount extraction: e.g. "Rs. 1.00", "Rs 1,250", "₹1,200.50", "INR 350", "debited by Rs. 1.00", "debited by 500"
    private val AMOUNT_PATTERNS = listOf(
        Pattern.compile("(?:rs\\.?|inr|₹)\\s*([\\d,]+(?:\\.\\d{1,2})?)(?:\\s*\\/\\-)?", Pattern.CASE_INSENSITIVE),
        Pattern.compile("([\\d,]+(?:\\.\\d{1,2})?)\\s*(?:rs\\.?|inr|₹)(?:\\s*\\/\\-)?", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(?:debited|paid|spent|sent|transferred)(?:\\s+(?:by|for|with|of))?\\s*(?:rs\\.?|inr|₹)?\\s*([\\d,]+(?:\\.\\d{1,2})?)", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(?:order\\s+of|payment\\s+of)\\s*(?:rs\\.?|inr|₹)?\\s*([\\d,]+(?:\\.\\d{1,2})?)", Pattern.CASE_INSENSITIVE)
    )

    // Stop words that terminate merchant/recipient extraction
    private const val STOP_WORDS = "rrn|ref|no\\.?|reference|upi|on|dated|dt\\.?|via|using|through|towards|from|at|with|txn|txnid|txn#|transaction|bal|avl\\.?|avail\\.?|available|balance|limit|call|help|if\\s+not|not\\s+you|forward|toll\\s*free|-bank|-sbi|-hdfc|-icici|-axis|-kotak|bank\\s+of|was\\s+successful|is\\s+successful|successful|completed|using\\s+upi|using\\s+bank|debited|credited|\\.|\\n|\\$|;|-"

    // Terminal boundary for merchant names: stop words, parentheses, or period+space
    private const val MERCHANT_BOUNDARY = "(?:[(.,;]?\\s+(?:$STOP_WORDS)|\\s*\\(|\\.\\s+|[.,;]?$)"

    // Merchant / Recipient extraction patterns (ordered by specificity)
    private val MERCHANT_PATTERNS = listOf(
        // 1. Bank of Maharashtra & UPI explicit: "for UPI payment to RAEESA MULLA on..."
        Pattern.compile("\\b(?:for\\s+)?UPI\\s+payment\\s+to\\s+([A-Za-z0-9\\s&'@._-]{2,40}?)$MERCHANT_BOUNDARY", Pattern.CASE_INSENSITIVE),
        // 2. Beneficiary / Info tag / Bank slash path: "Beneficiary: AMAZON", "Info: UPI/Apollo Pharmacy", "towards UPI/P2M/Zepto/HDFC"
        Pattern.compile("\\bbeneficiary\\s*[:#-]?\\s*([A-Za-z0-9\\s&'@._-]{2,40}?)$MERCHANT_BOUNDARY", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(?:Info\\s*:\\s*|(?:towards|for)\\s+)?UPI[-/](?:P2M[-/]|P2P[-/])?([A-Za-z0-9\\s&'@._-]{2,30}?)(?:[-/][A-Za-z0-9@._-]+)*$MERCHANT_BOUNDARY", Pattern.CASE_INSENSITIVE),
        // 3. Paid to / sent to / transfer to / credited to
        Pattern.compile("\\b(?:paid\\s+to|sent\\s+to|transfer(?:red)?\\s+to|by\\s+transfer\\s+to|credited\\s+to)\\s+([A-Za-z0-9\\s&'@._-]{2,40}?)$MERCHANT_BOUNDARY", Pattern.CASE_INSENSITIVE),
        // 4. "for UPI to CHAI POINT" or "towards UPI to SWIGGY"
        Pattern.compile("\\b(?:for|towards)\\s+UPI\\s+(?:payment\\s+)?to\\s+([A-Za-z0-9\\s&'@._-]{2,40}?)$MERCHANT_BOUNDARY", Pattern.CASE_INSENSITIVE),
        // 5. "at <Merchant>"
        Pattern.compile("\\b(?:at|in)\\s+([A-Za-z0-9\\s&'@._-]{2,40}?)$MERCHANT_BOUNDARY", Pattern.CASE_INSENSITIVE),
        // 6. "to VPA <handle>" or generic "to <Merchant>"
        Pattern.compile("\\bto\\s+(?:VPA\\s+)?([A-Za-z0-9\\s&'@._-]{2,40}?)$MERCHANT_BOUNDARY", Pattern.CASE_INSENSITIVE)
    )

    // Reference ID extraction: e.g. RRN: 628547285912, UTR: 432109876543, or UPI transaction ID: 412345678901
    private val REF_PATTERNS = listOf(
        Pattern.compile("(?:UPI\\s*(?:transaction\\s*id|txn\\s*id|ref\\s*no|reference|ref|rrn|id)|txn\\s*#|ref\\s*(?:no\\.?)?|rrn|utr)\\s*[:#-]?\\s*([A-Za-z0-9]{8,18})", Pattern.CASE_INSENSITIVE)
    )

    // Strict Card suffix extraction: e.g. "card ending 3458", "Credit Card ending 3458", "Debit Card XX3458", "Card No. XXXX XXXX XXXX 3458"
    private val CARD_SUFFIX_PATTERNS = listOf(
        Pattern.compile("\\b(?:credit\\s+card|debit\\s+card|card)\\s*(?:no\\.?)?\\s*(?:ending\\s+(?:with|in)?\\s*)?[x*#\\s.]*([0-9]{3,6})\\b", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(?:credit\\s+card|debit\\s+card|card)\\s+[x*#]{2,}([0-9]{3,6})\\b", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(?:spent\\s+on|charged\\s+to|used)\\s+(?:your\\s+)?card\\s*(?:ending\\s+(?:with|in)?\\s*)?[x*#\\s.]*([0-9]{3,6})\\b", Pattern.CASE_INSENSITIVE)
    )

    // Account suffix extraction: e.g. "A/c X8572", "account **1234", "a/c no. XXXXXXXX1234", "ending 1234", "XX4321"
    private val ACCOUNT_SUFFIX_PATTERNS = listOf(
        Pattern.compile("\\b(?:a/c(?:\\s+no\\.?)?|acct?(?:\\s+no\\.?)?|account(?:\\s+no\\.?)?)\\s*(?:ending\\s+(?:with|in)?\\s*)?[x*#\\s.]*([0-9]{3,6})\\b", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(?:ending\\s+(?:with|in)?\\s*)[x*#\\s.]*([0-9]{3,6})\\b", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b[x*#]{2,}([0-9]{3,6})\\b", Pattern.CASE_INSENSITIVE)
    )

    // Bank signature / text patterns: e.g. "-Bank of Maharashtra", "- HDFC Bank", "-SBI", "Axis Bank A/c"
    private val BANK_SIGNATURE_PATTERNS = listOf(
        Pattern.compile("-\\s*(Bank of [A-Za-z]+|[A-Za-z]+(?:\\s+FIRST)?\\s+Bank|State Bank of India|SBI|HDFC|ICICI|Axis|Kotak|PNB|BOB|Canara|Union Bank|IndusInd|Federal Bank|IDFC|Yes Bank)\\b", Pattern.CASE_INSENSITIVE),
        Pattern.compile("\\b(Bank of Maharashtra|State Bank of India|HDFC Bank|ICICI Bank|Axis Bank|Kotak Mahindra Bank|Kotak Bank|Kotak card|Kotak|Punjab National Bank|Bank of Baroda|Canara Bank|Union Bank of India|IDFC FIRST Bank|IndusInd Bank|Federal Bank|Yes Bank)\\b", Pattern.CASE_INSENSITIVE)
    )

    // Date extraction: e.g. "11-Oct-26", "11-10-2026", "11/10/26"
    private val DATE_PATTERNS = listOf(
        Pattern.compile("\\b(?:on\\s+|dated\\s+|dt\\.?\\s*)?(\\d{1,2}[-/](?:[A-Za-z]{3}|\\d{1,2})[-/]\\d{2,4})\\b", Pattern.CASE_INSENSITIVE)
    )

    val BANK_PACKAGE_MAP = mapOf(
        "com.snapwork.hdfc" to "HDFC Bank",
        "com.csam.icici.bank.imobile" to "ICICI Bank",
        "com.sbi.lotusintouch" to "SBI",
        "com.sbi.upi" to "SBI",
        "com.axis.mobile" to "Axis Bank",
        "com.axis.open" to "Axis Bank",
        "com.msf.kbank.mobile" to "Kotak Mahindra Bank",
        "com.kotak.kotakbank" to "Kotak Mahindra Bank",
        "com.bankofbaroda.mconnect" to "Bank of Baroda",
        "com.canarabank.mobility" to "Canara Bank",
        "com.pnb.one" to "Punjab National Bank",
        "com.indusind.indusmobile" to "IndusInd Bank",
        "com.fedmobile" to "Federal Bank",
        "com.infrasofttech.uboi" to "Union Bank of India",
        "com.boimobile" to "Bank of India",
        "com.infrasoft.indianbank" to "Indian Bank",
        "com.yesbank" to "Yes Bank",
        "com.idfcfirstbank.optimus" to "IDFC FIRST Bank"
    )

    fun canonicalBankName(raw: String?): String? {
        if (raw.isNullOrBlank()) return null
        val trimmed = raw.trim()
        val lower = trimmed.lowercase()
        return when {
            lower.contains("maharashtra") || lower.contains("mahabk") || lower.contains("bom") -> "Bank of Maharashtra"
            lower.contains("sbi") || lower.contains("state bank") -> "SBI"
            lower.contains("hdfc") -> "HDFC Bank"
            lower.contains("icici") -> "ICICI Bank"
            lower.contains("axis") -> "Axis Bank"
            lower.contains("kotak") -> "Kotak Mahindra Bank"
            lower.contains("pnb") || lower.contains("punjab national") -> "Punjab National Bank"
            lower.contains("baroda") || lower.contains("bob") -> "Bank of Baroda"
            lower.contains("canara") -> "Canara Bank"
            lower.contains("union") || lower.contains("uboi") -> "Union Bank of India"
            lower.contains("idfc") -> "IDFC FIRST Bank"
            lower.contains("indusind") -> "IndusInd Bank"
            lower.contains("federal") -> "Federal Bank"
            lower.contains("yes") -> "Yes Bank"
            lower.contains("boi") || lower.contains("bank of india") -> "Bank of India"
            lower.contains("indian bank") -> "Indian Bank"
            else -> if (lower.contains("bank")) trimmed else null
        }
    }

    fun isSupportedPackage(packageName: String): Boolean {
        return SUPPORTED_PACKAGES.contains(packageName) ||
                isSmsPackage(packageName)
    }

    fun isSmsPackage(packageName: String): Boolean {
        return SUPPORTED_SMS_PACKAGES.contains(packageName) ||
                packageName.endsWith(".mms") ||
                packageName.endsWith(".messaging") ||
                packageName.endsWith(".message")
    }

    fun parse(
        packageName: String,
        title: String,
        text: String,
        bigText: String?,
        subText: String? = null,
        ticker: String? = null,
        postTime: Long
    ): UpiPaymentInfo? {
        val pieces = mutableListOf<String>()
        if (title.isNotBlank()) pieces.add(title)
        if (text.isNotBlank()) pieces.add(text)
        if (!bigText.isNullOrBlank() && bigText != text) pieces.add(bigText)
        if (!subText.isNullOrBlank() && subText != title && subText != text) pieces.add(subText)
        if (!ticker.isNullOrBlank() && ticker != text && ticker != bigText) pieces.add(ticker)
        val combined = pieces.joinToString(" ").trim()
        if (combined.isEmpty()) return null

        // Personal SMS senders are not bank notification identities.
        if (packageName in SUPPORTED_SMS_PACKAGES && Regex("^[+0-9][0-9 ()-]{6,}$").matches(title?.trim() ?: "")) return null

        // 1. Rejection: Failed / Cancelled / Declined payments
        for (pattern in FAILED_PATTERNS) {
            if (pattern.matcher(combined).find()) {
                return null
            }
        }

        // 2. Rejection: Pending / Processing payments (no completed movement)
        for (pattern in PENDING_PATTERNS) {
            if (pattern.matcher(combined).find()) {
                return null
            }
        }

        // 3. Rejection: Collect requests / Reminders
        for (pattern in REQUEST_PATTERNS) {
            if (pattern.matcher(combined).find()) {
                return null
            }
        }

        // 4. Rejection: Authentication OTPs
        for (pattern in OTP_PATTERNS) {
            if (pattern.matcher(combined).find()) {
                return null
            }
        }

        // 5. Verification: Completed Cashback Credit vs Promotional Offers
        val hasCompletedCashbackEvidence = Regex("(?i)\\bcashback\\b").containsMatchIn(combined) &&
            Regex("(?i)\\b(?:credited\\s+(?:to|in|with|back)|has\\s+been\\s+credited|is\\s+credited|received\\s+in\\s+(?:your\\s+)?(?:account|wallet)|added\\s+to\\s+(?:your\\s+)?(?:account|wallet))\\b").containsMatchIn(combined)

        val hasPromotionalConditionalTriggers = Regex("(?i)\\b(?:get\\s+(?:up\\s*to|upto)|up\\s*to|upto|earn|win|grab|avail|claim|eligible|refer|stand\\s+to|chance\\s+to|could\\s+earn|can\\s+earn|on\\s+(?:your\\s+)?next|on\\s+next|on\\s+first|scratch\\s*card|spin\\s+and\\s+win|use\\s+code)\\b").containsMatchIn(combined)

        val isCompletedCashbackCredit = hasCompletedCashbackEvidence && !hasPromotionalConditionalTriggers

        // If not a verified completed cashback credit, reject any promotional / marketing offer
        if (!isCompletedCashbackCredit) {
            for (pattern in PROMOTIONAL_PATTERNS) {
                if (pattern.matcher(combined).find()) {
                    return null
                }
            }
        }

        // 6. Evidence Validation: Non-transaction informational notices (limit notices, bill reminders without payment)
        val hasDebitCreditAction = Regex("(?i)\\b(?:debited|credited|paid|spent|sent|transferred|withdrawn|refunded|charged|deducted|received|deposited|salary\\s+credited|payment\\s+of\\s+.*?\\s+was\\s+successful|order\\s+of\\s+.*?\\s+was\\s+successful|payment\\s+successful)\\b").containsMatchIn(combined) || isCompletedCashbackCredit
        if (!hasDebitCreditAction) {
            return null
        }
        for (pattern in INFORMATIONAL_PATTERNS) {
            if (pattern.matcher(combined).find()) {
                return null
            }
        }

        // 7. Direction Classification: REFUND, TRANSFER, EXPENSE, INCOME
        var direction = "EXPENSE"
        var isRefund = false
        if (!isCompletedCashbackCredit) {
            for (pattern in REFUND_PATTERNS) {
                if (pattern.matcher(combined).find()) {
                    isRefund = true
                    break
                }
            }
        }

        var isTransfer = false
        var transferFromBank: String? = null
        var transferToBank: String? = null
        var transferFromSuffix: String? = null
        var transferToSuffix: String? = null

        if (!isRefund) {
            for (pattern in TRANSFER_PATTERNS) {
                val matcher = pattern.matcher(combined)
                if (matcher.find()) {
                    if (matcher.groupCount() >= 2) {
                        val g1 = matcher.group(1)?.trim()
                        val g2 = matcher.group(2)?.trim()
                        val b1 = canonicalBankName(g1)
                        val b2 = canonicalBankName(g2)
                        // STRICT VALIDATION: If both from & to are specified, BOTH must be verified distinct banks
                        if (b1 != null && b2 != null && b1 != b2) {
                            isTransfer = true
                            transferFromBank = b1
                            transferToBank = b2
                            break
                        }
                    } else {
                        isTransfer = true
                        break
                    }
                }
            }

            // Also detect transfer if message contains "from <Bank> ... to <Bank>"
            val fromToRegex = Regex("(?i)\\b(?:from|in)\\s+([a-zA-Z\\s]{3,25}?(?:bank)?)\\s+.*\\bto\\s+([a-zA-Z\\s]{3,25}?(?:bank)?)\\b")
            val ftMatch = fromToRegex.find(combined)
            if (ftMatch != null) {
                val b1 = canonicalBankName(ftMatch.groupValues[1])
                val b2 = canonicalBankName(ftMatch.groupValues[2])
                if (b1 != null && b2 != null && b1 != b2) {
                    isTransfer = true
                    transferFromBank = b1
                    transferToBank = b2
                }
            }
        }

        var isDebit = false
        for (pattern in DEBIT_PATTERNS) {
            if (pattern.matcher(combined).find()) {
                isDebit = true
                break
            }
        }

        var isCredit = false
        for (pattern in CREDIT_PATTERNS) {
            if (pattern.matcher(combined).find()) {
                isCredit = true
                break
            }
        }

        if (isCompletedCashbackCredit) {
            direction = "INCOME"
        } else if (isRefund) {
            direction = "REFUND"
        } else if (isTransfer) {
            direction = "TRANSFER"
        } else if (isCredit && !isDebit) {
            direction = "INCOME"
        } else if (isDebit && !isCredit) {
            direction = "EXPENSE"
        } else if (isCredit && isDebit) {
            val isDominantCredit = Pattern.compile("\\b(?:credited\\s+(?:to|by|with|in|for)|received|salary\\s+credited|sent\\s+you|payment\\s+received|amount\\s+received|funds?\\s+received|transfer\\s+from|by\\s+transfer\\s+from)\\b", Pattern.CASE_INSENSITIVE).matcher(combined).find()
            val isDominantDebit = Pattern.compile("\\b(?:debited\\s+from\\s+your\\s+account|spent\\s+at|paid\\s+to|sent\\s+to)\\b", Pattern.CASE_INSENSITIVE).matcher(combined).find()
            if (isDominantCredit && !isDominantDebit) {
                direction = "INCOME"
            } else if (isDominantDebit && !isDominantCredit) {
                direction = "EXPENSE"
            } else {
                return null
            }
        } else if (packageName == "com.android.vending") {
            direction = "EXPENSE"
        } else {
            // Neither debit, credit, refund, nor transfer
            return null
        }

        // 5. Extract Amount
        var amount: Double? = null
        for (pattern in AMOUNT_PATTERNS) {
            val matcher = pattern.matcher(combined)
            if (matcher.find()) {
                val raw = matcher.group(1)?.replace(",", "")?.trim()
                val parsed = raw?.toDoubleOrNull()
                if (parsed != null && parsed > 0.0) {
                    amount = parsed
                    break
                }
            }
        }
        if (amount == null) return null

        // 6. Extract Available Balance (if present in bank SMS)
        var availableBalance: Double? = null
        for (pattern in BALANCE_PATTERNS) {
            val matcher = pattern.matcher(combined)
            if (matcher.find()) {
                val raw = matcher.group(1)?.replace(",", "")?.trim()
                val parsed = raw?.toDoubleOrNull()
                if (parsed != null && parsed >= 0.0) {
                    availableBalance = parsed
                    break
                }
            }
        }

        val isSms = isSmsPackage(packageName)

        // 7. Extract Reference ID / RRN / UTR (optional, for persistent deduplication)
        var reference: String? = null
        for (pattern in REF_PATTERNS) {
            val matcher = pattern.matcher(combined)
            if (matcher.find()) {
                reference = matcher.group(1)?.trim()
                break
            }
        }

        // 8. Extract Card Last-4 or Account Suffix
        var cardLast4: String? = null
        for (pattern in CARD_SUFFIX_PATTERNS) {
            val matcher = pattern.matcher(combined)
            if (matcher.find()) {
                val rawMatch = matcher.group(1)?.trim()
                if (!rawMatch.isNullOrEmpty()) {
                    cardLast4 = if (rawMatch.length > 4) rawMatch.takeLast(4) else rawMatch
                    break
                }
            }
        }

        var accountSuffix: String? = transferFromSuffix
        if (cardLast4 == null && accountSuffix.isNullOrBlank()) {
            for (pattern in ACCOUNT_SUFFIX_PATTERNS) {
                val matcher = pattern.matcher(combined)
                if (matcher.find()) {
                    val rawMatch = matcher.group(1)?.trim()
                    if (!rawMatch.isNullOrEmpty()) {
                        accountSuffix = if (rawMatch.length > 4) rawMatch.takeLast(4) else rawMatch
                        break
                    }
                }
            }
        }

        // 9. Extract Bank Name (resolved BEFORE merchant naming so bankName is in scope)
        var bankName: String? = transferFromBank
        if (bankName.isNullOrBlank()) {
            // (a) From explicit bank signature / text in message
            for (pattern in BANK_SIGNATURE_PATTERNS) {
                val matcher = pattern.matcher(combined)
                if (matcher.find()) {
                    val matched = matcher.group(1)?.trim()
                    bankName = canonicalBankName(matched)
                    if (bankName != null) break
                }
            }

            // (b) From SMS sender header / title (e.g. VK-MAHABK, BP-SBIINB)
            if (bankName == null && isSms) {
                val senderBank = canonicalBankName(title)
                if (senderBank != null && senderBank != title.trim()) {
                    bankName = senderBank
                }
            }

            // (c) From dedicated banking package name (NOT UPI apps like GPay/PhonePe)
            if (bankName == null && !isSms) {
                bankName = BANK_PACKAGE_MAP[packageName]
            }
        }

        // 10. Extract Merchant / Recipient
        var merchant = ""

        if (direction == "TRANSFER") {
            merchant = if (!transferToBank.isNullOrBlank()) "Transfer to $transferToBank" else "Account Transfer"
        } else if (direction == "REFUND") {
            // Try to identify which service refunded (Swiggy, Amazon, Zomato, Uber, etc.)
            val refundMerchantRegex = Regex("(?i)\\b(?:from|for|at)\\s+([A-Za-z0-9\\s&'@._-]{2,30}?)(?:\\s+order|\\s+txn|\\s+dated|\\s+via|\\s+a/c|\\s+account|\\.|,|$MERCHANT_BOUNDARY)")
            val refMatch = refundMerchantRegex.find(combined)
            val cand = refMatch?.groupValues?.getOrNull(1)?.trim() ?: ""
            val cleaned = sanitizeMerchantName(cand)
            if (cleaned.isNotBlank() && cleaned.length >= 2 && !cleaned.contains("bank", ignoreCase = true)) {
                merchant = "$cleaned Refund"
            } else {
                merchant = "Refund"
            }
        } else if (direction == "INCOME") {
            if (isCompletedCashbackCredit || combined.contains("cashback", ignoreCase = true)) {
                merchant = "Cashback"
            } else if (combined.contains("salary", ignoreCase = true)) {
                merchant = "Salary"
            } else {
                // 1. Check for "<Sender> sent you" pattern (e.g. "Rahul Sharma sent you ₹500")
                val sentYouRegex = Regex("(?i)\\b([A-Za-z0-9\\s&'@._-]{2,40}?)\\s+sent\\s+you\\b")
                val syMatch = sentYouRegex.find(combined)
                if (syMatch != null) {
                    val cand = syMatch.groupValues[1].trim()
                    val cleaned = sanitizeMerchantName(cand)
                    if (cleaned.isNotBlank() && cleaned.length >= 2 && !cleaned.contains("bank", ignoreCase = true)) {
                        merchant = cleaned
                    }
                }

                // 2. Check for "from <Sender>" / "by transfer from <Sender>"
                if (merchant.isBlank()) {
                    val senderRegex = Regex("(?i)\\b(?:from|received\\s+from|by\\s+transfer\\s+from|transfer\\s+from|sent\\s+by)\\s+([A-Za-z0-9\\s&'@._-]{2,40}?)(?:\\s+via|\\s+through|\\s+using|\\s+on|\\s+dated|\\s+a/c|\\s+account|\\.|,|$MERCHANT_BOUNDARY|credited)")
                    val sMatch = senderRegex.find(combined)
                    if (sMatch != null) {
                        val cand = sMatch.groupValues[1].trim()
                        val cleaned = sanitizeMerchantName(cand)
                        if (cleaned.isNotBlank() && cleaned.length >= 2 && !cleaned.contains("bank", ignoreCase = true)) {
                            merchant = cleaned
                        }
                    }
                }
                if (merchant.isBlank()) {
                    for (pattern in MERCHANT_PATTERNS) {
                        val matcher = pattern.matcher(combined)
                        if (matcher.find()) {
                            val cand = matcher.group(1)?.trim() ?: ""
                            val cleaned = sanitizeMerchantName(cand)
                            if (cleaned.isNotEmpty() && cleaned.length >= 2) {
                                merchant = cleaned
                                break
                            }
                        }
                    }
                }
                if (merchant.isBlank()) merchant = "Income"
            }
        } else {
            // EXPENSE
            for (pattern in MERCHANT_PATTERNS) {
                val matcher = pattern.matcher(combined)
                if (matcher.find()) {
                    val cand = matcher.group(1)?.trim() ?: ""
                    val cleaned = sanitizeMerchantName(cand)
                    if (cleaned.isNotEmpty() && cleaned.length >= 2) {
                        merchant = cleaned
                        break
                    }
                }
            }

            if (merchant.isEmpty()) {
                if (packageName == "com.android.vending") {
                    merchant = "Google Play"
                } else if (!isSms) {
                    val cleanedTitle = sanitizeMerchantName(title)
                    if (cleanedTitle.isNotEmpty() && cleanedTitle.length >= 2 &&
                        !cleanedTitle.equals("Google Pay", true) &&
                        !cleanedTitle.equals("PhonePe", true) &&
                        !cleanedTitle.equals("Paytm", true) &&
                        !cleanedTitle.equals("CRED", true)
                    ) {
                        merchant = cleanedTitle
                    } else {
                        merchant = "UPI Merchant"
                    }
                } else {
                    val cardSuffixMatch = CARD_SUFFIX_PATTERNS.any { it.matcher(combined).find() }
                    merchant = if (cardSuffixMatch) {
                        bankName?.let { "$it Card Transaction" } ?: "Card Transaction"
                    } else if (!bankName.isNullOrBlank()) {
                        "$bankName Expense"
                    } else {
                        "Expense"
                    }
                }
            }
        }

        // 11. Extract Date when available
        var dateText: String? = null
        for (pattern in DATE_PATTERNS) {
            val matcher = pattern.matcher(combined)
            if (matcher.find()) {
                dateText = matcher.group(1)?.trim()
                break
            }
        }

        val status = if (Regex("(?i)\\b(pending|processing)\\b").containsMatchIn(combined)) "PENDING" else "POSTED"

        return UpiPaymentInfo(
            amount = amount,
            merchant = merchant,
            reference = reference,
            timestamp = postTime,
            packageName = packageName,
            bankName = bankName,
            accountSuffix = accountSuffix,
            cardLast4 = cardLast4,
            direction = direction,
            dateText = dateText,
            status = status,
            availableBalance = availableBalance,
            toBankName = transferToBank,
            toAccountSuffix = transferToSuffix
        )
    }

    fun sanitizeMerchantName(raw: String): String {
        var clean = raw.trim()
        clean = clean.replace(Regex("(?i)\\bupi\\b"), "").trim()
        // Strip trailing and leading punctuation
        clean = clean.replace(Regex("^[.,:;!?(]+"), "").trim()
        clean = clean.replace(Regex("[.,:;!?(]+$"), "").trim()

        // If it's a VPA (e.g. swiggy@icici, netflix.india@hdfcbank), extract the handle before @
        if (clean.contains("@") && !clean.contains(" ")) {
            val handle = clean.substringBefore("@")
            val parts = handle.split(".", "_", "-").filter { it.isNotBlank() && !it.matches(Regex("\\d+")) }
            if (parts.isNotEmpty()) {
                clean = parts.joinToString(" ")
            } else {
                clean = handle
            }
        }

        // Strip trailing sentence continuations like ". Debited from" or "credited to"
        clean = clean.replace(Regex("(?i)\\.?\\s*(?:debited|credited|paid).*$"), "").trim()
        // Strip generic prefixes/suffixes
        clean = clean.replace(Regex("(?i)^(vpa|upi|to|at)\\s+"), "").trim()
        clean = clean.replace(Regex("(?i)\\s+(vpa|upi|bank|account|a/c|was\\s+successful|is\\s+successful|successful)$"), "").trim()
        // Strip trailing bank signatures e.g. "-Bank of Maharashtra" or "-SBI"
        clean = clean.replace(Regex("(?i)\\s*-\\s*(?:bank\\s+of\\s+[a-z]+|sbi|hdfc|icici|axis|kotak|pnb|bob|canara|union).*$"), "").trim()
        clean = clean.replace(Regex("[.,:;!?(]+$"), "").trim()
        clean = clean.replace(Regex("\\s+"), " ").trim()

        if (clean.equals("Google India Digital Services", ignoreCase = true)) {
            clean = "Google Play"
        }

        // Capitalize words for clean presentation if all lowercase or mixed, but preserve already uppercase words like "RAEESA MULLA"
        if (clean.isNotEmpty()) {
            clean = clean.split(" ").filter { it.isNotBlank() }.joinToString(" ") { word ->
                word.replaceFirstChar { if (it.isLowerCase()) it.titlecase() else it.toString() }
            }
        }

        return clean
    }
}
