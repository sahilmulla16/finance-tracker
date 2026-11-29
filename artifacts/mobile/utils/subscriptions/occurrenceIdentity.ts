/**
 * Zeno Smart Renewals — Billing Occurrence Identity
 *
 * Guarantees stable, unique, and cycle-safe identification for every subscription billing occurrence.
 * Maintains compatibility with legacy `${subscriptionId}:${scheduledBillingDate}` while supporting
 * immutable cycle indexes to prevent schedule shifts from mutating historical financial identities.
 */

export interface ParsedOccurrenceKey {
  subscriptionId: string;
  cycleKey: string;
  version: string;
  isLegacyFormat: boolean;
}

/**
 * Generates a stable, persistent occurrence key for a billing cycle.
 *
 * @param subscriptionId - The unique ID of the subscription (e.g. "rec-12345")
 * @param scheduledDate - The canonical scheduled billing date (YYYY-MM-DD)
 * @param cycleIndex - Optional sequential cycle index (0, 1, 2...) for versioned stability
 * @param scheduleVersion - Optional schedule version (defaults to "v1")
 */
export function createOccurrenceKey(
  subscriptionId: string,
  scheduledDate: string,
  cycleIndex?: number,
  scheduleVersion: string = "v1"
): string {
  if (cycleIndex !== undefined && cycleIndex >= 0) {
    return `${subscriptionId}:${scheduleVersion}:${cycleIndex}`;
  }
  // Standard canonical format based on scheduled date
  return `${subscriptionId}:${scheduledDate}`;
}

/**
 * Parses an occurrence key into its constituent components.
 */
export function parseOccurrenceKey(occurrenceKey: string): ParsedOccurrenceKey {
  const parts = occurrenceKey.split(":");
  if (parts.length >= 3) {
    return {
      subscriptionId: parts[0],
      version: parts[1],
      cycleKey: parts.slice(2).join(":"),
      isLegacyFormat: false,
    };
  }
  return {
    subscriptionId: parts[0] || "",
    cycleKey: parts[1] || "",
    version: "v1",
    isLegacyFormat: true,
  };
}

/**
 * Safely compares two occurrence keys across versioned and legacy date-based formats.
 */
export function isSameOccurrence(
  keyA: string | undefined,
  keyB: string | undefined,
  dateA?: string,
  dateB?: string
): boolean {
  if (!keyA || !keyB) return false;
  if (keyA === keyB) return true;

  const parsedA = parseOccurrenceKey(keyA);
  const parsedB = parseOccurrenceKey(keyB);

  if (parsedA.subscriptionId !== parsedB.subscriptionId) return false;

  // If one is date-based and one is index-based, compare canonical dates if provided
  if (parsedA.isLegacyFormat && !parsedB.isLegacyFormat && dateB) {
    return parsedA.cycleKey === dateB;
  }
  if (!parsedA.isLegacyFormat && parsedB.isLegacyFormat && dateA) {
    return dateA === parsedB.cycleKey;
  }

  return false;
}
