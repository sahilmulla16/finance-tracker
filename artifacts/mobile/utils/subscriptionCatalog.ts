/**
 * Zeno Finance — Curated Subscription & Recurring Payments Catalog
 *
 * Local-first catalog featuring:
 * 1. Essentials Templates (Gym, Wi-Fi, EMI, SIP, Rent, Fee, TV/DTH, Mobile Plan, PUC, etc.)
 * 2. Popular Services (1Password, Airtel, Prime Video, Apple Music, iCloud, Blinkist, Canva, ChatGPT, Claude, Duolingo, HBO, JioHotstar, Netflix, Spotify, YouTube Premium, etc.)
 * 3. Categorization & fast local search
 */

import { type RecurrenceFrequency, type SubscriptionKind } from "./recurringPayments";
import {
  isValidCategoryVisualId,
  VALID_CATEGORY_VISUAL_IDS,
  type CategoryVisualId,
} from "@/constants/categoryVisualIds";
import { LOGO_ASSETS, resolveMerchantLogo } from "./merchantLogoResolver";

export interface SubscriptionCatalogCategory {
  id: string;
  name: string;
  icon: string; // Feather icon name or emoji representation
}

export const CATALOG_CATEGORIES: SubscriptionCatalogCategory[] = [
  { id: "all", name: "All", icon: "grid" },
  { id: "entertainment", name: "Entertainment", icon: "film" },
  { id: "music", name: "Music", icon: "music" },
  { id: "insurance", name: "Insurance", icon: "shield" },
  { id: "productivity", name: "Productivity", icon: "zap" },
  { id: "ai_tools", name: "AI Tools", icon: "cpu" },
  { id: "cloud_storage", name: "Cloud Storage", icon: "cloud" },
  { id: "internet", name: "Internet", icon: "wifi" },
  { id: "education", name: "Education", icon: "book-open" },
  { id: "finance", name: "Finance", icon: "dollar-sign" },
  { id: "utilities", name: "Utilities", icon: "tool" },
  { id: "fitness", name: "Fitness", icon: "activity" },
  { id: "other", name: "Other", icon: "package" },
];

export interface EssentialTemplateItem {
  id: string;
  name: string;
  category: string;
  categoryId: string;
  kind: SubscriptionKind;
  icon: string; // Feather icon fallback name
  visualId: CategoryVisualId; // Existing Zeno SVG category illustration ID
  brandColor: string;
  defaultFrequency: RecurrenceFrequency;
  defaultPrice?: number;
  keywords: string[];
}

