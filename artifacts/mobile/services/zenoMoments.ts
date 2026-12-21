import { NativeModules, Platform } from 'react-native';

const { ZenoMomentsModule } = NativeModules;

export type ZenoMomentKey =
  | 'spending_reality_check'
  | 'budget_warning'
  | 'budget_exceeded'
  | 'upi_machine'
  | 'salary_celebration'
  | 'salary_vanishing'
  | 'small_expense_trap'
  | 'subscription_reminder'
  | 'savings_achievement'
  | 'no_spend_champion'
  | 'merchant_loyalty'
  | 'monthly_wrapped'
  | 'renewal_reminder'
  | 'upcoming_commitments'
  | 'subscription_spending_summary';

export type ZenoMomentLanguage = 'hinglish' | 'en' | 'hi';
export type ZenoMomentPersonality = 'funny' | 'supportive' | 'balanced';
export type ZenoMomentFrequency = 'once_daily' | 'twice_daily' | 'every_event';

export interface ZenoMomentSettings {
  enabled: boolean;
  floatingOverlayEnabled: boolean;
  hasOverlayPermission: boolean;
  language: ZenoMomentLanguage;
  personality: ZenoMomentPersonality;
  maskAmounts: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: number;
  quietHoursEnd: number;
  frequency: ZenoMomentFrequency;
  lastMomentTime?: number;
  lastMomentType?: string;
}

export interface DeferredMoment {
  id: string;
  type: ZenoMomentKey;
  amountFormatted: string;
  merchant: string;
  category: string;
  count: number;
  streakDays: number;
  timestamp: number;
  transactionId?: string;
  variationIndex?: number;
  subscriptionId?: string;
  daysUntilDue?: number;
}

export interface MomentContent {
  title: string;
  description: string;
  primaryCta: string;
  dismissLabel: string;
  mascotEmotion: string;
}

export type MomentContentGenerator = (params: {
  amount: string;
  merchant: string;
  category: string;
  count: number;
  streak: number;
  mask: boolean;
  daysUntilDue?: number;
}) => MomentContent;

export type MomentContentEntry = MomentContentGenerator | MomentContentGenerator[];

export const MOMENT_TITLES_AND_DESCRIPTIONS: Record<
  ZenoMomentKey,
  Record<ZenoMomentLanguage, MomentContentEntry>
