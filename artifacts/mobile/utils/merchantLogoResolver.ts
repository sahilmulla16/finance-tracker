/**
 * Zeno Finance — Centralized Merchant Logo Recognition & Mapping Engine
 *
 * Deterministic local merchant brand identification with priority matching,
 * alias resolution, false-positive protection, and asset binding.
 */

// Node/test environment polyfill for binary asset requires
if (typeof require !== "undefined" && (require as any).extensions) {
  const req = require as any;
  if (!req.extensions[".jpg"]) {
    req.extensions[".jpg"] = (m: any, filename: string) => {
      m.exports = filename;
    };
  }
  if (!req.extensions[".webp"]) {
    req.extensions[".webp"] = (m: any, filename: string) => {
      m.exports = filename;
    };
  }
}

// Asset requires (Metro static bundling with WebP assets)
export const LOGO_ASSETS = {
  airtel: require("@/assets/logos/Airtel.webp"),
  amazon: require("@/assets/logos/Amazon.webp"),
  appletv: require("@/assets/logos/Apple-TV+.webp"),
  blinkit: require("@/assets/logos/blinkit.webp"),
  chatgpt: require("@/assets/logos/Chatgpt.webp"),
  claude: require("@/assets/logos/Claude.webp"),
  disney: require("@/assets/logos/Disney.webp"),
  flipkart: require("@/assets/logos/Flipkart.webp"),
  gemini: require("@/assets/logos/gemini.webp"),
  google: require("@/assets/logos/google.webp"),
  higgsfield: require("@/assets/logos/Higgsfield.webp"),
  jio: require("@/assets/logos/Jio.webp"),
  jiohotstar: require("@/assets/logos/JioHotstar.webp"),
  meesho: require("@/assets/logos/meesho.webp"),
  microsoft: require("@/assets/logos/Microsoft.webp"),
  myntra: require("@/assets/logos/Myntra.webp"),
  netflix: require("@/assets/logos/netflix.webp"),
  ola: require("@/assets/logos/Ola.webp"),
  playstation: require("@/assets/logos/playstation.webp"),
  primevideo: require("@/assets/logos/primevideo.webp"),
  rapido: require("@/assets/logos/Rapido.webp"),
  spotify: require("@/assets/logos/spotify.webp"),
  swiggy: require("@/assets/logos/Swiggy.webp"),
  uber: require("@/assets/logos/uber.webp"),
  vodafone: require("@/assets/logos/vodafone.webp"),
  youtube: require("@/assets/logos/youtube.webp"),
  zepto: require("@/assets/logos/zepto.webp"),
  zomato: require("@/assets/logos/Zomato.webp"),
  // New subscription & service logos
  "1password": require("@/assets/logos/1password.webp"),
  onepassword: require("@/assets/logos/1password.webp"),
  canva: require("@/assets/logos/canva.webp"),
  cred: require("@/assets/logos/cred.webp"),
  duolingo: require("@/assets/logos/duolingo.webp"),
  figma: require("@/assets/logos/figma.webp"),
  hbo: require("@/assets/logos/hbo.webp"),
  icloud: require("@/assets/logos/icloud.webp"),
  applemusic: require("@/assets/logos/applemusic.webp"),
  notion: require("@/assets/logos/notion.webp"),
  // Bank logos
  hdfc: require("@/assets/logos/hdfc.webp"),
  sbi: require("@/assets/logos/sbi.webp"),
  icici: require("@/assets/logos/icici.webp"),
  axis: require("@/assets/logos/axis.webp"),
  kotak: require("@/assets/logos/kotak.webp"),
  baroda: require("@/assets/logos/baroda.webp"),
  canara: require("@/assets/logos/canara.webp"),
};

export interface MerchantBrandDef {
  id: string;
  displayName: string;
  source: any;
  fallbackSource: any;
  backgroundColor: string;
  isDarkBackground: boolean;
  priority: number; // Higher number = checked earlier
  aliases: string[];
  patterns: RegExp[];
}

/**
 * Curated brand definitions for all 28 assets in assets/logos
 */