export const ESSENTIAL_TEMPLATES: EssentialTemplateItem[] = [
  {
    id: "essential-gym",
    name: "Gym",
    category: "Fitness",
    categoryId: "fitness",
    kind: "subscription",
    icon: "activity",
    visualId: "fitness",
    brandColor: "#FFFFFF",
    defaultFrequency: "MONTHLY",
    defaultPrice: 1500,
    keywords: ["gym", "fitness", "workout", "crossfit", "trainer"],
  },
  {
    id: "essential-wifi",
    name: "Wi-Fi",
    category: "Internet",
    categoryId: "internet",
    kind: "bill",
    icon: "wifi",
    visualId: "cloud",
    brandColor: "#00B4D8",
    defaultFrequency: "MONTHLY",
    defaultPrice: 999,
    keywords: ["wifi", "wi-fi", "broadband", "internet", "fiber"],
  },
  {
    id: "essential-emi",
    name: "EMI",
    category: "Finance",
    categoryId: "finance",
    kind: "emi",
    icon: "columns",
    visualId: "emi",
    brandColor: "#F7D66A",
    defaultFrequency: "MONTHLY",
    defaultPrice: 5000,
    keywords: ["emi", "loan", "installment", "car loan", "home loan"],
  },
  {
    id: "essential-sip",
    name: "SIP",
    category: "Finance",
    categoryId: "finance",
    kind: "other",
    icon: "trending-up",
    visualId: "investment",
    brandColor: "#7CFF66",
    defaultFrequency: "MONTHLY",
    defaultPrice: 2000,
    keywords: ["sip", "mutual fund", "investment", "stock", "zerodha", "groww"],
  },
  {
    id: "essential-rent",
    name: "Rent",
    category: "Utilities",
    categoryId: "utilities",
    kind: "bill",
    icon: "home",
    visualId: "rent",
    brandColor: "#FF8B9A",
    defaultFrequency: "MONTHLY",
    defaultPrice: 15000,
    keywords: ["rent", "house rent", "flat", "landlord", "pg"],
  },
  {
    id: "essential-fee",
    name: "Fee",
    category: "Education",
    categoryId: "education",
    kind: "bill",
    icon: "book",
    visualId: "education",
    brandColor: "#B7A8FF",
    defaultFrequency: "MONTHLY",
    defaultPrice: 3000,
    keywords: ["fee", "tuition", "school fee", "college", "coaching"],
  },
  {
    id: "essential-tv",
    name: "TV / DTH",
    category: "Entertainment",
    categoryId: "entertainment",
    kind: "bill",
    icon: "tv",
    visualId: "entertainment",
    brandColor: "#0077B6",
    defaultFrequency: "MONTHLY",
    defaultPrice: 450,
    keywords: ["tv", "dth", "tata play", "dish tv", "cable", "airtel dth"],
  },
  {
    id: "essential-mobile",
    name: "Mobile Plan",
    category: "Internet",
    categoryId: "internet",
    kind: "bill",
    icon: "smartphone",
    visualId: "subscriptions",
    brandColor: "#06D6A0",
    defaultFrequency: "MONTHLY",
    defaultPrice: 666,
    keywords: ["mobile plan", "recharge", "postpaid", "prepaid", "sim"],
  },
  {
    id: "essential-puc",
    name: "PUC",
    category: "Utilities",
    categoryId: "utilities",
    kind: "bill",
    icon: "truck",
    visualId: "fuel",
    brandColor: "#E63946",
    defaultFrequency: "YEARLY",
    defaultPrice: 150,
    keywords: ["puc", "pollution", "vehicle", "car pollution", "bike pollution"],
  },
  {
    id: "essential-electricity",
    name: "Electricity",
    category: "Utilities",
    categoryId: "utilities",
    kind: "bill",
    icon: "zap",
    visualId: "bills",
    brandColor: "#FFB703",
    defaultFrequency: "MONTHLY",
    defaultPrice: 1200,
    keywords: ["electricity", "power", "light bill", "bijli"],
  },
  {
    id: "essential-insurance",
    name: "Insurance",
    category: "Insurance",
    categoryId: "insurance",
    kind: "bill",
    icon: "shield",
    visualId: "insurance",
    brandColor: "#4361EE",
    defaultFrequency: "YEARLY",
    defaultPrice: 12000,
    keywords: ["insurance", "lic", "health insurance", "term insurance", "car insurance"],
  },
  {
    id: "essential-water",
    name: "Water",
    category: "Utilities",
    categoryId: "utilities",
    kind: "bill",
    icon: "droplet",
    visualId: "bills",
    brandColor: "#4CC9F0",
    defaultFrequency: "MONTHLY",
    defaultPrice: 300,
    keywords: ["water", "water bill", "jal board", "tanker"],
  },
];

export interface SubscriptionCatalogItem {
  id: string;
  name: string;
  category: string;
  categoryId: string;
  kind?: SubscriptionKind;
  defaultPrice?: number;
  defaultCurrency: string;
  defaultFrequency: RecurrenceFrequency;
  logoKey?: string;
  visualId?: CategoryVisualId;
  brandColor: string;
  website?: string;
  keywords: string[];
}