> = {
  spending_reality_check: {
    hinglish: [
      ({ amount, mask }) => ({
        title: '💀 Bhai, spending ki speed toh dekh!',
        description: mask
          ? 'Online shopping ki tsunami aa gayi do din mein! Cart mein samaan tha ya pura mall?'
          : `${amount} online shopping in two days? Cart mein samaan tha ya pura mall?`,
        primaryCta: 'View Spending',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'shocked',
      }),
      ({ amount, mask }) => ({
        title: '🚀 Paisa haath se udd raha hai!',
        description: mask
          ? 'Do din mein shopping ka bada jhatka laga hai! Wallet pe thoda emergency break lagao!'
          : `Do din mein ${amount} chala gaya! Wallet pe thoda emergency break lagao boss!`,
        primaryCta: 'View Spending',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'shocked',
      }),
      ({ amount, mask }) => ({
        title: '💸 Wallet ICU mein chala jayega!',
        description: mask
          ? 'Itni tezi se shopping transactions? Ek baar spending reality check banta hai!'
          : `Itni tezi se ${amount} spend? Ek baar spending reality check banta hai!`,
        primaryCta: 'View Spending',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'shocked',
      }),
      ({ amount, mask }) => ({
        title: '⚡ Rocket speed se kharche!',
        description: mask
          ? 'Sudden shopping spree detected! Check karo kahin zaroorat se zyada toh nahi udd gaya?'
          : `Sudden ${amount} shopping spree detected! Dekho kahan gaya sara paisa.`,
        primaryCta: 'View Spending',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'shocked',
      }),
    ],
    en: [
      ({ amount, mask }) => ({
        title: '💀 Whoa, slow down on the spending!',
        description: mask
          ? 'Big online shopping spree over the last two days! Did you buy a few things or the entire mall?'
          : `${amount} spent on shopping in just two days? Did you buy a few things or the entire mall?`,
        primaryCta: 'View Spending',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'shocked',
      }),
      ({ amount, mask }) => ({
        title: '🚀 Your money is moving at warp speed!',
        description: mask
          ? 'Heavy shopping detected over the last 48 hours! Hit the brakes before month-end.'
          : `${amount} spent in the last 48 hours! Time to hit the brakes before month-end.`,
        primaryCta: 'View Spending',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'shocked',
      }),
      ({ amount, mask }) => ({
        title: '💸 That wallet needs a breather!',
        description: mask
          ? "Sudden surge in shopping transactions detected. Let's do a quick reality check."
          : `Sudden surge of ${amount} in shopping detected. Let's do a quick reality check on your spending.`,
        primaryCta: 'View Spending',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'shocked',
      }),
      ({ amount, mask }) => ({
        title: '⚡ High spending velocity alert!',
        description: mask
          ? 'Recent shopping transactions are pacing well above normal. Take a quick look.'
          : `Recent spending clocked ${amount}. Take a quick moment to see where your money went.`,
        primaryCta: 'View Spending',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'shocked',
      }),
    ],
    hi: [
      ({ amount, mask }) => ({
        title: '💀 भाई, खर्च करने की रफ़्तार तो देखो!',
        description: mask
          ? 'पिछले दो दिनों में बहुत तेज़ी से ऑनलाइन खरीदारी हुई! सामान खरीदा है या पूरा मॉल?'
          : `सिर्फ़ दो दिनों में ऑनलाइन शॉपिंग पर ${amount} खर्च? सामान खरीदा है या पूरा मॉल?`,
        primaryCta: 'खर्च देखें',
        dismissLabel: 'हटाएं',
        mascotEmotion: 'shocked',
      }),
      ({ amount, mask }) => ({
        title: '🚀 पैसा पानी की तरह बह रहा है!',
        description: mask
          ? 'पिछले दो दिनों में भारी शॉपिंग हुई है! बटुए पर थोड़ा ब्रेक लगाना ज़रूरी है।'
          : `पिछले दो दिनों में ${amount} खर्च हो गए! बटुए पर थोड़ा ब्रेक लगाना ज़रूरी है।`,
        primaryCta: 'खर्च देखें',
        dismissLabel: 'हटाएं',
        mascotEmotion: 'shocked',
      }),
      ({ amount, mask }) => ({
        title: '💸 बटुए को थोड़ा आराम दो दोस्त!',
        description: mask
          ? 'इतनी तेज़ी से शॉपिंग हो रही है! एक बार बैठकर खर्चों का जायज़ा ले लेते हैं।'
          : `इतनी तेज़ी से ${amount} खर्च? एक बार बैठकर अपने खर्चों का जायज़ा ले लेते हैं।`,
        primaryCta: 'खर्च देखें',
        dismissLabel: 'हटाएं',
        mascotEmotion: 'shocked',
      }),
    ],
  },

  budget_warning: {
    hinglish: [
      ({ category }) => ({
        title: `⚠️ ${category} budget ka 80% khatam!`,
        description: 'Agle kuch din thoda sambhal ke kharch karo, varna month end mein rona padega!',
        primaryCta: 'Check Budget',
        dismissLabel: 'Theek hai',
        mascotEmotion: 'worried',
      }),
      ({ category }) => ({
        title: `🟡 Yellow Alert: ${category} 80% exhaust!`,
        description: `Is category mein sirf 20% limit bachi hai. Thoda control rakhna padega boss!`,
        primaryCta: 'Check Budget',
        dismissLabel: 'Theek hai',
        mascotEmotion: 'worried',
      }),
      ({ category }) => ({
        title: `⚠️ Danger zone paas hai! (${category})`,
        description: `Quota 80% touch ho gaya hai. Ab mindful kharch karo taaki limit cross na ho!`,
        primaryCta: 'Check Budget',
        dismissLabel: 'Theek hai',
        mascotEmotion: 'worried',
      }),
    ],
    en: [
      ({ category }) => ({
        title: '⚠️ 80% of budget reached!',
        description: `You've consumed 80% of your ${category} budget. Pace yourself for the remaining days.`,
        primaryCta: 'Check Budget',
        dismissLabel: 'Got It',
        mascotEmotion: 'worried',
      }),
      ({ category }) => ({
        title: `🟡 Caution: ${category} is at 80%!`,
        description: `Only 20% cushion remaining in this category. Slow down to avoid an overshoot.`,
        primaryCta: 'Check Budget',
        dismissLabel: 'Got It',
        mascotEmotion: 'worried',
      }),
      ({ category }) => ({
        title: `⚠️ Approaching limit on ${category}!`,
        description: `Your spending in ${category} is running hot. A quick pace adjustment will keep you safe.`,
        primaryCta: 'Check Budget',
        dismissLabel: 'Got It',
        mascotEmotion: 'worried',
      }),
    ],
    hi: [
      ({ category }) => ({
        title: '⚠️ बजट का 80% खर्च हो चुका है!',
        description: `${category} बजट का 80% हिस्सा खत्म हो गया है। महीने के बाकी दिनों के लिए थोड़ा संभलें।`,
        primaryCta: 'बजट देखें',
        dismissLabel: 'ठीक है',
        mascotEmotion: 'worried',
      }),
      ({ category }) => ({
        title: `🟡 ध्यान दें: ${category} 80% पर पहुंच गया!`,
        description: `इस श्रेणी में सिर्फ़ 20% बजट बाकी है। महीने के अंत तक संभलकर चलें।`,
        primaryCta: 'बजट देखें',
        dismissLabel: 'ठीक है',
        mascotEmotion: 'worried',
      }),
    ],
  },

  budget_exceeded: {
    hinglish: [
      ({ category }) => ({
        title: '🚨 Khatam, Tata, Bye-bye! Budget paar!',
        description: `${category} ka pura 100% budget ud gaya! Emergency break lagao ya belt tight karo!`,
        primaryCta: 'Adjust Budget',
        dismissLabel: 'Arre yaar',
        mascotEmotion: 'crying',
      }),
      ({ category }) => ({
        title: `💥 Red alert! ${category} limit breached!`,
        description: `Budget limit paar ho chuki hai! Is category ke extra kharche turant pause kar do!`,
        primaryCta: 'Adjust Budget',
        dismissLabel: 'Arre yaar',
        mascotEmotion: 'crying',
      }),
      ({ category }) => ({
        title: `🚨 Boundary toot gayi! (${category})`,
        description: `${category} mein 100% se zyada chala gaya. Chalo Zeno AI se recovery plan banate hain.`,
        primaryCta: 'Adjust Budget',
        dismissLabel: 'Arre yaar',
        mascotEmotion: 'crying',
      }),
    ],
    en: [
      ({ category }) => ({
        title: '🚨 Budget limit crossed!',
        description: `You've exceeded 100% of your ${category} budget. Time to pause non-essential expenses.`,
        primaryCta: 'Adjust Budget',
        dismissLabel: 'Understood',
        mascotEmotion: 'crying',
      }),
      ({ category }) => ({
        title: `💥 Red line breached on ${category}!`,
        description: `You've officially gone past your budget ceiling. Let's adjust to protect your savings.`,
        primaryCta: 'Adjust Budget',
        dismissLabel: 'Understood',
        mascotEmotion: 'crying',
      }),
      ({ category }) => ({
        title: `🚨 Spending cap exceeded!`,
        description: `${category} has crossed the 100% mark. Freeze any extra discretionary spend here.`,
        primaryCta: 'Adjust Budget',
        dismissLabel: 'Understood',
        mascotEmotion: 'crying',
      }),
    ],
    hi: [
      ({ category }) => ({
        title: '🚨 बजट की सीमा पूरी तरह पार!',
        description: `${category} श्रेणी में 100% बजट सीमा पार हो चुकी है। अब गैर-ज़रूरी खर्चों पर तुरंत रोक लगाएं।`,
        primaryCta: 'बजट देखें',
        dismissLabel: 'समझ गया',
        mascotEmotion: 'crying',
      }),
      ({ category }) => ({
        title: `💥 सीमा पार! ${category} का बजट खत्म!`,
        description: `इस श्रेणी में तय बजट से ज्यादा खर्च हो चुका है। तुरंत नए खर्चों पर रोक लगाएं।`,
        primaryCta: 'बजट देखें',
        dismissLabel: 'समझ गया',
        mascotEmotion: 'crying',
      }),
    ],
  },

  upi_machine: {
    hinglish: [
      ({ count }) => ({
        title: '⚡ Aaj toh UPI machine ban chuke ho!',
        description: `Aaj hi aaj mein ${count} UPI transactions! Phone ka QR scanner thak ke so jayega!`,
        primaryCta: 'Review Today',
        dismissLabel: 'Bas kar diya',
        mascotEmotion: 'surprised',
      }),
      ({ count }) => ({
        title: `📲 Scan pe scan! ${count} UPIs today!`,
        description: `Ungliyan pause karo bhai, aaj ${count} baar payment ho chuki hai! Check kar lo!`,
        primaryCta: 'Review Today',
        dismissLabel: 'Bas kar diya',
        mascotEmotion: 'surprised',
      }),
      ({ count }) => ({
        title: '⚡ Non-stop QR scanner mode!',
        description: `Aaj ${count} payments clocked! Chhote-mote transfers milke bada amount na ban jayein!`,
        primaryCta: 'Review Today',
        dismissLabel: 'Bas kar diya',
        mascotEmotion: 'surprised',
      }),
    ],
    en: [
      ({ count }) => ({
        title: '⚡ You are a UPI Machine today!',
        description: `${count} UPI payments made just today! Your phone's scanner deserves a medal.`,
        primaryCta: 'Review Today',
        dismissLabel: 'Done for now',
        mascotEmotion: 'surprised',
      }),
      ({ count }) => ({
        title: '📲 High transaction frequency!',
        description: `${count} payments recorded today already. Take a quick look before scanning again.`,
        primaryCta: 'Review Today',
        dismissLabel: 'Done for now',
        mascotEmotion: 'surprised',
      }),
      ({ count }) => ({
        title: '⚡ Tap & pay on repeat!',
        description: `That's ${count} transactions today! Let's ensure these rapid payments stay on track.`,
        primaryCta: 'Review Today',
        dismissLabel: 'Done for now',
        mascotEmotion: 'surprised',
      }),
    ],
    hi: [
      ({ count }) => ({
        title: '⚡ आज तो आप UPI मशीन बन गए हैं!',
        description: `सिर्फ आज ही में ${count} बार UPI पेमेंट किया गया है! क्यूआर स्कैनर भी थक जाएगा।`,
        primaryCta: 'आज के खर्च देखें',
        dismissLabel: 'हो गया',
        mascotEmotion: 'surprised',
      }),
      ({ count }) => ({
        title: `📲 बार-बार UPI! आज ${count} पेमेंट!`,
        description: `आज लगातार ${count} बार भुगतान हुआ है। एक बार आज के सारे खर्च देख लें।`,
        primaryCta: 'आज के खर्च देखें',
        dismissLabel: 'हो गया',
        mascotEmotion: 'surprised',
      }),
    ],
  },

  salary_celebration: {
    hinglish: [
      ({ amount, mask }) => ({
        title: '🎉 Lakshmi ji padhaari hain!',
        description: mask
          ? 'Salary account mein credit hui hai! Khush raho, par save karna mat bhoolna!'
          : `${amount} salary account mein aayi hai! Thoda party karo, baaki safe rakho!`,
        primaryCta: 'Allocate Funds',
        dismissLabel: 'Party time!',
        mascotEmotion: 'happy',
      }),
      ({ amount, mask }) => ({
        title: '💰 Payday party time!',
        description: mask
          ? 'Salary credit ho gayi! Pehle wealth cushion automate karo, phir maze karo!'
          : `${amount} credit ho gaya! Pehle wealth cushion automate karo, phir maze karo!`,
        primaryCta: 'Allocate Funds',
        dismissLabel: 'Party time!',
        mascotEmotion: 'happy',
      }),
      ({ amount, mask }) => ({
        title: '✨ Account refreshed: Salary aa gayi!',
        description: mask
          ? 'Paycheck deposited! Smart move: 4 pillars mein divide karo aur calm raho!'
          : `${amount} deposited! Smart move: 4 pillars mein divide karo aur calm raho!`,
        primaryCta: 'Allocate Funds',
        dismissLabel: 'Party time!',
        mascotEmotion: 'happy',
      }),
    ],
    en: [
      ({ amount, mask }) => ({
        title: '🎉 Payday has arrived!',
        description: mask
          ? 'Your salary has been credited! Celebrate wisely and set aside your savings first.'
          : `${amount} credited to your account! Celebrate wisely and allocate to your goals first.`,
        primaryCta: 'Allocate Funds',
        dismissLabel: 'Awesome!',
        mascotEmotion: 'happy',
      }),
      ({ amount, mask }) => ({
        title: '💰 Salary credited successfully!',
        description: mask
          ? 'Fresh salary just landed! Set aside your wealth-building cushion now.'
          : `${amount} just landed in your account. Set aside your wealth-building cushion now!`,
        primaryCta: 'Allocate Funds',
        dismissLabel: 'Awesome!',
        mascotEmotion: 'happy',
      }),
      ({ amount, mask }) => ({
        title: '✨ Fresh paycheck deposited!',
        description: mask
          ? 'Your income is in! Build your financial architecture before discretionary spending.'
          : `${amount} is here! Build your financial architecture before discretionary spending.`,
        primaryCta: 'Allocate Funds',
        dismissLabel: 'Awesome!',
        mascotEmotion: 'happy',
      }),
    ],
    hi: [
      ({ amount, mask }) => ({
        title: '🎉 बधाई हो, सैलरी आ गई है!',
        description: mask
          ? 'सैलरी खाते में जमा हो चुकी है! समझदारी से जश्न मनाएं और बचत पहले अलग करें।'
          : `खाते में ${amount} सैलरी क्रेडिट हुई है! समझदारी से खर्च करें और लक्ष्य सुरक्षित रखें।`,
        primaryCta: 'बचत प्लान करें',
        dismissLabel: 'शानदार',
        mascotEmotion: 'happy',
      }),
      ({ amount, mask }) => ({
        title: '💰 वेतन जमा हो गया है!',
        description: mask
          ? 'खाते में नई सैलरी आ चुकी है। अपने लक्ष्यों के लिए बचत पहले अलग रख लें।'
          : `${amount} आपके खाते में आ चुके हैं। अपने लक्ष्यों के लिए बचत पहले अलग रख लें।`,
        primaryCta: 'बचत प्लान करें',
        dismissLabel: 'शानदार',
        mascotEmotion: 'happy',
      }),
    ],
  },

  salary_vanishing: {
    hinglish: [
      () => ({
        title: '💨 Salary aayi thi ya guest banke aayi thi?',
        description: 'Sirf 5 din mein aadhe se zyaada salary ud gayi! Thoda sambhal lo boss!',
        primaryCta: 'View Expenses',
        dismissLabel: 'Sach mein!',
        mascotEmotion: 'shocked',
      }),
      () => ({
        title: '🕵️‍♀️ Salary kahan gayab ho gayi?',
        description: 'Payday ke turant baad balance tezi se gir gaya! Ek instant breakdown dekhein?',
        primaryCta: 'View Expenses',
        dismissLabel: 'Sach mein!',
        mascotEmotion: 'shocked',
      }),
    ],
    en: [
      () => ({
        title: '💨 Salary vanishing into thin air?',
        description: 'Over 50% of your earnings disappeared within 5 days. Time to slow down!',
        primaryCta: 'View Expenses',
        dismissLabel: 'On it',
        mascotEmotion: 'shocked',
      }),
      () => ({
        title: '🕵️‍♀️ Rapid post-payday spend!',
        description: 'Your balance dropped unusually fast following your paycheck. Inspect top spends.',
        primaryCta: 'View Expenses',
        dismissLabel: 'On it',
        mascotEmotion: 'shocked',
      }),
    ],
    hi: [
      () => ({
        title: '💨 सैलरी आई थी या मेहमान बनके?',
        description: 'सैलरी आने के सिर्फ 5 दिनों में आधी से ज़्यादा खत्म! अब थोड़ा सतर्क रहने की ज़रूरत है।',
        primaryCta: 'खर्च देखें',
        dismissLabel: 'समझ गया',
        mascotEmotion: 'shocked',
      }),
      () => ({
        title: '🕵️‍♀️ सैलरी इतनी जल्दी कहां गई?',
        description: 'पे-डे के तुरंत बाद बैलेंस तेज़ी से कम हुआ है। एक बार बैठकर खर्चों की पड़ताल कर लें।',
        primaryCta: 'खर्च देखें',
        dismissLabel: 'समझ गया',
        mascotEmotion: 'shocked',
      }),
    ],
  },

  small_expense_trap: {
    hinglish: [
      ({ count }) => ({
        title: '☕ Chhoti chai, bada kharcha!',
        description: `Ye ₹20-50 wale ${count} transactions chupke se jeb khaali kar rahe hain!`,
        primaryCta: 'View Micro-Spends',
        dismissLabel: 'Pakda gaya!',
        mascotEmotion: 'thinking',
      }),
      ({ count }) => ({
        title: '🍪 Chhote kharche, bada leakage!',
        description: `Daily micro-spends silently pile up ho rahe hain (${count} transactions). Inpe dhyan do boss!`,
        primaryCta: 'View Micro-Spends',
        dismissLabel: 'Pakda gaya!',
        mascotEmotion: 'thinking',
      }),
      ({ count }) => ({
        title: '☕ Chai-sutta & snacks trap!',
        description: `Baar baar chhote kharche karne se month-end pe shock lagta hai. Ek glance daalo!`,
        primaryCta: 'View Micro-Spends',
        dismissLabel: 'Pakda gaya!',
        mascotEmotion: 'thinking',
      }),
    ],
    en: [
      ({ count }) => ({
        title: '☕ The small expense trap!',
        description: `Those ${count} small ₹20-150 transactions quietly add up to a big sum over time!`,
        primaryCta: 'View Micro-Spends',
        dismissLabel: 'Caught me!',
        mascotEmotion: 'thinking',
      }),
      ({ count }) => ({
        title: '🍪 Micro-spends creeping up!',
        description: `${count} tiny daily treats logged. Those small leakages add up faster than you realize.`,
        primaryCta: 'View Micro-Spends',
        dismissLabel: 'Caught me!',
        mascotEmotion: 'thinking',
      }),
      ({ count }) => ({
        title: '☕ Coffee & snacks accumulating!',
        description: `Frequent micro-transactions can silently drain your monthly margin. Review them now.`,
        primaryCta: 'View Micro-Spends',
        dismissLabel: 'Caught me!',
        mascotEmotion: 'thinking',
      }),
    ],
    hi: [
      ({ count }) => ({
        title: '☕ छोटे-छोटे खर्च, बड़ा नुकसान!',
        description: `ये छोटे-छोटे ${count} खर्च मिलकर महीने के अंत में बड़ा बजट बिगाड़ देते हैं!`,
        primaryCta: 'छोटे खर्च देखें',
        dismissLabel: 'ध्यान रखूंगा',
        mascotEmotion: 'thinking',
      }),
      ({ count }) => ({
        title: '🍪 रोज़ के छोटे खर्चों पर नज़र रखें!',
        description: `चाय-नाश्ते के ${count} छोटे खर्च चुपचाप जमा हो रहे हैं। इन्हें चेक करना बहुत फायदेमंद रहेगा।`,
        primaryCta: 'छोटे खर्च देखें',
        dismissLabel: 'ध्यान रखूंगा',
        mascotEmotion: 'thinking',
      }),
    ],
  },

  subscription_reminder: {
    hinglish: [
      ({ merchant }) => ({
        title: `📺 ${merchant} membership renewal alert!`,
        description: 'Pichhle mahine use kiya bhi ya bas auto-debit ka maze le rahe hain company wale?',
        primaryCta: 'Manage Subscriptions',
        dismissLabel: 'Check karta hu',
        mascotEmotion: 'worried',
      }),
      ({ merchant }) => ({
        title: `📅 Autopay alert: ${merchant}!`,
        description: 'Recurring deduction due hai! Check kar lo kahi bekaar ka paisa toh nahi kat raha.',
        primaryCta: 'Manage Subscriptions',
        dismissLabel: 'Check karta hu',
        mascotEmotion: 'worried',
      }),
    ],
    en: [
      ({ merchant }) => ({
        title: `📺 ${merchant} subscription debited!`,
        description: 'Did you use it this past month, or is it paying for itself untouched?',
        primaryCta: 'Manage Subscriptions',
        dismissLabel: 'Will review',
        mascotEmotion: 'worried',
      }),
      ({ merchant }) => ({
        title: `📅 Recurring charge from ${merchant}!`,
        description: 'Upcoming subscription payment due. Review whether you still need this service.',
        primaryCta: 'Manage Subscriptions',
        dismissLabel: 'Will review',
        mascotEmotion: 'worried',
      }),
    ],
    hi: [
      ({ merchant }) => ({
        title: `📺 ${merchant} सब्सक्रिप्शन का भुगतान!`,
        description: 'क्या पिछले महीने इसका पूरा इस्तेमाल हुआ, या सिर्फ ऑटो-डेबिट चालू है?',
        primaryCta: 'सब्सक्रिप्शन देखें',
        dismissLabel: 'समीक्षा करूंगा',
        mascotEmotion: 'worried',
      }),
      ({ merchant }) => ({
        title: `📅 ${merchant} का ऑटो-पे रिन्यूअल!`,
        description: 'सब्सक्रिप्शन चार्ज कटने वाला है। यदि उपयोग में न हो तो समय रहते रद्द करें।',
        primaryCta: 'सब्सक्रिप्शन देखें',
        dismissLabel: 'समीक्षा करूंगा',
        mascotEmotion: 'worried',
      }),
    ],
  },

  savings_achievement: {
    hinglish: [
      () => ({
        title: '🏆 Wah! Savings Champion!',
        description: 'Month-end pass hai aur budget bilkul safe hai! Zeno ko garv hai tumpe!',
        primaryCta: 'Celebrate',
        dismissLabel: 'Shukriya Zeno',
        mascotEmotion: 'celebrating',
      }),
      ({ amount, mask }) => ({
        title: '🌟 Financial discipline ka superhero!',
        description: mask
          ? 'Controlled spending se tagdi savings maintain ki hai! Super proud of you!'
          : `${amount} bacha ke rakha hai discipline ke sath! Month-end victory secured!`,
        primaryCta: 'Celebrate',
        dismissLabel: 'Shukriya Zeno',
        mascotEmotion: 'celebrating',
      }),
      ({ amount, mask }) => ({
        title: '🎯 Savings target unlocked!',
        description: mask
          ? 'Budget limits respect karke tumne solid cushion banaya hai!'
          : `${amount} ki solid savings protect ho gayi hai! Aise hi continue karo!`,
        primaryCta: 'Celebrate',
        dismissLabel: 'Shukriya Zeno',
        mascotEmotion: 'celebrating',
      }),
    ],
    en: [
      () => ({
        title: '🏆 You are a Savings Champion!',
        description: 'Approaching month-end with your budget well intact! Zeno is super proud.',
        primaryCta: 'View Savings',
        dismissLabel: 'Thanks Zeno!',
        mascotEmotion: 'celebrating',
      }),
      ({ amount, mask }) => ({
        title: '🌟 Discipline paying off big time!',
        description: mask
          ? 'Consistent budget pacing helped you safeguard a strong wealth cushion.'
          : `You've preserved ${amount} through great spending discipline this month!`,
        primaryCta: 'View Savings',
        dismissLabel: 'Thanks Zeno!',
        mascotEmotion: 'celebrating',
      }),
      ({ amount, mask }) => ({
        title: '🎯 Savings goal defended!',
        description: mask
          ? 'You have kept your budget secure and built your wealth cushion.'
          : `You've kept ${amount} secure and built your wealth cushion. Keep up the momentum!`,
        primaryCta: 'View Savings',
        dismissLabel: 'Thanks Zeno!',
        mascotEmotion: 'celebrating',
      }),
    ],
    hi: [
      () => ({
        title: '🏆 वाह! बचत के असली चैंपियन!',
        description: 'महीने का अंत नज़दीक है और आपका बजट पूरी तरह सुरक्षित है! ज़ेनो को आप पर गर्व है!',
        primaryCta: 'बचत देखें',
        dismissLabel: 'धन्यवाद ज़ेनो',
        mascotEmotion: 'celebrating',
      }),
      ({ amount, mask }) => ({
        title: '🌟 शानदार बचत का रिकॉर्ड!',
        description: mask
          ? 'महीने भर के अनुशासन से आपने बेहतरीन बचत सुरक्षित की है!'
          : `महीने भर के अनुशासन से आपने ${amount} सुरक्षित बचाए हैं! बहुत बढ़िया!`,
        primaryCta: 'बचत देखें',
        dismissLabel: 'धन्यवाद ज़ेनो',
        mascotEmotion: 'celebrating',
      }),
    ],
  },

  no_spend_champion: {
    hinglish: [
      ({ streak }) => ({
        title: '🧘‍♂️ Zero-Spend Streak!',
        description: `Lagaatar ${streak} din se ek rupya bhi kharch nahi kiya! Zen master ban gaye ho!`,
        primaryCta: 'Keep It Up',
        dismissLabel: 'Proud moment',
        mascotEmotion: 'proud',
      }),
      () => ({
        title: '⭐ No-Spend Master!',
        description: 'Poora din bina kisi kharche ke nikaal diya! Outstanding money discipline boss!',
        primaryCta: 'Keep It Up',
        dismissLabel: 'Proud moment',
        mascotEmotion: 'proud',
      }),
    ],
    en: [
      ({ streak }) => ({
        title: '🧘‍♂️ Zero-Spend Streak!',
        description: `${streak} consecutive days with zero spending! True financial zen master.`,
        primaryCta: 'Keep It Up',
        dismissLabel: 'Proud moment',
        mascotEmotion: 'proud',
      }),
      () => ({
        title: '⭐ Flawless No-Spend Day!',
        description: 'Not a single rupee spent today. Mindful restraint makes a massive difference!',
        primaryCta: 'Keep It Up',
        dismissLabel: 'Proud moment',
        mascotEmotion: 'proud',
      }),
    ],
    hi: [
      ({ streak }) => ({
        title: '🧘‍♂️ शून्य खर्च की शानदार स्ट्रीक!',
        description: `लगातार ${streak} दिनों से एक भी रुपया खर्च नहीं हुआ! कमाल का वित्तीय नियंत्रण!`,
        primaryCta: 'जारी रखें',
        dismissLabel: 'गर्व का पल',
        mascotEmotion: 'proud',
      }),
      () => ({
        title: '⭐ शून्य-खर्च का दिन!',
        description: 'आज पूरे दिन में कोई खर्च नहीं हुआ। बजट की दिशा में यह एक बेहतरीन कदम है!',
        primaryCta: 'जारी रखें',
        dismissLabel: 'गर्व का पल',
        mascotEmotion: 'proud',
      }),
    ],
  },

  merchant_loyalty: {
    hinglish: [
      ({ merchant, count }) => ({
        title: `❤️ ${merchant} ke VIP ban chuke ho!`,
        description: `Iss mahine mein ${count} baar yahi se order kiya! Ab toh loyalty share milna chahiye!`,
        primaryCta: 'View Merchant Total',
        dismissLabel: 'Haha true!',
        mascotEmotion: 'funny',
      }),
      ({ merchant }) => ({
        title: `💳 ${merchant} se khas lagav!`,
        description: `Recent days mein baar baar ${merchant} pe shopping! Check karo total kitna gaya yahan.`,
        primaryCta: 'View Merchant Total',
        dismissLabel: 'Haha true!',
        mascotEmotion: 'funny',
      }),
    ],
    en: [
      ({ merchant, count }) => ({
        title: `❤️ VIP customer at ${merchant}!`,
        description: `You've visited ${count} times this month! They should probably name a dish after you.`,
        primaryCta: 'View Merchant Total',
        dismissLabel: 'Haha true!',
        mascotEmotion: 'funny',
      }),
      ({ merchant }) => ({
        title: `💳 High visit count at ${merchant}!`,
        description: `Multiple orders placed at ${merchant}. Let's inspect your overall spend with them.`,
        primaryCta: 'View Merchant Total',
        dismissLabel: 'Haha true!',
        mascotEmotion: 'funny',
      }),
    ],
    hi: [
      ({ merchant, count }) => ({
        title: `❤️ ${merchant} के वीआईपी ग्राहक!`,
        description: `इस महीने में ${count} बार यहीं से खरीदारी की गई है! अब तो विशेष छूट मिलनी चाहिए!`,
        primaryCta: 'खर्च देखें',
        dismissLabel: 'सही कहा!',
        mascotEmotion: 'funny',
      }),
      ({ merchant }) => ({
        title: `💳 ${merchant} पर बार-बार खर्च!`,
        description: `हाल ही में ${merchant} पर कई बार खरीदारी हुई है। अपना कुल खर्च एक बार ज़रूर देखें।`,
        primaryCta: 'खर्च देखें',
        dismissLabel: 'सही कहा!',
        mascotEmotion: 'funny',
      }),
    ],
  },

  monthly_wrapped: {
    hinglish: [
      () => ({
        title: '🎁 Mahine ka Money Wrapped taiyaar hai!',
        description: 'Dekho kaha gaya paisa aur Zeno ne kitna bachaaya! Full report ready hai.',
        primaryCta: 'See My Wrapped',
        dismissLabel: 'Baad mein',
        mascotEmotion: 'celebrating',
      }),
      () => ({
        title: '📊 Monthly spending report card!',
        description: 'Is mahine ke top kharche aur savings score ka complete recap taiyaar hai!',
        primaryCta: 'See My Wrapped',
        dismissLabel: 'Baad mein',
        mascotEmotion: 'celebrating',
      }),
    ],
    en: [
      () => ({
        title: '🎁 Your Monthly Money Wrapped is here!',
        description: 'See where your money traveled and how much Zeno helped you save.',
        primaryCta: 'See My Wrapped',
        dismissLabel: 'Later',
        mascotEmotion: 'celebrating',
      }),
      () => ({
        title: '📊 Your monthly financial report card!',
        description: 'Complete recap of your top categories, savings rate, and habits this past month.',
        primaryCta: 'See My Wrapped',
        dismissLabel: 'Later',
        mascotEmotion: 'celebrating',
      }),
    ],
    hi: [
      () => ({
        title: '🎁 आपका मासिक मनी रैप्ड तैयार है!',
        description: 'देखें कि इस महीने पैसा कहां खर्च हुआ और ज़ेनो ने कितनी बचत करवाई!',
        primaryCta: 'रैप्ड देखें',
        dismissLabel: 'बाद में',
        mascotEmotion: 'celebrating',
      }),
      () => ({
        title: '📊 मासिक खर्च और बचत का रिपोर्ट कार्ड!',
        description: 'पिछले महीने का पूरा वित्तीय सारांश और बचत विश्लेषण आपके लिए तैयार है।',
        primaryCta: 'रैप्ड देखें',
        dismissLabel: 'बाद में',
        mascotEmotion: 'celebrating',
      }),
    ],
  },
  renewal_reminder: {
    hinglish: [
      ({ amount, merchant, mask, daysUntilDue }) => {
        const when =
          daysUntilDue === 0
            ? 'aaj'
            : daysUntilDue === 1
            ? 'kal'
            : `agle ${daysUntilDue ?? 1} dinon mein`;
        return {
          title: daysUntilDue === 0 ? 'Aaj renewal hai!' : 'Kal renew ho raha hai!',
          description: mask
            ? `Aapka ${merchant} subscription ${when} renew hone wala hai.`
            : `Aapka ${merchant} subscription ${when} ${amount} ke liye renew hoga.`,
          primaryCta: 'View Renewal',
          dismissLabel: 'Dismiss',
          mascotEmotion: 'worried',
        };
      },
      ({ amount, merchant, mask, daysUntilDue }) => {
        const when = daysUntilDue === 0 ? 'aaj' : daysUntilDue === 1 ? 'kal' : 'jald hi';
        return {
          title: 'Ek chhota sa heads-up!',
          description: mask
            ? `${merchant} ka scheduled renewal ${when} hai.`
            : `${merchant} subscription ${when} ${amount} par renew hone ke liye scheduled hai.`,
          primaryCta: 'View Renewal',
          dismissLabel: 'Dismiss',
          mascotEmotion: 'worried',
        };
      },
    ],
    en: [
      ({ amount, merchant, mask, daysUntilDue }) => {
        const when =
          daysUntilDue === 0
            ? 'today'
            : daysUntilDue === 1
            ? 'tomorrow'
            : `in ${daysUntilDue ?? 1} days`;
        return {
          title: daysUntilDue === 0 ? 'Renewing today!' : 'Renewing tomorrow!',
          description: mask
            ? `Your ${merchant} subscription is scheduled to renew ${when}.`
            : `Your ${merchant} subscription renews ${when} for ${amount}.`,
          primaryCta: 'View Renewal',
          dismissLabel: 'Dismiss',
          mascotEmotion: 'worried',
        };
      },
      ({ amount, merchant, mask, daysUntilDue }) => {
        const when =
          daysUntilDue === 0
            ? 'today'
            : daysUntilDue === 1
            ? 'tomorrow'
            : `in ${daysUntilDue ?? 1} days`;
        return {
          title: 'A little heads-up!',
          description: mask
            ? `Your ${merchant} subscription is scheduled to renew ${when}.`
            : `Your ${merchant} subscription is scheduled to renew ${when} for ${amount}.`,
          primaryCta: 'View Renewal',
          dismissLabel: 'Dismiss',
          mascotEmotion: 'worried',
        };
      },
    ],
    hi: [
      ({ amount, merchant, mask, daysUntilDue }) => {
        const when =
          daysUntilDue === 0
            ? 'आज'
            : daysUntilDue === 1
            ? 'कल'
            : `अगले ${daysUntilDue ?? 1} दिनों में`;
        return {
          title: daysUntilDue === 0 ? 'आज रिन्यूअल है!' : 'कल रिन्यू हो रहा है!',
          description: mask
            ? `आपका ${merchant} सब्सक्रिप्शन ${when} रिन्यू होने वाला है।`
            : `आपका ${merchant} सब्सक्रिप्शन ${when} ${amount} के लिए रिन्यू होगा।`,
          primaryCta: 'रिन्यूअल देखें',
          dismissLabel: 'हटाएं',
          mascotEmotion: 'worried',
        };
      },
    ],
  },
  upcoming_commitments: {
    hinglish: [
      ({ amount, count, mask }) => ({
        title: 'Aage ka plan bana lo!',
        description: mask
          ? `Is hafte aapke ${count} upcoming renewals scheduled hain.`
          : `Is hafte aapke ${count} upcoming renewals scheduled hain (${amount} total).`,
        primaryCta: 'View Upcoming Renewals',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'thinking',
      }),
      ({ amount, count, mask }) => ({
        title: 'Aane wale 7 din!',
        description: mask
          ? `Agle 7 dinon mein ${count} subscription renewals scheduled hain.`
          : `Agle 7 dinon mein ${amount} ke ${count} subscription payments scheduled hain.`,
        primaryCta: 'View Upcoming Renewals',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'thinking',
      }),
    ],
    en: [
      ({ amount, count, mask }) => ({
        title: 'Plan ahead!',
        description: mask
          ? `You have ${count} upcoming renewals scheduled this week.`
          : `You have ${count} upcoming renewals worth ${amount} scheduled this week.`,
        primaryCta: 'View Upcoming Renewals',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'thinking',
      }),
      ({ amount, count, mask }) => ({
        title: "What's coming up?",
        description: mask
          ? `${count} subscription renewals are scheduled over the next 7 days.`
          : `${amount} in scheduled subscription payments are coming up over the next 7 days.`,
        primaryCta: 'View Upcoming Renewals',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'thinking',
      }),
    ],
    hi: [
      ({ amount, count, mask }) => ({
        title: 'आगे की योजना बनाएं!',
        description: mask
          ? `इस सप्ताह आपके ${count} आगामी सब्सक्रिप्शन रिन्यूअल शेड्यूल हैं।`
          : `इस सप्ताह आपके ${count} आगामी सब्सक्रिप्शन रिन्यूअल (${amount}) शेड्यूल हैं।`,
        primaryCta: 'आगामी रिन्यूअल देखें',
        dismissLabel: 'हटाएं',
        mascotEmotion: 'thinking',
      }),
    ],
  },
  subscription_spending_summary: {
    hinglish: [
      ({ amount, count, mask }) => ({
        title: 'Aapke subscriptions, ek nazar mein.',
        description: mask
          ? `Is mahine aapne ${count} subscriptions par recorded payments kiye.`
          : `Is mahine aapne ${count} subscriptions par ${amount} spend kiye hain.`,
        primaryCta: 'View Subscriptions',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'celebrating',
      }),
      ({ amount, count, mask }) => ({
        title: 'Ek quick monthly recap.',
        description: mask
          ? `Is mahine ${count} subscriptions ke payments record hue hain.`
          : `Is mahine aapke recorded subscription payments total ${amount} hain.`,
        primaryCta: 'View Subscriptions',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'celebrating',
      }),
    ],
    en: [
      ({ amount, count, mask }) => ({
        title: 'Your subscriptions, in sight.',
        description: mask
          ? `You've recorded payments across ${count} subscription${count === 1 ? '' : 's'} this month.`
          : `You've spent ${amount} across ${count} subscription${count === 1 ? '' : 's'} this month.`,
        primaryCta: 'View Subscriptions',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'celebrating',
      }),
      ({ amount, count, mask }) => ({
        title: 'A quick monthly recap.',
        description: mask
          ? `Your recorded payments cover ${count} subscription${count === 1 ? '' : 's'} this month.`
          : `Your recorded subscription payments total ${amount} this month.`,
        primaryCta: 'View Subscriptions',
        dismissLabel: 'Dismiss',
        mascotEmotion: 'celebrating',
      }),
    ],
    hi: [
      ({ amount, count, mask }) => ({
        title: 'आपके सब्सक्रिप्शन, एक नज़र में।',
        description: mask
          ? `इस महीने आपने ${count} सब्सक्रिप्शन पर भुगतान रिकॉर्ड किए हैं।`
          : `इस महीने आपने ${count} सब्सक्रिप्शन पर ${amount} खर्च किए हैं।`,
        primaryCta: 'सब्सक्रिप्शन देखें',
        dismissLabel: 'हटाएं',
        mascotEmotion: 'celebrating',
      }),
    ],
  },
};