export const MERCHANT_BRANDS: Record<string, MerchantBrandDef> = {
  // ── High Priority (Specific before Generic) ──────────────────────────────
  primevideo: {
    id: "primevideo",
    displayName: "Prime Video",
    source: LOGO_ASSETS.primevideo,
    fallbackSource: LOGO_ASSETS.primevideo,
    backgroundColor: "#1D98FF",
    isDarkBackground: false,
    priority: 110,
    aliases: [
      "prime video",
      "primevideo",
      "amazon prime video",
      "amazon prime",
      "amzn prime",
    ],
    patterns: [
      /\b(?:amazon\s+)?prime\s*video\b/i,
      /\bamazon\s+prime\b/i,
      /\bamzn\s+prime\b/i,
    ],
  },
  jiohotstar: {
    id: "jiohotstar",
    displayName: "JioHotstar",
    source: LOGO_ASSETS.jiohotstar,
    fallbackSource: LOGO_ASSETS.jiohotstar,
    backgroundColor: "#7E44DA",
    isDarkBackground: true,
    priority: 110,
    aliases: [
      "jiohotstar",
      "jio hotstar",
      "jiocinema",
      "jio cinema",
      "hotstar",
      "disney+ hotstar",
      "disney hotstar",
    ],
    patterns: [
      /\bjio\s*(?:hotstar|cinema)\b/i,
      /\bhotstar\b/i,
      /\bdisney\+?\s*hotstar\b/i,
    ],
  },
  applemusic: {
    id: "applemusic",
    displayName: "Apple Music",
    source: LOGO_ASSETS.applemusic,
    fallbackSource: LOGO_ASSETS.applemusic,
    backgroundColor: "#FA233B",
    isDarkBackground: true,
    priority: 108,
    aliases: [
      "apple music",
      "apple-music",
      "applemusic",
      "itunes music",
      "itunes store",
    ],
    patterns: [
      /\bapple\s*music\b/i,
      /\bitunes\s*music\b/i,
    ],
  },
  icloud: {
    id: "icloud",
    displayName: "Apple iCloud",
    source: LOGO_ASSETS.icloud,
    fallbackSource: LOGO_ASSETS.icloud,
    backgroundColor: "#FFFFFF",
    isDarkBackground: false,
    priority: 108,
    aliases: [
      "apple icloud",
      "icloud",
      "apple storage",
      "icloud storage",
      "apple.com/icloud",
      "icloud drive",
    ],
    patterns: [
      /\b(?:apple\s+)?icloud(?:\s+drive|\s+storage)?\b/i,
    ],
  },
  appletv: {
    id: "appletv",
    displayName: "Apple TV+",
    source: LOGO_ASSETS.appletv,
    fallbackSource: LOGO_ASSETS.appletv,
    backgroundColor: "#040406",
    isDarkBackground: true,
    priority: 105,
    aliases: [
      "apple tv+",
      "apple tv plus",
      "apple tv",
      "appletv",
      "apple.com/bill",
      "apple.com bill",
      "apple bill",
      "itunes",
    ],
    patterns: [
      /\bapple\s*tv(?:\+|plus)?\b/i,
      /\bappletv\b/i,
      /\bapple(?:\.com)?[\s\/]+bill\b/i,
      /\bitunes\b/i,
    ],
  },
  chatgpt: {
    id: "chatgpt",
    displayName: "ChatGPT",
    source: LOGO_ASSETS.chatgpt,
    fallbackSource: LOGO_ASSETS.chatgpt,
    backgroundColor: "#FFFFFF",
    isDarkBackground: false,
    priority: 100,
    aliases: [
      "chatgpt",
      "chat gpt",
      "openai",
      "openai subscription",
      "chatgpt plus",
      "chatgpt-plus",
    ],
    patterns: [
      /\bchat\s*gpt(?:\s*plus)?\b/i,
      /\bopenai(?:\s*sub\w*)?\b/i,
    ],
  },
  claude: {
    id: "claude",
    displayName: "Claude",
    source: LOGO_ASSETS.claude,
    fallbackSource: LOGO_ASSETS.claude,
    backgroundColor: "#D96F51",
    isDarkBackground: true,
    priority: 100,
    aliases: ["claude", "claude ai", "anthropic", "claude pro", "claude.ai"],
    patterns: [
      /\bclaude(?:\s*ai|\s*pro)?\b/i,
      /\banthropic\b/i,
    ],
  },
  gemini: {
    id: "gemini",
    displayName: "Gemini",
    source: LOGO_ASSETS.gemini,
    fallbackSource: LOGO_ASSETS.gemini,
    backgroundColor: "#FFFFFF",
    isDarkBackground: false,
    priority: 100,
    aliases: ["gemini", "google gemini", "gemini advanced", "google bard", "bard"],
    patterns: [
      /\b(?:google\s+)?gemini(?:\s+advanced)?\b/i,
      /\bgoogle\s+bard\b/i,
    ],
  },
  higgsfield: {
    id: "higgsfield",
    displayName: "Higgsfield",
    source: LOGO_ASSETS.higgsfield,
    fallbackSource: LOGO_ASSETS.higgsfield,
    backgroundColor: "#FFFFFF",
    isDarkBackground: false,
    priority: 100,
    aliases: ["higgsfield", "higgsfield ai", "higgsfield.ai"],
    patterns: [/\bhiggsfield(?:\s*ai)?\b/i],
  },
  youtube: {
    id: "youtube",
    displayName: "YouTube",
    source: LOGO_ASSETS.youtube,
    fallbackSource: LOGO_ASSETS.youtube,
    backgroundColor: "#FFFFFF",
    isDarkBackground: false,
    priority: 100,
    aliases: [
      "youtube",
      "youtube premium",
      "youtube music",
      "yt premium",
      "google youtube",
      "yt music",
    ],
    patterns: [
      /\byoutube(?:\s+premium|\s+music)?\b/i,
      /\byt\s+(?:premium|music)\b/i,
      /\bgoogle\s*youtube\b/i,
    ],
  },

  // ── Standard Brands ───────────────────────────────────────────────────────
  airtel: {
    id: "airtel",
    displayName: "Airtel",
    source: LOGO_ASSETS.airtel,
    fallbackSource: LOGO_ASSETS.airtel,
    backgroundColor: "#EE1C25",
    isDarkBackground: true,
    priority: 80,
    aliases: [
      "airtel",
      "bharti airtel",
      "airtel prepaid",
      "airtel postpaid",
      "airtel prepay",
      "airtel postpay",
      "airtel payments bank",
      "airtel thanks",
      "airtel xstream",
      "airtel fiber",
      "airtel dth",
      "airtel recharge",
    ],
    patterns: [
      /\bairtel\b/i,
      /\bbharti\s*airtel\b/i,
    ],
  },
  blinkit: {
    id: "blinkit",
    displayName: "Blinkit",
    source: LOGO_ASSETS.blinkit,
    fallbackSource: LOGO_ASSETS.blinkit,
    backgroundColor: "#FFFFFF",
    isDarkBackground: false,
    priority: 80,
    aliases: ["blinkit", "blink it", "grofers", "blinkit commerce"],
    patterns: [
      /\bblink\s*it\b/i,
      /\bgrofers\b/i,
    ],
  },
  disney: {
    id: "disney",
    displayName: "Disney",
    source: LOGO_ASSETS.disney,
    fallbackSource: LOGO_ASSETS.disney,
    backgroundColor: "#0A1E54",
    isDarkBackground: true,
    priority: 80,
    aliases: ["disney", "walt disney", "disney+", "disney plus"],
    patterns: [
      /\bdisney(?:\+|plus)?\b/i,
      /\bwalt\s+disney\b/i,
    ],
  },
  flipkart: {
    id: "flipkart",
    displayName: "Flipkart",
    source: LOGO_ASSETS.flipkart,
    fallbackSource: LOGO_ASSETS.flipkart,
    backgroundColor: "#F3E72B",
    isDarkBackground: false,
    priority: 80,
    aliases: ["flipkart", "flipkart internet", "flipkart pay", "supercoins"],
    patterns: [/\bflipkart\b/i],
  },
  meesho: {
    id: "meesho",
    displayName: "Meesho",
    source: LOGO_ASSETS.meesho,
    fallbackSource: LOGO_ASSETS.meesho,
    backgroundColor: "#590844",
    isDarkBackground: true,
    priority: 80,
    aliases: ["meesho", "fashnear"],
    patterns: [/\bmeesho\b/i, /\bfashnear\b/i],
  },
  microsoft: {
    id: "microsoft",
    displayName: "Microsoft",
    source: LOGO_ASSETS.microsoft,
    fallbackSource: LOGO_ASSETS.microsoft,
    backgroundColor: "#FFFFFF",
    isDarkBackground: false,
    priority: 80,
    aliases: [
      "microsoft",
      "msft",
      "microsoft 365",
      "office 365",
      "xbox",
      "azure",
      "microsoft store",
      "ms store",
    ],
    patterns: [
      /\bmicrosoft(?:\s*365|\s*store|\s*azure)?\b/i,
      /\bmsft\b/i,
      /\boffice\s*365\b/i,
      /\bxbox(?:\s+game\s+pass)?\b/i,
    ],
  },
  myntra: {
    id: "myntra",
    displayName: "Myntra",
    source: LOGO_ASSETS.myntra,
    fallbackSource: LOGO_ASSETS.myntra,
    backgroundColor: "#F4EAE4",
    isDarkBackground: false,
    priority: 80,
    aliases: ["myntra", "myntra designs"],
    patterns: [/\bmyntra\b/i],
  },
  netflix: {
    id: "netflix",
    displayName: "Netflix",
    source: LOGO_ASSETS.netflix,
    fallbackSource: LOGO_ASSETS.netflix,
    backgroundColor: "#000000",
    isDarkBackground: true,
    priority: 80,
    aliases: ["netflix", "nflx", "netflix.com"],
    patterns: [/\bnetflix(?:\.com)?\b/i, /\bnflx\b/i],
  },
  ola: {
    id: "ola",
    displayName: "Ola",
    source: LOGO_ASSETS.ola,
    fallbackSource: LOGO_ASSETS.ola,
    backgroundColor: "#FFFFFF",
    isDarkBackground: false,
    priority: 80,
    aliases: [
      "ola",
      "ola cabs",
      "ola ride",
      "ani technologies",
      "ola money",
      "ola electric",
    ],
    patterns: [
      /\bola(?:\s+cabs?|\s+rides?|\s+money|\s+electric)?\b/i,
      /\bani\s*tech\w*\b/i,
    ],
  },
  playstation: {
    id: "playstation",
    displayName: "PlayStation",
    source: LOGO_ASSETS.playstation,
    fallbackSource: LOGO_ASSETS.playstation,
    backgroundColor: "#004098",
    isDarkBackground: true,
    priority: 80,
    aliases: [
      "playstation",
      "ps5",
      "ps4",
      "ps plus",
      "playstation network",
      "psn",
      "sony interactive",
      "playstation store",
    ],
    patterns: [
      /\bplaystation(?:\s+network|\s+plus|\s+store)?\b/i,
      /\bps[45]\b/i,
      /\bpsn\b/i,
      /\bps\s*plus\b/i,
    ],
  },
  rapido: {
    id: "rapido",
    displayName: "Rapido",
    source: LOGO_ASSETS.rapido,
    fallbackSource: LOGO_ASSETS.rapido,
    backgroundColor: "#FEC925",
    isDarkBackground: false,
    priority: 80,
    aliases: [
      "rapido",
      "rapido bike",
      "rapido auto",
      "rapido ride",
      "roppen transportation",
    ],
    patterns: [
      /\brapido\b/i,
      /\broppen\s*transport\w*\b/i,
    ],
  },
  spotify: {
    id: "spotify",
    displayName: "Spotify",
    source: LOGO_ASSETS.spotify,
    fallbackSource: LOGO_ASSETS.spotify,
    backgroundColor: "#000000",
    isDarkBackground: true,
    priority: 80,
    aliases: ["spotify", "spotify premium", "spotify india", "spotify ab"],
    patterns: [/\bspotify\b/i],
  },
  swiggy: {
    id: "swiggy",
    displayName: "Swiggy",
    source: LOGO_ASSETS.swiggy,
    fallbackSource: LOGO_ASSETS.swiggy,
    backgroundColor: "#FF5100",
    isDarkBackground: true,
    priority: 80,
    aliases: [
      "swiggy",
      "swiggy instamart",
      "instamart",
      "swiggy dineout",
      "swiggy one",
      "bundl technologies",
    ],
    patterns: [
      /\bswiggy\b/i,
      /\binstamart\b/i,
      /\bbundl\s*tech\w*\b/i,
    ],
  },
  uber: {
    id: "uber",
    displayName: "Uber",
    source: LOGO_ASSETS.uber,
    fallbackSource: LOGO_ASSETS.uber,
    backgroundColor: "#000000",
    isDarkBackground: true,
    priority: 80,
    aliases: [
      "uber",
      "uber trip",
      "uber rides",
      "uber eats",
      "uber india",
      "uber bv",
    ],
    patterns: [
      /\buber(?:\s+trip|\s+rides?|\s+eats|\s+india|\s+bv)?\b/i,
    ],
  },
  vodafone: {
    id: "vodafone",
    displayName: "Vodafone / Vi",
    source: LOGO_ASSETS.vodafone,
    fallbackSource: LOGO_ASSETS.vodafone,
    backgroundColor: "#FE0000",
    isDarkBackground: true,
    priority: 80,
    aliases: [
      "vodafone",
      "vodafone idea",
      "vi recharge",
      "vi prepaid",
      "vi postpaid",
      "vi bill",
      "vi mobile",
      "voda",
    ],
    patterns: [
      /\bvodafone(?:\s*idea)?\b/i,
      /\bvoda\b/i,
      /\bvi\s+(?:recharge|prepaid|postpaid|bill|mobile|telecom)\b/i,
      /^(?:vi)$/i,
    ],
  },
  zepto: {
    id: "zepto",
    displayName: "Zepto",
    source: LOGO_ASSETS.zepto,
    fallbackSource: LOGO_ASSETS.zepto,
    backgroundColor: "#7E2AB8",
    isDarkBackground: true,
    priority: 80,
    aliases: ["zepto", "zeptonow", "zepto cafe", "kiranakart"],
    patterns: [/\bzepto\w*\b/i, /\bkiranakart\b/i],
  },
  zomato: {
    id: "zomato",
    displayName: "Zomato",
    source: LOGO_ASSETS.zomato,
    fallbackSource: LOGO_ASSETS.zomato,
    backgroundColor: "#3E0309",
    isDarkBackground: true,
    priority: 80,
    aliases: ["zomato", "zomato gold", "zomato limited", "feeding india"],
    patterns: [/\bzomato\b/i],
  },
  onepassword: {
    id: "onepassword",
    displayName: "1Password",
    source: LOGO_ASSETS.onepassword,
    fallbackSource: LOGO_ASSETS.onepassword,
    backgroundColor: "#0A85EA",
    isDarkBackground: true,
    priority: 85,
    aliases: [
      "1password",
      "onepassword",
      "1 password",
      "agilebits",
    ],
    patterns: [
      /\b(?:1|one)\s*password\b/i,
      /\bagilebits\b/i,
    ],
  },
  canva: {
    id: "canva",
    displayName: "Canva",
    source: LOGO_ASSETS.canva,
    fallbackSource: LOGO_ASSETS.canva,
    backgroundColor: "#00C4CC",
    isDarkBackground: false,
    priority: 80,
    aliases: ["canva", "canva pro"],
    patterns: [/\bcanva(?:\s*pro)?\b/i],
  },
  cred: {
    id: "cred",
    displayName: "CRED",
    source: LOGO_ASSETS.cred,
    fallbackSource: LOGO_ASSETS.cred,
    backgroundColor: "#0D0E11",
    isDarkBackground: true,
    priority: 85,
    aliases: ["cred", "cred pay", "cred garage", "dreamplug"],
    patterns: [/\bcred\b/i, /\bdreamplug\b/i],
  },
  duolingo: {
    id: "duolingo",
    displayName: "Duolingo",
    source: LOGO_ASSETS.duolingo,
    fallbackSource: LOGO_ASSETS.duolingo,
    backgroundColor: "#58CC02",
    isDarkBackground: false,
    priority: 80,
    aliases: ["duolingo", "super duolingo", "duo"],
    patterns: [/\bduolingo\b/i],
  },
  figma: {
    id: "figma",
    displayName: "Figma",
    source: LOGO_ASSETS.figma,
    fallbackSource: LOGO_ASSETS.figma,
    backgroundColor: "#1E1E1E",
    isDarkBackground: true,
    priority: 80,
    aliases: ["figma", "figma professional"],
    patterns: [/\bfigma\b/i],
  },
  hbo: {
    id: "hbo",
    displayName: "HBO",
    source: LOGO_ASSETS.hbo,
    fallbackSource: LOGO_ASSETS.hbo,
    backgroundColor: "#000000",
    isDarkBackground: true,
    priority: 85,
    aliases: ["hbo", "hbo max", "max", "hbo go"],
    patterns: [/\bhbo(?:\s*max)?\b/i, /\bmax\.com\b/i],
  },
  notion: {
    id: "notion",
    displayName: "Notion",
    source: LOGO_ASSETS.notion,
    fallbackSource: LOGO_ASSETS.notion,
    backgroundColor: "#FFFFFF",
    isDarkBackground: false,
    priority: 80,
    aliases: ["notion", "notion plus", "notion ai", "notion.so"],
    patterns: [/\bnotion(?:\.so)?\b/i],
  },
  hdfc: {
    id: "hdfc",
    displayName: "HDFC Bank",
    source: LOGO_ASSETS.hdfc,
    fallbackSource: LOGO_ASSETS.hdfc,
    backgroundColor: "#004C8F",
    isDarkBackground: true,
    priority: 75,
    aliases: ["hdfc", "hdfc bank", "hdfcbank", "hdfc direct"],
    patterns: [/\bhdfc(?:\s*bank)?\b/i],
  },
  sbi: {
    id: "sbi",
    displayName: "State Bank of India",
    source: LOGO_ASSETS.sbi,
    fallbackSource: LOGO_ASSETS.sbi,
    backgroundColor: "#0A3A82",
    isDarkBackground: true,
    priority: 75,
    aliases: ["sbi", "state bank of india", "state bank", "sbionline", "sbi bank"],
    patterns: [/\bsbi(?:\s*bank)?\b/i, /\bstate\s+bank\s+(?:of\s+)?india\b/i],
  },
  icici: {
    id: "icici",
    displayName: "ICICI Bank",
    source: LOGO_ASSETS.icici,
    fallbackSource: LOGO_ASSETS.icici,
    backgroundColor: "#85181A",
    isDarkBackground: true,
    priority: 75,
    aliases: ["icici", "icici bank", "icicibank", "icici direct"],
    patterns: [/\bicici(?:\s*bank)?\b/i],
  },
  axis: {
    id: "axis",
    displayName: "Axis Bank",
    source: LOGO_ASSETS.axis,
    fallbackSource: LOGO_ASSETS.axis,
    backgroundColor: "#861F41",
    isDarkBackground: true,
    priority: 75,
    aliases: ["axis", "axis bank", "axisbank", "uti bank"],
    patterns: [/\baxis(?:\s*bank)?\b/i],
  },
  kotak: {
    id: "kotak",
    displayName: "Kotak Mahindra Bank",
    source: LOGO_ASSETS.kotak,
    fallbackSource: LOGO_ASSETS.kotak,
    backgroundColor: "#ED1C24",
    isDarkBackground: true,
    priority: 75,
    aliases: ["kotak", "kotak mahindra", "kotak bank", "kotak mahindra bank", "kotak811", "811"],
    patterns: [/\bkotak(?:\s*mahindra)?(?:\s*bank)?\b/i, /\bkotak\s*811\b/i],
  },
  baroda: {
    id: "baroda",
    displayName: "Bank of Baroda",
    source: LOGO_ASSETS.baroda,
    fallbackSource: LOGO_ASSETS.baroda,
    backgroundColor: "#F26522",
    isDarkBackground: true,
    priority: 75,
    aliases: ["bank of baroda", "baroda", "bob", "bob bank"],
    patterns: [/\b(?:bank\s+of\s+)?baroda\b/i, /\bbob\s*bank\b/i],
  },
  canara: {
    id: "canara",
    displayName: "Canara Bank",
    source: LOGO_ASSETS.canara,
    fallbackSource: LOGO_ASSETS.canara,
    backgroundColor: "#004A97",
    isDarkBackground: true,
    priority: 75,
    aliases: ["canara", "canara bank"],
    patterns: [/\bcanara(?:\s*bank)?\b/i],
  },

  // ── Broad Parent Brands (Lowest Priority) ─────────────────────────────────
  google: {
    id: "google",
    displayName: "Google",
    source: LOGO_ASSETS.google,
    fallbackSource: LOGO_ASSETS.google,
    backgroundColor: "#FFFFFF",
    isDarkBackground: false,
    priority: 40,
    aliases: [
      "google",
      "google play",
      "google pay",
      "gpay",
      "google one",
      "google storage",
      "google cloud",
      "play store",
      "google workspace",
    ],
    patterns: [
      /\bgoogle(?:\s+play|\s+pay|\s+one|\s+cloud|\s+storage|\s+workspace)?\b/i,
      /\bgpay\b/i,
      /\bplay\s*store\b/i,
    ],
  },
  amazon: {
    id: "amazon",
    displayName: "Amazon",
    source: LOGO_ASSETS.amazon,
    fallbackSource: LOGO_ASSETS.amazon,
    backgroundColor: "#E0B974",
    isDarkBackground: false,
    priority: 20,
    aliases: [
      "amazon",
      "amazon pay",
      "amazon seller",
      "amzn",
      "amazon.in",
      "amazon retail",
      "amazon web services",
      "aws",
      "amazon pantry",
      "amazon fresh",
    ],
    patterns: [
      /\bamazon(?:\s+pay|\s+seller|\s+retail|\s+fresh|\s+pantry)?\b/i,
      /\bamzn\b/i,
      /\baws\b/i,
    ],
  },
  jio: {
    id: "jio",
    displayName: "Jio",
    source: LOGO_ASSETS.jio,
    fallbackSource: LOGO_ASSETS.jio,
    backgroundColor: "#FFFFFF",
    isDarkBackground: false,
    priority: 20,
    aliases: [
      "jio",
      "reliance jio",
      "jio fiber",
      "jiofiber",
      "jio prepaid",
      "jio postpaid",
      "jio recharge",
      "myjio",
      "jio payments",
    ],
    patterns: [
      /\b(?:reliance\s+)?jio(?:\s+fiber|\s+prepaid|\s+postpaid|\s+recharge|\s+telecom)?\b/i,
      /\bmyjio\b/i,
    ],
  },
};