export const POPULAR_SERVICES: SubscriptionCatalogItem[] = [
  {
    id: "1password",
    name: "1Password",
    category: "Productivity",
    categoryId: "productivity",
    brandColor: "#0A85EA",
    defaultCurrency: "USD",
    defaultFrequency: "MONTHLY",
    defaultPrice: 2.99,
    logoKey: "1password",
    website: "https://1password.com",
    keywords: ["1password", "password manager", "vault"],
  },
  {
    id: "airtel",
    name: "Airtel",
    category: "Internet",
    categoryId: "internet",
    brandColor: "#E40000",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 999,
    logoKey: "airtel",
    website: "https://airtel.in",
    keywords: ["airtel", "airtel xstream", "airtel fiber", "airtel broadband"],
  },
  {
    id: "primevideo",
    name: "Prime Video",
    category: "Entertainment",
    categoryId: "entertainment",
    brandColor: "#00A8E1",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 299,
    logoKey: "primevideo",
    website: "https://primevideo.com",
    keywords: ["prime video", "amazon prime", "amazon prime video"],
  },
  {
    id: "apple_music",
    name: "Apple Music",
    category: "Music",
    categoryId: "music",
    brandColor: "#FA233B",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 99,
    logoKey: "applemusic",
    website: "https://music.apple.com",
    keywords: ["apple music", "itunes"],
  },
  {
    id: "apple_icloud",
    name: "Apple iCloud",
    category: "Cloud Storage",
    categoryId: "cloud_storage",
    brandColor: "#3399FF",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 75,
    logoKey: "icloud",
    website: "https://apple.com/icloud",
    keywords: ["apple icloud", "icloud", "apple storage", "apple one"],
  },
  {
    id: "blinkist",
    name: "Blinkist",
    category: "Education",
    categoryId: "education",
    brandColor: "#00E266",
    defaultCurrency: "INR",
    defaultFrequency: "YEARLY",
    defaultPrice: 2999,
    website: "https://blinkist.com",
    keywords: ["blinkist", "book summary", "audiobook"],
  },
  {
    id: "canva",
    name: "Canva",
    category: "Productivity",
    categoryId: "productivity",
    brandColor: "#00C4CC",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 499,
    logoKey: "canva",
    website: "https://canva.com",
    keywords: ["canva", "canva pro", "design"],
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    category: "AI Tools",
    categoryId: "ai_tools",
    brandColor: "#10A37F",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 1999,
    logoKey: "chatgpt",
    website: "https://chat.openai.com",
    keywords: ["chatgpt", "openai", "gpt-4", "gpt plus"],
  },
  {
    id: "claude",
    name: "Claude",
    category: "AI Tools",
    categoryId: "ai_tools",
    brandColor: "#D97706",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 1999,
    logoKey: "claude",
    website: "https://claude.ai",
    keywords: ["claude", "anthropic", "claude pro"],
  },
  {
    id: "cred",
    name: "CRED",
    category: "Finance",
    categoryId: "finance",
    brandColor: "#0D0E11",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 0,
    logoKey: "cred",
    website: "https://cred.club",
    keywords: ["cred", "cred pay", "credit card", "cred garage"],
  },
  {
    id: "duolingo",
    name: "Duolingo",
    category: "Education",
    categoryId: "education",
    brandColor: "#58CC02",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 249,
    logoKey: "duolingo",
    website: "https://duolingo.com",
    keywords: ["duolingo", "super duolingo", "language learning"],
  },
  {
    id: "hbo",
    name: "HBO",
    category: "Entertainment",
    categoryId: "entertainment",
    brandColor: "#B7A8FF",
    defaultCurrency: "USD",
    defaultFrequency: "MONTHLY",
    defaultPrice: 9.99,
    logoKey: "hbo",
    website: "https://max.com",
    keywords: ["hbo", "max", "hbo max"],
  },
  {
    id: "jiohotstar",
    name: "JioHotstar",
    category: "Entertainment",
    categoryId: "entertainment",
    brandColor: "#7E44DA",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 299,
    logoKey: "jiohotstar",
    website: "https://hotstar.com",
    keywords: ["jiohotstar", "jio hotstar", "disney hotstar", "hotstar", "jiocinema"],
  },
  {
    id: "netflix",
    name: "Netflix",
    category: "Entertainment",
    categoryId: "entertainment",
    brandColor: "#E50914",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 199,
    logoKey: "netflix",
    website: "https://netflix.com",
    keywords: ["netflix", "nflx"],
  },
  {
    id: "spotify",
    name: "Spotify",
    category: "Music",
    categoryId: "music",
    brandColor: "#1DB954",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 119,
    logoKey: "spotify",
    website: "https://spotify.com",
    keywords: ["spotify", "spotify premium", "spot"],
  },
  {
    id: "youtube",
    name: "YouTube Premium",
    category: "Entertainment",
    categoryId: "entertainment",
    brandColor: "#FF0000",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 149,
    logoKey: "youtube",
    website: "https://youtube.com/premium",
    keywords: ["youtube", "youtube premium", "yt music"],
  },
  {
    id: "microsoft",
    name: "Microsoft 365",
    category: "Productivity",
    categoryId: "productivity",
    brandColor: "#D83B01",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 489,
    logoKey: "microsoft",
    website: "https://microsoft.com",
    keywords: ["microsoft", "office 365", "ms 365", "onedrive"],
  },
  {
    id: "gemini",
    name: "Gemini Advanced",
    category: "AI Tools",
    categoryId: "ai_tools",
    brandColor: "#4285F4",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 1950,
    logoKey: "gemini",
    website: "https://gemini.google.com",
    keywords: ["gemini", "google gemini", "bard"],
  },
  {
    id: "google_one",
    name: "Google One",
    category: "Cloud Storage",
    categoryId: "cloud_storage",
    brandColor: "#4285F4",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 130,
    logoKey: "google",
    website: "https://one.google.com",
    keywords: ["google one", "google drive", "google storage"],
  },
  {
    id: "notion",
    name: "Notion",
    category: "Productivity",
    categoryId: "productivity",
    brandColor: "#F5F7F3",
    defaultCurrency: "USD",
    defaultFrequency: "MONTHLY",
    defaultPrice: 10,
    logoKey: "notion",
    website: "https://notion.so",
    keywords: ["notion", "notion plus", "notion ai"],
  },
  {
    id: "figma",
    name: "Figma",
    category: "Productivity",
    categoryId: "productivity",
    brandColor: "#A259FF",
    defaultCurrency: "USD",
    defaultFrequency: "MONTHLY",
    defaultPrice: 12,
    logoKey: "figma",
    website: "https://figma.com",
    keywords: ["figma", "figma professional"],
  },
  {
    id: "playstation",
    name: "PlayStation Plus",
    category: "Entertainment",
    categoryId: "entertainment",
    brandColor: "#003791",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 499,
    logoKey: "playstation",
    website: "https://playstation.com",
    keywords: ["playstation", "ps plus", "psn"],
  },
  {
    id: "jio",
    name: "Jio Fiber",
    category: "Internet",
    categoryId: "internet",
    brandColor: "#0A2885",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 999,
    logoKey: "jio",
    website: "https://jio.com",
    keywords: ["jio", "jio fiber", "reliance jio"],
  },
  {
    id: "swiggy",
    name: "Swiggy One",
    category: "Other",
    categoryId: "other",
    brandColor: "#FC8019",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 299,
    logoKey: "swiggy",
    website: "https://swiggy.com",
    keywords: ["swiggy", "swiggy one"],
  },
  {
    id: "zomato",
    name: "Zomato Gold",
    category: "Other",
    categoryId: "other",
    brandColor: "#CB202D",
    defaultCurrency: "INR",
    defaultFrequency: "MONTHLY",
    defaultPrice: 99,
    logoKey: "zomato",
    website: "https://zomato.com",
    keywords: ["zomato", "zomato gold"],
  },
];