let globalVariationCounter = 0;

export const ZenoMomentsService = {
  isSupported(): boolean {
    return Platform.OS === 'android' && !!ZenoMomentsModule;
  },

  async isOverlayPermissionGranted(): Promise<boolean> {
    if (!this.isSupported()) return false;
    try {
      return await ZenoMomentsModule.isOverlayPermissionGranted();
    } catch {
      return false;
    }
  },

  async requestOverlayPermission(): Promise<boolean> {
    if (!this.isSupported()) return false;
    try {
      return await ZenoMomentsModule.requestOverlayPermission();
    } catch {
      return false;
    }
  },

  async showFloatingMoment(
    type: ZenoMomentKey,
    amount: string = '₹2,400',
    merchant: string = 'Shopping',
    category: string = 'Shopping'
  ): Promise<boolean> {
    if (!this.isSupported()) return false;
    try {
      return await ZenoMomentsModule.showFloatingMoment(type, amount, merchant, category);
    } catch {
      return false;
    }
  },

  async dismissFloatingMoment(): Promise<boolean> {
    if (!this.isSupported()) return false;
    try {
      return await ZenoMomentsModule.dismissFloatingMoment();
    } catch {
      return false;
    }
  },

  async testFloatingMoment(type?: ZenoMomentKey): Promise<boolean> {
    if (!this.isSupported()) return false;
    try {
      return await ZenoMomentsModule.testFloatingMoment(type || null);
    } catch {
      return false;
    }
  },

  async getSettings(): Promise<ZenoMomentSettings> {
    if (!this.isSupported()) {
      return {
        enabled: true,
        floatingOverlayEnabled: true,
        hasOverlayPermission: false,
        language: 'hinglish',
        personality: 'funny',
        maskAmounts: false,
        quietHoursEnabled: true,
        quietHoursStart: 22,
        quietHoursEnd: 8,
        frequency: 'once_daily',
      };
    }
    try {
      const data = await ZenoMomentsModule.getSettings();
      return {
        enabled: !!data.enabled,
        floatingOverlayEnabled: !!data.floatingOverlayEnabled,
        hasOverlayPermission: !!data.hasOverlayPermission,
        language: (data.language as ZenoMomentLanguage) || 'hinglish',
        personality: (data.personality as ZenoMomentPersonality) || 'funny',
        maskAmounts: !!data.maskAmounts,
        quietHoursEnabled: !!data.quietHoursEnabled,
        quietHoursStart: Number(data.quietHoursStart) || 22,
        quietHoursEnd: Number(data.quietHoursEnd) || 8,
        frequency: (data.frequency as ZenoMomentFrequency) || 'once_daily',
        lastMomentTime: data.lastMomentTime ? Number(data.lastMomentTime) : undefined,
        lastMomentType: data.lastMomentType || undefined,
      };
    } catch {
      return {
        enabled: true,
        floatingOverlayEnabled: true,
        hasOverlayPermission: false,
        language: 'hinglish',
        personality: 'funny',
        maskAmounts: false,
        quietHoursEnabled: true,
        quietHoursStart: 22,
        quietHoursEnd: 8,
        frequency: 'once_daily',
      };
    }
  },

  async updateSettings(settings: Partial<ZenoMomentSettings>): Promise<boolean> {
    if (!this.isSupported()) return false;
    try {
      return await ZenoMomentsModule.updateSettings(settings);
    } catch {
      return false;
    }
  },

  async getPendingDeferredMoments(): Promise<DeferredMoment[]> {
    if (!this.isSupported()) return [];
    try {
      const rawList: string[] = await ZenoMomentsModule.getPendingDeferredMoments();
      return rawList.map((item) => JSON.parse(item));
    } catch {
      return [];
    }
  },

  async clearDeferredMoments(): Promise<boolean> {
    if (!this.isSupported()) return false;
    try {
      return await ZenoMomentsModule.clearDeferredMoments();
    } catch {
      return false;
    }
  },

  getMomentContent(
    type: ZenoMomentKey,
    language: ZenoMomentLanguage = 'hinglish',
    params: {
      amount?: string;
      merchant?: string;
      category?: string;
    count?: number;
      streak?: number;
      mask?: boolean;
      variationIndex?: number;
      daysUntilDue?: number;
    } = {}
  ): MomentContent {
    const rawEntry =
      MOMENT_TITLES_AND_DESCRIPTIONS[type]?.[language] ||
      MOMENT_TITLES_AND_DESCRIPTIONS.spending_reality_check.hinglish;

    const list: MomentContentGenerator[] = Array.isArray(rawEntry) ? rawEntry : [rawEntry];
    const idx =
      params.variationIndex !== undefined
        ? Math.abs(params.variationIndex) % list.length
        : (globalVariationCounter++) % list.length;

    const generator = list[idx] || list[0];
    return generator({
      amount: params.amount || '₹2,400',
      merchant: params.merchant || 'Shopping',
      category: params.category || 'Shopping',
      count: params.count ?? 5,
      streak: params.streak || 2,
      mask: !!params.mask,
      daysUntilDue: params.daysUntilDue,
    });
  },

  async evaluateSubscriptionMomentsNative(): Promise<boolean> {
    if (!this.isSupported()) return false;
    try {
      return await ZenoMomentsModule.evaluateSubscriptionMoments?.();
    } catch {
      return false;
    }
  },

  async scheduleSubscriptionMomentCheck(): Promise<boolean> {
    if (!this.isSupported()) return false;
    try {
      return await ZenoMomentsModule.scheduleSubscriptionMomentCheck?.();
    } catch {
      return false;
    }
  },
};