/**
 * Pre-sorted brand list by priority (highest priority first)
 */
const SORTED_BRANDS = Object.values(MERCHANT_BRANDS).sort(
  (a, b) => b.priority - a.priority
);

/**
 * Common banking/payment prefixes to strip during normalization
 */
const BANK_PREFIXES = [
  /^(?:upi\/|upi-|upi\s+)/i,
  /^(?:pos\/|pos-|pos\s+)/i,
  /^(?:paid\s+to\s+|pay\s+to\s+|payment\s+to\s+|transfer\s+to\s+)/i,
  /^(?:purchase\s+at\s+|spent\s+at\s+)/i,
  /^(?:vpa\/|vpa\s+)/i,
  /^(?:imps\/|neft\/|rtgs\/)/i,
];

/**
 * Trailing bank reference numbers / order IDs / terminals
 */
const TRAILING_REF_REGEX = /[\/-]\d{5,18}$/;
const TRAILING_NUMERIC_ID = /\s+\d{4,18}$/;

/**
 * Entity / Corporate suffixes
 */
const ENTITY_SUFFIXES = [
  /\s+(?:pvt\.?\s*ltd\.?|private\s+limited|ltd\.?|limited|llp|inc\.?)$/i,
  /\s+(?:india|enterprises|retail|store|stores)$/i,
];