export const SUBSCRIPTION_CATALOG: SubscriptionCatalogItem[] = POPULAR_SERVICES;

/**
 * Match user search query against both Essentials and Popular services.
 */
export function findCatalogMatch(
  query: string | null | undefined
): SubscriptionCatalogItem | null {
  if (!query) return null;
  const clean = query.trim().toLowerCase();
  if (!clean) return null;

  // 1. Exact ID in Popular
  const byId = POPULAR_SERVICES.find((item) => item.id === clean);
  if (byId) return byId;

  // 2. Exact or substring Name in Popular
  const byName = POPULAR_SERVICES.find(
    (item) => item.name.toLowerCase() === clean
  );
  if (byName) return byName;

  // 3. Keyword exact in Popular
  const byKeyword = POPULAR_SERVICES.find((item) =>
    item.keywords.some((k) => k === clean)
  );
  if (byKeyword) return byKeyword;

  // 4. Substring containment in Popular
  const byContainment = POPULAR_SERVICES.find((item) => {
    const itemLower = item.name.toLowerCase();
    return (
      clean.includes(itemLower) ||
      itemLower.includes(clean) ||
      item.keywords.some((k) => clean.includes(k) || k.includes(clean))
    );
  });
  if (byContainment) return byContainment;

  // 5. Match against Essentials and convert to catalog item shape
  const ess = ESSENTIAL_TEMPLATES.find(
    (e) =>
      e.id === clean ||
      e.name.toLowerCase() === clean ||
      e.keywords.some((k) => clean.includes(k) || k.includes(clean))
  );
  if (ess) {
    return {
      id: ess.id,
      name: ess.name,
      category: ess.category,
      categoryId: ess.categoryId,
      kind: ess.kind,
      defaultPrice: ess.defaultPrice,
      defaultCurrency: "INR",
      defaultFrequency: ess.defaultFrequency,
      brandColor: ess.brandColor,
      visualId: ess.visualId,
      keywords: ess.keywords,
    };
  }

  return null;
}

export interface ResolvedSubscriptionVisual {
  type: "image" | "visual" | "fallback";
  imageSource?: any;
  visualId?: CategoryVisualId;
  brandColor: string;
  serviceId?: string;
  logoKey?: string;
  initials: string;
}

