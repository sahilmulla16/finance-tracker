import AsyncStorage from "@react-native-async-storage/async-storage";

const OWED_STORAGE_KEY = "@zeno/owed_to_me_v1";

export type OwedEntry = {
  id: string;
  name: string;
  amount: number;
  note?: string;
  paid: boolean;
  createdAt: number;
};

export async function loadOwedEntries(): Promise<OwedEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(OWED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is OwedEntry =>
        item &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.amount === "number" &&
        item.amount > 0,
    );
  } catch {
    return [];
  }
}

export async function saveOwedEntries(entries: OwedEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(OWED_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Non-fatal
  }
}

function cleanName(raw: string): string {
  return raw
    .replace(/\b(mr|mrs|ms|dr)\.?\s+/gi, "")
    .replace(/[^a-zA-Z\s'.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function parseAmount(raw: string, suffix?: string): number {
  const num = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(num) || num <= 0) return 0;
  const s = (suffix || "").toLowerCase();
  if (s === "k") return Math.round(num * 1000);
  if (s === "lakh" || s === "lac") return Math.round(num * 100000);
  return Math.round(num * 100) / 100;
}

/**
 * Parses natural-language owed-to-me statements such as:
 * - "Muheeb 3000 rs"
 * - "muheeb owe me 600rs"
 * - "Rahul owes me ₹1,200 for lunch"
 * - "I lent Aman 500"
 */
export function parseOwedInput(
  text: string,
  allowBareNameAmount = false,
): { name: string; amount: number; note?: string } | null {
  const trimmed = text
    .replace(/[“”"']/g, "")
    .replace(/[.,!?]+$/g, "")
    .trim();
  if (!trimmed) return null;

  // Pattern 1: "<Name> owes/owe/owed me <amount>"
  const p1 = trimmed.match(
    /^([a-zA-Z][a-zA-Z\s'.-]{0,30}?)\s+(?:owes|owe|owed)\s+(?:me\s+)?(?:₹|rs\.?|inr|\$|€|£)?\s*([\d,]+(?:\.\d{1,2})?)\s*(k|lakh|lac)?\s*(?:rs\.?|inr|rupees?|bucks|usd|eur|gbp)?(?:\s+for\s+(.+))?$/i,
  );
  if (p1) {
    const name = cleanName(p1[1]);
    const amount = parseAmount(p1[2], p1[3]);
    if (name && amount > 0) {
      return { name, amount, note: p1[4]?.trim() || undefined };
    }
  }

  // Pattern 2: "I lent/gave <Name> <amount>"
  const p2 = trimmed.match(
    /^(?:i\s+)?(?:lent|gave)\s+([a-zA-Z][a-zA-Z\s'.-]{0,30}?)\s+(?:₹|rs\.?|inr|\$|€|£)?\s*([\d,]+(?:\.\d{1,2})?)\s*(k|lakh|lac)?\s*(?:rs\.?|inr|rupees?|bucks|usd|eur|gbp)?(?:\s+for\s+(.+))?$/i,
  );
  if (p2) {
    const name = cleanName(p2[1]);
    const amount = parseAmount(p2[2], p2[3]);
    if (name && amount > 0) {
      return { name, amount, note: p2[4]?.trim() || undefined };
    }
  }

  // Pattern 3 (when Zeno just asked "Who owes you money?"): "<Name> <amount> [rs] [for note]"
  if (allowBareNameAmount) {
    const p3 = trimmed.match(
      /^([a-zA-Z][a-zA-Z\s'.-]{0,30}?)\s+(?:₹|rs\.?|inr|\$|€|£)?\s*([\d,]+(?:\.\d{1,2})?)\s*(k|lakh|lac)?\s*(?:rs\.?|inr|rupees?|bucks|usd|eur|gbp)?(?:\s+for\s+(.+)|\s+([a-zA-Z].+))?$/i,
    );
    if (p3) {
      const name = cleanName(p3[1]);
      const amount = parseAmount(p3[2], p3[3]);
      if (name && amount > 0) {
        return { name, amount, note: (p3[4] || p3[5])?.trim() || undefined };
      }
    }
  }

  return null;
}