/**
 * Normalizes merchant names or transaction descriptions.
 * - Cleans punctuation, delimiters (*, -, _, @, /)
 * - Strips banking prefixes and entity suffixes
 * - Normalizes spacing and casing
 */
export function normalizeMerchantName(raw: string | undefined | null): string {
  if (!raw || typeof raw !== "string") return "";

  let text = raw.trim();
  if (!text) return "";

  // 1. Strip trailing bank references
  text = text.replace(TRAILING_REF_REGEX, "").trim();
  text = text.replace(TRAILING_NUMERIC_ID, "").trim();

  // 2. Strip bank prefixes
  for (const prefix of BANK_PREFIXES) {
    text = text.replace(prefix, "").trim();
  }

  // 3. Strip UPI VPA handles (@okaxis, @paytm, etc.)
  text = text.replace(/@[a-zA-Z0-9.\-_]+$/i, "").trim();

  // 4. Strip corporate suffixes
  for (const suffix of ENTITY_SUFFIXES) {
    text = text.replace(suffix, "").trim();
  }

  // 5. Replace separators (*, -, _, /, \) with spaces for keyword matching
  text = text.replace(/[*_/#\\:]+/g, " ");

  // 6. Collapse multiple whitespace characters into a single space
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * In-memory resolution cache for ultra-fast O(1) repeated lookups
 */
const RESOLUTION_CACHE = new Map<string, MerchantBrandDef | null>();
const MAX_CACHE_SIZE = 500;

export interface ResolveMerchantLogoOptions {
  merchant?: string | null;
  description?: string | null;
  category?: string | null;
}

/**
 * Internal single-text matcher against the sorted brands list
 */
function matchTextAgainstBrands(cleanText: string): MerchantBrandDef | null {
  if (!cleanText || cleanText.length < 2) return null;

  // 1. Check exact aliases / names
  for (const brand of SORTED_BRANDS) {
    if (brand.id === cleanText || brand.displayName.toLowerCase() === cleanText) {
      return brand;
    }
    for (const alias of brand.aliases) {
      if (alias === cleanText) {
        return brand;
      }
    }
  }

  // 2. Check prioritized regex patterns
  for (const brand of SORTED_BRANDS) {
    for (const pattern of brand.patterns) {
      if (pattern.test(cleanText)) {
        return brand;
      }
    }
  }

  // 3. Check alias inclusion with whole-word boundaries
  for (const brand of SORTED_BRANDS) {
    for (const alias of brand.aliases) {
      if (alias.length >= 3) {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (new RegExp(`\\b${escaped}\\b`, "i").test(cleanText)) {
          return brand;
        }
      }
    }
  }

  return null;
}

/**
 * Core Merchant Logo Resolver
 *
 * Matching Priority:
 * 1. Merchant name evidence (exact, alias, keyword)
 * 2. Transaction description evidence (specific before generic)
 * 3. Fallback: null (signals to use category icon)
 */
export function resolveMerchantLogo(
  options: ResolveMerchantLogoOptions
): MerchantBrandDef | null {
  const merchantRaw = (options.merchant || "").trim();
  const descriptionRaw = (options.description || "").trim();

  if (!merchantRaw && !descriptionRaw) {
    return null;
  }

  const cacheKey = `${merchantRaw}|${descriptionRaw}`;
  if (RESOLUTION_CACHE.has(cacheKey)) {
    return RESOLUTION_CACHE.get(cacheKey) || null;
  }

  let resolved: MerchantBrandDef | null = null;

  // Priority Rule: Prefer merchant name evidence over description when available
  if (merchantRaw) {
    const cleanMerchant = normalizeMerchantName(merchantRaw);
    resolved = matchTextAgainstBrands(cleanMerchant);
  }

  // If not resolved from merchant name, inspect transaction description
  if (!resolved && descriptionRaw) {
    const cleanDesc = normalizeMerchantName(descriptionRaw);
    resolved = matchTextAgainstBrands(cleanDesc);
  }

  // Update LRU-style cache
  if (RESOLUTION_CACHE.size >= MAX_CACHE_SIZE) {
    const firstKey = RESOLUTION_CACHE.keys().next().value;
    if (firstKey) RESOLUTION_CACHE.delete(firstKey);
  }
  RESOLUTION_CACHE.set(cacheKey, resolved);

  return resolved;
}

/**
 * Clear the cache (useful for test isolation)
 */
export function clearMerchantLogoCache(): void {
  RESOLUTION_CACHE.clear();
}