/**
 * Single Source of Truth to resolve consistent subscription logos & artwork across all screens:
 * 1. Explicit serviceId
 * 2. Explicit logoKey (popular WebP)
 * 3. Explicit visualId (essential SVG)
 * 4. Fallback matching name against Popular services and Essentials
 * 5. Fallback matching name against Merchant Logo Resolver
 * 6. Fallback matching category against Category Visuals
 * 7. Monogram letter
 */
export function resolveSubscriptionVisual(sub: {
  serviceId?: string;
  logoKey?: string;
  visualId?: string;
  brandColor?: string;
  name?: string;
  category?: string;
}): ResolvedSubscriptionVisual {
  const nameClean = (sub.name || "").trim();
  const initials = (nameClean || "S").charAt(0).toUpperCase();

  // 1. Direct serviceId check
  if (sub.serviceId) {
    const pop = POPULAR_SERVICES.find((s) => s.id === sub.serviceId);
    if (pop && pop.logoKey && (LOGO_ASSETS as any)[pop.logoKey]) {
      return {
        type: "image",
        imageSource: (LOGO_ASSETS as any)[pop.logoKey],
        brandColor: pop.brandColor || sub.brandColor || "#10B981",
        serviceId: pop.id,
        logoKey: pop.logoKey,
        initials,
      };
    }
    const ess = ESSENTIAL_TEMPLATES.find((e) => e.id === sub.serviceId);
    if (ess && isValidCategoryVisualId(ess.visualId)) {
      return {
        type: "visual",
        visualId: ess.visualId,
        brandColor: ess.brandColor || sub.brandColor || "#10B981",
        serviceId: ess.id,
        initials,
      };
    }
  }

  // 2. Direct logoKey check
  if (sub.logoKey && (LOGO_ASSETS as any)[sub.logoKey]) {
    return {
      type: "image",
      imageSource: (LOGO_ASSETS as any)[sub.logoKey],
      brandColor: sub.brandColor || "#10B981",
      logoKey: sub.logoKey,
      initials,
    };
  }

  // 3. Direct visualId check
  if (sub.visualId && isValidCategoryVisualId(sub.visualId)) {
    return {
      type: "visual",
      visualId: sub.visualId,
      brandColor: sub.brandColor || "#10B981",
      initials,
    };
  }

  // 4. Match by name (for older records or unlinked subscriptions)
  if (nameClean) {
    const nameLower = nameClean.toLowerCase();

    // Check popular services
    const matchedPop = POPULAR_SERVICES.find(
      (p) =>
        p.id === nameLower ||
        p.name.toLowerCase() === nameLower ||
        p.keywords.some((k) => nameLower === k || nameLower.includes(k) || k.includes(nameLower))
    );
    if (matchedPop && matchedPop.logoKey && (LOGO_ASSETS as any)[matchedPop.logoKey]) {
      return {
        type: "image",
        imageSource: (LOGO_ASSETS as any)[matchedPop.logoKey],
        brandColor: matchedPop.brandColor || sub.brandColor || "#10B981",
        serviceId: matchedPop.id,
        logoKey: matchedPop.logoKey,
        initials,
      };
    }

    // Check essential templates (Gym, Wi-Fi, Rent, TV/DTH, EMI, SIP, etc.)
    const matchedEss = ESSENTIAL_TEMPLATES.find(
      (e) =>
        e.id === nameLower ||
        e.name.toLowerCase() === nameLower ||
        e.keywords.some((k) => nameLower === k || nameLower.includes(k) || k.includes(nameLower))
    );
    if (matchedEss && isValidCategoryVisualId(matchedEss.visualId)) {
      return {
        type: "visual",
        visualId: matchedEss.visualId,
        brandColor: matchedEss.brandColor || sub.brandColor || "#10B981",
        serviceId: matchedEss.id,
        initials,
      };
    }

    // Check merchant logo resolver
    const resolvedBrand = resolveMerchantLogo({
      merchant: nameClean,
      description: nameClean,
      category: sub.category,
    });
    if (resolvedBrand && resolvedBrand.source) {
      return {
        type: "image",
        imageSource: resolvedBrand.source,
        brandColor: resolvedBrand.backgroundColor || sub.brandColor || "#10B981",
        initials,
      };
    }
  }

  // 5. Category fallback
  if (sub.category) {
    const catLower = sub.category.toLowerCase();
    for (const key of VALID_CATEGORY_VISUAL_IDS) {
      if (catLower.includes(key) || key.includes(catLower)) {
        return {
          type: "visual",
          visualId: key,
          brandColor: sub.brandColor || "#10B981",
          initials,
        };
      }
    }
  }

  return {
    type: "fallback",
    brandColor: sub.brandColor || "#10B981",
    initials,
  };
}
