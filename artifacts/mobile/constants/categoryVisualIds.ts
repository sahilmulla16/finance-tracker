export type CategoryVisualId =
  | "food"
  | "groceries"
  | "transport"
  | "shopping"
  | "bills"
  | "health"
  | "entertainment"
  | "education"
  | "travel"
  | "fitness"
  | "subscriptions"
  | "salary"
  | "investment"
  | "freelance"
  | "personal_care"
  | "gifts"
  | "rent"
  | "deen"
  | "fuel"
  | "emi"
  | "pets"
  | "family"
  | "savings"
  | "taxes"
  | "insurance"
  | "gaming"
  | "beauty"
  | "cloud"
  | "other";

export const VALID_CATEGORY_VISUAL_IDS: ReadonlyArray<CategoryVisualId> = [
  "food",
  "groceries",
  "transport",
  "shopping",
  "bills",
  "health",
  "entertainment",
  "education",
  "travel",
  "fitness",
  "subscriptions",
  "salary",
  "investment",
  "freelance",
  "personal_care",
  "gifts",
  "rent",
  "deen",
  "fuel",
  "emi",
  "pets",
  "family",
  "savings",
  "taxes",
  "insurance",
  "gaming",
  "beauty",
  "cloud",
  "other",
] as const;

export const CATEGORY_VISUAL_ID_SET = new Set<string>(VALID_CATEGORY_VISUAL_IDS);

export function isValidCategoryVisualId(id?: string | null): id is CategoryVisualId {
  return !!id && CATEGORY_VISUAL_ID_SET.has(id);
}
