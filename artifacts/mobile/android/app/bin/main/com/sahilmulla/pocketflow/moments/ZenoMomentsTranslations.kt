package com.sahilmulla.pocketflow.moments

data class MomentContent(
    val title: String,
    val description: String,
    val primaryCta: String,
    val dismissLabel: String,
    val mascotEmotion: String
)

object ZenoMomentsTranslations {

    private var variationCounter = 0

    fun getContent(
        type: ZenoMomentType,
        language: String,
        amountFormatted: String = "₹2,400",
        merchant: String = "Shopping",
        category: String = "Shopping",
        count: Int = 5,
        streakDays: Int = 2,
        maskAmounts: Boolean = false,
        variationIndex: Int? = null,
        daysUntilDue: Int? = null
    ): MomentContent {
        val lang = when (language.lowercase().trim()) {
            "hi", "hindi" -> "hi"
            "en", "english" -> "en"
            else -> "hinglish"
        }

        val effectiveAmount = if (maskAmounts) "kuch" else amountFormatted
        val varIdx = variationIndex ?: (variationCounter++)

        return when (type) {
            ZenoMomentType.SPENDING_REALITY_CHECK -> when (lang) {
                "hi" -> {
                    val variations = listOf(
                        MomentContent(
                            title = "💀 भाई, खर्च करने की रफ़्तार तो देखो!",
                            description = if (maskAmounts)
                                "पिछले दो दिनों में बहुत तेज़ी से ऑनलाइन खरीदारी हुई! सामान खरीदा है या पूरा मॉल?"
                            else
                                "सिर्फ़ दो दिनों में ऑनलाइन शॉपिंग पर $effectiveAmount खर्च? सामान खरीदा है या पूरा मॉल?",
                            primaryCta = "खर्च देखें",
                            dismissLabel = "हटाएं",
                            mascotEmotion = "shocked"
                        ),
                        MomentContent(
                            title = "🚀 पैसा पानी की तरह बह रहा है!",
                            description = if (maskAmounts)
                                "पिछले दो दिनों में भारी शॉपिंग हुई है! बटुए पर थोड़ा ब्रेक लगाना ज़रूरी है।"
                            else
                                "पिछले दो दिनों में $effectiveAmount खर्च हो गए! बटुए पर थोड़ा ब्रेक लगाना ज़रूरी है।",
                            primaryCta = "खर्च देखें",
                            dismissLabel = "हटाएं",
                            mascotEmotion = "shocked"
                        ),
                        MomentContent(
                            title = "💸 बटुए को थोड़ा आराम दो दोस्त!",
                            description = if (maskAmounts)
                                "इतनी तेज़ी से शॉपिंग हो रही है! एक बार बैठकर खर्चों का जायज़ा ले लेते हैं।"
                            else
                                "इतनी तेज़ी से $effectiveAmount खर्च? एक बार बैठकर अपने खर्चों का जायज़ा ले लेते हैं।",
                            primaryCta = "खर्च देखें",
                            dismissLabel = "हटाएं",
                            mascotEmotion = "shocked"
                        )
                    )
                    variations[Math.abs(varIdx) % variations.size]
                }
                "en" -> {
                    val variations = listOf(
                        MomentContent(
                            title = "💀 Whoa, slow down on the spending!",
                            description = if (maskAmounts)
                                "Big online shopping spree over the last two days! Did you buy a few things or the entire mall?"
                            else
                                "$effectiveAmount spent on shopping in just two days? Did you buy a few things or the entire mall?",
                            primaryCta = "View Spending",
                            dismissLabel = "Dismiss",
                            mascotEmotion = "shocked"
                        ),
                        MomentContent(
                            title = "🚀 Your money is moving at warp speed!",
                            description = if (maskAmounts)
                                "Heavy shopping detected over the last 48 hours! Hit the brakes before month-end."
                            else
                                "$effectiveAmount spent in the last 48 hours! Time to hit the brakes before month-end.",
                            primaryCta = "View Spending",
                            dismissLabel = "Dismiss",
                            mascotEmotion = "shocked"
                        ),
                        MomentContent(
                            title = "💸 That wallet needs a breather!",
                            description = if (maskAmounts)
                                "Sudden surge in shopping transactions detected. Let's do a quick reality check."
                            else
                                "Sudden surge of $effectiveAmount in shopping detected. Let's do a quick reality check on your spending.",
                            primaryCta = "View Spending",
                            dismissLabel = "Dismiss",
                            mascotEmotion = "shocked"
                        )
                    )
                    variations[Math.abs(varIdx) % variations.size]
                }
                else -> {
                    val variations = listOf(
                        MomentContent(
                            title = "💀 Bhai, spending ki speed toh dekh!",
                            description = if (maskAmounts)
                                "Online shopping ki tsunami aa gayi do din mein! Cart mein samaan tha ya pura mall?"
                            else
                                "$effectiveAmount online shopping in two days? Cart mein samaan tha ya pura mall?",
                            primaryCta = "View Spending",
                            dismissLabel = "Dismiss",
                            mascotEmotion = "shocked"
                        ),
                        MomentContent(
                            title = "🚀 Paisa haath se udd raha hai!",
                            description = if (maskAmounts)
                                "Do din mein shopping ka bada jhatka laga hai! Wallet pe thoda emergency break lagao!"
                            else
                                "Do din mein $effectiveAmount chala gaya! Wallet pe thoda emergency break lagao boss!",
                            primaryCta = "View Spending",
                            dismissLabel = "Dismiss",
                            mascotEmotion = "shocked"
                        ),
                        MomentContent(
                            title = "💸 Wallet ICU mein chala jayega!",
                            description = if (maskAmounts)
                                "Itni tezi se shopping transactions? Ek baar spending reality check banta hai!"
                            else
                                "Itni tezi se $effectiveAmount spend? Ek baar spending reality check banta hai!",
                            primaryCta = "View Spending",
                            dismissLabel = "Dismiss",
                            mascotEmotion = "shocked"
                        ),
                        MomentContent(
                            title = "⚡ Rocket speed se kharche!",
                            description = if (maskAmounts)
                                "Sudden shopping spree detected! Check karo kahin zaroorat se zyada toh nahi udd gaya?"
                            else
                                "Sudden $effectiveAmount shopping spree detected! Dekho kahan gaya sara paisa.",
                            primaryCta = "View Spending",
                            dismissLabel = "Dismiss",
                            mascotEmotion = "shocked"
                        )
                    )
                    variations[Math.abs(varIdx) % variations.size]
                }
            }

            ZenoMomentType.BUDGET_WARNING -> when (lang) {
                "hi" -> MomentContent(
                    title = "⚠️ बजट का 80% खर्च हो चुका है!",
                    description = "$category बजट का 80% हिस्सा खत्म हो गया है। महीने के बाकी दिनों के लिए थोड़ा संभलें।",
                    primaryCta = "बजट देखें",
                    dismissLabel = "ठीक है",
                    mascotEmotion = "worried"
                )
                "en" -> MomentContent(
                    title = "⚠️ 80% of budget reached!",
                    description = "You've consumed 80% of your $category budget. Pace yourself for the remaining days.",
                    primaryCta = "Check Budget",
                    dismissLabel = "Got It",
                    mascotEmotion = "worried"
                )
                else -> MomentContent(
                    title = "⚠️ $category budget ka 80% khatam!",
                    description = "Agle kuch din thoda sambhal ke kharch karo, varna month end mein rona padega!",
                    primaryCta = "Check Budget",
                    dismissLabel = "Theek hai",
                    mascotEmotion = "worried"
                )
            }

            ZenoMomentType.BUDGET_EXCEEDED -> when (lang) {
                "hi" -> MomentContent(
                    title = "🚨 बजट की सीमा पूरी तरह पार!",
                    description = "$category श्रेणी में 100% बजट सीमा पार हो चुकी है। अब गैर-ज़रूरी खर्चों पर तुरंत रोक लगाएं।",
                    primaryCta = "बजट देखें",
                    dismissLabel = "समझ गया",
                    mascotEmotion = "crying"
                )
                "en" -> MomentContent(
                    title = "🚨 Budget limit crossed!",
                    description = "You've exceeded 100% of your $category budget. Time to pause non-essential expenses.",
                    primaryCta = "Adjust Budget",
                    dismissLabel = "Understood",
                    mascotEmotion = "crying"
                )
                else -> MomentContent(
                    title = "🚨 Budget ki boundary toot gayi!",
                    description = "$category budget 100% cross ho chuka hai! Emergency break lagao!",
                    primaryCta = "Adjust Budget",
                    dismissLabel = "Samajh gaya",
                    mascotEmotion = "crying"
                )
            }

            ZenoMomentType.UPI_MACHINE -> when (lang) {
                "hi" -> MomentContent(
                    title = "⚡ क्या आप एक UPI मशीन बन गए हैं?",
                    description = "आज ही आज में $count UPI भुगतान दर्ज हुए! QR कोड स्कैनर को थोड़ा आराम दें।",
                    primaryCta = "आज के खर्च देखें",
                    dismissLabel = "हटाएं",
                    mascotEmotion = "surprised"
                )
                "en" -> MomentContent(
                    title = "⚡ Are you a human UPI machine?",
                    description = "$count confirmed UPI payments logged today! Scanning QR codes like a barcode scanner.",
                    primaryCta = "View Today's UPI",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "surprised"
                )
                else -> MomentContent(
                    title = "⚡ Bhai tu UPI ATM machine hai kya?",
                    description = "Aaj hi aaj mein $count UPI payments! QR code scanner se itna pyaar?",
                    primaryCta = "View Today's UPI",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "surprised"
                )
            }

            ZenoMomentType.SALARY_CELEBRATION -> when (lang) {
                "hi" -> MomentContent(
                    title = "🎉 वेतन जमा हुआ! बधाई!",
                    description = if (maskAmounts)
                        "आपका मासिक वेतन खाते में आ गया है! जश्न मनाएं पर थोड़ी बचत पहले ही अलग कर लें।"
                    else
                        "वेतन के तौर पर $effectiveAmount खाते में क्रेडिट हुए! पहले बचत, फिर मज़ा!",
                    primaryCta = "खाता देखें",
                    dismissLabel = "धन्यवाद",
                    mascotEmotion = "happy"
                )
                "en" -> MomentContent(
                    title = "🎉 Cha-ching! Payday has arrived!",
                    description = if (maskAmounts)
                        "Your salary has safely landed! Celebrate, but remember to pay your savings goal first."
                    else
                        "Salary credit of $effectiveAmount landed! Celebrate, but secure savings first.",
                    primaryCta = "View Account",
                    dismissLabel = "Nice!",
                    mascotEmotion = "happy"
                )
                else -> MomentContent(
                    title = "🎉 Party time! Salary aa gayi!",
                    description = if (maskAmounts)
                        "Mahine ki mehnat account mein aa gayi! Enjoy karo par Zeno vault mein savings pehle!"
                    else
                        "$effectiveAmount account mein credit hua! Enjoy karo par thodi savings pehle daalna!",
                    primaryCta = "View Account",
                    dismissLabel = "Waah Zeno!",
                    mascotEmotion = "happy"
                )
            }

            ZenoMomentType.SALARY_VANISHING -> when (lang) {
                "hi" -> MomentContent(
                    title = "💨 वेतन था या कोई जादू?",
                    description = "सिर्फ़ 5 दिनों में आधा वेतन खर्च हो गया! एक नज़र डालें पैसा कहाँ उड़ा।",
                    primaryCta = "विश्लेषण देखें",
                    dismissLabel = "हटाएं",
                    mascotEmotion = "shocked"
                )
                "en" -> MomentContent(
                    title = "💨 Where did the paycheck vanish?",
                    description = "Over 50% of your recorded salary spent in just five days. Let's trace where it went.",
                    primaryCta = "Trace Expenses",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "shocked"
                )
                else -> MomentContent(
                    title = "💨 Salary aayi thi ya hawa ka jhonka?",
                    description = "5 dino mein 50% salary gayab! Kahan ja raha hai itna paisa?",
                    primaryCta = "Trace Expenses",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "shocked"
                )
            }

            ZenoMomentType.SMALL_EXPENSE_TRAP -> when (lang) {
                "hi" -> MomentContent(
                    title = "☕ छोटे खर्च, बड़ा नुकसान!",
                    description = if (maskAmounts)
                        "छोटे-छोटे कई भुगतानों ने मिलकर बड़ा बिल बना दिया। इन पर नज़र रखना ज़रूरी है।"
                    else
                        "चाय और स्नैक्स के छोटे भुगतानों ने मिलकर $effectiveAmount बना दिए! ध्यान रखें।",
                    primaryCta = "छोटे खर्च देखें",
                    dismissLabel = "समझ गया",
                    mascotEmotion = "thinking"
                )
                "en" -> MomentContent(
                    title = "☕ The small expense trap!",
                    description = if (maskAmounts)
                        "Those micro payments are adding up fast. Small leaks sink big ships."
                    else
                        "Those micro payments accumulated into $effectiveAmount today. Keep an eye on small leaks.",
                    primaryCta = "Review Small Spends",
                    dismissLabel = "Got It",
                    mascotEmotion = "thinking"
                )
                else -> MomentContent(
                    title = "☕ Chhoti chai, bada bill!",
                    description = if (maskAmounts)
                        "Chhote chhote ₹50-₹100 ke kharche milke bada bill ban gaye! Dhyan do!"
                    else
                        "Chhote chhote kharche milke $effectiveAmount ban gaye! Dhyan nahi diya toh pocket khali.",
                    primaryCta = "Review Small Spends",
                    dismissLabel = "Got It",
                    mascotEmotion = "thinking"
                )
            }

            ZenoMomentType.SUBSCRIPTION_REMINDER -> when (lang) {
                "hi" -> MomentContent(
                    title = "📅 सब्सक्रिप्शन का बिल आने वाला है!",
                    description = "$merchant का नवीनीकरण निकट है। क्या आप अभी भी इस सेवा का पूरा उपयोग कर रहे हैं?",
                    primaryCta = "सब्सक्रिप्शन देखें",
                    dismissLabel = "रखें",
                    mascotEmotion = "worried"
                )
                "en" -> MomentContent(
                    title = "📅 Subscription renewal approaching!",
                    description = "$merchant renewal is due soon. Are you still actively using it, or cancel?",
                    primaryCta = "Manage Subs",
                    dismissLabel = "Keep",
                    mascotEmotion = "worried"
                )
                else -> MomentContent(
                    title = "📅 $merchant ka bill aane wala hai!",
                    description = "Subscription renewal due hai. Use kar rahe ho ya paise waste ho rahe hain?",
                    primaryCta = "Manage Subs",
                    dismissLabel = "Chhod do",
                    mascotEmotion = "worried"
                )
            }

            ZenoMomentType.SAVINGS_ACHIEVEMENT -> when (lang) {
                "hi" -> MomentContent(
                    title = "🏆 शाबाश! बचत का नया मुकाम!",
                    description = "आपने अपने बचत लक्ष्य का मील का पत्थर पार कर लिया! वित्तीय आज़ादी की ओर शानदार कदम।",
                    primaryCta = "बचत देखें",
                    dismissLabel = "धन्यवाद",
                    mascotEmotion = "celebrating"
                )
                "en" -> MomentContent(
                    title = "🏆 Milestone unlocked! Great saving!",
                    description = "You reached a milestone on your savings goal! One step closer to financial peace.",
                    primaryCta = "View Savings",
                    dismissLabel = "Celebrate",
                    mascotEmotion = "celebrating"
                )
                else -> MomentContent(
                    title = "🏆 Shabaash! Savings milestone unlocked!",
                    description = "Savings goal ka bada milestone achieve kiya! Zeno ko tum par garv hai!",
                    primaryCta = "View Savings",
                    dismissLabel = "Boom!",
                    mascotEmotion = "celebrating"
                )
            }

            ZenoMomentType.NO_SPEND_CHAMPION -> when (lang) {
                "hi" -> MomentContent(
                    title = "🌟 बिना खर्च का दिन! आप चैंपियन हैं!",
                    description = "आज एक भी गैर-ज़रूरी खर्च दर्ज नहीं हुआ। आपकी जेब और बैंक बैलेंस दोनों खुश हैं!",
                    primaryCta = "स्ट्रीक देखें",
                    dismissLabel = "मस्त",
                    mascotEmotion = "proud"
                )
                "en" -> MomentContent(
                    title = "🌟 No-Spend streak champion!",
                    description = "Zero spending logged. Your wallet is having a peaceful, well-deserved rest day.",
                    primaryCta = "View Streak",
                    dismissLabel = "Awesome",
                    mascotEmotion = "proud"
                )
                else -> MomentContent(
                    title = "🌟 No-Spend streak! Tum toh legend ho!",
                    description = "Pura din zero kharcha! Pocket safe, bank balance khush! Aise hi chalne do!",
                    primaryCta = "View Streak",
                    dismissLabel = "Awesome",
                    mascotEmotion = "proud"
                )
            }

            ZenoMomentType.MERCHANT_LOYALTY -> when (lang) {
                "hi" -> MomentContent(
                    title = "🍕 क्या $merchant में पार्टनरशिप कर ली?",
                    description = "इस हफ्ते $merchant से $count बार खरीदारी! अब तो आपको स्पेशल डिस्काउंट मिलना चाहिए!",
                    primaryCta = "मर्चेंट खर्च देखें",
                    dismissLabel = "हटाएं",
                    mascotEmotion = "funny"
                )
                "en" -> MomentContent(
                    title = "🍕 Are you a shareholder at $merchant?",
                    description = "$count orders at $merchant this week! They might soon name a dish after you.",
                    primaryCta = "View Merchant Spends",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "funny"
                )
                else -> MomentContent(
                    title = "🍕 $merchant ne tumhe partner bana liya kya?",
                    description = "Hafte mein $count baar $merchant se order! Ab toh unse VIP discount maangna padega!",
                    primaryCta = "View Merchant Spends",
                    dismissLabel = "Haha dismiss",
                    mascotEmotion = "funny"
                )
            }

            ZenoMomentType.MONTHLY_WRAPPED -> when (lang) {
                "hi" -> MomentContent(
                    title = "📊 आपका ज़ेनो मंथली रैप्ड तैयार है!",
                    description = "महीने का पूरा वित्तीय सारांश तैयार है। देखें कहाँ पैसा खर्च हुआ और कहाँ बचत हुई!",
                    primaryCta = "रैप्ड देखें",
                    dismissLabel = "हटाएं",
                    mascotEmotion = "celebrating"
                )
                "en" -> MomentContent(
                    title = "📊 Your Monthly Money Wrapped is here!",
                    description = "Your financial month is summarized. Explore your top categories and savings wins!",
                    primaryCta = "Explore Wrapped",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "celebrating"
                )
                else -> MomentContent(
                    title = "📊 Zeno Monthly Wrapped taiyaar hai!",
                    description = "Mahine bhar ka pura hisaab ready hai! Dekhein kahan gayi salary aur kitni hui bachat!",
                    primaryCta = "Explore Wrapped",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "celebrating"
                )
            }

            ZenoMomentType.BILL_DUE_SOON -> when (lang) {
                "hi" -> MomentContent(
                    title = "🗓️ क्रेडिट कार्ड बिल जल्द देय है",
                    description = if (maskAmounts)
                        "$merchant कार्ड का बिल जल्द देय है। रिकॉर्ड अपडेट करने के लिए भुगतान दर्ज करें।"
                    else
                        "$merchant कार्ड का $effectiveAmount बिल जल्द देय है।",
                    primaryCta = "कार्ड देखें",
                    dismissLabel = "हटाएं",
                    mascotEmotion = "thinking"
                )
                "en" -> MomentContent(
                    title = "🗓️ Credit card bill due soon",
                    description = if (maskAmounts)
                        "Your $merchant bill is due soon. Open the card to review or record your payment."
                    else
                        "$effectiveAmount due soon on $merchant. Open the card to review or record payment.",
                    primaryCta = "View Card",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "thinking"
                )
                else -> MomentContent(
                    title = "🗓️ Credit card bill jaldi due hai",
                    description = if (maskAmounts)
                        "$merchant ka bill jaldi due hai. Record karne ke liye card dekhein."
                    else
                        "$merchant ka $effectiveAmount bill jaldi due hai.",
                    primaryCta = "View Card",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "thinking"
                )
            }

            ZenoMomentType.BILL_DUE_TODAY -> when (lang) {
                "hi" -> MomentContent(
                    title = "⏰ आज क्रेडिट कार्ड बिल देय है",
                    description = if (maskAmounts)
                        "आज $merchant कार्ड के बिल की अंतिम तिथि है।"
                    else
                        "$merchant कार्ड का $effectiveAmount बिल आज देय है।",
                    primaryCta = "भुगतान दर्ज करें",
                    dismissLabel = "हटाएं",
                    mascotEmotion = "shocked"
                )
                "en" -> MomentContent(
                    title = "⏰ Credit card bill due today",
                    description = if (maskAmounts)
                        "Your $merchant bill is due today."
                    else
                        "$effectiveAmount due today on $merchant.",
                    primaryCta = "Record Payment",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "shocked"
                )
                else -> MomentContent(
                    title = "⏰ Aaj credit card bill due hai",
                    description = if (maskAmounts)
                        "$merchant ka bill aaj due hai."
                    else
                        "$merchant ka $effectiveAmount bill aaj due hai.",
                    primaryCta = "Record Payment",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "shocked"
                )
            }

            ZenoMomentType.CREDIT_USAGE_ALERT -> when (lang) {
                "hi" -> MomentContent(
                    title = "⚠️ क्रेडिट लिमिट का अधिक उपयोग",
                    description = if (maskAmounts)
                        "$merchant कार्ड पर क्रेडिट उपयोग अधिक है। संतुलन बनाए रखने के लिए सीमा जांचें।"
                    else
                        "$merchant कार्ड पर $effectiveAmount बकाया है। क्रेडिट उपयोग अधिक है।",
                    primaryCta = "कार्ड देखें",
                    dismissLabel = "हटाएं",
                    mascotEmotion = "shocked"
                )
                "en" -> MomentContent(
                    title = "⚠️ High credit utilization",
                    description = if (maskAmounts)
                        "Credit usage on $merchant is running high. Review your balance and limit."
                    else
                        "$effectiveAmount outstanding on $merchant. Credit utilization is high.",
                    primaryCta = "View Card",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "shocked"
                )
                else -> MomentContent(
                    title = "⚠️ Credit usage high hai",
                    description = if (maskAmounts)
                        "$merchant par credit usage high chal raha hai."
                    else
                        "$merchant par $effectiveAmount outstanding hai — credit limit check karein.",
                    primaryCta = "View Card",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "shocked"
                )
            }

            ZenoMomentType.BILL_CLEARED -> when (lang) {
                "hi" -> MomentContent(
                    title = "🎉 क्रेडिट कार्ड बिल चुकता!",
                    description = "$merchant कार्ड का वर्तमान स्टेटमेंट बिल पूरी तरह चुकता हो गया है।",
                    primaryCta = "कार्ड देखें",
                    dismissLabel = "हटाएं",
                    mascotEmotion = "celebrating"
                )
                "en" -> MomentContent(
                    title = "🎉 Credit card bill cleared!",
                    description = "Your current statement balance on $merchant is fully cleared.",
                    primaryCta = "View Card",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "celebrating"
                )
                else -> MomentContent(
                    title = "🎉 Credit card bill clear ho gaya!",
                    description = "$merchant ka current statement bill poora clear ho gaya hai.",
                    primaryCta = "View Card",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "celebrating"
                )
            }

            ZenoMomentType.STATEMENT_DETECTED -> when (lang) {
                "hi" -> MomentContent(
                    title = "📄 नया क्रेडिट कार्ड स्टेटमेंट",
                    description = if (maskAmounts)
                        "$merchant कार्ड के लिए नया स्टेटमेंट मिला है।"
                    else
                        "$merchant कार्ड का $effectiveAmount का नया स्टेटमेंट मिला है।",
                    primaryCta = "स्टेटमेंट देखें",
                    dismissLabel = "हटाएं",
                    mascotEmotion = "happy"
                )
                "en" -> MomentContent(
                    title = "📄 New credit card statement",
                    description = if (maskAmounts)
                        "A new statement was detected for $merchant."
                    else
                        "New statement of $effectiveAmount detected for $merchant.",
                    primaryCta = "View Statement",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "happy"
                )
                else -> MomentContent(
                    title = "📄 Naya credit card statement",
                    description = if (maskAmounts)
                        "$merchant ke liye naya statement detect hua hai."
                    else
                        "$merchant ka $effectiveAmount ka naya statement detect hua hai.",
                    primaryCta = "View Statement",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "happy"
                )
            }

            ZenoMomentType.RENEWAL_REMINDER -> {
                val whenEn = when (daysUntilDue) {
                    0 -> "today"
                    1 -> "tomorrow"
                    else -> "in ${daysUntilDue ?: 1} days"
                }
                val whenHi = when (daysUntilDue) {
                    0 -> "आज"
                    1 -> "कल"
                    else -> "अगले ${daysUntilDue ?: 1} दिनों में"
                }
                val whenHinglish = when (daysUntilDue) {
                    0 -> "aaj"
                    1 -> "kal"
                    else -> "agle ${daysUntilDue ?: 1} dinon mein"
                }
                when (lang) {
                    "hi" -> MomentContent(
                        title = if (daysUntilDue == 0) "आज रिन्यूअल है!" else "कल रिन्यू हो रहा है!",
                        description = if (maskAmounts)
                            "आपका $merchant सब्सक्रिप्शन $whenHi रिन्यू होने वाला है।"
                        else
                            "आपका $merchant सब्सक्रिप्शन $whenHi $effectiveAmount के लिए रिन्यू होगा।",
                        primaryCta = "रिन्यूअल देखें",
                        dismissLabel = "हटाएं",
                        mascotEmotion = "worried"
                    )
                    "en" -> MomentContent(
                        title = if (daysUntilDue == 0) "Renewing today!" else "Renewing tomorrow!",
                        description = if (maskAmounts)
                            "Your $merchant subscription is scheduled to renew $whenEn."
                        else
                            "Your $merchant subscription renews $whenEn for $effectiveAmount.",
                        primaryCta = "View Renewal",
                        dismissLabel = "Dismiss",
                        mascotEmotion = "worried"
                    )
                    else -> MomentContent(
                        title = if (daysUntilDue == 0) "Aaj renewal hai!" else "Kal renew ho raha hai!",
                        description = if (maskAmounts)
                            "Aapka $merchant subscription $whenHinglish renew hone wala hai."
                        else
                            "Aapka $merchant subscription $whenHinglish $effectiveAmount ke liye renew hoga.",
                        primaryCta = "View Renewal",
                        dismissLabel = "Dismiss",
                        mascotEmotion = "worried"
                    )
                }
            }

            ZenoMomentType.UPCOMING_COMMITMENTS -> when (lang) {
                "hi" -> MomentContent(
                    title = "आगे की योजना बनाएं!",
                    description = if (maskAmounts)
                        "इस सप्ताह आपके $count आगामी सब्सक्रिप्शन रिन्यूअल शेड्यूल हैं।"
                    else
                        "इस सप्ताह आपके $count आगामी सब्सक्रिप्शन रिन्यूअल ($effectiveAmount) शेड्यूल हैं।",
                    primaryCta = "आगामी रिन्यूअल देखें",
                    dismissLabel = "हटाएं",
                    mascotEmotion = "thinking"
                )
                "en" -> MomentContent(
                    title = "Plan ahead!",
                    description = if (maskAmounts)
                        "You have $count upcoming renewals scheduled this week."
                    else
                        "You have $count upcoming renewals worth $effectiveAmount scheduled this week.",
                    primaryCta = "View Upcoming Renewals",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "thinking"
                )
                else -> MomentContent(
                    title = "Aage ka plan bana lo!",
                    description = if (maskAmounts)
                        "Is hafte aapke $count upcoming renewals scheduled hain."
                    else
                        "Is hafte aapke $count upcoming renewals scheduled hain ($effectiveAmount total).",
                    primaryCta = "View Upcoming Renewals",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "thinking"
                )
            }

            ZenoMomentType.SUBSCRIPTION_SPENDING_SUMMARY -> when (lang) {
                "hi" -> MomentContent(
                    title = "आपके सब्सक्रिप्शन, एक नज़र में।",
                    description = if (maskAmounts)
                        "इस महीने आपने $count सब्सक्रिप्शन पर भुगतान रिकॉर्ड किए हैं।"
                    else
                        "इस महीने आपने $count सब्सक्रिप्शन पर $effectiveAmount खर्च किए हैं।",
                    primaryCta = "सब्सक्रिप्शन देखें",
                    dismissLabel = "हटाएं",
                    mascotEmotion = "celebrating"
                )
                "en" -> MomentContent(
                    title = "Your subscriptions, in sight.",
                    description = if (maskAmounts)
                        "You've recorded payments across $count subscriptions this month."
                    else
                        "You've spent $effectiveAmount across $count subscriptions this month.",
                    primaryCta = "View Subscriptions",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "celebrating"
                )
                else -> MomentContent(
                    title = "Aapke subscriptions, ek nazar mein.",
                    description = if (maskAmounts)
                        "Is mahine aapne $count subscriptions par recorded payments kiye."
                    else
                        "Is mahine aapne $count subscriptions par $effectiveAmount spend kiye hain.",
                    primaryCta = "View Subscriptions",
                    dismissLabel = "Dismiss",
                    mascotEmotion = "celebrating"
                )
            }
        }
    }
}
